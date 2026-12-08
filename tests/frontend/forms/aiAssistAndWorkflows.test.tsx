import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { aiService } from '@/services/aiService';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { reportService } from '@/services/reportService';
import { workflowService } from '@/services/workflowService';

function setupAuthenticatedRender(route: string) {
  setStoredToken('valid-test-token');
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: 'user-1',
    name: 'Test Detective',
    email: 'detective@example.com',
    role: 'user',
    createdAt: new Date().toISOString()
  });

  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('AI Description Assist, Match Reasoning & Workflow Activity UI', () => {
  it('supports optional AI recall questions, applies suggestion, and allows reverting to original draft', async () => {
    const user = userEvent.setup();
    vi.spyOn(aiService, 'getRecallQuestions').mockResolvedValue([
      {
        id: 'brand_model',
        question: 'What is the brand, model, or approximate screen/case size?',
        placeholder: 'e.g., Apple MacBook Air'
      }
    ]);
    vi.spyOn(aiService, 'assistDescription').mockResolvedValue({
      polishedDescription:
        'Matte black Sony headphones inside a dark grey carrying case, reported near Central Library.',
      suggestedCharacteristics: ['Matte black finish', 'Dark grey carrying case'],
      originalDescription: 'lost my black sony headphones'
    });

    setupAuthenticatedRender('/report-lost');

    const descBox = await screen.findByLabelText(/Item Description/i);
    await user.type(descBox, 'lost my black sony headphones');

    // Open optional AI assistant panel
    await user.click(screen.getByRole('button', { name: /Guided Recall & Polish/i }));
    const recallInput = await screen.findByLabelText(/What is the brand, model/i);
    await user.type(recallInput, 'Sony XM5 in dark grey case');

    await user.click(screen.getByRole('button', { name: /Polish Description with AI/i }));
    expect(
      await screen.findByText(/Matte black Sony headphones inside a dark grey carrying case/i)
    ).toBeInTheDocument();

    // Apply suggested description and verify revert preserves original user text
    await user.click(screen.getByRole('button', { name: /Use Suggested Description/i }));
    expect((descBox as HTMLTextAreaElement).value).toMatch(/Matte black Sony headphones/i);

    await user.click(screen.getByRole('button', { name: /Revert to Original/i }));
    expect((descBox as HTMLTextAreaElement).value).toBe('lost my black sony headphones');
  });

  it('displays real AI workflow step timelines and Run AI Scan triggers on DashboardPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(reportService, 'listLostItems').mockResolvedValue({
      items: [
        {
          _id: 'lost-1',
          userId: 'user-1',
          reportType: 'lost',
          itemName: 'Silver Watch',
          category: 'Jewelry & Watches',
          description: 'Silver analog watch with leather strap',
          dateReported: '2026-12-06',
          location: 'Auditorium',
          distinctiveCharacteristics: ['Scratch near 3 o clock'],
          status: 'open',
          createdAt: '2026-12-06T10:00:00Z',
          updatedAt: '2026-12-06T10:00:00Z'
        }
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1
    });
    vi.spyOn(reportService, 'listFoundItems').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 1
    });
    vi.spyOn(workflowService, 'listMyMatches').mockResolvedValue([]);
    vi.spyOn(workflowService, 'listMyNotifications').mockResolvedValue({
      items: [],
      unreadCount: 0
    });
    vi.spyOn(workflowService, 'listMyRecoveries').mockResolvedValue([]);
    vi.spyOn(workflowService, 'listMyVerifications').mockResolvedValue([]);
    vi.spyOn(aiService, 'listWorkflows').mockResolvedValue([]);
    const investigateSpy = vi.spyOn(aiService, 'investigateReport').mockResolvedValue({
      matchesCreatedCount: 1,
      reusedRunningWorkflow: false,
      workflow: {
        workflowId: 'wf_test_123456',
        triggerReportType: 'lost',
        triggerReportId: 'lost-1',
        overallStatus: 'completed',
        matchesCreatedCount: 1,
        startedAt: '2026-12-06T10:01:00Z',
        totalDurationMs: 420,
        steps: [
          {
            agentName: 'OrchestratorAgent',
            status: 'completed',
            startedAt: '2026-12-06T10:01:00Z',
            completedAt: '2026-12-06T10:01:00Z',
            durationMs: 2,
            summary: 'Started investigation workflow for lost report "Silver Watch".'
          },
          {
            agentName: 'VisionIntelligenceAgent',
            status: 'completed',
            startedAt: '2026-12-06T10:01:00Z',
            completedAt: '2026-12-06T10:01:00Z',
            durationMs: 190,
            summary: 'Extracted structured attributes via text_only.'
          }
        ]
      }
    });

    setupAuthenticatedRender('/dashboard');

    const scanBtn = await screen.findByRole('button', { name: /Run AI Scan/i });
    await user.click(scanBtn);

    await waitFor(() => {
      expect(investigateSpy).toHaveBeenCalledWith('lost', 'lost-1', true);
    });

    expect(await screen.findByText('wf_test_123456')).toBeInTheDocument();
    expect(screen.getByText('VisionIntelligenceAgent')).toBeInTheDocument();
    expect(screen.getByText(/Extracted structured attributes via text_only/i)).toBeInTheDocument();
  });

  it('renders MatchDetailsPage score breakdown & missingInformation for live AI matches', async () => {
    vi.spyOn(workflowService, 'getMatchById').mockResolvedValue({
      id: 'match-live-1',
      lostItem: {
        id: 'l1',
        itemName: 'Navy Osprey Backpack',
        category: 'Bags & Luggage',
        description: 'Navy nylon 26L backpack',
        date: '2026-12-06T10:00:00Z',
        location: 'Student Union',
        distinctiveCharacteristics: ['Red paracord zipper pull']
      },
      foundItem: {
        id: 'f1',
        itemName: 'Blue Daypack',
        category: 'Bags & Luggage',
        description: 'Found near Student Union stairs',
        date: '2026-12-06T14:00:00Z',
        location: 'Student Union',
        distinctiveCharacteristics: ['Red paracord pull']
      },
      matchScore: 87,
      confidenceLevel: 'high',
      matchingMode: 'text_to_image',
      proximityKm: 0.1,
      matchingReasons: ['Red paracord pull reported in both entries'],
      differencesAndUncertainties: [],
      missingInformation: ['Interior serial tag unread in photo'],
      scoreBreakdown: {
        semanticScore: 90,
        visualScore: 85,
        characteristicScore: 88,
        locationScore: 95,
        temporalScore: 92
      },
      explanation: 'High multimodal correspondence across visual & text signals.',
      matchStatus: 'pending_review',
      workflowId: 'wf_demo_live_99',
      createdAt: '2026-12-06T14:05:00Z',
      isDemo: false
    });

    setupAuthenticatedRender('/matches/match-live-1');

    expect(await screen.findByText(/Mode: text to image/i)).toBeInTheDocument();
    expect(screen.getByText(/Workflow: wf_demo_live_99/i)).toBeInTheDocument();
    expect(screen.getByText(/Interior serial tag unread in photo/i)).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
  });
});

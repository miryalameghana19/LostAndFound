import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { reportService } from '@/services/reportService';
import { workflowService } from '@/services/workflowService';

function setupAuthenticatedRender(route: string) {
  setStoredToken('valid-test-token');
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: 'user-1',
    name: 'Test Owner',
    email: 'owner@example.com',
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

describe('Edit Published Reports & Ownership Re-verification UI', () => {
  it('loads owner report on EditReportPage, keeps existing private clues hidden, saves changes & shows edit history', async () => {
    const user = userEvent.setup();

    vi.spyOn(reportService, 'getLostItem').mockResolvedValue({
      _id: 'lost-edit-1',
      userId: 'user-1',
      reportType: 'lost',
      itemName: 'Navy Osprey Backpack',
      category: 'Bags & Luggage',
      description: 'Left in library reading room near north window.',
      dateReported: '2026-12-06T00:00:00.000Z',
      location: 'Central Library',
      distinctiveCharacteristics: ['Red zipper pull'],
      hasPrivateClues: true,
      editHistory: [],
      status: 'open',
      createdAt: '2026-12-06T10:00:00Z',
      updatedAt: '2026-12-06T10:00:00Z'
    });

    const updateSpy = vi.spyOn(reportService, 'updateLostItem').mockResolvedValue({
      materialChange: true,
      changedFields: ['location', 'description'],
      item: {
        _id: 'lost-edit-1',
        userId: 'user-1',
        reportType: 'lost',
        itemName: 'Navy Osprey Backpack',
        category: 'Bags & Luggage',
        description: 'Updated: left near north window with laptop sleeve inside.',
        dateReported: '2026-12-06T00:00:00.000Z',
        location: 'Engineering Library',
        distinctiveCharacteristics: ['Red zipper pull'],
        hasPrivateClues: true,
        editHistory: [
          {
            editedAt: '2026-12-08T10:15:00Z',
            editedBy: 'user-1',
            changedFields: ['location', 'description'],
            summary: 'Updated location, description'
          }
        ],
        status: 'open',
        createdAt: '2026-12-06T10:00:00Z',
        updatedAt: '2026-12-08T10:15:00Z'
      }
    });

    setupAuthenticatedRender('/edit-report/lost/lost-edit-1');

    const nameInput = await screen.findByLabelText(/Item Name/i);
    expect((nameInput as HTMLInputElement).value).toBe('Navy Osprey Backpack');
    expect(screen.getByText(/Existing confidential clues are protected and hidden from display/i)).toBeInTheDocument();

    const descInput = screen.getByLabelText(/^Description/i);
    await user.clear(descInput);
    await user.type(descInput, 'Updated: left near north window with laptop sleeve inside.');

    await user.click(screen.getByRole('button', { name: /Save Report Changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(/Outdated AI analysis and candidate matches are being refreshed/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Edit Audit History \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Updated location, description/i)).toBeInTheDocument();
  });

  it('supports ownership re-verification retry on needs_more_info & displays audit history', async () => {
    const user = userEvent.setup();

    vi.spyOn(workflowService, 'getVerificationForMatch').mockResolvedValue({
      id: 'ver-retry-1',
      matchId: 'match-live-1',
      itemName: 'Leather Wallet',
      questions: [
        { id: 'q1', prompt: 'What initials are stamped inside the leather flap?' }
      ],
      submittedAnswers: [{ questionId: 'q1', answer: 'Maybe M?' }],
      verificationStatus: 'needs_more_info',
      attemptCount: 1,
      maxAttempts: 3,
      attemptHistory: [
        {
          attemptNumber: 1,
          submittedAnswers: [{ questionId: 'q1', answer: 'Maybe M?' }],
          aiAssessment: {
            assessedAt: '2026-12-08T09:00:00Z',
            alignmentSummary: 'Answer too vague to match initials.',
            matchedCuesCount: 0,
            totalQuestions: 1,
            recommendation: 'insufficient',
            note: 'Advisory only.'
          },
          statusAtTime: 'needs_more_info',
          submittedAt: '2026-12-08T09:00:00Z'
        }
      ],
      updatedAt: '2026-12-08T09:00:00Z',
      isDemo: false
    });

    const retrySpy = vi.spyOn(workflowService, 'retryVerification').mockResolvedValue({
      id: 'ver-retry-1',
      matchId: 'match-live-1',
      itemName: 'Leather Wallet',
      questions: [
        { id: 'q1', prompt: 'What initials are stamped inside the leather flap?' }
      ],
      submittedAnswers: [{ questionId: 'q1', answer: 'M.R.' }],
      verificationStatus: 'submitted',
      attemptCount: 2,
      maxAttempts: 3,
      attemptHistory: [
        {
          attemptNumber: 1,
          submittedAnswers: [{ questionId: 'q1', answer: 'Maybe M?' }],
          statusAtTime: 'needs_more_info',
          submittedAt: '2026-12-08T09:00:00Z'
        },
        {
          attemptNumber: 2,
          submittedAnswers: [{ questionId: 'q1', answer: 'M.R.' }],
          aiAssessment: {
            assessedAt: '2026-12-08T10:00:00Z',
            alignmentSummary: 'Matches embossed initials.',
            matchedCuesCount: 1,
            totalQuestions: 1,
            recommendation: 'strong_match',
            note: 'Advisory AI assessment for human review.'
          },
          statusAtTime: 'submitted',
          additionalCluesAdded: true,
          submittedAt: '2026-12-08T10:00:00Z'
        }
      ],
      updatedAt: '2026-12-08T10:00:00Z',
      isDemo: false
    });

    setupAuthenticatedRender('/verify/match-live-1');

    expect(await screen.findByText(/Additional Details Requested/i)).toBeInTheDocument();
    expect(screen.getByText(/Verification Attempt History/i)).toBeInTheDocument();
    expect(screen.getByText(/Attempts: 1\/3/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry Ownership Verification/i }));

    const answerInput = await screen.findByLabelText(/Question 1/i);
    await user.clear(answerInput);
    await user.type(answerInput, 'M.R.');

    const extraClueInput = screen.getByLabelText(/Additional Context for the Reviewer/i);
    await user.type(extraClueInput, 'Blue metro card inside');

    await user.click(screen.getByRole('button', { name: /Submit Re-verification Answers/i }));

    await waitFor(() => {
      expect(retrySpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/Attempts: 2\/3/i)).toBeInTheDocument();
    expect(screen.getByText(/Matches embossed initials/i)).toBeInTheDocument();
  });
});

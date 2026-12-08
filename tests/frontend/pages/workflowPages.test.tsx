import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { workflowService } from '@/services/workflowService';

function renderAuthenticatedApp(route: string) {
  setStoredToken('valid-test-token');
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: 'user-1',
    name: 'Alex Mercer',
    email: 'alex@example.com',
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

describe('Authenticated Matches, Verification, Notifications & Dashboard Interactions', () => {
  it('allows loading sample matches, searching/filtering, and navigating to Match Details', async () => {
    const user = userEvent.setup();
    renderAuthenticatedApp('/matches');

    expect(
      await screen.findByText(/A similarity score indicates a potential match/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/It is NOT proof of ownership/i)).toBeInTheDocument();

    // Empty state initially when backend has no matches yet; preview sample walkthrough
    await user.click(await screen.findByRole('button', { name: /Preview Sample Match Walkthrough/i }));

    expect(screen.getByText(/Matte Black Sony WH-1000XM5 Headphones/i)).toBeInTheDocument();
    expect(screen.getByText(/Tan Leather Bifold Wallet/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Search matches/i), 'Headphones');
    expect(screen.getByText(/Matte Black Sony WH-1000XM5 Headphones/i)).toBeInTheDocument();
    expect(screen.queryByText(/Tan Leather Bifold Wallet/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Inspect Match/i }));
    expect(await screen.findByRole('link', { name: /Start Ownership Verification/i })).toBeInTheDocument();
  });

  it('validates and submits the Ownership Verification challenge form', async () => {
    const user = userEvent.setup();
    renderAuthenticatedApp('/verify/demo-match-1');

    expect(await screen.findByRole('heading', { name: /Ownership Verification/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Submit Verification Answers/i }));
    expect(
      screen.getByText(/Please answer every verification question before submitting/i)
    ).toBeInTheDocument();

    const textboxes = screen.getAllByRole('textbox');
    await user.type(textboxes[0], 'Cyan geometric sticker inside left earcup');
    await user.type(textboxes[1], 'Braided USB-C cable');
    await user.type(textboxes[2], 'Right headband slider');

    await user.click(screen.getByRole('button', { name: /Submit Verification Answers/i }));
    expect(await screen.findByText(/Verification Pending Review/i)).toBeInTheDocument();
  });

  it('supports marking notifications as read and marking all as read', async () => {
    const user = userEvent.setup();
    vi.spyOn(workflowService, 'listNotifications').mockResolvedValue({
      items: workflowService.getDemoNotifications(),
      unreadCount: 2,
      isDemo: false
    });
    vi.spyOn(workflowService, 'markNotificationRead').mockResolvedValue(undefined);
    vi.spyOn(workflowService, 'markAllNotificationsRead').mockResolvedValue(undefined);

    renderAuthenticatedApp('/notifications');

    expect(await screen.findByText(/Potential Match Found/i)).toBeInTheDocument();
    const markButtons = screen.getAllByRole('button', { name: /^Mark as Read$/i });
    expect(markButtons.length).toBeGreaterThan(0);

    await user.click(markButtons[0]);
    await user.click(screen.getByRole('button', { name: /Mark All as Read/i }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^Mark as Read$/i })).not.toBeInTheDocument();
    });
  });

  it('renders authenticated Dashboard with helpful empty state and switches tabs cleanly', async () => {
    const user = userEvent.setup();
    renderAuthenticatedApp('/dashboard');

    expect(
      await screen.findByRole('heading', { name: /Welcome back, Alex Mercer/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/You haven't reported any lost items yet\. Start by creating your first report\./i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Recovery Status/i }));
    expect(screen.getByText(/No Active Recoveries/i)).toBeInTheDocument();
  });
});

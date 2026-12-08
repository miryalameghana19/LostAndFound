import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';

function renderWithRoute(route: string) {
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

describe('Landing Page, Route Protection & Navigation Flow', () => {
  it('renders the public Landing Page with plain-English features and no private dashboard content', () => {
    renderWithRoute('/');

    expect(
      screen.getByRole('heading', { name: /Lost Something\?\s*Let's Find It\./i })
    ).toBeInTheDocument();

    // Public feature cards visible without authentication
    expect(screen.getByText('Smart Item Matching')).toBeInTheDocument();
    expect(screen.getByText('Report Without a Photo')).toBeInTheDocument();
    expect(screen.getByText('Ownership Verification')).toBeInTheDocument();
    expect(screen.getByText('Location Intelligence')).toBeInTheDocument();
    expect(screen.getByText('Instant Match Notifications')).toBeInTheDocument();
    expect(screen.getByText('Easy Recovery Coordination')).toBeInTheDocument();

    // CTAs redirect unauthenticated visitors to login
    expect(screen.getByRole('link', { name: /^Report Lost Item$/i })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(screen.getByRole('link', { name: /^Report Found Item$/i })).toHaveAttribute(
      'href',
      '/login'
    );

    // Private dashboard information is not visible when unauthenticated
    expect(screen.queryByText(/Welcome back/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Dashboard$/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/unread notifications/i)).not.toBeInTheDocument();
  });

  it('includes semantic landmarks and skip-to-content accessibility controls', () => {
    renderWithRoute('/');

    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content'
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Main navigation/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors away from dashboard and private routes to /login', () => {
    renderWithRoute('/dashboard');
    expect(screen.getByRole('heading', { name: /^Sign In$/i })).toBeInTheDocument();

    renderWithRoute('/notifications');
    expect(screen.getAllByRole('heading', { name: /^Sign In$/i }).length).toBeGreaterThan(0);

    renderWithRoute('/report-lost');
    expect(screen.getAllByRole('heading', { name: /^Sign In$/i }).length).toBeGreaterThan(0);
  });

  it('redirects authenticated users from /login to /dashboard and redirects to / on logout', async () => {
    const user = userEvent.setup();
    setStoredToken('valid-token');
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'u1',
      name: 'Alex Mercer',
      email: 'alex@example.com',
      role: 'user',
      createdAt: new Date().toISOString()
    });
    vi.spyOn(authService, 'logout').mockResolvedValue(undefined);

    renderWithRoute('/login');

    expect(await screen.findByRole('heading', { name: /Welcome back, Alex Mercer/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sign Out/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Lost Something\?\s*Let's Find It\./i })
      ).toBeInTheDocument();
    });
  });

  it('renders the Not Found page for unknown routes', () => {
    renderWithRoute('/non-existent-route');
    expect(screen.getByRole('heading', { name: /Case File Not Found/i })).toBeInTheDocument();
  });
});

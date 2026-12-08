import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { THEME_STORAGE_KEY, ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';

function renderThemedApp(route = '/') {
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

describe('Light Mode & Dark Mode Theme System', () => {
  it('defaults to Light Mode for first-time visitors and provides accessible toggle buttons', () => {
    renderThemedApp('/');

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    const toggleButtons = screen.getAllByRole('button', { name: /Switch to Dark Mode/i });
    expect(toggleButtons.length).toBeGreaterThan(0);
    expect(toggleButtons[0]).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches to Dark Mode immediately, persists in localStorage, and restores after refresh & logout', async () => {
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

    const firstMount = renderThemedApp('/dashboard');
    expect(await screen.findByRole('heading', { name: /Welcome back, Alex Mercer/i })).toBeInTheDocument();

    const toggleToDark = screen.getAllByRole('button', { name: /Switch to Dark Mode/i })[0];
    await user.click(toggleToDark);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getAllByRole('button', { name: /Switch to Light Mode/i })[0]).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Logout must preserve Dark Mode preference
    await user.click(screen.getByRole('button', { name: /Sign Out/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Lost Something\?\s*Let's Find It\./i })
      ).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Simulated page refresh restores Dark Mode
    firstMount.unmount();
    renderThemedApp('/login');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getAllByRole('button', { name: /Switch to Light Mode/i })[0]).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});

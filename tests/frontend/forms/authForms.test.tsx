import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ApiError, getStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';

function renderAuthRoute(route: '/login' | '/register') {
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

describe('Authentication Forms & Redirects', () => {
  it('validates Sign In fields, handles DB unavailable separately, and redirects to dashboard on success', async () => {
    const user = userEvent.setup();
    const loginSpy = vi
      .spyOn(authService, 'login')
      .mockRejectedValueOnce(new ApiError('Database unavailable', 503, 'DATABASE_UNAVAILABLE'))
      .mockResolvedValueOnce({
        token: 'jwt-token',
        user: {
          id: 'u1',
          name: 'Detective User',
          email: 'detective@example.com',
          role: 'user',
          createdAt: new Date().toISOString()
        }
      });

    renderAuthRoute('/login');

    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(screen.getByText(/Email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Password is required/i)).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^Password/i);
    await user.type(screen.getByLabelText(/Email Address/i), 'detective@example.com');
    await user.type(passwordInput, 'Detective123');
    await user.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    // First submit simulates 503 database unavailable
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(await screen.findByText(/Unable to connect to the database right now/i)).toBeInTheDocument();

    // Second submit succeeds and redirects to dashboard
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await screen.findByRole('heading', { name: /Welcome back, Detective User/i })
    ).toBeInTheDocument();
  });

  it('validates Registration, does NOT auto-login, and redirects to Sign In with success message', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authService, 'register').mockResolvedValue({
      user: {
        id: 'u2',
        name: 'Alex Mercer',
        email: 'alex@example.com',
        role: 'user',
        createdAt: new Date().toISOString()
      },
      message: 'Account created successfully. Please sign in to continue.'
    });

    renderAuthRoute('/register');

    await user.type(screen.getByLabelText(/Full Name/i), 'A');
    await user.type(screen.getByLabelText(/Email Address/i), 'bad');
    await user.type(screen.getByLabelText(/^Password/i), 'onlyletters');
    await user.type(screen.getByLabelText(/^Confirm Password/i), 'different');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(screen.getByText(/Full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Password must include at least one letter and one number/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/Full Name/i));
    await user.type(screen.getByLabelText(/Full Name/i), 'Alex Mercer');
    await user.clear(screen.getByLabelText(/Email Address/i));
    await user.type(screen.getByLabelText(/Email Address/i), 'alex@example.com');
    await user.clear(screen.getByLabelText(/^Password/i));
    await user.type(screen.getByLabelText(/^Password/i), 'Detective123');
    await user.clear(screen.getByLabelText(/^Confirm Password/i));
    await user.type(screen.getByLabelText(/^Confirm Password/i), 'Detective123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        name: 'Alex Mercer',
        email: 'alex@example.com',
        password: 'Detective123'
      });
    });

    // Redirected to Sign In page (NOT Dashboard), no token stored
    expect(await screen.findByRole('heading', { name: /^Sign In$/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Account created successfully\. Please sign in to continue\./i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Welcome back/i })).not.toBeInTheDocument();
    expect(getStoredToken()).toBeNull();
  });
});

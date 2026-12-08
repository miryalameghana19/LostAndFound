import { apiRequest, setStoredToken } from './apiClient';
import type { AuthUser } from '@/types/domain';

export interface AuthPayload {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  user: AuthUser;
  message: string;
}

export const authService = {
  async register(input: { name: string; email: string; password: string }): Promise<RegisterPayload> {
    const data = await apiRequest<RegisterPayload>('/auth/register', {
      method: 'POST',
      body: input
    });
    // Ensure registration never automatically creates an authenticated session
    setStoredToken(null);
    return data;
  },

  async login(input: { email: string; password: string }): Promise<AuthPayload> {
    const data = await apiRequest<AuthPayload>('/auth/login', {
      method: 'POST',
      body: input
    });
    setStoredToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
    }
  },

  async getCurrentUser(): Promise<AuthUser> {
    const data = await apiRequest<{ user: AuthUser }>('/auth/me');
    return data.user;
  }
};

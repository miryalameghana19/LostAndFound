import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { NearbyItemsMap } from '@/components/maps/NearbyItemsMap';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { enablePushNotifications } from '@/services/pushNotificationService';

describe('Google Maps & Push Notification Frontend Integration', () => {
  it('renders LocationPicker gracefully without Maps API key and handles denied geolocation permission', async () => {
    const user = userEvent.setup();
    const onChangeLocation = vi.fn();
    const onChangeCoordinates = vi.fn();

    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: unknown, err: (e: { code: number; PERMISSION_DENIED: number }) => void) =>
          err({ code: 1, PERMISSION_DENIED: 1 })
      }
    });

    render(
      <ThemeProvider>
        <LocationPicker
          id="test-location"
          label="Location Lost"
          value=""
          onChangeLocation={onChangeLocation}
          onChangeCoordinates={onChangeCoordinates}
        />
      </ThemeProvider>
    );

    expect(
      screen.getByText(/Interactive map preview is offline because/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Use My Location/i }));
    expect(
      await screen.findByText(/Location permission was denied\. You can still type the place/i)
    ).toBeInTheDocument();
  });

  it('captures current coordinates when geolocation is permitted', async () => {
    const user = userEvent.setup();
    const onChangeLocation = vi.fn();
    const onChangeCoordinates = vi.fn();

    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: (pos: { coords: { latitude: number; longitude: number } }) => void) =>
          ok({ coords: { latitude: 40.7128, longitude: -74.006 } })
      }
    });

    render(
      <ThemeProvider>
        <LocationPicker
          id="test-location-ok"
          label="Location Found"
          value="Central Station"
          onChangeLocation={onChangeLocation}
          onChangeCoordinates={onChangeCoordinates}
        />
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: /Use My Location/i }));
    expect(onChangeCoordinates).toHaveBeenCalledWith({ lat: 40.7128, lng: -74.006 });
  });

  it('renders NearbyItemsMap safely without exposing private addresses when Maps key is absent', async () => {
    render(
      <ThemeProvider>
        <NearbyItemsMap />
      </ThemeProvider>
    );
    expect(await screen.findByText(/Nearby Report Locations/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Approximate neighborhood areas are shown to protect personal privacy/i)
    ).toBeInTheDocument();
  });

  it('handles denied browser notification permission and missing Firebase config without breaking in-app alerts', async () => {
    Object.defineProperty(globalThis, 'Notification', {
      configurable: true,
      value: {
        permission: 'denied',
        requestPermission: vi.fn()
      }
    });

    const deniedOutcome = await enablePushNotifications();
    expect(deniedOutcome.status).toBe('denied');
    expect(deniedOutcome.message).toMatch(/blocked|still see all alerts inside Notifications/i);

    Object.defineProperty(globalThis, 'Notification', {
      configurable: true,
      value: {
        permission: 'default',
        requestPermission: vi.fn().mockResolvedValue('granted')
      }
    });

    const unconfiguredOutcome = await enablePushNotifications();
    expect(unconfiguredOutcome.status).toBe('unconfigured');

    // NotificationsPage renders push toggle and keeps in-app notifications functional
    const user = userEvent.setup();
    setStoredToken('valid-token');
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'u1',
      name: 'Alex',
      email: 'alex@example.com',
      role: 'user',
      createdAt: new Date().toISOString()
    });

    render(
      <MemoryRouter initialEntries={['/notifications']}>
        <ThemeProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const btn = await screen.findByRole('button', { name: /Enable Push Alerts/i });
    await user.click(btn);
    await waitFor(() => {
      expect(screen.getByText(/In-app notifications continue to work normally/i)).toBeInTheDocument();
    });
  });
});

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = 'light';
  vi.restoreAllMocks();
});

if (!URL.createObjectURL) {
  URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
}
if (!URL.revokeObjectURL) {
  URL.revokeObjectURL = vi.fn();
}

// Default safe fetch mock for tests so Navbar/Landing/Dashboard calls never hit external network
globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
  const url = typeof input === 'string' ? input : input.toString();

  let data: unknown = {
    service: 'lostfound-detective-api',
    status: 'ok',
    environment: 'test',
    uptimeSeconds: 1,
    timestamp: new Date().toISOString(),
    dependencies: {
      database: 'disconnected',
      databaseConnected: false,
      geminiConfigured: false,
      mapsConfigured: false,
      firebaseConfigured: false
    }
  };

  if (
    url.includes('/lost-items') ||
    url.includes('/found-items') ||
    url.includes('/matches') ||
    url.includes('/notifications') ||
    url.includes('/locations/nearby-items')
  ) {
    if (url.includes('/notifications/push-status')) {
      data = { firebaseConfigured: false, registeredDeviceCount: 0 };
    } else {
      data = { items: [], total: 0, page: 1, limit: 12, totalPages: 1, unreadCount: 0 };
    }
  } else if (url.includes('/recoveries') || url.includes('/verifications')) {
    data = { items: [] };
  }

  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}) as typeof fetch;

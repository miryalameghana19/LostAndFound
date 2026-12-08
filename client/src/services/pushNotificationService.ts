import { getApps, initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { apiRequest } from './apiClient';

export type PushRegistrationStatus =
  | 'enabled'
  | 'denied'
  | 'unsupported'
  | 'unconfigured'
  | 'error';

export interface PushRegistrationOutcome {
  status: PushRegistrationStatus;
  token?: string;
  message: string;
}

function isRealConfigValue(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return Boolean(trimmed) && !/^(your_|replace_with_|placeholder|<)/i.test(trimmed);
}

export function isBrowserFirebaseConfigured(): boolean {
  return (
    isRealConfigValue(import.meta.env.VITE_FIREBASE_API_KEY) &&
    isRealConfigValue(import.meta.env.VITE_FIREBASE_PROJECT_ID) &&
    isRealConfigValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) &&
    isRealConfigValue(import.meta.env.VITE_FIREBASE_APP_ID) &&
    isRealConfigValue(import.meta.env.VITE_FIREBASE_VAPID_KEY)
  );
}

export async function enablePushNotifications(): Promise<PushRegistrationOutcome> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      status: 'unsupported',
      message: 'This browser does not support push notifications. In-app notifications remain active.'
    };
  }

  if (Notification.permission === 'denied') {
    return {
      status: 'denied',
      message:
        'Notification permission is blocked in your browser settings. You will still see all alerts inside Notifications.'
    };
  }

  if (!isBrowserFirebaseConfigured()) {
    return {
      status: 'unconfigured',
      message:
        'Push alerts are not configured yet (missing Firebase keys). In-app notifications continue to work normally.'
    };
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
      return {
        status: 'denied',
        message:
          'Notification permission was not granted. In-app notifications will continue working.'
      };
    }

    const supported = await isSupported().catch(() => false);
    if (!supported) {
      return {
        status: 'unsupported',
        message: 'Push messaging is unavailable in this browser context. In-app alerts remain active.'
      };
    }

    const firebaseConfig = {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY!.trim(),
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID!.trim(),
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID!.trim(),
      appId: import.meta.env.VITE_FIREBASE_APP_ID!.trim()
    };

    const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    const messaging = getMessaging(app);
    const registration =
      'serviceWorker' in navigator
        ? await navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => undefined)
        : undefined;

    const fcmToken = await getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY!.trim(),
      serviceWorkerRegistration: registration
    });

    if (!fcmToken) {
      return {
        status: 'error',
        message: 'Could not obtain a browser push token. In-app alerts remain active.'
      };
    }

    await apiRequest('/notifications/tokens', {
      method: 'POST',
      body: { token: fcmToken, platform: 'web' }
    });

    return {
      status: 'enabled',
      token: fcmToken,
      message: 'Push notifications enabled for this device.'
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Unable to enable push notifications right now. In-app notifications remain active.'
    };
  }
}

export async function disablePushNotifications(token: string): Promise<void> {
  await apiRequest('/notifications/tokens', {
    method: 'DELETE',
    body: { token }
  });
}

export async function fetchPushStatus(): Promise<{
  firebaseConfigured: boolean;
  registeredDeviceCount: number;
}> {
  return apiRequest('/notifications/push-status');
}

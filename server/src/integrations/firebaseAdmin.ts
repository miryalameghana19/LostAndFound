import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { env, isConfiguredValue } from '../config/env.js';
import { deviceTokenRepository } from '../repositories/deviceToken.repository.js';
import { logger } from '../utils/logger.js';

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument'
]);

export interface PushDeliveryResult {
  delivered: boolean;
  sentCount: number;
  failedCount: number;
  removedInvalidTokens: number;
  reason?:
    | 'FIREBASE_NOT_CONFIGURED'
    | 'NO_REGISTERED_TOKENS'
    | 'ALL_DELIVERIES_FAILED'
    | 'INIT_ERROR';
}

export function isFirebaseConfigured(): boolean {
  return (
    isConfiguredValue(env.FIREBASE_PROJECT_ID) &&
    isConfiguredValue(env.FIREBASE_CLIENT_EMAIL) &&
    isConfiguredValue(env.FIREBASE_PRIVATE_KEY)
  );
}

function getFirebaseApp(): App | null {
  if (!isFirebaseConfigured()) {
    return null;
  }

  try {
    if (getApps().length > 0) {
      return getApp();
    }

    const normalizedPrivateKey = env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n');
    return initializeApp({
      credential: cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: normalizedPrivateKey
      })
    });
  } catch (error) {
    logger.error('Failed to initialize Firebase Admin SDK.', {
      error: error instanceof Error ? error.message : String(error)
    });
    return null;
  }
}

export function getFirebaseMessaging(): Messaging | null {
  const app = getFirebaseApp();
  if (!app) return null;
  return getMessaging(app);
}

export async function sendPushNotificationToUser(
  userId: string,
  payload: { title: string; body: string; data?: Record<string, string> },
  messagingOverride?: Pick<Messaging, 'sendEachForMulticast'>
): Promise<PushDeliveryResult> {
  if (!isFirebaseConfigured()) {
    return {
      delivered: false,
      sentCount: 0,
      failedCount: 0,
      removedInvalidTokens: 0,
      reason: 'FIREBASE_NOT_CONFIGURED'
    };
  }

  const messaging = messagingOverride ?? getFirebaseMessaging();
  if (!messaging) {
    return {
      delivered: false,
      sentCount: 0,
      failedCount: 0,
      removedInvalidTokens: 0,
      reason: 'INIT_ERROR'
    };
  }

  const devices = await deviceTokenRepository.findByUserId(userId);
  if (devices.length === 0) {
    return {
      delivered: false,
      sentCount: 0,
      failedCount: 0,
      removedInvalidTokens: 0,
      reason: 'NO_REGISTERED_TOKENS'
    };
  }

  const tokens = devices.map((d) => d.token);

  try {
    const batch = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: payload.title,
        body: payload.body
      },
      data: payload.data
    });

    const invalidTokens: string[] = [];
    batch.responses.forEach((resp, idx) => {
      if (!resp.success && resp.error?.code && INVALID_TOKEN_CODES.has(resp.error.code)) {
        invalidTokens.push(tokens[idx]);
      }
    });

    const removedInvalidTokens = await deviceTokenRepository.removeInvalidTokens(invalidTokens);
    if (removedInvalidTokens > 0) {
      logger.info('Removed expired or invalid FCM device tokens.', {
        userId,
        removedInvalidTokens
      });
    }

    return {
      delivered: batch.successCount > 0,
      sentCount: batch.successCount,
      failedCount: batch.failureCount,
      removedInvalidTokens,
      reason: batch.successCount === 0 ? 'ALL_DELIVERIES_FAILED' : undefined
    };
  } catch (error) {
    logger.error('Failed to send Firebase push notification.', {
      userId,
      error: error instanceof Error ? error.message : String(error)
    });
    return {
      delivered: false,
      sentCount: 0,
      failedCount: tokens.length,
      removedInvalidTokens: 0,
      reason: 'ALL_DELIVERIES_FAILED'
    };
  }
}

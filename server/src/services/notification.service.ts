import { isFirebaseConfigured, sendPushNotificationToUser } from '../integrations/firebaseAdmin.js';
import type { DevicePlatform } from '../models/DeviceToken.model.js';
import type { NotificationType } from '../models/Notification.model.js';
import { deviceTokenRepository } from '../repositories/deviceToken.repository.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { AppError } from '../utils/appError.js';
import { assertValidObjectId } from '../utils/assertObjectId.js';

export const notificationService = {
  async listForUser(
    userId: string,
    query: { page: number; limit: number; unreadOnly?: boolean }
  ) {
    return notificationRepository.listForUser(
      userId,
      query.page,
      query.limit,
      Boolean(query.unreadOnly)
    );
  },

  async createAndDispatch(input: {
    recipientUserId: string;
    type: NotificationType;
    title: string;
    message: string;
    relatedReportOrMatchId?: string;
  }) {
    const notification = await notificationRepository.create(input);
    const pushResult = await sendPushNotificationToUser(input.recipientUserId, {
      title: input.title,
      body: input.message,
      data: {
        type: input.type,
        notificationId: notification._id.toString(),
        ...(input.relatedReportOrMatchId
          ? { relatedId: input.relatedReportOrMatchId }
          : {})
      }
    });

    return { notification, pushResult };
  },

  async markAsRead(notificationId: string, userId: string) {
    assertValidObjectId(notificationId, 'notification');

    const existing = await notificationRepository.findById(notificationId);
    if (!existing) {
      throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
    }

    if (existing.recipientUserId.toString() !== userId) {
      throw new AppError(
        'You are not authorized to modify this notification.',
        403,
        'FORBIDDEN'
      );
    }

    const updated = await notificationRepository.markAsRead(notificationId, userId);
    return updated ?? existing;
  },

  async markAllAsRead(userId: string) {
    const modifiedCount = await notificationRepository.markAllAsRead(userId);
    return { modifiedCount };
  },

  async registerDeviceToken(
    userId: string,
    token: string,
    platform: DevicePlatform = 'web',
    userAgent?: string
  ) {
    const saved = await deviceTokenRepository.upsertToken(userId, token, platform, userAgent);
    return {
      registered: true,
      firebaseConfigured: isFirebaseConfigured(),
      deviceTokenId: saved._id.toString(),
      platform: saved.platform
    };
  },

  async removeDeviceToken(userId: string, token: string) {
    const removed = await deviceTokenRepository.removeToken(userId, token);
    return { removed };
  },

  async getPushStatus(userId: string) {
    const tokens = await deviceTokenRepository.findByUserId(userId);
    return {
      firebaseConfigured: isFirebaseConfigured(),
      registeredDeviceCount: tokens.length
    };
  }
};

import { NotificationModel, type INotification, type NotificationType } from '../models/Notification.model.js';
import type { PaginatedResult } from './lostItem.repository.js';

export interface CreateNotificationData {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedReportOrMatchId?: string;
}

export const notificationRepository = {
  async findDuplicate(
    recipientUserId: string,
    type: NotificationType,
    relatedReportOrMatchId?: string
  ): Promise<INotification | null> {
    if (!relatedReportOrMatchId) return null;
    return NotificationModel.findOne({
      recipientUserId,
      type,
      relatedReportOrMatchId
    }).exec();
  },

  async create(data: CreateNotificationData): Promise<INotification> {
    const doc = new NotificationModel(data);
    return doc.save();
  },

  async findById(id: string): Promise<INotification | null> {
    return NotificationModel.findById(id).exec();
  },

  async listForUser(
    recipientUserId: string,
    page: number,
    limit: number,
    unreadOnly = false
  ): Promise<PaginatedResult<INotification> & { unreadCount: number }> {
    const filter: Record<string, unknown> = { recipientUserId };
    if (unreadOnly) filter.isRead = false;
    const skip = (page - 1) * limit;

    const [items, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
      NotificationModel.countDocuments(filter).exec(),
      NotificationModel.countDocuments({ recipientUserId, isRead: false }).exec()
    ]);

    return {
      items: items as unknown as INotification[],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      unreadCount
    };
  },

  async markAsRead(id: string, recipientUserId: string): Promise<INotification | null> {
    return NotificationModel.findOneAndUpdate(
      { _id: id, recipientUserId },
      { $set: { isRead: true } },
      { new: true }
    ).exec();
  },

  async markAllAsRead(recipientUserId: string): Promise<number> {
    const res = await NotificationModel.updateMany(
      { recipientUserId, isRead: false },
      { $set: { isRead: true } }
    ).exec();
    return res.modifiedCount;
  }
};

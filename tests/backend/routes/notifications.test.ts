import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { signAuthToken } from '../../../server/src/auth/jwt.js';
import * as dbConfig from '../../../server/src/config/database.js';
import { notificationRepository } from '../../../server/src/repositories/notification.repository.js';

interface MockNotification {
  _id: mongoose.Types.ObjectId;
  recipientUserId: mongoose.Types.ObjectId;
  type: 'potential_match' | 'verification_update' | 'recovery_update' | 'system';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

describe('Notifications API (/api/v1/notifications)', () => {
  const app = createApp();
  const store = new Map<string, MockNotification>();
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const tokenA = signAuthToken({ sub: userA.toString(), email: 'a@example.com', role: 'user' });
  const tokenB = signAuthToken({ sub: userB.toString(), email: 'b@example.com', role: 'user' });

  let notifIdA: string;

  beforeEach(() => {
    store.clear();
    vi.restoreAllMocks();
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);

    const idA = new mongoose.Types.ObjectId();
    notifIdA = idA.toString();
    store.set(notifIdA, {
      _id: idA,
      recipientUserId: userA,
      type: 'potential_match',
      title: 'Potential Match Alert',
      message: 'A new candidate report shares traits with your lost item.',
      isRead: false,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    vi.spyOn(notificationRepository, 'listForUser').mockImplementation(
      async (recipientUserId, page, limit, unreadOnly) => {
        let items = Array.from(store.values()).filter(
          (n) => n.recipientUserId.toString() === recipientUserId
        );
        const unreadCount = items.filter((n) => !n.isRead).length;
        if (unreadOnly) items = items.filter((n) => !n.isRead);
        return {
          items: items as never,
          total: items.length,
          page,
          limit,
          totalPages: 1,
          unreadCount
        };
      }
    );

    vi.spyOn(notificationRepository, 'findById').mockImplementation(async (id) => {
      return (store.get(id) ?? null) as never;
    });

    vi.spyOn(notificationRepository, 'markAsRead').mockImplementation(async (id, userId) => {
      const n = store.get(id);
      if (!n || n.recipientUserId.toString() !== userId) return null;
      n.isRead = true;
      return n as never;
    });
  });

  it('retrieves own notifications and marks a notification as read', async () => {
    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.unreadCount).toBe(1);

    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notifIdA}/read`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body.data.notification.isRead).toBe(true);
  });

  it("prevents another user from modifying someone else's notification", async () => {
    const res = await request(app)
      .patch(`/api/v1/notifications/${notifIdA}/read`)
      .set('Authorization', `Bearer ${tokenB}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

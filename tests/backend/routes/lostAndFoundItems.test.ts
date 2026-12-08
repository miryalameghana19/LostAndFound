import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { signAuthToken } from '../../../server/src/auth/jwt.js';
import * as dbConfig from '../../../server/src/config/database.js';
import { LOCAL_UPLOADS_DIR } from '../../../server/src/integrations/storageProvider.js';
import { foundItemRepository } from '../../../server/src/repositories/foundItem.repository.js';
import { lostItemRepository } from '../../../server/src/repositories/lostItem.repository.js';

// Minimal valid 1x1 PNG buffer (magic header + IHDR + IDAT + IEND)
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

interface MockReportDoc {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  itemName: string;
  category: string;
  description: string;
  dateLost?: Date;
  dateFound?: Date;
  location: string;
  imageUrl?: string;
  imageMetadata?: { storageKey: string };
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  privateOwnershipClues?: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

describe('Lost & Found Items CRUD, Optional Image & Ownership Authorization', () => {
  const app = createApp();
  const lostStore = new Map<string, MockReportDoc>();
  const foundStore = new Map<string, MockReportDoc>();
  const createdUploadKeys: string[] = [];

  const ownerId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const ownerToken = signAuthToken({ sub: ownerId, email: 'owner@example.com', role: 'user' });
  const otherToken = signAuthToken({ sub: otherUserId, email: 'other@example.com', role: 'user' });

  beforeEach(() => {
    lostStore.clear();
    foundStore.clear();
    vi.restoreAllMocks();
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);

    vi.spyOn(lostItemRepository, 'create').mockImplementation(async (data) => {
      const id = new mongoose.Types.ObjectId();
      const doc: MockReportDoc = {
        _id: id,
        userId: new mongoose.Types.ObjectId(data.userId),
        itemName: data.itemName,
        category: data.category,
        description: data.description,
        dateLost: data.dateLost,
        location: data.location,
        imageUrl: data.imageUrl,
        imageMetadata: data.imageMetadata as never,
        distinctiveCharacteristics: data.distinctiveCharacteristics,
        additionalInfo: data.additionalInfo,
        privateOwnershipClues: data.privateOwnershipClues,
        status: 'open',
        createdAt: new Date(),
        updatedAt: new Date()
      };
      if (data.imageMetadata?.storageKey) {
        createdUploadKeys.push(data.imageMetadata.storageKey);
      }
      lostStore.set(id.toString(), doc);
      return doc as never;
    });

    vi.spyOn(lostItemRepository, 'findById').mockImplementation(async (id) => {
      return (lostStore.get(id) ?? null) as never;
    });

    vi.spyOn(lostItemRepository, 'list').mockImplementation(async (query) => {
      let items = Array.from(lostStore.values());
      if (query.userId) items = items.filter((i) => i.userId.toString() === query.userId);
      if (query.category) items = items.filter((i) => i.category === query.category);
      return { items: items as never, total: items.length, page: 1, limit: 12, totalPages: 1 };
    });

    vi.spyOn(lostItemRepository, 'updateById').mockImplementation(async (id, updates) => {
      const existing = lostStore.get(id);
      if (!existing) return null;
      const merged = { ...existing, ...updates, updatedAt: new Date() } as MockReportDoc;
      lostStore.set(id, merged);
      return merged as never;
    });

    vi.spyOn(lostItemRepository, 'deleteById').mockImplementation(async (id) => {
      const existing = lostStore.get(id) ?? null;
      lostStore.delete(id);
      return existing as never;
    });

    vi.spyOn(foundItemRepository, 'create').mockImplementation(async (data) => {
      const id = new mongoose.Types.ObjectId();
      const doc: MockReportDoc = {
        _id: id,
        userId: new mongoose.Types.ObjectId(data.userId),
        itemName: data.itemName,
        category: data.category,
        description: data.description,
        dateFound: data.dateFound,
        location: data.location,
        imageUrl: data.imageUrl,
        imageMetadata: data.imageMetadata as never,
        distinctiveCharacteristics: data.distinctiveCharacteristics,
        additionalInfo: data.additionalInfo,
        status: 'open',
        createdAt: new Date(),
        updatedAt: new Date()
      };
      if (data.imageMetadata?.storageKey) {
        createdUploadKeys.push(data.imageMetadata.storageKey);
      }
      foundStore.set(id.toString(), doc);
      return doc as never;
    });

    vi.spyOn(foundItemRepository, 'findById').mockImplementation(async (id) => {
      return (foundStore.get(id) ?? null) as never;
    });

    vi.spyOn(foundItemRepository, 'list').mockImplementation(async () => {
      const items = Array.from(foundStore.values());
      return { items: items as never, total: items.length, page: 1, limit: 12, totalPages: 1 };
    });

    vi.spyOn(foundItemRepository, 'updateById').mockImplementation(async (id, updates) => {
      const existing = foundStore.get(id);
      if (!existing) return null;
      const merged = { ...existing, ...updates, updatedAt: new Date() } as MockReportDoc;
      foundStore.set(id, merged);
      return merged as never;
    });

    vi.spyOn(foundItemRepository, 'deleteById').mockImplementation(async (id) => {
      const existing = foundStore.get(id) ?? null;
      foundStore.delete(id);
      return existing as never;
    });
  });

  afterAll(async () => {
    for (const key of createdUploadKeys) {
      await fs.unlink(path.join(LOCAL_UPLOADS_DIR, path.basename(key))).catch(() => undefined);
    }
  });

  it('creates a lost item WITHOUT an image and enforces validation on missing fields', async () => {
    const badRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ itemName: 'X' });
    expect(badRes.status).toBe(400);

    const res = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        itemName: 'Sony WH-1000XM5',
        category: 'Electronics',
        description: 'Lost matte black wireless headphones at Central Library.',
        dateLost: '2026-12-06',
        location: 'Central Library',
        distinctiveCharacteristics: ['Cyan inner sticker'],
        privateOwnershipClues: 'A small crescent engraving on the inner clasp'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.item.itemName).toBe('Sony WH-1000XM5');
    expect(res.body.data.item.hasPrivateClues).toBe(true);
    expect(res.body.data.item.privateOwnershipClues).toBeUndefined();
    expect(res.body.data.item.imageUrl).toBeUndefined();

    const stored = await lostItemRepository.findById(res.body.data.item._id);
    expect(stored?.privateOwnershipClues).toBe('A small crescent engraving on the inner clasp');

    const publicView = await request(app)
      .get(`/api/v1/lost-items/${res.body.data.item._id}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.item.privateOwnershipClues).toBeUndefined();
    expect(publicView.body.data.item.hasPrivateClues).toBe(true);
  });

  it('creates a lost item WITH a valid PNG image and rejects spoofed image bytes', async () => {
    const spoofRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('itemName', 'Spoofed Image Item')
      .field('category', 'Electronics')
      .field('description', 'Testing spoofed MIME type upload rejection.')
      .field('dateLost', '2026-12-06')
      .field('location', 'Library')
      .attach('image', Buffer.from('not-actually-a-png-file-contents'), {
        filename: 'fake.png',
        contentType: 'image/png'
      });

    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.error.code).toBe('INVALID_IMAGE_SIGNATURE');

    const okRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('itemName', 'Silver Watch')
      .field('category', 'Jewelry & Watches')
      .field('description', 'Brushed steel wristwatch lost near gym locker.')
      .field('dateLost', '2026-12-06')
      .field('location', 'Campus Gym')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'watch.png',
        contentType: 'image/png'
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.item.imageUrl).toMatch(/^\/uploads\/.+\.png$/);
  });

  it('allows owner to retrieve, update, and delete own lost report while blocking other users', async () => {
    const created = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        itemName: 'Leather Wallet',
        category: 'Wallet & Keys',
        description: 'Tan bifold leather wallet lost near Gate B.',
        dateLost: '2026-12-06',
        location: 'Metro Gate B',
        privateOwnershipClues: 'Tiny star stamped beneath the card sleeve'
      });

    const itemId = created.body.data.item._id;

    // Unauthenticated callers cannot read reports
    const unauthList = await request(app).get('/api/v1/lost-items');
    expect(unauthList.status).toBe(401);

    const listRes = await request(app)
      .get('/api/v1/lost-items')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].privateOwnershipClues).toBeUndefined();

    const otherList = await request(app)
      .get('/api/v1/lost-items')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.items[0].privateOwnershipClues).toBeUndefined();

    const singleRes = await request(app)
      .get(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(singleRes.status).toBe(200);

    // Other user cannot see private additionalInfo
    const otherSingleRes = await request(app)
      .get(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherSingleRes.status).toBe(200);
    expect(otherSingleRes.body.data.item.additionalInfo).toBeUndefined();
    expect(otherSingleRes.body.data.item.privateOwnershipClues).toBeUndefined();

    // Other user cannot edit or delete
    const forbidPatch = await request(app)
      .patch(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ location: 'Hacked Location' });
    expect(forbidPatch.status).toBe(403);

    const forbidPrivateCluePatch = await request(app)
      .patch(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ privateOwnershipClues: 'Attempted unauthorized clue change' });
    expect(forbidPrivateCluePatch.status).toBe(403);

    const forbidDelete = await request(app)
      .delete(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidDelete.status).toBe(403);

    // Owner can edit and delete
    const okPatch = await request(app)
      .patch(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        location: 'Metro Gate B Concourse',
        privateOwnershipClues: 'Updated hidden star and two tiny dots under the sleeve'
      });
    expect(okPatch.status).toBe(200);
    expect(okPatch.body.data.item.location).toBe('Metro Gate B Concourse');
    expect(okPatch.body.data.item.privateOwnershipClues).toBeUndefined();
    expect(
      (await lostItemRepository.findById(itemId))?.privateOwnershipClues
    ).toBe('Updated hidden star and two tiny dots under the sleeve');

    const okDelete = await request(app)
      .delete(`/api/v1/lost-items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(okDelete.status).toBe(200);
  });

  it('supports found item CRUD with and without image and enforces ownership checks', async () => {
    const noImgRes = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        itemName: 'Blue Backpack',
        category: 'Bags & Luggage',
        description: 'Found canvas backpack left on engineering bench.',
        dateFound: '2026-12-06',
        location: 'Engineering Quad'
      });
    expect(noImgRes.status).toBe(201);

    const withImgRes = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('itemName', 'Found Wireless Earbuds')
      .field('category', 'Electronics')
      .field('description', 'White charging case found at transit station.')
      .field('dateFound', '2026-12-06')
      .field('location', 'Transit Station')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'earbuds.png',
        contentType: 'image/png'
      });
    expect(withImgRes.status).toBe(201);
    expect(withImgRes.body.data.item.imageUrl).toMatch(/^\/uploads\/.+\.png$/);

    const listRes = await request(app)
      .get('/api/v1/found-items')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(2);

    const id = noImgRes.body.data.item._id;
    const forbidUpdate = await request(app)
      .patch(`/api/v1/found-items/${id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ location: 'Unauthorized' });
    expect(forbidUpdate.status).toBe(403);

    const okUpdate = await request(app)
      .patch(`/api/v1/found-items/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ location: 'Engineering Security Desk' });
    expect(okUpdate.status).toBe(200);

    const okDelete = await request(app)
      .delete(`/api/v1/found-items/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(okDelete.status).toBe(200);
  });
});

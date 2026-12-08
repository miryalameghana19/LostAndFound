import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { signAuthToken } from '../../../server/src/auth/jwt.js';
import * as dbConfig from '../../../server/src/config/database.js';
import { env } from '../../../server/src/config/env.js';
import * as firebaseAdmin from '../../../server/src/integrations/firebaseAdmin.js';
import * as googleMaps from '../../../server/src/integrations/googleMaps.js';
import { getStorageProvider } from '../../../server/src/integrations/storageProvider.js';
import { deviceTokenRepository } from '../../../server/src/repositories/deviceToken.repository.js';
import { foundItemRepository } from '../../../server/src/repositories/foundItem.repository.js';
import { lostItemRepository } from '../../../server/src/repositories/lostItem.repository.js';

describe('Google Maps, Firebase FCM & Cloud Readiness Integration', () => {
  const app = createApp();
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const tokenA = signAuthToken({ sub: userA.toString(), email: 'a@example.com', role: 'user' });

  beforeEach(() => {
    vi.restoreAllMocks();
    googleMaps.clearGeocodeCache();
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);
  });

  afterEach(() => {
    env.GOOGLE_MAPS_SERVER_API_KEY = '';
    env.FIREBASE_PROJECT_ID = '';
    env.FIREBASE_CLIENT_EMAIL = '';
    env.FIREBASE_PRIVATE_KEY = '';
  });

  it('computes accurate Haversine distance, proximity score, and privacy-fuzzed coordinates', () => {
    const a = { lat: 40.7128, lng: -74.006 };
    const b = { lat: 40.7218, lng: -74.006 };
    const km = googleMaps.calculateDistanceKm(a, b);

    expect(km).toBeGreaterThan(0.9);
    expect(km).toBeLessThan(1.1);
    expect(googleMaps.computeProximityScore(km)).toBe(88);

    const fuzzed = googleMaps.fuzzCoordinatesForPrivacy(a, 'item-123');
    expect(Math.abs(fuzzed.lat - a.lat)).toBeLessThan(0.01);
    expect(googleMaps.toApproximateLocationLabel('221B Baker Street, Marylebone, London')).toBe(
      'Marylebone, London'
    );
  });

  it('handles missing Maps API key gracefully and caches successful geocode lookups', async () => {
    env.GOOGLE_MAPS_SERVER_API_KEY = '';
    const unconfiguredRes = await request(app)
      .get('/api/v1/locations/geocode?address=Central%20Library')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(unconfiguredRes.status).toBe(503);
    expect(unconfiguredRes.body.error.code).toBe('MAPS_NOT_CONFIGURED');

    // Mock Maps API key and fetch response
    env.GOOGLE_MAPS_SERVER_API_KEY = 'valid-test-maps-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'OK',
          results: [
            {
              formatted_address: '476 5th Ave, New York, NY 10018',
              geometry: { location: { lat: 40.75318, lng: -73.98225 } }
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const first = await request(app)
      .get('/api/v1/locations/geocode?address=NY%20Public%20Library')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(first.status).toBe(200);
    expect(first.body.data.cached).toBe(false);
    expect(first.body.data.coordinates.lat).toBeCloseTo(40.75318, 4);

    // Second identical query uses cache without calling fetch again
    const second = await request(app)
      .get('/api/v1/locations/geocode?address=ny%20public%20library')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(second.status).toBe(200);
    expect(second.body.data.cached).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('masks exact address and coordinates of other users on /api/v1/locations/nearby-items', async () => {
    vi.spyOn(lostItemRepository, 'list').mockResolvedValue({
      items: [
        {
          _id: new mongoose.Types.ObjectId(),
          userId: userB,
          itemName: 'Blue Backpack',
          category: 'Bags & Luggage',
          location: '742 Evergreen Terrace, Midtown, Springfield',
          coordinates: { type: 'Point', coordinates: [-73.985, 40.748] },
          dateLost: new Date()
        } as never
      ],
      total: 1,
      page: 1,
      limit: 40,
      totalPages: 1
    });
    vi.spyOn(foundItemRepository, 'list').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 40,
      totalPages: 1
    });

    const res = await request(app)
      .get('/api/v1/locations/nearby-items')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].approximateLocation).toBe('Midtown, Springfield');
    expect(res.body.data.items[0].approximateLocation).not.toContain('742 Evergreen Terrace');
    expect(res.body.data.items[0].isOwnReport).toBe(false);
  });

  it('protects notification token registration, validates input, and removes tokens cleanly', async () => {
    const unauth = await request(app)
      .post('/api/v1/notifications/tokens')
      .send({ token: 'valid-fcm-device-token-123456' });
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .post('/api/v1/notifications/tokens')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ token: 'short' });
    expect(invalid.status).toBe(400);

    const upsertSpy = vi.spyOn(deviceTokenRepository, 'upsertToken').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      platform: 'web'
    } as never);

    const ok = await request(app)
      .post('/api/v1/notifications/tokens')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ token: 'valid-fcm-device-token-1234567890', platform: 'web' });

    expect(ok.status).toBe(200);
    expect(ok.body.data.registered).toBe(true);
    expect(upsertSpy).toHaveBeenCalledTimes(1);

    const removeSpy = vi.spyOn(deviceTokenRepository, 'removeToken').mockResolvedValue(true);
    const del = await request(app)
      .delete('/api/v1/notifications/tokens')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ token: 'valid-fcm-device-token-1234567890' });

    expect(del.status).toBe(200);
    expect(del.body.data.removed).toBe(true);
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('does not pretend push delivery succeeded when Firebase is unconfigured and cleans invalid tokens when configured', async () => {
    env.FIREBASE_PROJECT_ID = '';
    const unconfigured = await firebaseAdmin.sendPushNotificationToUser(userA.toString(), {
      title: 'Match Alert',
      body: 'Potential match found'
    });
    expect(unconfigured).toEqual({
      delivered: false,
      sentCount: 0,
      failedCount: 0,
      removedInvalidTokens: 0,
      reason: 'FIREBASE_NOT_CONFIGURED'
    });

    // Simulate configured Firebase with 1 valid token and 1 expired token
    env.FIREBASE_PROJECT_ID = 'demo-project';
    env.FIREBASE_CLIENT_EMAIL = 'firebase@demo-project.iam.gserviceaccount.com';
    env.FIREBASE_PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----';

    vi.spyOn(deviceTokenRepository, 'findByUserId').mockResolvedValue([
      { token: 'good-token-1234567890' } as never,
      { token: 'expired-token-1234567890' } as never
    ]);
    const removeInvalidSpy = vi
      .spyOn(deviceTokenRepository, 'removeInvalidTokens')
      .mockResolvedValue(1);

    const mockMessaging = {
      sendEachForMulticast: vi.fn().mockResolvedValue({
        successCount: 1,
        failureCount: 1,
        responses: [
          { success: true },
          { success: false, error: { code: 'messaging/registration-token-not-registered' } }
        ]
      })
    };

    const result = await firebaseAdmin.sendPushNotificationToUser(
      userA.toString(),
      {
        title: 'Match Alert',
        body: 'Potential match found'
      },
      mockMessaging as never
    );

    expect(result.delivered).toBe(true);
    expect(result.sentCount).toBe(1);
    expect(result.removedInvalidTokens).toBe(1);
    expect(removeInvalidSpy).toHaveBeenCalledWith(['expired-token-1234567890']);
  });

  it('reports Google integration readiness accurately on GET /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.dependencies.mapsConfigured).toBe(false);
    expect(res.body.data.dependencies.firebaseConfigured).toBe(false);
    expect(res.body.data.dependencies.storagePersistent).toBe(false);
    expect(res.body.data.features.googleMapsPlatform).toBe(true);
  });

  it('selects persistent GCS storage and refuses local storage in production', () => {
    const previousProvider = env.STORAGE_PROVIDER;
    const previousBucket = env.GCS_BUCKET_NAME;
    const previousEnvironment = env.NODE_ENV;
    try {
      env.STORAGE_PROVIDER = 'gcs';
      env.GCS_BUCKET_NAME = 'lostfound-test-bucket';
      expect(getStorageProvider()).toMatchObject({ name: 'gcs', isPersistent: true });

      env.STORAGE_PROVIDER = 'local';
      env.NODE_ENV = 'production';
      expect(() => getStorageProvider()).toThrow(/Local image storage is ephemeral/i);
    } finally {
      env.STORAGE_PROVIDER = previousProvider;
      env.GCS_BUCKET_NAME = previousBucket;
      env.NODE_ENV = previousEnvironment;
    }
  });
});

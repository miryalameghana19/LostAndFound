import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import * as dbConfig from '../../../server/src/config/database.js';

describe('MongoDB Connection & Database Availability Guards', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates MONGODB_URI format and rejects empty or placeholder URIs', () => {
    expect(dbConfig.validateMongoUri('')).toEqual({
      valid: false,
      reason: 'MONGODB_URI is empty or not configured.'
    });
    expect(dbConfig.validateMongoUri('http://localhost:27017')).toEqual({
      valid: false,
      reason: 'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".'
    });
    expect(
      dbConfig.validateMongoUri('mongodb+srv://<username>:<password>@<cluster>.mongodb.net/app')
    ).toEqual({
      valid: false,
      reason:
        'MONGODB_URI still contains placeholder tokens (<username>, <password>, or <cluster>).'
    });
    expect(
      dbConfig.validateMongoUri('mongodb+srv://appuser:secret@cluster0.abcd.mongodb.net/lostfound')
    ).toEqual({ valid: true });

    expect(
      dbConfig.resolveTargetDatabaseName('mongodb+srv://appuser:secret@creatorshub.mdedjcy.mongodb.net/')
    ).toBe('lostfound_detective');
    expect(
      dbConfig.resolveTargetDatabaseName('mongodb+srv://appuser:secret@creatorshub.mdedjcy.mongodb.net/custom_db')
    ).toBe('custom_db');
  });

  it('handles successful connection, connection failure, and disconnection cleanly', async () => {
    const connectSpy = vi.spyOn(mongoose, 'connect').mockResolvedValueOnce(mongoose);
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const ok = await dbConfig.connectDatabase('mongodb://127.0.0.1:27017/lostfound_test');
    expect(ok).toBe(true);
    expect(dbConfig.getDatabaseStatus()).toBe('connected');
    expect(dbConfig.isDatabaseConnected()).toBe(true);

    // Disconnection handling
    const disconnectSpy = vi.spyOn(mongoose, 'disconnect').mockResolvedValueOnce(undefined);
    await dbConfig.disconnectDatabase();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);

    // Connection failure
    vi.restoreAllMocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    vi.spyOn(mongoose, 'connect').mockRejectedValueOnce(new Error('Atlas IP allowlist rejected'));

    const failed = await dbConfig.connectDatabase('mongodb+srv://user:pass@cluster.mongodb.net/db');
    expect(failed).toBe(false);
    expect(dbConfig.getDatabaseStatus()).toBe('disconnected');
    expect(connectSpy).toBeDefined();
  });

  it('returns 503 DATABASE_UNAVAILABLE immediately when database is disconnected', async () => {
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(false);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'user@example.com',
      password: 'Password123'
    });
    expect(loginRes.status).toBe(503);
    expect(loginRes.body.error.code).toBe('DATABASE_UNAVAILABLE');

    const itemsRes = await request(app).get('/api/v1/lost-items');
    expect(itemsRes.status).toBe(503);
    expect(itemsRes.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('reports actual database state on GET /api/v1/health', async () => {
    vi.spyOn(dbConfig, 'getDatabaseStatus').mockReturnValue('connected');
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);

    const connectedRes = await request(app).get('/api/v1/health');
    expect(connectedRes.status).toBe(200);
    expect(connectedRes.body.data.dependencies.database).toBe('connected');
    expect(connectedRes.body.data.dependencies.databaseConnected).toBe(true);

    vi.spyOn(dbConfig, 'getDatabaseStatus').mockReturnValue('disconnected');
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(false);

    const disconnectedRes = await request(app).get('/api/v1/health');
    expect(disconnectedRes.status).toBe(200);
    expect(disconnectedRes.body.data.dependencies.database).toBe('disconnected');
    expect(disconnectedRes.body.data.dependencies.databaseConnected).toBe(false);
  });
});

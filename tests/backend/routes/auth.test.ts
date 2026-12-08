import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { authRateLimiter } from '../../../server/src/api/middlewares/rateLimit.middleware.js';
import * as dbConfig from '../../../server/src/config/database.js';
import { userRepository } from '../../../server/src/repositories/user.repository.js';

interface StoredUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

describe('Backend Auth API (/api/v1/auth)', () => {
  const app = createApp();
  const users = new Map<string, StoredUser>();

  beforeEach(() => {
    users.clear();
    vi.restoreAllMocks();
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);

    vi.spyOn(userRepository, 'findByEmail').mockImplementation(async (email) => {
      const found = users.get(email.toLowerCase().trim()) ?? null;
      return found as never;
    });

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => {
      for (const u of users.values()) {
        if (u._id.toString() === id) return u as never;
      }
      return null;
    });

    vi.spyOn(userRepository, 'create').mockImplementation(async (data) => {
      const now = new Date();
      const created: StoredUser = {
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        email: data.email.toLowerCase().trim(),
        passwordHash: data.passwordHash,
        role: data.role ?? 'user',
        createdAt: now,
        updatedAt: now
      };
      users.set(created.email, created);
      return created as never;
    });
  });

  it('registers a new user without issuing an auto-login token or exposing passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Sherlock Holmes',
      email: 'sherlock@example.com',
      password: 'Detective221B'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeUndefined();
    expect(res.body.data.message).toMatch(/please sign in/i);
    expect(res.body.data.user.email).toBe('sherlock@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects invalid email and missing required fields on registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email'
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents duplicate email registration with 409', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'Password123'
    });

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Second User',
      email: 'dup@example.com',
      password: 'Password123'
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('logs in with valid credentials and rejects incorrect password or nonexistent user', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Watson',
      email: 'watson@example.com',
      password: 'Password123'
    });

    const okRes = await request(app).post('/api/v1/auth/login').send({
      email: 'watson@example.com',
      password: 'Password123'
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.token).toBeTypeOf('string');

    const badPassRes = await request(app).post('/api/v1/auth/login').send({
      email: 'watson@example.com',
      password: 'WrongPassword123'
    });
    expect(badPassRes.status).toBe(401);
    expect(badPassRes.body.error.code).toBe('INVALID_CREDENTIALS');

    const missingUserRes = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123'
    });
    expect(missingUserRes.status).toBe(401);
    expect(missingUserRes.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 503 DATABASE_UNAVAILABLE during login when MongoDB is disconnected', async () => {
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(false);

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'watson@example.com',
      password: 'Password123'
    });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('blocks unauthorized access to /api/v1/auth/me, allows valid JWT after login, and supports logout', async () => {
    const unauthRes = await request(app).get('/api/v1/auth/me');
    expect(unauthRes.status).toBe(401);

    await request(app).post('/api/v1/auth/register').send({
      name: 'Protected Tester',
      email: 'me@example.com',
      password: 'Password123'
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'me@example.com',
      password: 'Password123'
    });
    expect(loginRes.status).toBe(200);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('me@example.com');

    const logoutRes = await request(app).post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it('attaches standard RateLimit headers on authentication routes', async () => {
    const limiterApp = express();
    limiterApp.use(authRateLimiter);
    limiterApp.post('/test', (_req, res) => res.status(200).json({ ok: true }));

    const res = await request(limiterApp).post('/test');
    expect(res.status).toBe(200);
    expect(res.headers['ratelimit-limit']).toBeDefined();
    expect(res.headers['ratelimit-remaining']).toBeDefined();
  });
});

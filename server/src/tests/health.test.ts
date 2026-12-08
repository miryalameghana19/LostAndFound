import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('API v1 Foundation', () => {
  const app = createApp();

  it('GET /api/v1/health returns operational service metadata', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('lostfound-detective-api');
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.dependencies).toHaveProperty('database');
    expect(res.body.data.dependencies.database).toBe('disconnected');
    expect(res.body.data.dependencies.databaseConnected).toBe(false);
    expect(res.body.data.dependencies).toHaveProperty('geminiConfigured');
    expect(res.body.data.dependencies).toHaveProperty('mapsConfigured');
    expect(res.body.data.features.aiMatching).toBe(res.body.data.dependencies.geminiConfigured);
    expect(res.body.data.features.visionAnalysis).toBe(res.body.data.dependencies.geminiConfigured);
    expect(res.body.data.features.agentOrchestration).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('mongodb');
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/non-existent');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { signAuthToken } from '../../../server/src/auth/jwt.js';
import * as dbConfig from '../../../server/src/config/database.js';
import * as geminiClient from '../../../server/src/ai/geminiClient.js';
import { orchestratorAgent } from '../../../server/src/ai/agents/orchestrator.agent.js';
import { foundItemRepository } from '../../../server/src/repositories/foundItem.repository.js';
import { lostItemRepository } from '../../../server/src/repositories/lostItem.repository.js';
import { matchRepository } from '../../../server/src/repositories/match.repository.js';
import { verificationRepository } from '../../../server/src/repositories/verification.repository.js';
import { notificationService } from '../../../server/src/services/notification.service.js';

describe('Ownership Re-verification, Report Editing & Match Refresh', () => {
  const app = createApp();
  const ownerId = new mongoose.Types.ObjectId();
  const finderId = new mongoose.Types.ObjectId();
  const intruderId = new mongoose.Types.ObjectId();

  const ownerToken = signAuthToken({ sub: ownerId.toString(), email: 'owner@example.com', role: 'user' });
  const intruderToken = signAuthToken({
    sub: intruderId.toString(),
    email: 'intruder@example.com',
    role: 'user'
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    geminiClient.setGeminiClientOverride(null);
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);
  });

  afterEach(() => {
    geminiClient.setGeminiClientOverride(null);
  });

  it('supports ownership re-verification retry, preserves attempt history, enforces retry limit & never exposes private clues', async () => {
    vi.spyOn(geminiClient, 'isGeminiConfigured').mockReturnValue(true);

    const verificationId = new mongoose.Types.ObjectId();
    const matchId = new mongoose.Types.ObjectId();

    const storedVerification: Record<string, unknown> = {
      _id: verificationId,
      matchId,
      claimantUserId: ownerId,
      questions: [
        { id: 'q1', prompt: 'What hidden sticker or mark is inside the case?' },
        { id: 'q2', prompt: 'What item was kept in the zipped pocket?' }
      ],
      submittedAnswers: [
        { questionId: 'q1', answer: 'Not sure maybe grey' }
      ],
      privateReferenceCues: ['Holographic owl sticker inside lid', 'Spare transit card'],
      verificationStatus: 'needs_more_info',
      attemptCount: 1,
      maxAttempts: 2,
      attemptHistory: [
        {
          attemptNumber: 1,
          submittedAnswers: [{ questionId: 'q1', answer: 'Not sure maybe grey' }],
          aiAssessment: {
            assessedAt: new Date(),
            alignmentSummary: 'Insufficient specific clue match.',
            matchedCuesCount: 0,
            totalQuestions: 2,
            recommendation: 'insufficient',
            note: 'Advisory only.'
          },
          statusAtTime: 'needs_more_info',
          submittedAt: new Date('2026-12-08T08:00:00Z')
        }
      ]
    };

    vi.spyOn(verificationRepository, 'findById').mockResolvedValue(storedVerification as never);
    vi.spyOn(matchRepository, 'findById').mockResolvedValue({
      _id: matchId,
      lostUserId: ownerId,
      foundUserId: finderId
    } as never);
    const notifySpy = vi.spyOn(notificationService, 'createAndDispatch').mockResolvedValue({
      notification: { _id: new mongoose.Types.ObjectId() } as never,
      pushResult: { attempted: false, delivered: false, reason: 'Firebase not configured' }
    });

    geminiClient.setGeminiClientOverride({
      async generateContent() {
        return {
          text: JSON.stringify({
            matchedCuesCount: 2,
            recommendation: 'strong_match',
            alignmentSummary: 'Updated answers align closely with hidden holographic sticker and transit card.'
          })
        };
      }
    });

    vi.spyOn(verificationRepository, 'submitRetryAttempt').mockImplementation(async (_id, params) => {
      storedVerification.submittedAnswers = params.submittedAnswers;
      storedVerification.verificationStatus = params.verificationStatus;
      storedVerification.aiAssessment = params.aiAssessment;
      storedVerification.attemptCount = params.attemptNumber;
      if (params.privateReferenceCues) {
        storedVerification.privateReferenceCues = params.privateReferenceCues;
      }
      (storedVerification.attemptHistory as unknown[]).push({
        attemptNumber: params.attemptNumber,
        submittedAnswers: params.submittedAnswers,
        aiAssessment: params.aiAssessment,
        statusAtTime: params.verificationStatus,
        additionalCluesAdded: params.additionalCluesAdded,
        submittedAt: new Date()
      });
      return storedVerification as never;
    });

    // Unauthorized user blocked
    const forbidden = await request(app)
      .post(`/api/v1/verifications/${verificationId.toString()}/retry`)
      .set('Authorization', `Bearer ${intruderToken}`)
      .send({
        answers: [{ questionId: 'q1', answer: 'guess' }]
      });
    expect(forbidden.status).toBe(403);

    // Claimant retries verification with updated clues
    const retryRes = await request(app)
      .post(`/api/v1/verifications/${verificationId.toString()}/retry`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        answers: [
          { questionId: 'q1', answer: 'Holographic owl sticker inside the lid' },
          { questionId: 'q2', answer: 'Spare city transit card' }
        ],
        updatedClues: ['Serial ends in 94K']
      });

    expect(retryRes.status).toBe(200);
    // AI NEVER auto-approves ownership; remains 'submitted' for human review
    expect(retryRes.body.data.verification.verificationStatus).toBe('submitted');
    expect(retryRes.body.data.verification.attemptCount).toBe(2);
    expect(retryRes.body.data.verification.attemptHistory).toHaveLength(2);
    expect(retryRes.body.data.verification.privateReferenceCues).toBeUndefined();
    expect(notifySpy).toHaveBeenCalledTimes(1);

    // 3rd attempt blocked by maxAttempts = 2 retry limit
    const limitRes = await request(app)
      .post(`/api/v1/verifications/${verificationId.toString()}/retry`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        answers: [{ questionId: 'q1', answer: 'Another try' }]
      });
    expect(limitRes.status).toBe(429);
    expect(limitRes.body.error.code).toBe('VERIFICATION_RETRY_LIMIT_EXCEEDED');
  });

  it('edits published report, logs safe editHistory, invalidates outdated matches, notifies counterpart & protects private clues', async () => {
    const lostId = new mongoose.Types.ObjectId();
    const existingLost: Record<string, unknown> = {
      _id: lostId,
      userId: ownerId,
      itemName: 'Blue Backpack',
      category: 'Bags & Luggage',
      description: 'Navy daypack left near science building.',
      dateLost: new Date('2026-12-06T12:00:00Z'),
      location: 'Science Building',
      distinctiveCharacteristics: ['Silver pin'],
      additionalInfo: 'Secret locker code 4412 inside pouch',
      status: 'potential_match',
      aiAnalysis: { status: 'completed', source: 'text_only' },
      editHistory: [],
      toJSON() {
        return { ...this };
      }
    };

    vi.spyOn(lostItemRepository, 'findById').mockResolvedValue(existingLost as never);
    const invalidateSpy = vi
      .spyOn(matchRepository, 'invalidateMatchesForReportEdit')
      .mockResolvedValue();
    vi.spyOn(matchRepository, 'findActiveMatchesForReport').mockResolvedValue([
      {
        _id: new mongoose.Types.ObjectId(),
        lostUserId: ownerId,
        foundUserId: finderId,
        matchStatus: 'pending_review'
      } as never
    ]);
    const notifySpy = vi.spyOn(notificationService, 'createAndDispatch').mockResolvedValue({
      notification: { _id: new mongoose.Types.ObjectId() } as never,
      pushResult: { attempted: false, delivered: false, reason: 'Firebase not configured' }
    });
    vi.spyOn(lostItemRepository, 'updateById').mockImplementation(async (_id, updates, unset) => {
      Object.assign(existingLost, updates);
      for (const field of unset ?? []) {
        delete existingLost[field];
      }
      return existingLost as never;
    });
    const orchSpy = vi.spyOn(orchestratorAgent, 'runReportInvestigationWorkflow');

    // Non-owner cannot view private additionalInfo
    const publicView = await request(app)
      .get(`/api/v1/lost-items/${lostId.toString()}`)
      .set('Authorization', `Bearer ${intruderToken}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.item.additionalInfo).toBeUndefined();
    expect(publicView.body.data.item.hasPrivateClues).toBe(true);

    // Non-owner cannot edit report
    const forbiddenEdit = await request(app)
      .patch(`/api/v1/lost-items/${lostId.toString()}`)
      .set('Authorization', `Bearer ${intruderToken}`)
      .send({ description: 'Unauthorized tamper attempt' });
    expect(forbiddenEdit.status).toBe(403);

    // Owner edits description, location, coordinates & private clues
    const editRes = await request(app)
      .patch(`/api/v1/lost-items/${lostId.toString()}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        description: 'Navy Osprey 26L backpack with torn front pocket.',
        location: 'Engineering Library',
        coordinates: { lat: 37.7749, lng: -122.4194 },
        additionalInfo: 'Updated secret tag #992'
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.data.materialChange).toBe(true);
    expect(editRes.body.data.changedFields).toEqual(
      expect.arrayContaining(['description', 'location', 'coordinates', 'additionalInfo'])
    );
    expect(editRes.body.data.item.editHistory).toHaveLength(1);
    // Raw additionalInfo field name redacted to 'privateClues' in editHistory
    expect(editRes.body.data.item.editHistory[0].changedFields).toContain('privateClues');
    expect(editRes.body.data.item.editHistory[0].summary).not.toContain('992');
    // Stale AI analysis invalidated & pending matches cleared
    expect(editRes.body.data.item.aiAnalysis).toBeUndefined();
    expect(invalidateSpy).toHaveBeenCalledWith('lost', lostId.toString());
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserId: finderId.toString(),
        title: 'Matched Report Updated'
      })
    );
    // No duplicate orchestrator call when Mongoose readyState === 0
    expect(orchSpy).not.toHaveBeenCalled();
  });

  it('refreshes outdated AI matches cleanly via orchestrator when Found report is edited with live DB connection', async () => {
    const foundId = new mongoose.Types.ObjectId();
    const existingFound: Record<string, unknown> = {
      _id: foundId,
      userId: finderId,
      itemName: 'Silver Watch',
      category: 'Jewelry & Watches',
      description: 'Found wristwatch near hall.',
      dateFound: new Date('2026-12-06T12:00:00Z'),
      location: 'Main Hall',
      distinctiveCharacteristics: [],
      status: 'open',
      toJSON() {
        return { ...this };
      }
    };

    const finderToken = signAuthToken({ sub: finderId.toString(), email: 'finder@example.com', role: 'user' });
    vi.spyOn(foundItemRepository, 'findById').mockResolvedValue(existingFound as never);
    vi.spyOn(foundItemRepository, 'updateById').mockImplementation(async (_id, updates) => ({
      ...existingFound,
      ...updates,
      toJSON() {
        return this;
      }
    }) as never);
    vi.spyOn(matchRepository, 'findActiveMatchesForReport').mockResolvedValue([]);
    vi.spyOn(matchRepository, 'invalidateMatchesForReportEdit').mockResolvedValue();

    // Simulate connected readyState via mongoose descriptor spy
    const readySpy = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    const orchSpy = vi
      .spyOn(orchestratorAgent, 'runReportInvestigationWorkflow')
      .mockResolvedValue({
        workflow: { workflowId: 'wf_refresh_1' } as never,
        matchesCreatedCount: 1,
        matches: [],
        reusedRunningWorkflow: false
      });

    const res = await request(app)
      .patch(`/api/v1/found-items/${foundId.toString()}`)
      .set('Authorization', `Bearer ${finderToken}`)
      .send({ itemName: 'Omega Silver Watch', description: 'Brushed silver watch with cracked clasp.' });

    readySpy.mockRestore();
    expect(res.status).toBe(200);
    expect(orchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        reportType: 'found',
        reportId: foundId.toString(),
        forceRefresh: true
      })
    );
  });
});

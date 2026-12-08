import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../server/src/app.js';
import { signAuthToken } from '../../../server/src/auth/jwt.js';
import * as dbConfig from '../../../server/src/config/database.js';
import * as geminiClient from '../../../server/src/ai/geminiClient.js';
import { matchRepository } from '../../../server/src/repositories/match.repository.js';
import { lostItemRepository } from '../../../server/src/repositories/lostItem.repository.js';
import { recoveryRepository } from '../../../server/src/repositories/recovery.repository.js';
import { verificationRepository } from '../../../server/src/repositories/verification.repository.js';

describe('Verification & Recovery Workflow Security and Transitions', () => {
  const app = createApp();
  const claimantId = new mongoose.Types.ObjectId();
  const finderId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const matchId = new mongoose.Types.ObjectId();

  const claimantToken = signAuthToken({
    sub: claimantId.toString(),
    email: 'claimant@example.com',
    role: 'user'
  });
  const finderToken = signAuthToken({
    sub: finderId.toString(),
    email: 'finder@example.com',
    role: 'user'
  });
  const adminToken = signAuthToken({
    sub: adminId.toString(),
    email: 'admin@example.com',
    role: 'admin'
  });

  let mockMatch: {
    _id: mongoose.Types.ObjectId;
    lostItemId: mongoose.Types.ObjectId;
    lostUserId: mongoose.Types.ObjectId;
    foundUserId: mongoose.Types.ObjectId;
    matchScore: number;
    matchStatus: 'pending_review' | 'verification_started' | 'verified' | 'dismissed' | 'recovered';
  };

  let mockVerification: {
    _id: mongoose.Types.ObjectId;
    matchId: mongoose.Types.ObjectId;
    claimantUserId: mongoose.Types.ObjectId;
    questions: Array<{ id: string; prompt: string }>;
    submittedAnswers: Array<{ questionId: string; answer: string }>;
    privateReferenceCues: string[];
    aiAssessment?: { recommendation: string; alignmentSummary: string };
    attemptCount: number;
    maxAttempts: number;
    attemptHistory: Array<Record<string, unknown>>;
    verificationStatus: 'pending' | 'submitted' | 'needs_more_info' | 'approved' | 'rejected';
  } | null;

  let mockRecovery: {
    _id: mongoose.Types.ObjectId;
    matchId: mongoose.Types.ObjectId;
    lostItemOwnerId: mongoose.Types.ObjectId;
    foundItemReporterId: mongoose.Types.ObjectId;
    recoveryStatus:
      | 'pending'
      | 'verification'
      | 'approved'
      | 'handover_scheduled'
      | 'recovered'
      | 'cancelled';
    handoverLocation?: string;
    ownerConfirmed: boolean;
    finderConfirmed: boolean;
  } | null;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(dbConfig, 'isDatabaseConnected').mockReturnValue(true);
    vi.spyOn(geminiClient, 'isGeminiConfigured').mockReturnValue(false);

    mockMatch = {
      _id: matchId,
      lostItemId: new mongoose.Types.ObjectId(),
      lostUserId: claimantId,
      foundUserId: finderId,
      matchScore: 95,
      matchStatus: 'pending_review'
    };
    vi.spyOn(lostItemRepository, 'findById').mockResolvedValue({
      privateOwnershipClues: 'Secret engraving J.D. 1998; blue transit pass inside',
      additionalInfo: undefined
    } as never);
    mockVerification = null;
    mockRecovery = null;

    vi.spyOn(matchRepository, 'findById').mockImplementation(async (id) => {
      return id === matchId.toString() ? (mockMatch as never) : null;
    });
    vi.spyOn(matchRepository, 'updateStatus').mockImplementation(async (_id, status) => {
      mockMatch.matchStatus = status;
      return mockMatch as never;
    });

    vi.spyOn(verificationRepository, 'findByMatchAndClaimant').mockImplementation(async () => {
      return mockVerification as never;
    });
    vi.spyOn(verificationRepository, 'create').mockImplementation(async (data) => {
      mockVerification = {
        _id: new mongoose.Types.ObjectId(),
        matchId,
        claimantUserId: new mongoose.Types.ObjectId(data.claimantUserId),
        questions: data.questions,
        submittedAnswers: [],
        privateReferenceCues: data.privateReferenceCues ?? [],
        attemptCount: 0,
        maxAttempts: 3,
        attemptHistory: [],
        verificationStatus: 'pending'
      };
      return mockVerification as never;
    });
    vi.spyOn(verificationRepository, 'findById').mockImplementation(async (id) => {
      return mockVerification && mockVerification._id.toString() === id
        ? (mockVerification as never)
        : null;
    });
    vi.spyOn(verificationRepository, 'submitAnswers').mockImplementation(async (_id, answers) => {
      if (!mockVerification) return null;
      mockVerification.submittedAnswers = answers;
      mockVerification.verificationStatus = 'submitted';
      mockVerification.attemptCount = 1;
      mockVerification.attemptHistory = [{
        attemptNumber: 1,
        submittedAnswers: answers,
        statusAtTime: 'submitted',
        submittedAt: new Date()
      }];
      return mockVerification as never;
    });
    vi.spyOn(verificationRepository, 'updateAssessment').mockImplementation(
      async (_id, aiAssessment, nextStatus) => {
        if (!mockVerification) return null;
        mockVerification.aiAssessment = aiAssessment as never;
        if (nextStatus) mockVerification.verificationStatus = nextStatus;
        const latest = mockVerification.attemptHistory[mockVerification.attemptHistory.length - 1];
        latest.aiAssessment = aiAssessment;
        latest.statusAtTime = nextStatus ?? mockVerification.verificationStatus;
        return mockVerification as never;
      }
    );
    vi.spyOn(verificationRepository, 'updateStatus').mockImplementation(async (_id, status) => {
      if (!mockVerification) return null;
      mockVerification.verificationStatus = status;
      return mockVerification as never;
    });

    vi.spyOn(recoveryRepository, 'findByMatchId').mockImplementation(async () => {
      return mockRecovery as never;
    });
    vi.spyOn(recoveryRepository, 'create').mockImplementation(async (data) => {
      mockRecovery = {
        _id: new mongoose.Types.ObjectId(),
        matchId,
        lostItemOwnerId: new mongoose.Types.ObjectId(data.lostItemOwnerId),
        foundItemReporterId: new mongoose.Types.ObjectId(data.foundItemReporterId),
        recoveryStatus: data.recoveryStatus ?? 'approved',
        handoverLocation: data.handoverLocation,
        ownerConfirmed: false,
        finderConfirmed: false
      };
      return mockRecovery as never;
    });
    vi.spyOn(recoveryRepository, 'findById').mockImplementation(async (id) => {
      return mockRecovery && mockRecovery._id.toString() === id
        ? (mockRecovery as never)
        : null;
    });
    vi.spyOn(recoveryRepository, 'updateById').mockImplementation(async (_id, updates) => {
      if (!mockRecovery) return null;
      mockRecovery = { ...mockRecovery, ...updates };
      return mockRecovery as never;
    });
  });

  it('prevents auto-approval on high match score and protects confidential answers from finder', async () => {
    // Finder cannot initiate claimant verification
    const finderStart = await request(app)
      .post('/api/v1/verifications')
      .set('Authorization', `Bearer ${finderToken}`)
      .send({ matchId: matchId.toString() });
    expect(finderStart.status).toBe(403);

    // Claimant starts verification
    const startRes = await request(app)
      .post('/api/v1/verifications')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ matchId: matchId.toString() });
    expect(startRes.status).toBe(201);
    const verificationId = startRes.body.data.verification._id;

    // Cannot create recovery before verification is approved (even with 95% matchScore)
    const prematureRecovery = await request(app)
      .post('/api/v1/recoveries')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ matchId: matchId.toString() });
    expect(prematureRecovery.status).toBe(409);
    expect(prematureRecovery.body.error.code).toBe('VERIFICATION_REQUIRED');

    // Claimant submits confidential answers -> status becomes 'submitted', NOT 'approved'
    const submitRes = await request(app)
      .post(`/api/v1/verifications/${verificationId}/submit`)
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({
        answers: [
          { questionId: 'q-distinctive-mark', answer: 'Secret engraving J.D. 1998' },
          { questionId: 'q-contents-detail', answer: 'Blue transit pass inside' }
        ]
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.verification.verificationStatus).toBe('submitted');

    // Finder cannot read claimant's confidential answers
    const finderRead = await request(app)
      .get(`/api/v1/verifications/${verificationId}`)
      .set('Authorization', `Bearer ${finderToken}`);
    expect(finderRead.status).toBe(403);

    // Non-admin cannot approve verification
    const claimantApprove = await request(app)
      .patch(`/api/v1/verifications/${verificationId}/status`)
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ status: 'approved' });
    expect(claimantApprove.status).toBe(403);

    // Admin approves verification -> match becomes 'verified'
    const adminApprove = await request(app)
      .patch(`/api/v1/verifications/${verificationId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reviewerNotes: 'Engraving matched.' });
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.verification.verificationStatus).toBe('approved');
  });

  it('returns a clear configuration error when the matched lost report has no saved private clues', async () => {
    vi.spyOn(lostItemRepository, 'findById').mockResolvedValue({
      privateOwnershipClues: undefined,
      additionalInfo: undefined
    } as never);

    const createSpy = vi.spyOn(verificationRepository, 'create');
    const response = await request(app)
      .post('/api/v1/verifications')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ matchId: matchId.toString() });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('OWNERSHIP_REFERENCE_CUES_MISSING');
    expect(response.body.error.message).toMatch(/report owner must add confidential clues/i);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('enforces valid recovery state transitions and dual confirmation before marking recovered', async () => {
    mockMatch.matchStatus = 'verified';

    const createRes = await request(app)
      .post('/api/v1/recoveries')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({
        matchId: matchId.toString(),
        handoverLocation: 'Central Library Desk'
      });
    expect(createRes.status).toBe(201);
    const recoveryId = createRes.body.data.recovery._id;

    // Invalid transition directly to recovered without dual confirmation
    const singleConfirmRes = await request(app)
      .patch(`/api/v1/recoveries/${recoveryId}`)
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ recoveryStatus: 'recovered', confirmHandover: true });
    expect(singleConfirmRes.status).toBe(409);
    expect(singleConfirmRes.body.error.code).toBe('DUAL_CONFIRMATION_REQUIRED');

    // Owner confirms first
    await request(app)
      .patch(`/api/v1/recoveries/${recoveryId}`)
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ confirmHandover: true });

    // Finder confirms and transitions to recovered
    const finalRes = await request(app)
      .patch(`/api/v1/recoveries/${recoveryId}`)
      .set('Authorization', `Bearer ${finderToken}`)
      .send({ recoveryStatus: 'recovered', confirmHandover: true });

    expect(finalRes.status).toBe(200);
    expect(finalRes.body.data.recovery.recoveryStatus).toBe('recovered');
  });
});

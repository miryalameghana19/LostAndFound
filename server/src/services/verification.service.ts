import type { AuthenticatedUser } from '../api/middlewares/auth.middleware.js';
import { ownershipVerificationAgent } from '../ai/agents/ownershipVerification.agent.js';
import type {
  IVerification,
  IVerificationAnswer,
  IVerificationQuestion,
  VerificationStatus
} from '../models/Verification.model.js';
import { lostItemRepository } from '../repositories/lostItem.repository.js';
import { matchRepository } from '../repositories/match.repository.js';
import { verificationRepository } from '../repositories/verification.repository.js';
import { notificationService } from './notification.service.js';
import { AppError } from '../utils/appError.js';
import { assertValidObjectId } from '../utils/assertObjectId.js';
import { logger } from '../utils/logger.js';

const DEFAULT_BASE_QUESTIONS: IVerificationQuestion[] = [
  {
    id: 'q-distinctive-mark',
    prompt: 'Describe a unique mark, sticker, engraving, or wear pattern not visible in public previews.'
  },
  {
    id: 'q-contents-detail',
    prompt: 'What specific accessory, case detail, or internal item accompanies this belonging?'
  }
];

const ALLOWED_VERIFICATION_TRANSITIONS: Record<VerificationStatus, VerificationStatus[]> = {
  pending: ['submitted', 'needs_more_info', 'rejected'],
  submitted: ['approved', 'rejected', 'needs_more_info'],
  needs_more_info: ['submitted', 'approved', 'rejected'],
  approved: [],
  rejected: []
};

const MAX_VERIFICATION_ATTEMPTS = 3;

/**
 * Redacts confidential claimant answers & private reference clues from unauthorized viewers.
 */
function sanitizeVerificationForActor(verification: IVerification, actor: AuthenticatedUser) {
  const plain = typeof verification.toJSON === 'function' ? verification.toJSON() : { ...verification };
  delete (plain as Record<string, unknown>).privateReferenceCues;
  const isClaimant = verification.claimantUserId.toString() === actor.id;
  if (isClaimant) {
    const safeAssessment = (assessment: IVerification['aiAssessment']) =>
      assessment
        ? {
            ...assessment,
            alignmentSummary:
              assessment.recommendation === 'strong_match'
                ? 'Your responses include details that align with the private reference information. A human reviewer must make the ownership decision.'
                : assessment.recommendation === 'partial_match'
                  ? 'Some identifying detail types are represented. Add specificity to any unanswered details; a human reviewer must make the ownership decision.'
                  : 'Your responses do not yet include enough specific identifying detail. Add clearer descriptions of the privately stored identifying features.'
          }
        : assessment;
    (plain as Record<string, unknown>).aiAssessment = safeAssessment(verification.aiAssessment);
    if (Array.isArray((plain as Record<string, unknown>).attemptHistory)) {
      (plain as Record<string, unknown>).attemptHistory = verification.attemptHistory.map((attempt) => ({
          ...attempt,
          aiAssessment: safeAssessment(attempt.aiAssessment)
        }));
    }
  }
  if (!isClaimant && actor.role !== 'admin') {
    const rawHistory = Array.isArray(verification.attemptHistory)
      ? verification.attemptHistory
      : [];
    return {
      ...plain,
      submittedAnswers: [],
      attemptHistory: rawHistory.map((h) => ({
        attemptNumber: h.attemptNumber,
        statusAtTime: h.statusAtTime,
        submittedAt: h.submittedAt,
        submittedAnswers: []
      }))
    };
  }
  return plain;
}

export const verificationService = {
  async createVerification(
    actor: AuthenticatedUser,
    matchId: string,
    questions?: IVerificationQuestion[]
  ) {
    assertValidObjectId(matchId, 'match');
    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new AppError('Match not found.', 404, 'MATCH_NOT_FOUND');
    }

    if (match.lostUserId.toString() !== actor.id && actor.role !== 'admin') {
      throw new AppError(
        'Only the lost-item reporter can initiate ownership verification.',
        403,
        'FORBIDDEN'
      );
    }

    const existing = await verificationRepository.findByMatchAndClaimant(matchId, actor.id);
    if (existing) {
      return sanitizeVerificationForActor(existing, actor);
    }

    if (!match.lostItemId) {
      throw new AppError(
        'The matched lost report is unavailable, so ownership reference clues cannot be loaded.',
        503,
        'OWNERSHIP_REFERENCE_CUES_UNAVAILABLE'
      );
    }
    const lostItem = await lostItemRepository.findById(match.lostItemId.toString(), true);
    const privateReferenceCues = [
      lostItem?.privateOwnershipClues?.trim(),
      lostItem?.additionalInfo?.trim()
    ].filter((cue): cue is string => Boolean(cue));
    if (!lostItem || privateReferenceCues.length === 0) {
      throw new AppError(
        'This lost report has no private ownership reference clues. The report owner must add confidential clues before verification can continue.',
        409,
        'OWNERSHIP_REFERENCE_CUES_MISSING'
      );
    }

    let generatedQuestions = questions && questions.length > 0 ? questions : undefined;
    if (!generatedQuestions) {
      try {
        const challenge = await ownershipVerificationAgent.generateVerificationChallenge(
          lostItem,
          null
        );
        generatedQuestions = challenge.questions;
      } catch (error) {
        logger.warn('AI verification challenge generation failed; falling back to base questions.', {
          matchId,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    const created = await verificationRepository.create({
      matchId,
      claimantUserId: actor.id,
      questions: generatedQuestions ?? DEFAULT_BASE_QUESTIONS,
      privateReferenceCues
    });

    await matchRepository.updateStatus(matchId, 'verification_started');
    return sanitizeVerificationForActor(created, actor);
  },

  async listMyVerifications(actor: AuthenticatedUser) {
    const items = await verificationRepository.listByClaimant(actor.id);
    return items.map((item) => sanitizeVerificationForActor(item, actor));
  },

  async getVerificationById(id: string, actor: AuthenticatedUser) {
    assertValidObjectId(id, 'verification');
    const verification = await verificationRepository.findById(id);
    if (!verification) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    const isClaimant = verification.claimantUserId.toString() === actor.id;
    if (!isClaimant && actor.role !== 'admin') {
      throw new AppError(
        'You are not authorized to access this verification session.',
        403,
        'FORBIDDEN'
      );
    }

    return sanitizeVerificationForActor(verification, actor);
  },

  async submitAnswers(
    id: string,
    actor: AuthenticatedUser,
    answers: IVerificationAnswer[]
  ) {
    assertValidObjectId(id, 'verification');
    const verification = await verificationRepository.findById(id, true);
    if (!verification) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    if (verification.claimantUserId.toString() !== actor.id) {
      throw new AppError(
        'Only the claimant may submit verification answers.',
        403,
        'FORBIDDEN'
      );
    }

    if (verification.verificationStatus !== 'pending') {
      throw new AppError(
        `Answers cannot be submitted while verification status is "${verification.verificationStatus}".`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const privateCues = verification.privateReferenceCues ?? [];
    if (privateCues.length === 0) {
      throw new AppError(
        'Private ownership reference clues are missing for this verification session. The report owner must update the report before retrying.',
        409,
        'OWNERSHIP_REFERENCE_CUES_MISSING'
      );
    }
    const validQuestionIds = new Set(verification.questions.map((question) => question.id));
    const answerIds = new Set(answers.map((answer) => answer.questionId));
    if (
      answers.some((answer) => !validQuestionIds.has(answer.questionId)) ||
      verification.questions.some((question) => !answerIds.has(question.id))
    ) {
      throw new AppError(
        'Provide exactly one answer for every ownership verification question.',
        400,
        'INVALID_VERIFICATION_ANSWERS'
      );
    }

    // Never auto-approve ownership based on similarity score or submission alone.
    const updated = await verificationRepository.submitAnswers(id, answers);
    if (!updated) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    try {
      const assessment = await ownershipVerificationAgent.assessSubmittedAnswers({
        questions: verification.questions,
        submittedAnswers: answers,
        privateReferenceCues: privateCues
      });
      const nextStatus: VerificationStatus =
        assessment.recommendation === 'strong_match' ? 'submitted' : 'needs_more_info';
      const assessedDoc = await verificationRepository.updateAssessment(id, assessment, nextStatus);
      if (assessedDoc) {
        return sanitizeVerificationForActor(assessedDoc, actor);
      }
    } catch (error) {
      logger.warn('Advisory ownership answer assessment failed.', {
        verificationId: id,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    return sanitizeVerificationForActor(updated, actor);
  },

  async retryVerification(
    id: string,
    actor: AuthenticatedUser,
    answers: IVerificationAnswer[],
    updatedClues?: string[]
  ) {
    assertValidObjectId(id, 'verification');
    const verification = await verificationRepository.findById(id, true);
    if (!verification) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    if (verification.claimantUserId.toString() !== actor.id && actor.role !== 'admin') {
      throw new AppError(
        'Only the authorized claimant may retry ownership verification.',
        403,
        'FORBIDDEN'
      );
    }

    const attemptsSoFar = verification.attemptCount ?? (verification.attemptHistory?.length ?? 0);
    const maxAttempts = verification.maxAttempts ?? MAX_VERIFICATION_ATTEMPTS;
    if (attemptsSoFar >= maxAttempts) {
      throw new AppError(
        `Maximum verification attempts (${maxAttempts}) reached. This case is routed to human review.`,
        429,
        'VERIFICATION_RETRY_LIMIT_EXCEEDED'
      );
    }
    if (verification.verificationStatus !== 'needs_more_info') {
      throw new AppError(
        'Only inconclusive ownership assessments can be re-verified. Contact a reviewer if the case status is final.',
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const privateCues = verification.privateReferenceCues ?? [];
    if (privateCues.length === 0) {
      throw new AppError(
        'Private ownership reference clues are missing for this verification session. The report owner must update the report before retrying.',
        409,
        'OWNERSHIP_REFERENCE_CUES_MISSING'
      );
    }
    const validQuestionIds = new Set(verification.questions.map((question) => question.id));
    const answerIds = new Set(answers.map((answer) => answer.questionId));
    if (
      answers.some((answer) => !validQuestionIds.has(answer.questionId)) ||
      verification.questions.some((question) => !answerIds.has(question.id))
    ) {
      throw new AppError(
        'Provide exactly one answer for every ownership verification question.',
        400,
        'INVALID_VERIFICATION_ANSWERS'
      );
    }

    const assessment = await ownershipVerificationAgent.assessSubmittedAnswers({
      questions: verification.questions,
      submittedAnswers: answers,
      privateReferenceCues: privateCues,
      supplementalDetails: updatedClues
    });

    // Route uncertain/insufficient attempts cleanly; NEVER auto-approve ownership.
    const nextStatus: VerificationStatus =
      assessment.recommendation === 'strong_match' ? 'submitted' : 'needs_more_info';
    const nextAttemptNumber = attemptsSoFar + 1;

    const updated = await verificationRepository.submitRetryAttempt(id, {
      submittedAnswers: answers,
      verificationStatus: nextStatus,
      aiAssessment: assessment,
      supplementalDetails: updatedClues,
      additionalCluesAdded: Boolean(updatedClues && updatedClues.length > 0),
      attemptNumber: nextAttemptNumber
    });

    if (!updated) {
      const current = await verificationRepository.findById(id);
      if (!current) {
        throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
      }
      if ((current.attemptCount ?? 0) >= (current.maxAttempts ?? MAX_VERIFICATION_ATTEMPTS)) {
        throw new AppError(
          `Maximum verification attempts (${current.maxAttempts ?? MAX_VERIFICATION_ATTEMPTS}) reached. This case is routed to human review.`,
          429,
          'VERIFICATION_RETRY_LIMIT_EXCEEDED'
        );
      }
      throw new AppError(
        'The verification session changed before this retry was recorded. Reload the case and try again.',
        409,
        'VERIFICATION_CONCURRENT_UPDATE'
      );
    }

    const match = await matchRepository.findById(verification.matchId.toString()).catch(() => null);
    if (match) {
      const otherPartyId =
        match.foundUserId.toString() === actor.id
          ? match.lostUserId.toString()
          : match.foundUserId.toString();

      await notificationService
        .createAndDispatch({
          recipientUserId: otherPartyId,
          type: 'verification_update',
          title: 'Ownership Re-verification Submitted',
          message: `Updated verification details (attempt ${nextAttemptNumber}/${maxAttempts}) were submitted and routed for review.`,
          relatedReportOrMatchId: verification.matchId.toString()
        })
        .catch(() => undefined);
    }

    return sanitizeVerificationForActor(updated, actor);
  },

  async updateStatus(
    id: string,
    actor: AuthenticatedUser,
    nextStatus: 'approved' | 'rejected' | 'needs_more_info',
    reviewerNotes?: string
  ) {
    assertValidObjectId(id, 'verification');
    if (actor.role !== 'admin') {
      throw new AppError(
        'Only an authorized reviewer/admin can approve or reject ownership verification.',
        403,
        'FORBIDDEN'
      );
    }

    const existing = await verificationRepository.findById(id);
    if (!existing) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    const allowed = ALLOWED_VERIFICATION_TRANSITIONS[existing.verificationStatus] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        `Cannot transition verification from "${existing.verificationStatus}" to "${nextStatus}".`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const updated = await verificationRepository.updateStatus(
      id,
      nextStatus,
      actor.id,
      reviewerNotes
    );
    if (!updated) {
      throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND');
    }

    if (nextStatus === 'approved') {
      await matchRepository.updateStatus(existing.matchId.toString(), 'verified');
    }

    await notificationService
      .createAndDispatch({
        recipientUserId: existing.claimantUserId.toString(),
        type: 'verification_update',
        title:
          nextStatus === 'approved'
            ? 'Ownership Verification Approved'
            : nextStatus === 'needs_more_info'
              ? 'Additional Verification Information Requested'
              : 'Ownership Verification Not Approved',
        message:
          nextStatus === 'approved'
            ? 'Your verification answers were approved. You can now coordinate a safe handover.'
            : nextStatus === 'needs_more_info'
              ? 'More details are needed to confirm ownership. You may retry verification with updated clues or answers.'
              : 'Your verification answers did not confirm ownership. You may retry with clearer clues or review other matches.',
        relatedReportOrMatchId: existing.matchId.toString()
      })
      .catch(() => undefined);

    return sanitizeVerificationForActor(updated, actor);
  }
};

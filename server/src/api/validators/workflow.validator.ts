import { z } from 'zod';
import { MATCH_STATUSES } from '../../models/Match.model.js';
import { RECOVERY_STATUSES } from '../../models/Recovery.model.js';

export const matchListQuerySchema = z.object({
  status: z.enum(MATCH_STATUSES).optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const matchFeedbackSchema = z.object({
  feedback: z.enum(['helpful', 'not_a_match'])
});

export const createVerificationSchema = z.object({
  matchId: z.string().trim().min(1, 'matchId is required.'),
  questions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        prompt: z.string().trim().min(5).max(500),
        hint: z.string().trim().max(250).optional()
      })
    )
    .min(1, 'At least one verification question is required.')
    .max(10)
    .optional()
});

export const submitVerificationSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1).max(64),
        answer: z.string().trim().min(1, 'Answer cannot be empty.').max(1000)
      })
    )
    .min(1, 'At least one answer must be submitted.')
});

export const retryVerificationSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1).max(64),
        answer: z.string().trim().min(1, 'Answer cannot be empty.').max(1000)
      })
    )
    .min(1, 'At least one updated answer must be submitted.'),
  updatedClues: z.array(z.string().trim().min(1).max(200)).max(10).optional()
});

export const updateVerificationStatusSchema = z.object({
  status: z.enum(['approved', 'rejected', 'needs_more_info']),
  reviewerNotes: z.string().trim().max(1000).optional()
});

export const notificationListQuerySchema = z.object({
  unreadOnly: z.preprocess((v) => v === true || v === 'true', z.boolean().optional()),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const createRecoverySchema = z.object({
  matchId: z.string().trim().min(1, 'matchId is required.'),
  handoverLocation: z.string().trim().min(3).max(240).optional(),
  proposedHandoverDate: z.coerce.date().optional(),
  coordinationNotes: z.string().trim().max(1500).optional()
});

export const updateRecoverySchema = z.object({
  recoveryStatus: z.enum(RECOVERY_STATUSES).optional(),
  handoverLocation: z.string().trim().min(3).max(240).optional(),
  proposedHandoverDate: z.coerce.date().optional(),
  coordinationNotes: z.string().trim().max(1500).optional(),
  confirmHandover: z.boolean().optional()
});

export const registerDeviceTokenSchema = z.object({
  token: z
    .string({ required_error: 'Notification token is required.' })
    .trim()
    .min(16, 'Notification token format is invalid.')
    .max(512),
  platform: z.enum(['web', 'android', 'ios']).default('web')
});

export const removeDeviceTokenSchema = z.object({
  token: z.string().trim().min(1, 'Notification token is required.').max(512)
});

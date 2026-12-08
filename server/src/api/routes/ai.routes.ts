import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { aiController } from '../controllers/ai.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { aiRateLimiter } from '../middlewares/rateLimit.middleware.js';

export const aiRouter = Router();

aiRouter.get('/status', asyncHandler(aiController.status));
aiRouter.get('/recall-questions', requireAuth, asyncHandler(aiController.getRecallQuestions));

aiRouter.post(
  '/describe-assist',
  requireAuth,
  aiRateLimiter,
  asyncHandler(aiController.describeAssist)
);

aiRouter.post(
  '/investigate/:reportType/:reportId',
  requireDatabase,
  requireAuth,
  aiRateLimiter,
  asyncHandler(aiController.investigateReport)
);

aiRouter.get(
  '/workflows',
  requireDatabase,
  requireAuth,
  asyncHandler(aiController.listWorkflows)
);

aiRouter.get(
  '/workflows/:workflowId',
  requireDatabase,
  requireAuth,
  asyncHandler(aiController.getWorkflowById)
);

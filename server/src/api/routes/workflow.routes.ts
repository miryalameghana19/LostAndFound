import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  matchController,
  notificationController,
  recoveryController,
  verificationController
} from '../controllers/workflow.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { validateBody, validateQuery } from '../middlewares/validate.middleware.js';
import {
  createRecoverySchema,
  createVerificationSchema,
  matchFeedbackSchema,
  matchListQuerySchema,
  notificationListQuerySchema,
  registerDeviceTokenSchema,
  removeDeviceTokenSchema,
  retryVerificationSchema,
  submitVerificationSchema,
  updateRecoverySchema,
  updateVerificationStatusSchema
} from '../validators/workflow.validator.js';

export const matchRouter = Router();
matchRouter.use(requireDatabase, requireAuth);
matchRouter.get('/', validateQuery(matchListQuerySchema), asyncHandler(matchController.list));
matchRouter.get('/:id', asyncHandler(matchController.getById));
matchRouter.post('/:id/feedback', validateBody(matchFeedbackSchema), asyncHandler(matchController.feedback));

export const verificationRouter = Router();
verificationRouter.use(requireDatabase, requireAuth);
verificationRouter.get('/', asyncHandler(verificationController.list));
verificationRouter.post('/', validateBody(createVerificationSchema), asyncHandler(verificationController.create));
verificationRouter.get('/:id', asyncHandler(verificationController.getById));
verificationRouter.post('/:id/submit', validateBody(submitVerificationSchema), asyncHandler(verificationController.submit));
verificationRouter.post('/:id/retry', validateBody(retryVerificationSchema), asyncHandler(verificationController.retry));
verificationRouter.patch('/:id/status', validateBody(updateVerificationStatusSchema), asyncHandler(verificationController.updateStatus));

export const notificationRouter = Router();
notificationRouter.use(requireDatabase, requireAuth);
notificationRouter.get('/', validateQuery(notificationListQuerySchema), asyncHandler(notificationController.list));
notificationRouter.get('/push-status', asyncHandler(notificationController.pushStatus));
notificationRouter.post('/tokens', validateBody(registerDeviceTokenSchema), asyncHandler(notificationController.registerToken));
notificationRouter.delete('/tokens', validateBody(removeDeviceTokenSchema), asyncHandler(notificationController.removeToken));
notificationRouter.patch('/read-all', asyncHandler(notificationController.markAllAsRead));
notificationRouter.patch('/:id/read', asyncHandler(notificationController.markAsRead));

export const recoveryRouter = Router();
recoveryRouter.use(requireDatabase, requireAuth);
recoveryRouter.get('/', asyncHandler(recoveryController.list));
recoveryRouter.post('/', validateBody(createRecoverySchema), asyncHandler(recoveryController.create));
recoveryRouter.get('/:id', asyncHandler(recoveryController.getById));
recoveryRouter.patch('/:id', validateBody(updateRecoverySchema), asyncHandler(recoveryController.update));

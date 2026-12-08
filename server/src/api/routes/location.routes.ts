import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { locationController } from '../controllers/location.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { apiRateLimiter } from '../middlewares/rateLimit.middleware.js';

export const locationRouter = Router();

locationRouter.get('/status', asyncHandler(locationController.status));
locationRouter.get('/geocode', apiRateLimiter, requireAuth, asyncHandler(locationController.geocode));
locationRouter.get(
  '/nearby-items',
  requireDatabase,
  requireAuth,
  asyncHandler(locationController.nearbyItems)
);

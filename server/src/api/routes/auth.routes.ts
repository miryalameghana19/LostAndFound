import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authController } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { authRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  requireDatabase,
  validateBody(registerSchema),
  asyncHandler(authController.register)
);
authRouter.post(
  '/login',
  authRateLimiter,
  requireDatabase,
  validateBody(loginSchema),
  asyncHandler(authController.login)
);
authRouter.post('/logout', asyncHandler(authController.logout));
authRouter.get('/me', requireDatabase, requireAuth, asyncHandler(authController.me));

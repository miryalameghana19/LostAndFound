import type { NextFunction, Request, Response } from 'express';
import { isDatabaseConnected } from '../../config/database.js';
import { AppError } from '../../utils/appError.js';

/**
 * Ensures database-dependent routes fail fast with 503 instead of buffering or hanging.
 */
export function requireDatabase(_req: Request, _res: Response, next: NextFunction): void {
  if (!isDatabaseConnected()) {
    next(
      new AppError(
        'Database service is currently unavailable. Please verify MongoDB connection and try again.',
        503,
        'DATABASE_UNAVAILABLE'
      )
    );
    return;
  }
  next();
}

import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { GeminiServiceError } from '../../ai/geminiClient.js';
import { AppError } from '../../utils/appError.js';
import { logger } from '../../utils/logger.js';
import { env } from '../../config/env.js';

function isDatabaseConnectivityError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (
    err instanceof mongoose.Error &&
    /buffering timed out|not connected|server selection/i.test(err.message)
  ) {
    return true;
  }
  return /MongoServerSelectionError|MongoNetworkError|buffering timed out|Client must be connected/i.test(
    `${err.name} ${err.message}`
  );
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        details: err.flatten().fieldErrors
      }
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message
      }
    });
    return;
  }

  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message
      }
    });
    return;
  }

  if (isDatabaseConnectivityError(err)) {
    logger.error('Database connectivity error during request.', {
      error: err instanceof Error ? err.message : 'Database unavailable'
    });
    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message:
          'Database service is currently unavailable. Please verify MongoDB connection and try again.'
      }
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  logger.error('Unhandled error in Express pipeline.', { message });

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected error occurred.' : message
    }
  });
}

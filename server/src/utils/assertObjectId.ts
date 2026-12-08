import mongoose from 'mongoose';
import { AppError } from './appError.js';

export function assertValidObjectId(id: string, resourceName = 'resource'): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Invalid ${resourceName} ID format.`, 400, 'INVALID_ID');
  }
}

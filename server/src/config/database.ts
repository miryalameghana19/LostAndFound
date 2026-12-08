import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export type DatabaseStatus = 'connected' | 'connecting' | 'disconnected' | 'disconnecting';

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

// Fail fast instead of buffering operations for 10,000ms when disconnected.
mongoose.set('bufferCommands', false);

let listenersAttached = false;
let pendingConnection: Promise<boolean> | null = null;

export interface MongoUriValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateMongoUri(uri: string): MongoUriValidationResult {
  const trimmed = uri.trim();
  if (!trimmed) {
    return { valid: false, reason: 'MONGODB_URI is empty or not configured.' };
  }
  if (!trimmed.startsWith('mongodb://') && !trimmed.startsWith('mongodb+srv://')) {
    return {
      valid: false,
      reason: 'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".'
    };
  }
  if (/<username>|<password>|<cluster>/i.test(trimmed)) {
    return {
      valid: false,
      reason: 'MONGODB_URI still contains placeholder tokens (<username>, <password>, or <cluster>).'
    };
  }
  return { valid: true };
}

/**
 * Extracts explicit database name from the URI path, or falls back to MONGODB_DB_NAME
 * so URIs ending in "/" connect to "lostfound_detective" rather than MongoDB's default "test" DB.
 */
export function resolveTargetDatabaseName(uri: string): string {
  try {
    const parsed = new URL(uri.trim());
    const dbFromPath = parsed.pathname.replace(/^\/+/, '').trim();
    return dbFromPath || env.MONGODB_DB_NAME;
  } catch {
    return env.MONGODB_DB_NAME;
  }
}

function redactMongoUri(uri: string): string {
  return uri.replace(/\/\/([^:@/]+):([^@/]+)@/, '//<credentials>@');
}

function attachConnectionListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established.', {
      database: mongoose.connection.name || env.MONGODB_DB_NAME
    });
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected. Database-dependent requests will return 503 until reconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected.');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error.', {
      error: err instanceof Error ? err.message : String(err)
    });
  });
}

export function getDatabaseStatus(): DatabaseStatus {
  return READY_STATE_MAP[mongoose.connection.readyState] ?? 'disconnected';
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectDatabase(uriOverride?: string): Promise<boolean> {
  const targetUri = (uriOverride ?? env.MONGODB_URI).trim();
  const validation = validateMongoUri(targetUri);

  if (!validation.valid) {
    logger.warn('Skipping MongoDB connection: invalid or missing URI.', {
      reason: validation.reason
    });
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (mongoose.connection.readyState === 2 && pendingConnection) {
    return pendingConnection;
  }

  attachConnectionListeners();
  const dbName = resolveTargetDatabaseName(targetUri);

  pendingConnection = (async () => {
    try {
      logger.info('Connecting to MongoDB...', {
        target: redactMongoUri(targetUri),
        dbName
      });
      await mongoose.connect(targetUri, {
        dbName,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10
      });
      return mongoose.connection.readyState === 1;
    } catch (error) {
      logger.error('Failed to connect to MongoDB Atlas.', {
        error: error instanceof Error ? error.message : String(error),
        checklist:
          'Verify Atlas username/password, cluster hostname, database permissions, and IP network allowlist.'
      });
      return false;
    } finally {
      pendingConnection = null;
    }
  })();

  return pendingConnection;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    logger.info('Closing MongoDB connection...');
    await mongoose.disconnect();
  }
}

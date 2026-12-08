import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env, getSafeEnvDiagnostics } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap(): Promise<void> {
  const envCheck = getSafeEnvDiagnostics();
  logger.info('Environment configuration check completed.', envCheck);

  const dbConnected = await connectDatabase();

  if (!dbConnected) {
    if (env.NODE_ENV === 'production') {
      logger.error('Cannot start production server without an active MongoDB connection.');
      process.exit(1);
    }
    logger.warn(
      'Starting server in degraded mode (database disconnected). Database-dependent endpoints will return 503 Service Unavailable.'
    );
  }

  const app = createApp();
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info(`Lost & Found Detective API listening on http://${env.HOST}:${env.PORT}`, {
      environment: env.NODE_ENV,
      databaseConnected: dbConnected
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();

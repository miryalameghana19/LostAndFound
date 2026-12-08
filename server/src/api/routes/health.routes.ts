import mongoose from 'mongoose';
import { Router } from 'express';
import { getDatabaseStatus, isDatabaseConnected } from '../../config/database.js';
import { env, getSafeEnvDiagnostics, isConfiguredValue } from '../../config/env.js';
import { isGeminiConfigured } from '../../ai/geminiClient.js';
import { isFirebaseConfigured } from '../../integrations/firebaseAdmin.js';
import { isGoogleMapsServerConfigured } from '../../integrations/googleMaps.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const dbStatus = getDatabaseStatus();
  const dbConnected = isDatabaseConnected();
  const envDiagnostics = getSafeEnvDiagnostics();

  res.status(200).json({
    success: true,
    data: {
      service: 'lostfound-detective-api',
      status: 'ok',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbStatus,
        databaseConnected: dbConnected,
        databaseName: dbConnected ? mongoose.connection.name || env.MONGODB_DB_NAME : env.MONGODB_DB_NAME,
        mongoUriPresent: envDiagnostics.mongoUriPresent,
        storageProvider: env.STORAGE_PROVIDER,
        storagePersistent:
          env.STORAGE_PROVIDER === 'gcs' && isConfiguredValue(env.GCS_BUCKET_NAME),
        geminiConfigured: isConfiguredValue(env.GEMINI_API_KEY),
        mapsConfigured: isGoogleMapsServerConfigured(),
        mapsBrowserConfigured: isConfiguredValue(env.VITE_GOOGLE_MAPS_API_KEY),
        firebaseConfigured: isFirebaseConfigured()
      },
      features: {
        authentication: true,
        lostAndFoundCrud: true,
        aiMatching: isGeminiConfigured(),
        visionAnalysis: isGeminiConfigured(),
        agentOrchestration: true,
        googleMapsPlatform: true,
        firebasePushNotifications: isFirebaseConfigured(),
        ownershipVerificationApi: true,
        notificationsApi: true,
        inAppNotifications: true,
        recoveryApi: true
      }
    }
  });
});

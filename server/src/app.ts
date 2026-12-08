import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, isOriginAllowed } from './config/env.js';
import { LOCAL_UPLOADS_DIR } from './integrations/storageProvider.js';
import { apiRateLimiter } from './api/middlewares/rateLimit.middleware.js';
import { apiV1Router } from './api/routes/index.js';
import { errorHandler, notFoundHandler } from './api/middlewares/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy:
        env.NODE_ENV === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: [
                  "'self'",
                  'https://maps.googleapis.com',
                  'https://maps.gstatic.com',
                  'https://www.gstatic.com'
                ],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
                imgSrc: [
                  "'self'",
                  'data:',
                  'blob:',
                  'https://maps.googleapis.com',
                  'https://maps.gstatic.com',
                  'https://*.ggpht.com',
                  'https://*.googleusercontent.com',
                  'https://storage.googleapis.com'
                ],
                connectSrc: [
                  "'self'",
                  'https://maps.googleapis.com',
                  'https://fcm.googleapis.com',
                  'https://fcmregistrations.googleapis.com',
                  'https://firebaseinstallations.googleapis.com'
                ],
                workerSrc: ["'self'", 'blob:']
              }
            }
          : false
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || isOriginAllowed(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS policy`));
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve locally uploaded images safely (non-persistent in stateless containers)
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));

  app.use('/api/v1', apiRateLimiter, apiV1Router);

  // Serve built React SPA in production (Google Cloud Run single-container deployment)
  if (env.NODE_ENV === 'production') {
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDistDir)) {
      app.use(express.static(clientDistDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
          next();
          return;
        }
        res.sendFile(path.join(clientDistDir, 'index.html'));
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

import { Router } from 'express';
import { aiRouter } from './ai.routes.js';
import { authRouter } from './auth.routes.js';
import { foundItemRouter } from './foundItem.routes.js';
import { healthRouter } from './health.routes.js';
import { locationRouter } from './location.routes.js';
import { lostItemRouter } from './lostItem.routes.js';
import {
  matchRouter,
  notificationRouter,
  recoveryRouter,
  verificationRouter
} from './workflow.routes.js';

export const apiV1Router = Router();

apiV1Router.use('/health', healthRouter);
apiV1Router.use('/ai', aiRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/lost-items', lostItemRouter);
apiV1Router.use('/found-items', foundItemRouter);
apiV1Router.use('/locations', locationRouter);
apiV1Router.use('/matches', matchRouter);
apiV1Router.use('/verifications', verificationRouter);
apiV1Router.use('/notifications', notificationRouter);
apiV1Router.use('/recoveries', recoveryRouter);

import type { Request, Response } from 'express';
import { matchService } from '../../services/match.service.js';
import { notificationService } from '../../services/notification.service.js';
import { recoveryService } from '../../services/recovery.service.js';
import { verificationService } from '../../services/verification.service.js';

export const matchController = {
  async list(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    const result = await matchService.listMatchesForUser(req.user!.id, {
      status: q.status as never,
      minScore: q.minScore !== undefined ? Number(q.minScore) : undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12)
    });
    res.status(200).json({ success: true, data: result });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const match = await matchService.getMatchById(String(req.params.id), req.user!);
    res.status(200).json({ success: true, data: { match } });
  },

  async feedback(req: Request, res: Response): Promise<void> {
    const match = await matchService.submitFeedback(
      String(req.params.id),
      req.user!,
      req.body.feedback
    );
    res.status(200).json({ success: true, data: { match } });
  }
};

export const verificationController = {
  async create(req: Request, res: Response): Promise<void> {
    const verification = await verificationService.createVerification(
      req.user!,
      req.body.matchId,
      req.body.questions
    );
    res.status(201).json({ success: true, data: { verification } });
  },

  async list(req: Request, res: Response): Promise<void> {
    const verifications = await verificationService.listMyVerifications(req.user!);
    res.status(200).json({ success: true, data: { items: verifications } });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const verification = await verificationService.getVerificationById(
      String(req.params.id),
      req.user!
    );
    res.status(200).json({ success: true, data: { verification } });
  },

  async submit(req: Request, res: Response): Promise<void> {
    const verification = await verificationService.submitAnswers(
      String(req.params.id),
      req.user!,
      req.body.answers
    );
    res.status(200).json({ success: true, data: { verification } });
  },

  async retry(req: Request, res: Response): Promise<void> {
    const verification = await verificationService.retryVerification(
      String(req.params.id),
      req.user!,
      req.body.answers,
      req.body.updatedClues
    );
    res.status(200).json({ success: true, data: { verification } });
  },

  async updateStatus(req: Request, res: Response): Promise<void> {
    const verification = await verificationService.updateStatus(
      String(req.params.id),
      req.user!,
      req.body.status,
      req.body.reviewerNotes
    );
    res.status(200).json({ success: true, data: { verification } });
  }
};

export const notificationController = {
  async list(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    const result = await notificationService.listForUser(req.user!.id, {
      unreadOnly: Boolean(q.unreadOnly),
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 20)
    });
    res.status(200).json({ success: true, data: result });
  },

  async markAsRead(req: Request, res: Response): Promise<void> {
    const notification = await notificationService.markAsRead(
      String(req.params.id),
      req.user!.id
    );
    res.status(200).json({ success: true, data: { notification } });
  },

  async markAllAsRead(req: Request, res: Response): Promise<void> {
    const result = await notificationService.markAllAsRead(req.user!.id);
    res.status(200).json({ success: true, data: result });
  },

  async registerToken(req: Request, res: Response): Promise<void> {
    const result = await notificationService.registerDeviceToken(
      req.user!.id,
      req.body.token,
      req.body.platform,
      req.get('user-agent')
    );
    res.status(200).json({ success: true, data: result });
  },

  async removeToken(req: Request, res: Response): Promise<void> {
    const result = await notificationService.removeDeviceToken(req.user!.id, req.body.token);
    res.status(200).json({ success: true, data: result });
  },

  async pushStatus(req: Request, res: Response): Promise<void> {
    const result = await notificationService.getPushStatus(req.user!.id);
    res.status(200).json({ success: true, data: result });
  }
};

export const recoveryController = {
  async list(req: Request, res: Response): Promise<void> {
    const items = await recoveryService.listForUser(req.user!);
    res.status(200).json({ success: true, data: { items } });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const recovery = await recoveryService.getById(String(req.params.id), req.user!);
    res.status(200).json({ success: true, data: { recovery } });
  },

  async create(req: Request, res: Response): Promise<void> {
    const recovery = await recoveryService.createRecovery(req.user!, req.body);
    res.status(201).json({ success: true, data: { recovery } });
  },

  async update(req: Request, res: Response): Promise<void> {
    const recovery = await recoveryService.updateRecovery(
      String(req.params.id),
      req.user!,
      req.body
    );
    res.status(200).json({ success: true, data: { recovery } });
  }
};

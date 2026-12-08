import type { Request, Response } from 'express';
import { authService } from '../../services/auth.service.js';

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  },

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body);
    res.status(200).json({ success: true, data: result });
  },

  async logout(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: { message: 'Logged out successfully. Discard bearer token on client.' }
    });
  },

  async me(req: Request, res: Response): Promise<void> {
    const user = await authService.getCurrentUser(req.user!.id);
    res.status(200).json({ success: true, data: { user } });
  }
};

import type { Request, Response } from 'express';
import { itemReportService } from '../../services/itemReport.service.js';
import { AppError } from '../../utils/appError.js';

export const lostItemController = {
  async create(req: Request, res: Response): Promise<void> {
    const created = await itemReportService.createLostItem(
      req.user!.id,
      req.body,
      req.validatedImage
    );
    const investigation = await itemReportService.runPostCreateInvestigation(
      'lost',
      created._id.toString(),
      req.user!.id
    );
    const freshItem =
      investigation.workflowId !== null
        ? await itemReportService.getLostItemById(created._id.toString(), true).catch(() => created)
        : created;
    const plain = typeof freshItem.toJSON === 'function' ? freshItem.toJSON() : { ...freshItem };
    delete plain.privateOwnershipClues;
    res.status(201).json({
      success: true,
      data: {
        item: {
          ...plain,
          hasPrivateClues: Boolean(
            (freshItem as { privateOwnershipClues?: string }).privateOwnershipClues ??
              (freshItem as { additionalInfo?: string }).additionalInfo
          )
        },
        workflowId: investigation.workflowId,
        matchesCreatedCount: investigation.matchesCreatedCount
      }
    });
  },

  async list(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    if (q.mine && !req.user) {
      throw new AppError('Authentication required to filter your own reports.', 401, 'UNAUTHORIZED');
    }

    const result = await itemReportService.listLostItems({
      userId: q.mine ? req.user!.id : undefined,
      category: q.category as never,
      status: q.status as never,
      search: q.search as string | undefined,
      dateFrom: q.dateFrom as Date | undefined,
      dateTo: q.dateTo as Date | undefined,
      sortBy: (q.sortBy as 'date_desc' | 'date_asc' | 'created_desc') ?? 'created_desc',
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12)
    });

    const items = result.items.map((item) => {
      const plain = typeof item.toJSON === 'function' ? item.toJSON() : { ...item };
      const isOwner = item.userId.toString() === req.user!.id || req.user!.role === 'admin';
      const hasPrivateClues = Boolean(
        (item as { privateOwnershipClues?: string }).privateOwnershipClues ??
          (item as { additionalInfo?: string }).additionalInfo
      );
      delete plain.privateOwnershipClues;
      if (!isOwner) {
        delete plain.additionalInfo;
      }
      return { ...plain, hasPrivateClues };
    });

    res.status(200).json({ success: true, data: { ...result, items } });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const item = await itemReportService.getLostItemById(String(req.params.id), true);
    const plain = typeof item.toJSON === 'function' ? item.toJSON() : { ...item };
    const isOwner = item.userId.toString() === req.user!.id || req.user!.role === 'admin';
    const hasPrivateClues = Boolean(
      (item as { privateOwnershipClues?: string }).privateOwnershipClues ??
        (plain as { additionalInfo?: string }).additionalInfo
    );
    delete plain.privateOwnershipClues;
    if (!isOwner) {
      delete plain.additionalInfo;
    }
    res.status(200).json({ success: true, data: { item: { ...plain, hasPrivateClues } } });
  },

  async update(req: Request, res: Response): Promise<void> {
    const result = await itemReportService.updateLostItem(
      String(req.params.id),
      req.user!,
      req.body,
      req.validatedImage
    );
    const plain = typeof result.item.toJSON === 'function' ? result.item.toJSON() : { ...result.item };
    delete plain.privateOwnershipClues;
    res.status(200).json({
      success: true,
      data: {
        item: {
          ...plain,
          hasPrivateClues: Boolean(
            (result.item as { privateOwnershipClues?: string }).privateOwnershipClues ??
              (result.item as { additionalInfo?: string }).additionalInfo
          )
        },
        materialChange: result.materialChange,
        changedFields: result.changedFields
      }
    });
  },

  async remove(req: Request, res: Response): Promise<void> {
    await itemReportService.deleteLostItem(String(req.params.id), req.user!);
    res.status(200).json({ success: true, data: { deleted: true } });
  }
};

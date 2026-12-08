import type { Request, Response } from 'express';
import { z } from 'zod';
import { orchestratorAgent } from '../../ai/agents/orchestrator.agent.js';
import {
  assistReportDescription,
  getRecallQuestionsForCategory
} from '../../ai/descriptionAssistant.js';
import { isGeminiConfigured } from '../../ai/geminiClient.js';
import { env } from '../../config/env.js';
import { ITEM_CATEGORIES } from '../../models/shared.schemas.js';
import { agentWorkflowRepository } from '../../repositories/agentWorkflow.repository.js';
import { foundItemRepository } from '../../repositories/foundItem.repository.js';
import { lostItemRepository } from '../../repositories/lostItem.repository.js';
import { AppError } from '../../utils/appError.js';
import { assertValidObjectId } from '../../utils/assertObjectId.js';

const categoryQuerySchema = z.object({
  category: z.enum(ITEM_CATEGORIES).default('Other')
});

const describeAssistSchema = z.object({
  reportType: z.enum(['lost', 'found']).default('lost'),
  itemName: z.string().trim().max(140).optional(),
  category: z.enum(ITEM_CATEGORIES).default('Other'),
  originalDescription: z.string().trim().max(2000).default(''),
  recallAnswers: z
    .array(
      z.object({
        question: z.string().trim().max(240),
        answer: z.string().trim().max(400)
      })
    )
    .max(6)
    .optional(),
  location: z.string().trim().max(200).optional(),
  date: z.string().trim().max(80).optional()
});

const investigateParamsSchema = z.object({
  reportType: z.enum(['lost', 'found']),
  reportId: z.string().min(1)
});

const investigateBodySchema = z.object({
  forceRefresh: z.boolean().optional()
});

export const aiController = {
  async status(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: {
        geminiConfigured: isGeminiConfigured(),
        visionModel: env.GEMINI_MODEL_VISION,
        textModel: env.GEMINI_MODEL_TEXT,
        agents: [
          'OrchestratorAgent',
          'VisionIntelligenceAgent',
          'IntelligentMatchingAgent',
          'OwnershipVerificationAgent',
          'NotificationAgent',
          'RecoveryCoordinationAgent'
        ]
      }
    });
  },

  async getRecallQuestions(req: Request, res: Response): Promise<void> {
    const parsed = categoryQuerySchema.parse(req.query);
    const questions = getRecallQuestionsForCategory(parsed.category);
    res.status(200).json({
      success: true,
      data: {
        category: parsed.category,
        questions
      }
    });
  },

  async describeAssist(req: Request, res: Response): Promise<void> {
    const payload = describeAssistSchema.parse(req.body);
    const assist = await assistReportDescription(payload);
    res.status(200).json({
      success: true,
      data: { assist }
    });
  },

  async investigateReport(req: Request, res: Response): Promise<void> {
    const { reportType, reportId } = investigateParamsSchema.parse(req.params);
    const { forceRefresh } = investigateBodySchema.parse(req.body ?? {});

    assertValidObjectId(reportId, reportType === 'lost' ? 'lost item' : 'found item');

    const report =
      reportType === 'lost'
        ? await lostItemRepository.findById(reportId)
        : await foundItemRepository.findById(reportId);

    if (!report) {
      throw new AppError('Report not found.', 404, 'REPORT_NOT_FOUND');
    }

    const isOwner = report.userId.toString() === req.user!.id;
    if (!isOwner && req.user!.role !== 'admin') {
      throw new AppError(
        'You are not authorized to run AI investigation on another user report.',
        403,
        'FORBIDDEN'
      );
    }

    const result = await orchestratorAgent.runReportInvestigationWorkflow({
      reportType,
      reportId,
      actorUserId: req.user!.id,
      forceRefresh: Boolean(forceRefresh)
    });

    res.status(200).json({
      success: true,
      data: {
        workflow: result.workflow,
        matchesCreatedCount: result.matchesCreatedCount,
        reusedRunningWorkflow: result.reusedRunningWorkflow
      }
    });
  },

  async listWorkflows(req: Request, res: Response): Promise<void> {
    const items = await agentWorkflowRepository.listForUser(req.user!.id, 25);
    res.status(200).json({
      success: true,
      data: { items }
    });
  },

  async getWorkflowById(req: Request, res: Response): Promise<void> {
    const workflowId = String(req.params.workflowId || '').trim();
    if (!workflowId) {
      throw new AppError('Workflow ID is required.', 400, 'VALIDATION_ERROR');
    }

    const workflow = await agentWorkflowRepository.findByWorkflowId(workflowId);
    if (!workflow) {
      throw new AppError('Agent workflow not found.', 404, 'WORKFLOW_NOT_FOUND');
    }

    if (workflow.triggerUserId.toString() !== req.user!.id && req.user!.role !== 'admin') {
      throw new AppError(
        'You are not authorized to access this workflow trace.',
        403,
        'FORBIDDEN'
      );
    }

    res.status(200).json({
      success: true,
      data: { workflow }
    });
  }
};

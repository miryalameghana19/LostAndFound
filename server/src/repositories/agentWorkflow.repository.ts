import {
  AgentWorkflowModel,
  type IAgentWorkflow
} from '../models/AgentWorkflow.model.js';
import type { AgentStepRecord, WorkflowOverallStatus } from '../ai/types.js';

export const agentWorkflowRepository = {
  async create(data: {
    workflowId: string;
    triggerReportType: 'lost' | 'found';
    triggerReportId: string;
    triggerUserId: string;
    startedAt: Date;
  }): Promise<IAgentWorkflow> {
    const doc = new AgentWorkflowModel({
      ...data,
      overallStatus: 'running',
      steps: [],
      matchesCreatedCount: 0
    });
    return doc.save();
  },

  async findByWorkflowId(workflowId: string): Promise<IAgentWorkflow | null> {
    return AgentWorkflowModel.findOne({ workflowId }).exec();
  },

  async findRunningForReport(
    triggerReportType: 'lost' | 'found',
    triggerReportId: string
  ): Promise<IAgentWorkflow | null> {
    return AgentWorkflowModel.findOne({
      triggerReportType,
      triggerReportId,
      overallStatus: 'running'
    }).exec();
  },

  async listForUser(userId: string, limit = 20): Promise<IAgentWorkflow[]> {
    return AgentWorkflowModel.find({ triggerUserId: userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec() as unknown as IAgentWorkflow[];
  },

  async completeWorkflow(
    workflowId: string,
    payload: {
      overallStatus: WorkflowOverallStatus;
      steps: AgentStepRecord[];
      matchesCreatedCount: number;
      completedAt: Date;
      totalDurationMs: number;
    }
  ): Promise<IAgentWorkflow | null> {
    return AgentWorkflowModel.findOneAndUpdate(
      { workflowId },
      { $set: payload },
      { new: true }
    ).exec();
  }
};

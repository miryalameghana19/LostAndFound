import { apiRequest } from './apiClient';
import type {
  AgentWorkflowRecord,
  DescriptionAssistResult,
  ItemCategory,
  RecallQuestionItem
} from '@/types/domain';

export interface AiStatusPayload {
  geminiConfigured: boolean;
  visionModel: string;
  textModel: string;
  agents: string[];
}

export const aiService = {
  async getStatus(): Promise<AiStatusPayload> {
    return apiRequest<AiStatusPayload>('/ai/status');
  },

  async getRecallQuestions(category: ItemCategory): Promise<RecallQuestionItem[]> {
    const res = await apiRequest<{ category: ItemCategory; questions: RecallQuestionItem[] }>(
      `/ai/recall-questions?category=${encodeURIComponent(category)}`
    );
    return res.questions ?? [];
  },

  async assistDescription(payload: {
    reportType: 'lost' | 'found';
    itemName?: string;
    category: ItemCategory;
    originalDescription: string;
    recallAnswers?: Array<{ question: string; answer: string }>;
    location?: string;
    date?: string;
  }): Promise<DescriptionAssistResult> {
    const res = await apiRequest<{ assist: DescriptionAssistResult }>('/ai/describe-assist', {
      method: 'POST',
      body: payload
    });
    return res.assist;
  },

  async investigateReport(
    reportType: 'lost' | 'found',
    reportId: string,
    forceRefresh = false
  ): Promise<{
    workflow: AgentWorkflowRecord;
    matchesCreatedCount: number;
    reusedRunningWorkflow: boolean;
  }> {
    return apiRequest<{
      workflow: AgentWorkflowRecord;
      matchesCreatedCount: number;
      reusedRunningWorkflow: boolean;
    }>(`/ai/investigate/${reportType}/${reportId}`, {
      method: 'POST',
      body: { forceRefresh }
    });
  },

  async listWorkflows(): Promise<AgentWorkflowRecord[]> {
    const res = await apiRequest<{ items: AgentWorkflowRecord[] }>('/ai/workflows');
    return res.items ?? [];
  },

  async getWorkflowById(workflowId: string): Promise<AgentWorkflowRecord> {
    const res = await apiRequest<{ workflow: AgentWorkflowRecord }>(
      `/ai/workflows/${encodeURIComponent(workflowId)}`
    );
    return res.workflow;
  }
};

import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { AgentStepRecord, WorkflowOverallStatus } from '../ai/types.js';

export interface IAgentWorkflow extends Document {
  _id: mongoose.Types.ObjectId;
  workflowId: string;
  triggerReportType: 'lost' | 'found';
  triggerReportId: mongoose.Types.ObjectId;
  triggerUserId: mongoose.Types.ObjectId;
  overallStatus: WorkflowOverallStatus;
  steps: AgentStepRecord[];
  matchesCreatedCount: number;
  startedAt: Date;
  completedAt?: Date;
  totalDurationMs?: number;
  createdAt: Date;
  updatedAt: Date;
}

const agentStepSchema = new Schema<AgentStepRecord>(
  {
    agentName: {
      type: String,
      enum: [
        'OrchestratorAgent',
        'VisionIntelligenceAgent',
        'IntelligentMatchingAgent',
        'OwnershipVerificationAgent',
        'NotificationAgent',
        'RecoveryCoordinationAgent'
      ],
      required: true
    },
    status: { type: String, enum: ['completed', 'skipped', 'failed'], required: true },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, required: true },
    durationMs: { type: Number, required: true, min: 0 },
    summary: { type: String, required: true, maxlength: 500 },
    error: { type: String, maxlength: 500 },
    resultRef: { type: String, maxlength: 120 }
  },
  { _id: false }
);

const agentWorkflowSchema = new Schema<IAgentWorkflow>(
  {
    workflowId: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
    triggerReportType: { type: String, enum: ['lost', 'found'], required: true },
    triggerReportId: { type: Schema.Types.ObjectId, required: true, index: true },
    triggerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    overallStatus: {
      type: String,
      enum: ['running', 'completed', 'partial_failure', 'failed'],
      default: 'running',
      index: true
    },
    steps: { type: [agentStepSchema], default: [] },
    matchesCreatedCount: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date },
    totalDurationMs: { type: Number, min: 0 }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

agentWorkflowSchema.index({ triggerUserId: 1, createdAt: -1 });
agentWorkflowSchema.index({ triggerReportId: 1, triggerReportType: 1 });

export const AgentWorkflowModel: Model<IAgentWorkflow> =
  mongoose.models.AgentWorkflow ??
  mongoose.model<IAgentWorkflow>('AgentWorkflow', agentWorkflowSchema);

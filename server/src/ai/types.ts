import type { ItemCategory } from '../models/shared.schemas.js';

export type AgentName =
  | 'OrchestratorAgent'
  | 'VisionIntelligenceAgent'
  | 'IntelligentMatchingAgent'
  | 'OwnershipVerificationAgent'
  | 'NotificationAgent'
  | 'RecoveryCoordinationAgent';

export type AgentStepStatus = 'completed' | 'skipped' | 'failed';
export type WorkflowOverallStatus = 'running' | 'completed' | 'partial_failure' | 'failed';

export interface AgentStepRecord {
  agentName: AgentName;
  status: AgentStepStatus;
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  summary: string;
  error?: string;
  resultRef?: string;
}

export interface VisionAnalysisResult {
  status: 'completed' | 'skipped' | 'failed';
  source: 'vision_and_text' | 'text_only';
  likelyCategory: ItemCategory;
  observedColors: string[];
  shapesAndMaterials: string[];
  brandOrMarkings: string[];
  visibleText: string[];
  distinctiveCharacteristics: string[];
  uncertainOrUnobservableDetails: string[];
  structuredDescription: string;
  errorMessage?: string;
}

export type MatchingMode = 'image_to_image' | 'text_to_text' | 'text_to_image';

export interface CandidateMatchResult {
  lostItemId: string;
  foundItemId: string;
  lostUserId: string;
  foundUserId: string;
  matchingMode: MatchingMode;
  matchScore: number;
  confidenceLevel: 'high' | 'medium' | 'low';
  scoreBreakdown: {
    semanticScore: number;
    visualScore: number | null;
    characteristicScore: number;
    locationScore: number | null;
    temporalScore: number | null;
  };
  matchingCharacteristics: string[];
  conflictingDetails: string[];
  missingInformation: string[];
  explanation: string;
  processingStatus: 'completed' | 'failed';
}

export interface VerificationQuestionSet {
  questions: Array<{ id: string; prompt: string; hint?: string }>;
  privateReferenceCues: string[];
  generatedBy: 'gemini' | 'private_trait_template';
}

export interface VerificationAssessmentResult {
  assessedAt: Date;
  alignmentSummary: string;
  matchedCuesCount: number;
  totalQuestions: number;
  recommendation: 'strong_match' | 'partial_match' | 'insufficient';
  note: string;
}

export type RecoveryWorkflowStage =
  | 'Potential Match'
  | 'Awaiting Verification'
  | 'Verification Submitted'
  | 'Awaiting Human Approval'
  | 'Recovery Scheduled'
  | 'Handover Completed'
  | 'Cancelled';

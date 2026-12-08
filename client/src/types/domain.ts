export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallet & Keys',
  'Bags & Luggage',
  'Documents & IDs',
  'Jewelry & Watches',
  'Accessories',
  'Clothing',
  'Pets',
  'Other'
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export type ItemReportStatus =
  | 'open'
  | 'potential_match'
  | 'verification_pending'
  | 'verified'
  | 'recovered'
  | 'closed';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  profileImageUrl?: string;
  createdAt: string;
}

export interface ReportEditEntry {
  editedAt: string;
  editedBy: string;
  changedFields: string[];
  summary: string;
}

export interface ItemReport {
  _id: string;
  userId: string;
  reportType: 'lost' | 'found';
  itemName: string;
  category: ItemCategory;
  description: string;
  dateReported: string; // dateLost or dateFound ISO
  approximateTime?: string;
  location: string;
  coordinates?: { type: 'Point'; coordinates: [number, number] };
  imageUrl?: string;
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  hasPrivateClues?: boolean;
  editHistory?: ReportEditEntry[];
  status: ItemReportStatus;
  workflowId?: string | null;
  matchesCreatedCount?: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export type MatchStatus =
  | 'pending_review'
  | 'verification_started'
  | 'verified'
  | 'dismissed'
  | 'recovered';

export type MatchingMode = 'image_to_image' | 'text_to_text' | 'text_to_image';
export type MatchConfidenceLevel = 'high' | 'medium' | 'low';

export interface MatchScoreBreakdown {
  semanticScore: number;
  visualScore: number | null;
  characteristicScore: number;
  locationScore: number | null;
  temporalScore: number | null;
}

export interface VerificationAiAssessment {
  assessedAt: string;
  alignmentSummary: string;
  matchedCuesCount: number;
  totalQuestions: number;
  recommendation: 'strong_match' | 'partial_match' | 'insufficient';
  note: string;
}

export interface AgentWorkflowStep {
  agentName:
    | 'OrchestratorAgent'
    | 'VisionIntelligenceAgent'
    | 'IntelligentMatchingAgent'
    | 'OwnershipVerificationAgent'
    | 'NotificationAgent'
    | 'RecoveryCoordinationAgent';
  status: 'completed' | 'skipped' | 'failed';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: string;
  error?: string;
  resultRef?: string;
}

export interface AgentWorkflowRecord {
  workflowId: string;
  triggerReportType: 'lost' | 'found';
  triggerReportId: string;
  overallStatus: 'running' | 'completed' | 'partial_failure' | 'failed';
  steps: AgentWorkflowStep[];
  matchesCreatedCount: number;
  startedAt: string;
  completedAt?: string;
  totalDurationMs?: number;
}

export interface RecallQuestionItem {
  id: string;
  question: string;
  placeholder: string;
}

export interface DescriptionAssistResult {
  polishedDescription: string;
  suggestedCharacteristics: string[];
  originalDescription: string;
  notes?: string;
}

export interface MatchCandidate {
  id: string;
  lostItem: {
    id: string;
    userId?: string;
    itemName: string;
    category: ItemCategory;
    description: string;
    date: string;
    location: string;
    coordinates?: { type: 'Point'; coordinates: [number, number] };
    imageUrl?: string;
    distinctiveCharacteristics: string[];
  };
  foundItem: {
    id: string;
    userId?: string;
    itemName: string;
    category: ItemCategory;
    description: string;
    date: string;
    location: string;
    coordinates?: { type: 'Point'; coordinates: [number, number] };
    imageUrl?: string;
    distinctiveCharacteristics: string[];
  };
  matchScore: number;
  confidenceLevel?: MatchConfidenceLevel;
  matchingMode?: MatchingMode;
  proximityKm: number | null;
  matchingReasons: string[];
  differencesAndUncertainties: string[];
  missingInformation?: string[];
  scoreBreakdown?: MatchScoreBreakdown;
  explanation: string;
  matchStatus: MatchStatus;
  workflowId?: string;
  createdAt: string;
  isDemo: boolean;
}

export type VerificationStatus =
  | 'pending'
  | 'submitted'
  | 'needs_more_info'
  | 'approved'
  | 'rejected';

export interface VerificationQuestion {
  id: string;
  prompt: string;
  hint?: string;
}

export interface VerificationAttemptHistoryEntry {
  attemptNumber: number;
  submittedAnswers: Array<{ questionId: string; answer: string }>;
  aiAssessment?: VerificationAiAssessment;
  statusAtTime: VerificationStatus;
  additionalCluesAdded?: boolean;
  reviewerNotes?: string;
  submittedAt: string;
}

export interface VerificationSession {
  id: string;
  matchId: string;
  itemName: string;
  questions: VerificationQuestion[];
  submittedAnswers: Array<{ questionId: string; answer: string }>;
  verificationStatus: VerificationStatus;
  aiAssessment?: VerificationAiAssessment;
  attemptCount?: number;
  maxAttempts?: number;
  attemptHistory?: VerificationAttemptHistoryEntry[];
  reviewerNotes?: string;
  updatedAt: string;
  isDemo?: boolean;
}

export type NotificationType =
  | 'potential_match'
  | 'verification_update'
  | 'recovery_update'
  | 'system';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedReportOrMatchId?: string;
  isRead: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export type RecoveryStatus =
  | 'pending'
  | 'verification'
  | 'approved'
  | 'handover_scheduled'
  | 'recovered'
  | 'cancelled';

export interface RecoveryRecord {
  id: string;
  matchId: string;
  itemName: string;
  recoveryStatus: RecoveryStatus;
  handoverLocation?: string;
  proposedHandoverDate?: string;
  coordinationNotes?: string;
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  contactRelayLabel: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

import type { MatchStatus } from '../../models/Match.model.js';
import type { RecoveryStatus } from '../../models/Recovery.model.js';
import type { VerificationStatus } from '../../models/Verification.model.js';
import { recoveryRepository } from '../../repositories/recovery.repository.js';
import type { RecoveryWorkflowStage } from '../types.js';

export const RECOVERY_WORKFLOW_STAGES: readonly RecoveryWorkflowStage[] = [
  'Potential Match',
  'Awaiting Verification',
  'Verification Submitted',
  'Awaiting Human Approval',
  'Recovery Scheduled',
  'Handover Completed',
  'Cancelled'
] as const;

export function deriveStageFromMatchAndRecovery(params: {
  matchStatus: MatchStatus;
  verificationStatus?: VerificationStatus;
  recoveryStatus?: RecoveryStatus;
}): RecoveryWorkflowStage {
  const { matchStatus, verificationStatus, recoveryStatus } = params;

  if (recoveryStatus === 'cancelled' || matchStatus === 'dismissed') {
    return 'Cancelled';
  }
  if (recoveryStatus === 'recovered' || matchStatus === 'recovered') {
    return 'Handover Completed';
  }
  if (recoveryStatus === 'handover_scheduled') {
    return 'Recovery Scheduled';
  }
  if (verificationStatus === 'submitted') {
    return 'Awaiting Human Approval';
  }
  if (verificationStatus === 'approved' || matchStatus === 'verified' || recoveryStatus === 'approved') {
    return 'Recovery Scheduled';
  }
  if (
    verificationStatus === 'pending' ||
    matchStatus === 'verification_started' ||
    recoveryStatus === 'verification'
  ) {
    return 'Awaiting Verification';
  }
  return 'Potential Match';
}

export interface RecoveryCoordinationInput {
  matchId: string;
  lostUserId: string;
  foundUserId: string;
  matchStatus: MatchStatus;
  verificationStatus?: VerificationStatus;
}

export interface RecoveryCoordinationResult {
  recoveryId: string;
  recoveryStatus: RecoveryStatus;
  stage: RecoveryWorkflowStage;
  created: boolean;
}

/**
 * RecoveryCoordinationAgent prepares and tracks human-driven recovery stages.
 * It NEVER autonomously approves ownership or marks an item as recovered.
 */
export const recoveryCoordinationAgent = {
  async prepareOrSyncCoordination(
    input: RecoveryCoordinationInput
  ): Promise<RecoveryCoordinationResult> {
    const existing = await recoveryRepository.findByMatchId(input.matchId);
    if (existing) {
      return {
        recoveryId: existing._id.toString(),
        recoveryStatus: existing.recoveryStatus,
        stage: deriveStageFromMatchAndRecovery({
          matchStatus: input.matchStatus,
          verificationStatus: input.verificationStatus,
          recoveryStatus: existing.recoveryStatus
        }),
        created: false
      };
    }

    const created = await recoveryRepository.create({
      matchId: input.matchId,
      lostItemOwnerId: input.lostUserId,
      foundItemReporterId: input.foundUserId,
      recoveryStatus: 'pending',
      coordinationNotes:
        'AI Detective staged recovery tracking after identifying a high-confidence candidate match. Complete human ownership verification before scheduling handover.'
    });

    return {
      recoveryId: created._id.toString(),
      recoveryStatus: created.recoveryStatus,
      stage: deriveStageFromMatchAndRecovery({
        matchStatus: input.matchStatus,
        verificationStatus: input.verificationStatus,
        recoveryStatus: created.recoveryStatus
      }),
      created: true
    };
  }
};

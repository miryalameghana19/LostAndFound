import type { AuthenticatedUser } from '../api/middlewares/auth.middleware.js';
import type { IRecovery, RecoveryStatus } from '../models/Recovery.model.js';
import { matchRepository } from '../repositories/match.repository.js';
import { recoveryRepository } from '../repositories/recovery.repository.js';
import { notificationService } from './notification.service.js';
import { AppError } from '../utils/appError.js';
import { assertValidObjectId } from '../utils/assertObjectId.js';

const ALLOWED_RECOVERY_TRANSITIONS: Record<RecoveryStatus, RecoveryStatus[]> = {
  pending: ['verification', 'cancelled'],
  verification: ['approved', 'cancelled'],
  approved: ['handover_scheduled', 'cancelled'],
  handover_scheduled: ['recovered', 'cancelled'],
  recovered: [],
  cancelled: []
};

function assertParticipantOrAdmin(recovery: IRecovery, actor: AuthenticatedUser): void {
  const isParticipant =
    recovery.lostItemOwnerId.toString() === actor.id ||
    recovery.foundItemReporterId.toString() === actor.id;
  if (!isParticipant && actor.role !== 'admin') {
    throw new AppError(
      'You are not authorized to access this recovery workflow.',
      403,
      'FORBIDDEN'
    );
  }
}

export const recoveryService = {
  async listForUser(actor: AuthenticatedUser) {
    return recoveryRepository.listForUser(actor.id);
  },

  async getById(id: string, actor: AuthenticatedUser) {
    assertValidObjectId(id, 'recovery');
    const recovery = await recoveryRepository.findById(id);
    if (!recovery) {
      throw new AppError('Recovery record not found.', 404, 'RECOVERY_NOT_FOUND');
    }
    assertParticipantOrAdmin(recovery, actor);
    return recovery;
  },

  async createRecovery(
    actor: AuthenticatedUser,
    input: {
      matchId: string;
      handoverLocation?: string;
      proposedHandoverDate?: Date;
      coordinationNotes?: string;
    }
  ) {
    assertValidObjectId(input.matchId, 'match');
    const match = await matchRepository.findById(input.matchId);
    if (!match) {
      throw new AppError('Match not found.', 404, 'MATCH_NOT_FOUND');
    }

    const isParticipant =
      match.lostUserId.toString() === actor.id || match.foundUserId.toString() === actor.id;
    if (!isParticipant && actor.role !== 'admin') {
      throw new AppError('You are not a participant in this match.', 403, 'FORBIDDEN');
    }

    if (match.matchStatus !== 'verified') {
      throw new AppError(
        'Ownership verification must be approved before initiating recovery coordination.',
        409,
        'VERIFICATION_REQUIRED'
      );
    }

    const existing = await recoveryRepository.findByMatchId(input.matchId);
    if (existing) {
      return existing;
    }

    return recoveryRepository.create({
      matchId: input.matchId,
      lostItemOwnerId: match.lostUserId.toString(),
      foundItemReporterId: match.foundUserId.toString(),
      recoveryStatus: input.handoverLocation ? 'handover_scheduled' : 'approved',
      handoverLocation: input.handoverLocation,
      proposedHandoverDate: input.proposedHandoverDate,
      coordinationNotes: input.coordinationNotes
    });
  },

  async updateRecovery(
    id: string,
    actor: AuthenticatedUser,
    input: {
      recoveryStatus?: RecoveryStatus;
      handoverLocation?: string;
      proposedHandoverDate?: Date;
      coordinationNotes?: string;
      confirmHandover?: boolean;
    }
  ) {
    const existing = await this.getById(id, actor);
    const updates: Partial<IRecovery> = {};

    if (input.handoverLocation !== undefined) updates.handoverLocation = input.handoverLocation;
    if (input.proposedHandoverDate !== undefined) {
      updates.proposedHandoverDate = input.proposedHandoverDate;
    }
    if (input.coordinationNotes !== undefined) updates.coordinationNotes = input.coordinationNotes;

    let ownerConfirmed = existing.ownerConfirmed;
    let finderConfirmed = existing.finderConfirmed;

    if (input.confirmHandover) {
      if (existing.lostItemOwnerId.toString() === actor.id) {
        ownerConfirmed = true;
        updates.ownerConfirmed = true;
      }
      if (existing.foundItemReporterId.toString() === actor.id) {
        finderConfirmed = true;
        updates.finderConfirmed = true;
      }
    }

    if (input.recoveryStatus && input.recoveryStatus !== existing.recoveryStatus) {
      const allowedNext = ALLOWED_RECOVERY_TRANSITIONS[existing.recoveryStatus] ?? [];
      if (!allowedNext.includes(input.recoveryStatus)) {
        throw new AppError(
          `Invalid recovery status transition from "${existing.recoveryStatus}" to "${input.recoveryStatus}".`,
          409,
          'INVALID_STATUS_TRANSITION'
        );
      }

      if (input.recoveryStatus === 'recovered' && (!ownerConfirmed || !finderConfirmed)) {
        throw new AppError(
          'Both the item owner and finder must confirm handover before marking as recovered.',
          409,
          'DUAL_CONFIRMATION_REQUIRED'
        );
      }

      updates.recoveryStatus = input.recoveryStatus;
      if (input.recoveryStatus === 'recovered') {
        updates.recoveredAt = new Date();
      }
    }

    const updated = await recoveryRepository.updateById(id, updates);
    if (!updated) {
      throw new AppError('Recovery record not found.', 404, 'RECOVERY_NOT_FOUND');
    }

    if (updated.recoveryStatus === 'recovered') {
      await matchRepository.updateStatus(existing.matchId.toString(), 'recovered');
    }

    if (input.recoveryStatus || input.handoverLocation) {
      const recipients = [
        existing.lostItemOwnerId.toString(),
        existing.foundItemReporterId.toString()
      ].filter((uid) => uid !== actor.id);

      await Promise.all(
        recipients.map((recipientUserId) =>
          notificationService
            .createAndDispatch({
              recipientUserId,
              type: 'recovery_update',
              title:
                updated.recoveryStatus === 'recovered'
                  ? 'Item Recovery Confirmed'
                  : 'Recovery Handover Updated',
              message:
                updated.recoveryStatus === 'recovered'
                  ? 'Handover has been confirmed by both parties. Case marked as recovered.'
                  : `Recovery coordination updated (${updated.recoveryStatus.replace('_', ' ')}).`,
              relatedReportOrMatchId: existing.matchId.toString()
            })
            .catch(() => undefined)
        )
      );
    }

    return updated;
  }
};

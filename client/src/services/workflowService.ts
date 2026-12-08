import { apiRequest } from './apiClient';
import {
  DEMO_MATCHES,
  DEMO_NOTIFICATIONS,
  DEMO_RECOVERIES,
  DEMO_VERIFICATIONS
} from '@/data/mockData';
import type {
  MatchCandidate,
  NotificationItem,
  RecoveryRecord,
  VerificationSession
} from '@/types/domain';

function mapRawMatch(raw: unknown): MatchCandidate {
  const m = raw as Record<string, unknown>;
  const lost = (m.lostItemId ?? {}) as Record<string, unknown>;
  const found = (m.foundItemId ?? {}) as Record<string, unknown>;
  return {
    id: String(m._id),
    lostItem: {
      id: String(lost._id ?? ''),
      userId: lost.userId ? String(lost.userId) : undefined,
      itemName: String(lost.itemName ?? 'Lost Item'),
      category: (lost.category as MatchCandidate['lostItem']['category']) ?? 'Other',
      description: String(lost.description ?? ''),
      date: String(lost.dateLost ?? m.createdAt ?? ''),
      location: String(lost.location ?? 'Unknown'),
      coordinates: lost.coordinates as MatchCandidate['lostItem']['coordinates'],
      imageUrl: lost.imageUrl ? String(lost.imageUrl) : undefined,
      distinctiveCharacteristics: Array.isArray(lost.distinctiveCharacteristics)
        ? (lost.distinctiveCharacteristics as string[])
        : []
    },
    foundItem: {
      id: String(found._id ?? ''),
      userId: found.userId ? String(found.userId) : undefined,
      itemName: String(found.itemName ?? 'Found Item'),
      category: (found.category as MatchCandidate['foundItem']['category']) ?? 'Other',
      description: String(found.description ?? ''),
      date: String(found.dateFound ?? m.createdAt ?? ''),
      location: String(found.location ?? 'Unknown'),
      coordinates: found.coordinates as MatchCandidate['foundItem']['coordinates'],
      imageUrl: found.imageUrl ? String(found.imageUrl) : undefined,
      distinctiveCharacteristics: Array.isArray(found.distinctiveCharacteristics)
        ? (found.distinctiveCharacteristics as string[])
        : []
    },
    matchScore: typeof m.matchScore === 'number' ? m.matchScore : 0,
    confidenceLevel: m.confidenceLevel as MatchCandidate['confidenceLevel'],
    matchingMode: m.matchingMode as MatchCandidate['matchingMode'],
    proximityKm: typeof m.distanceKm === 'number' ? m.distanceKm : null,
    matchingReasons: Array.isArray(m.matchingReasons) ? (m.matchingReasons as string[]) : [],
    differencesAndUncertainties: Array.isArray(m.differences) ? (m.differences as string[]) : [],
    missingInformation: Array.isArray(m.missingInformation)
      ? (m.missingInformation as string[])
      : undefined,
    scoreBreakdown: m.scoreBreakdown as MatchCandidate['scoreBreakdown'],
    explanation: String(m.explanation ?? 'Pending match review.'),
    matchStatus: (m.matchStatus as MatchCandidate['matchStatus']) ?? 'pending_review',
    workflowId: m.workflowId ? String(m.workflowId) : undefined,
    createdAt: String(m.createdAt ?? ''),
    isDemo: false
  };
}

export const workflowService = {
  async listMyMatches(): Promise<MatchCandidate[]> {
    const data = await apiRequest<{ items: unknown[] }>('/matches');
    return (data.items ?? []).map(mapRawMatch);
  },

  async listMatches(isAuthenticated: boolean): Promise<{ items: MatchCandidate[]; isDemo: boolean }> {
    if (!isAuthenticated) {
      return { items: [], isDemo: false };
    }
    const items = await this.listMyMatches();
    return { items, isDemo: false };
  },

  getDemoMatches(): MatchCandidate[] {
    return DEMO_MATCHES;
  },

  async getMatchById(id: string, isAuthenticated: boolean): Promise<MatchCandidate | null> {
    if (!isAuthenticated) return null;
    if (id.startsWith('demo-')) {
      return DEMO_MATCHES.find((m) => m.id === id) ?? null;
    }
    const res = await apiRequest<{ match: unknown }>(`/matches/${id}`);
    return res.match ? mapRawMatch(res.match) : null;
  },

  async listMyVerifications(): Promise<VerificationSession[]> {
    const res = await apiRequest<{ items: Array<Record<string, unknown>> }>('/verifications');
    return (res.items ?? []).map((v) => ({
      id: String(v._id),
      matchId: String(v.matchId),
      itemName: 'Matched Item',
      questions: (v.questions as VerificationSession['questions']) ?? [],
      submittedAnswers: (v.submittedAnswers as VerificationSession['submittedAnswers']) ?? [],
      verificationStatus:
        (v.verificationStatus as VerificationSession['verificationStatus']) ?? 'pending',
      aiAssessment: v.aiAssessment as VerificationSession['aiAssessment'],
      attemptCount: typeof v.attemptCount === 'number' ? v.attemptCount : undefined,
      maxAttempts: typeof v.maxAttempts === 'number' ? v.maxAttempts : undefined,
      attemptHistory: (v.attemptHistory as VerificationSession['attemptHistory']) ?? [],
      reviewerNotes: v.reviewerNotes ? String(v.reviewerNotes) : undefined,
      updatedAt: String(v.updatedAt ?? new Date().toISOString()),
      isDemo: false
    }));
  },

  async getVerificationForMatch(
    matchId: string,
    isAuthenticated: boolean
  ): Promise<VerificationSession> {
    if (matchId.startsWith('demo-') && DEMO_VERIFICATIONS[matchId]) {
      return DEMO_VERIFICATIONS[matchId];
    }

    if (isAuthenticated && !matchId.startsWith('demo-')) {
      const res = await apiRequest<{ verification: Record<string, unknown> }>('/verifications', {
        method: 'POST',
        body: { matchId }
      });
      const v = res.verification;
      return {
        id: String(v._id),
        matchId: String(v.matchId),
        itemName: 'Matched Item',
        questions: (v.questions as VerificationSession['questions']) ?? [],
        submittedAnswers: (v.submittedAnswers as VerificationSession['submittedAnswers']) ?? [],
        verificationStatus:
          (v.verificationStatus as VerificationSession['verificationStatus']) ?? 'pending',
        aiAssessment: v.aiAssessment as VerificationSession['aiAssessment'],
        attemptCount: typeof v.attemptCount === 'number' ? v.attemptCount : undefined,
        maxAttempts: typeof v.maxAttempts === 'number' ? v.maxAttempts : undefined,
        attemptHistory: (v.attemptHistory as VerificationSession['attemptHistory']) ?? [],
        reviewerNotes: v.reviewerNotes ? String(v.reviewerNotes) : undefined,
        updatedAt: String(v.updatedAt ?? new Date().toISOString()),
        isDemo: false
      };
    }

    return DEMO_VERIFICATIONS['demo-match-1'];
  },

  async submitVerificationAnswers(
    session: VerificationSession,
    answers: Array<{ questionId: string; answer: string }>,
    isAuthenticated: boolean
  ): Promise<VerificationSession> {
    if (isAuthenticated && !session.isDemo) {
      const res = await apiRequest<{ verification: Record<string, unknown> }>(
        `/verifications/${session.id}/submit`,
        {
          method: 'POST',
          body: { answers }
        }
      );
      const v = res.verification;
      return {
        ...session,
        submittedAnswers: answers,
        verificationStatus:
          (v.verificationStatus as VerificationSession['verificationStatus']) ?? 'submitted',
        aiAssessment: v.aiAssessment as VerificationSession['aiAssessment'],
        attemptCount: typeof v.attemptCount === 'number' ? v.attemptCount : session.attemptCount,
        maxAttempts: typeof v.maxAttempts === 'number' ? v.maxAttempts : session.maxAttempts,
        attemptHistory: (v.attemptHistory as VerificationSession['attemptHistory']) ?? session.attemptHistory,
        updatedAt: String(v.updatedAt ?? new Date().toISOString()),
        isDemo: false
      };
    }

    return {
      ...session,
      submittedAnswers: answers,
      verificationStatus: 'submitted',
      updatedAt: new Date().toISOString(),
      isDemo: true
    };
  },

  async retryVerification(
    session: VerificationSession,
    answers: Array<{ questionId: string; answer: string }>,
    updatedClues: string[],
    isAuthenticated: boolean
  ): Promise<VerificationSession> {
    if (isAuthenticated && !session.isDemo) {
      const res = await apiRequest<{ verification: Record<string, unknown> }>(
        `/verifications/${session.id}/retry`,
        {
          method: 'POST',
          body: {
            answers,
            updatedClues: updatedClues.length > 0 ? updatedClues : undefined
          }
        }
      );
      const v = res.verification;
      return {
        ...session,
        submittedAnswers: answers,
        verificationStatus:
          (v.verificationStatus as VerificationSession['verificationStatus']) ?? 'submitted',
        aiAssessment: v.aiAssessment as VerificationSession['aiAssessment'],
        attemptCount: typeof v.attemptCount === 'number' ? v.attemptCount : (session.attemptCount ?? 0) + 1,
        maxAttempts: typeof v.maxAttempts === 'number' ? v.maxAttempts : session.maxAttempts,
        attemptHistory: (v.attemptHistory as VerificationSession['attemptHistory']) ?? session.attemptHistory,
        updatedAt: String(v.updatedAt ?? new Date().toISOString()),
        isDemo: false
      };
    }

    const nextAttempt = (session.attemptCount ?? 1) + 1;
    return {
      ...session,
      submittedAnswers: answers,
      verificationStatus: 'submitted',
      attemptCount: nextAttempt,
      attemptHistory: [
        ...(session.attemptHistory ?? []),
        {
          attemptNumber: nextAttempt,
          submittedAnswers: answers,
          statusAtTime: 'submitted',
          additionalCluesAdded: updatedClues.length > 0,
          submittedAt: new Date().toISOString()
        }
      ],
      updatedAt: new Date().toISOString(),
      isDemo: true
    };
  },

  async listMyNotifications(): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    const res = await apiRequest<{
      items: Array<Record<string, unknown>>;
      unreadCount: number;
    }>('/notifications');
    const mapped: NotificationItem[] = (res.items ?? []).map((n) => ({
      id: String(n._id),
      type: n.type as NotificationItem['type'],
      title: String(n.title),
      message: String(n.message),
      relatedReportOrMatchId: n.relatedReportOrMatchId
        ? String(n.relatedReportOrMatchId)
        : undefined,
      isRead: Boolean(n.isRead),
      createdAt: String(n.createdAt),
      isDemo: false
    }));
    return { items: mapped, unreadCount: res.unreadCount ?? 0 };
  },

  async listNotifications(
    isAuthenticated: boolean
  ): Promise<{ items: NotificationItem[]; unreadCount: number; isDemo: boolean }> {
    if (!isAuthenticated) {
      return { items: [], unreadCount: 0, isDemo: false };
    }
    const res = await this.listMyNotifications();
    return { ...res, isDemo: false };
  },

  getDemoNotifications(): NotificationItem[] {
    return DEMO_NOTIFICATIONS;
  },

  async markNotificationRead(id: string, isAuthenticated: boolean): Promise<void> {
    if (!isAuthenticated || id.startsWith('demo-')) return;
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead(isAuthenticated: boolean): Promise<void> {
    if (!isAuthenticated) return;
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
  },

  async listMyRecoveries(): Promise<RecoveryRecord[]> {
    const res = await apiRequest<{ items: Array<Record<string, unknown>> }>('/recoveries');
    return (res.items ?? []).map((r) => ({
      id: String(r._id),
      matchId: String(r.matchId),
      itemName: 'Verified Recovery Case',
      recoveryStatus: r.recoveryStatus as RecoveryRecord['recoveryStatus'],
      handoverLocation: r.handoverLocation ? String(r.handoverLocation) : undefined,
      proposedHandoverDate: r.proposedHandoverDate ? String(r.proposedHandoverDate) : undefined,
      coordinationNotes: r.coordinationNotes ? String(r.coordinationNotes) : undefined,
      ownerConfirmed: Boolean(r.ownerConfirmed),
      finderConfirmed: Boolean(r.finderConfirmed),
      contactRelayLabel: 'Protected Case Relay (Server Verified)',
      updatedAt: String(r.updatedAt),
      isDemo: false
    }));
  },

  async listRecoveries(isAuthenticated: boolean): Promise<{ items: RecoveryRecord[]; isDemo: boolean }> {
    if (!isAuthenticated) {
      return { items: [], isDemo: false };
    }
    const items = await this.listMyRecoveries();
    return { items, isDemo: false };
  },

  getDemoRecoveries(): RecoveryRecord[] {
    return DEMO_RECOVERIES;
  }
};

import crypto from 'node:crypto';
import type { IAgentWorkflow } from '../../models/AgentWorkflow.model.js';
import type { IFoundItem } from '../../models/FoundItem.model.js';
import type { ILostItem } from '../../models/LostItem.model.js';
import { agentWorkflowRepository } from '../../repositories/agentWorkflow.repository.js';
import { foundItemRepository } from '../../repositories/foundItem.repository.js';
import { lostItemRepository } from '../../repositories/lostItem.repository.js';
import { matchRepository } from '../../repositories/match.repository.js';
import { AppError } from '../../utils/appError.js';
import type {
  AgentStepRecord,
  CandidateMatchResult,
  VisionAnalysisResult,
  WorkflowOverallStatus
} from '../types.js';
import { intelligentMatchingAgent, toSnapshot } from './intelligentMatching.agent.js';
import { notificationAgent } from './notification.agent.js';
import { recoveryCoordinationAgent } from './recoveryCoordination.agent.js';
import { visionIntelligenceAgent } from './visionIntelligence.agent.js';

export interface RunInvestigationInput {
  reportType: 'lost' | 'found';
  reportId: string;
  actorUserId: string;
  forceRefresh?: boolean;
}

export interface RunInvestigationOutput {
  workflow: IAgentWorkflow;
  matchesCreatedCount: number;
  matches: CandidateMatchResult[];
  reusedRunningWorkflow: boolean;
}

const MIN_STORE_MATCH_SCORE = 35;
const MIN_NOTIFY_MATCH_SCORE = 55;
const MIN_RECOVERY_STAGE_SCORE = 70;
const MAX_CANDIDATE_POOL = 15;
const MAX_AI_COMPARISONS = 8;

async function fetchCandidateReports(
  reportType: 'lost' | 'found',
  sourceDoc: ILostItem | IFoundItem
): Promise<Array<ILostItem | IFoundItem>> {
  const targetRepo = reportType === 'lost' ? foundItemRepository : lostItemRepository;
  const statuses = ['open', 'potential_match'] as const;
  const commonQuery = {
    excludeUserId: sourceDoc.userId.toString(),
    sortBy: 'created_desc' as const,
    page: 1,
    limit: MAX_CANDIDATE_POOL
  };
  const sameCategory = await targetRepo.list({
    ...commonQuery,
    category: sourceDoc.category,
    statuses: [...statuses]
  });

  const seenIds = new Set<string>();
  const combined: Array<ILostItem | IFoundItem> = [];

  const pushUnique = (docs: Array<ILostItem | IFoundItem>) => {
    for (const item of docs) {
      const id = item._id.toString();
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      combined.push(item);
      if (combined.length >= MAX_CANDIDATE_POOL) break;
    }
  };

  pushUnique(sameCategory.items);
  if (combined.length < Math.min(5, MAX_CANDIDATE_POOL)) {
    const broader = await targetRepo.list({
      ...commonQuery,
      statuses: [...statuses]
    });
    pushUnique(broader.items);
  }

  return combined;
}

export const orchestratorAgent = {
  async runReportInvestigationWorkflow(
    input: RunInvestigationInput
  ): Promise<RunInvestigationOutput> {
    const { reportType, reportId, actorUserId, forceRefresh = false } = input;

    const existingRunning = await agentWorkflowRepository.findRunningForReport(
      reportType,
      reportId
    );
    if (existingRunning) {
      return {
        workflow: existingRunning,
        matchesCreatedCount: existingRunning.matchesCreatedCount,
        matches: [],
        reusedRunningWorkflow: true
      };
    }

    const sourceDoc =
      reportType === 'lost'
        ? await lostItemRepository.findById(reportId)
        : await foundItemRepository.findById(reportId);

    if (!sourceDoc) {
      throw new AppError('Target report could not be found for AI analysis.', 404, 'REPORT_NOT_FOUND');
    }

    const workflowStartedAt = new Date();
    const workflowId = `wf_${crypto.randomBytes(6).toString('hex')}`;

    await agentWorkflowRepository.create({
      workflowId,
      triggerReportType: reportType,
      triggerReportId: reportId,
      triggerUserId: actorUserId,
      startedAt: workflowStartedAt
    });

    const steps: AgentStepRecord[] = [];
    let visionResult: VisionAnalysisResult | undefined = sourceDoc.aiAnalysis as
      | VisionAnalysisResult
      | undefined;

    // Step 1: Orchestrator initialized
    const initTime = new Date();
    steps.push({
      agentName: 'OrchestratorAgent',
      status: 'completed',
      startedAt: workflowStartedAt,
      completedAt: initTime,
      durationMs: Math.max(0, initTime.getTime() - workflowStartedAt.getTime()),
      summary: `Started investigation workflow for ${reportType} report "${sourceDoc.itemName}".`
    });

    // Step 2: VisionIntelligenceAgent
    const visionStart = new Date();
    try {
      const canReuseCachedVision = !forceRefresh && visionResult?.status === 'completed';
      if (canReuseCachedVision && visionResult) {
        const visionEnd = new Date();
        steps.push({
          agentName: 'VisionIntelligenceAgent',
          status: 'completed',
          startedAt: visionStart,
          completedAt: visionEnd,
          durationMs: Math.max(0, visionEnd.getTime() - visionStart.getTime()),
          summary: `Reused cached ${visionResult.source} analysis for "${sourceDoc.itemName}".`,
          resultRef: reportId
        });
      } else {
        visionResult = await visionIntelligenceAgent.execute({
          reportId,
          reportType,
          itemName: sourceDoc.itemName,
          category: sourceDoc.category,
          description: sourceDoc.description,
          distinctiveCharacteristics: sourceDoc.distinctiveCharacteristics ?? [],
          imageMetadata: sourceDoc.imageMetadata
        });

        const visionEnd = new Date();
        const analysisToSave = {
          ...visionResult,
          analyzedAt: visionEnd
        };

        if (reportType === 'lost') {
          await lostItemRepository.updateById(reportId, {
            aiAnalysis: analysisToSave
          } as Partial<ILostItem>);
        } else {
          await foundItemRepository.updateById(reportId, {
            aiAnalysis: analysisToSave
          } as Partial<IFoundItem>);
        }

        steps.push({
          agentName: 'VisionIntelligenceAgent',
          status: visionResult.status === 'failed' ? 'failed' : 'completed',
          startedAt: visionStart,
          completedAt: visionEnd,
          durationMs: Math.max(0, visionEnd.getTime() - visionStart.getTime()),
          summary:
            visionResult.status === 'failed'
              ? `Vision/text extraction failed: ${visionResult.errorMessage ?? 'AI unavailable'}`
              : `Extracted structured attributes via ${visionResult.source}.`,
          error: visionResult.errorMessage,
          resultRef: reportId
        });
      }
    } catch (error) {
      const visionEnd = new Date();
      steps.push({
        agentName: 'VisionIntelligenceAgent',
        status: 'failed',
        startedAt: visionStart,
        completedAt: visionEnd,
        durationMs: Math.max(0, visionEnd.getTime() - visionStart.getTime()),
        summary: 'VisionIntelligenceAgent encountered an unexpected error.',
        error: error instanceof Error ? error.message : 'Unknown vision error'
      });
    }

    // Build enriched source snapshot using freshly extracted AI summary if available
    const sourceSnapshot = toSnapshot(sourceDoc, reportType);
    if (visionResult?.status === 'completed') {
      sourceSnapshot.aiSummary = visionResult.structuredDescription;
      sourceSnapshot.observedColors = visionResult.observedColors;
      sourceSnapshot.brandOrMarkings = visionResult.brandOrMarkings;
    }

    // Step 3: IntelligentMatchingAgent
    const matchStart = new Date();
    let candidateMatches: CandidateMatchResult[] = [];
    let persistedMatches: Array<{ matchId: string; candidate: CandidateMatchResult }> = [];
    let matchingFailed = false;

    try {
      const candidates = await fetchCandidateReports(reportType, sourceDoc);
      if (candidates.length === 0) {
        const matchEnd = new Date();
        steps.push({
          agentName: 'IntelligentMatchingAgent',
          status: 'skipped',
          startedAt: matchStart,
          completedAt: matchEnd,
          durationMs: Math.max(0, matchEnd.getTime() - matchStart.getTime()),
          summary: `No counterpart ${reportType === 'lost' ? 'found' : 'lost'} reports available to compare yet.`
        });
      } else {
        const candidateSnapshots = candidates.map((doc) =>
          toSnapshot(doc, reportType === 'lost' ? 'found' : 'lost')
        );
        const matchingOutput = await intelligentMatchingAgent.execute(
          sourceSnapshot,
          candidateSnapshots,
          MAX_AI_COMPARISONS
        );
        candidateMatches = matchingOutput.matches;

        const qualifying = candidateMatches.filter(
          (m) => m.processingStatus === 'completed' && m.matchScore >= MIN_STORE_MATCH_SCORE
        );

        for (const candidate of qualifying) {
          const saved = await matchRepository.upsertMatch({
            lostItemId: candidate.lostItemId,
            foundItemId: candidate.foundItemId,
            lostUserId: candidate.lostUserId,
            foundUserId: candidate.foundUserId,
            matchScore: candidate.matchScore,
            confidenceLevel: candidate.confidenceLevel,
            matchingMode: candidate.matchingMode,
            matchingReasons: candidate.matchingCharacteristics,
            differences: candidate.conflictingDetails,
            missingInformation: candidate.missingInformation,
            scoreBreakdown: candidate.scoreBreakdown,
            explanation: candidate.explanation,
            workflowId
          });

          persistedMatches.push({ matchId: saved._id.toString(), candidate });
        }

        if (persistedMatches.length > 0 && sourceDoc.status === 'open') {
          if (reportType === 'lost') {
            await lostItemRepository.updateById(reportId, { status: 'potential_match' });
          } else {
            await foundItemRepository.updateById(reportId, { status: 'potential_match' });
          }
        }

        const matchEnd = new Date();
        const completedComparisons = candidateMatches.filter((m) => m.processingStatus === 'completed').length;
        matchingFailed = completedComparisons === 0 && matchingOutput.failedCount > 0;

        steps.push({
          agentName: 'IntelligentMatchingAgent',
          status: matchingFailed ? 'failed' : 'completed',
          startedAt: matchStart,
          completedAt: matchEnd,
          durationMs: Math.max(0, matchEnd.getTime() - matchStart.getTime()),
          summary: matchingFailed
            ? `Failed to evaluate ${matchingOutput.failedCount} candidate report(s) due to AI service failure.`
            : `Evaluated ${completedComparisons} candidate(s); persisted ${persistedMatches.length} ranked match(es).`,
          error: matchingFailed ? 'All Gemini candidate comparisons failed.' : undefined
        });
      }
    } catch (error) {
      matchingFailed = true;
      const matchEnd = new Date();
      steps.push({
        agentName: 'IntelligentMatchingAgent',
        status: 'failed',
        startedAt: matchStart,
        completedAt: matchEnd,
        durationMs: Math.max(0, matchEnd.getTime() - matchStart.getTime()),
        summary: 'IntelligentMatchingAgent failed unexpectedly.',
        error: error instanceof Error ? error.message : 'Unknown matching error'
      });
    }

    // Step 4: NotificationAgent
    const notifyStart = new Date();
    const notifiable = persistedMatches.filter(
      (entry) => entry.candidate.matchScore >= MIN_NOTIFY_MATCH_SCORE
    );
    if (notifiable.length === 0) {
      const notifyEnd = new Date();
      steps.push({
        agentName: 'NotificationAgent',
        status: 'skipped',
        startedAt: notifyStart,
        completedAt: notifyEnd,
        durationMs: Math.max(0, notifyEnd.getTime() - notifyStart.getTime()),
        summary: 'No matches met the notification threshold (score >= 55).'
      });
    } else {
      try {
        let sentCount = 0;
        let dedupCount = 0;

        for (const { matchId, candidate } of notifiable) {
          const message = `AI Detective found a ${candidate.confidenceLevel}-confidence candidate match (${candidate.matchScore}%) for "${sourceDoc.itemName}". Review details and start ownership verification if it looks right.`;

          const [lostRes, foundRes] = await Promise.all([
            notificationAgent.notifyUser({
              recipientUserId: candidate.lostUserId,
              type: 'potential_match',
              title: 'Potential Lost Item Match Detected',
              message,
              relatedReportOrMatchId: matchId
            }),
            notificationAgent.notifyUser({
              recipientUserId: candidate.foundUserId,
              type: 'potential_match',
              title: 'Potential Match for Found Report',
              message,
              relatedReportOrMatchId: matchId
            })
          ]);

          for (const res of [lostRes, foundRes]) {
            if (res.created) sentCount += 1;
            if (res.deduplicated) dedupCount += 1;
          }
        }

        const notifyEnd = new Date();
        steps.push({
          agentName: 'NotificationAgent',
          status: 'completed',
          startedAt: notifyStart,
          completedAt: notifyEnd,
          durationMs: Math.max(0, notifyEnd.getTime() - notifyStart.getTime()),
          summary: `Dispatched ${sentCount} notification(s) (${dedupCount} deduplicated) across ${notifiable.length} match(es).`
        });
      } catch (error) {
        const notifyEnd = new Date();
        steps.push({
          agentName: 'NotificationAgent',
          status: 'failed',
          startedAt: notifyStart,
          completedAt: notifyEnd,
          durationMs: Math.max(0, notifyEnd.getTime() - notifyStart.getTime()),
          summary: 'NotificationAgent encountered a delivery failure.',
          error: error instanceof Error ? error.message : 'Unknown notification error'
        });
      }
    }

    // Step 5: RecoveryCoordinationAgent (only prepares initial tracking for strong candidates; never auto-recovers)
    const recoveryStart = new Date();
    const highConfidenceMatches = persistedMatches.filter(
      (entry) => entry.candidate.matchScore >= MIN_RECOVERY_STAGE_SCORE
    );

    if (highConfidenceMatches.length === 0) {
      const recoveryEnd = new Date();
      steps.push({
        agentName: 'RecoveryCoordinationAgent',
        status: 'skipped',
        startedAt: recoveryStart,
        completedAt: recoveryEnd,
        durationMs: Math.max(0, recoveryEnd.getTime() - recoveryStart.getTime()),
        summary: 'No matches reached >= 70 score to pre-stage recovery coordination.'
      });
    } else {
      try {
        let stagedCount = 0;
        for (const { matchId, candidate } of highConfidenceMatches) {
          const synced = await recoveryCoordinationAgent.prepareOrSyncCoordination({
            matchId,
            lostUserId: candidate.lostUserId,
            foundUserId: candidate.foundUserId,
            matchStatus: 'pending_review'
          });
          if (synced.created) stagedCount += 1;
        }
        const recoveryEnd = new Date();
        steps.push({
          agentName: 'RecoveryCoordinationAgent',
          status: 'completed',
          startedAt: recoveryStart,
          completedAt: recoveryEnd,
          durationMs: Math.max(0, recoveryEnd.getTime() - recoveryStart.getTime()),
          summary: `Prepared recovery tracking for ${highConfidenceMatches.length} high-confidence match(es) (${stagedCount} newly staged, awaiting human verification).`
        });
      } catch (error) {
        const recoveryEnd = new Date();
        steps.push({
          agentName: 'RecoveryCoordinationAgent',
          status: 'failed',
          startedAt: recoveryStart,
          completedAt: recoveryEnd,
          durationMs: Math.max(0, recoveryEnd.getTime() - recoveryStart.getTime()),
          summary: 'RecoveryCoordinationAgent failed to stage coordination state.',
          error: error instanceof Error ? error.message : 'Unknown recovery coordination error'
        });
      }
    }

    const failedSteps = steps.filter((s) => s.status === 'failed').length;
    const visionFailed = steps.some(
      (s) => s.agentName === 'VisionIntelligenceAgent' && s.status === 'failed'
    );

    let overallStatus: WorkflowOverallStatus = 'completed';
    if (visionFailed && matchingFailed) {
      overallStatus = 'failed';
    } else if (failedSteps > 0) {
      overallStatus = 'partial_failure';
    }

    const workflowCompletedAt = new Date();
    const totalDurationMs = Math.max(0, workflowCompletedAt.getTime() - workflowStartedAt.getTime());

    const completedWorkflow = await agentWorkflowRepository.completeWorkflow(workflowId, {
      overallStatus,
      steps,
      matchesCreatedCount: persistedMatches.length,
      completedAt: workflowCompletedAt,
      totalDurationMs
    });

    return {
      workflow: completedWorkflow ?? (await agentWorkflowRepository.findByWorkflowId(workflowId))!,
      matchesCreatedCount: persistedMatches.length,
      matches: candidateMatches,
      reusedRunningWorkflow: false
    };
  }
};

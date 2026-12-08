import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { DemoNoticeBanner, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { workflowService } from '@/services/workflowService';
import type { VerificationSession, VerificationStatus } from '@/types/domain';

export function OwnershipVerificationPage() {
  const { matchId = 'demo-match-1' } = useParams();
  const { isAuthenticated } = useAuth();
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [additionalClue, setAdditionalClue] = useState('');
  const [isRetryingMode, setIsRetryingMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    workflowService
      .getVerificationForMatch(matchId, isAuthenticated)
      .then((res) => {
        if (!active) return;
        setSession(res);
        const initialAnswers: Record<string, string> = {};
        res.submittedAnswers.forEach((a) => {
          initialAnswers[a.questionId] = a.answer;
        });
        setAnswers(initialAnswers);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to prepare ownership verification.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, isAuthenticated]);

  if (loading) {
    return <LoadingState message="Preparing ownership verification questions..." />;
  }
  if (!session) {
    return (
      <ErrorState
        title="Ownership Verification Unavailable"
        message={loadError || 'The verification session could not be prepared.'}
        action={
          <Link
            to="/matches"
            className="rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white"
          >
            Back to Matches
          </Link>
        }
      />
    );
  }

  const answeredCount = session.questions.filter(
    (q) => (answers[q.id] ?? '').trim().length > 0
  ).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const missing = session.questions.some((q) => !(answers[q.id] ?? '').trim());
    if (missing) {
      setError('Please answer every verification question before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = session.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id].trim()
      }));

      const updated = isRetryingMode
        ? await workflowService.retryVerification(
            session,
            payload,
            additionalClue.trim() ? [additionalClue.trim()] : [],
            isAuthenticated
          )
        : await workflowService.submitVerificationAnswers(session, payload, isAuthenticated);

      setSession(updated);
      setIsRetryingMode(false);
      setAdditionalClue('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit verification answers.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewStatus = (status: VerificationStatus) => {
    setSession((prev) => (prev ? { ...prev, verificationStatus: status } : prev));
  };

  const attemptsUsed = session.attemptCount ?? (session.submittedAnswers.length > 0 ? 1 : 0);
  const maxAttempts = session.maxAttempts ?? 3;
  const canRetry =
    session.verificationStatus === 'needs_more_info' &&
    attemptsUsed < maxAttempts;

  const statusTone =
    session.verificationStatus === 'approved'
      ? 'success'
      : session.verificationStatus === 'rejected'
        ? 'danger'
        : session.verificationStatus === 'submitted'
          ? 'info'
          : 'warning';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-ink-primary">
            Ownership Verification
          </h1>
          <p className="text-sm text-ink-secondary">
            Case: <strong className="text-ink-primary">{session.itemName}</strong>
          </p>
        </div>
        <StatusBadge
          label={`Status: ${session.verificationStatus.toUpperCase()}`}
          tone={statusTone}
        />
      </div>

      {session.isDemo && (
        <DemoNoticeBanner
          title="Demo Verification Flow"
          message="Similarity scores never auto-approve ownership. You can submit responses and preview Pending, Approved, and Rejected states."
        />
      )}

      {/* Instructions & Progress */}
      <GlassCard className="space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-cyan" aria-hidden="true" />
          <div className="space-y-1 text-sm text-ink-secondary">
            <p className="font-semibold text-ink-primary">Verification Instructions</p>
            <p>
              Answer the hidden-trait questions below based on details only the rightful owner
              would know. Submissions enter review and are never approved solely by image
              similarity.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-ink-muted">
            <span>Question Progress</span>
            <span>
              {answeredCount} / {session.questions.length} answered
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full bg-accent-primary transition-all duration-300"
              style={{
                width: `${
                  session.questions.length > 0
                    ? Math.round((answeredCount / session.questions.length) * 100)
                    : 0
                }%`
              }}
            />
          </div>
        </div>
      </GlassCard>

      {/* Status-Specific Views */}
      {session.aiAssessment && (
        <GlassCard className="border-border-strong bg-subtle space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-cyan">
              AI Advisory Ownership Assessment
            </span>
            <StatusBadge
              label={`${session.aiAssessment.recommendation.replace('_', ' ')} (${session.aiAssessment.matchedCuesCount}/${session.aiAssessment.totalQuestions})`}
              tone={
                session.aiAssessment.recommendation === 'strong_match'
                  ? 'success'
                  : session.aiAssessment.recommendation === 'partial_match'
                    ? 'info'
                    : 'warning'
              }
            />
          </div>
          <p className="text-sm text-ink-primary">{session.aiAssessment.alignmentSummary}</p>
          <p className="text-xs text-ink-muted">{session.aiAssessment.note}</p>
        </GlassCard>
      )}

      {session.verificationStatus === 'submitted' && (
        <GlassCard className="border-status-info/40 bg-status-info/10 space-y-3">
          <div className="flex items-center gap-2 text-alert-info font-semibold">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span>Verification Pending Review</span>
          </div>
          <p className="text-sm text-ink-secondary">
            Your answers have been recorded for review. Ownership is not confirmed until the
            hidden traits are verified.
          </p>
        </GlassCard>
      )}

      {session.verificationStatus === 'approved' && (
        <GlassCard className="border-status-success/40 bg-status-success/10 space-y-4">
          <div className="flex items-center gap-2 text-alert-success font-semibold">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>Ownership Verified &amp; Approved</span>
          </div>
          <p className="text-sm text-ink-secondary">
            {session.reviewerNotes ||
              'Your identifying details matched the hidden item cues. You may proceed to safe handover coordination.'}
          </p>
          <Link
            to={`/recovery/${session.matchId}`}
            className="inline-flex items-center gap-2 rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-semibold text-white shadow-glow"
          >
            Proceed to Recovery Coordination
          </Link>
        </GlassCard>
      )}

      {session.verificationStatus === 'needs_more_info' && !isRetryingMode && (
        <GlassCard className="border-status-warning/40 bg-status-warning/10 space-y-3">
          <div className="flex items-center gap-2 text-alert-warning font-semibold">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <span>Additional Details Requested (Human Review Pending)</span>
          </div>
          <p className="text-sm text-ink-secondary">
            The initial assessment could not confirm ownership with enough certainty. Provide clearer
            specific details below to retry verification, or wait for human reviewer follow-up.
          </p>
          {canRetry && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsRetryingMode(true)}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Retry Ownership Verification ({attemptsUsed}/{maxAttempts})
            </Button>
          )}
        </GlassCard>
      )}

      {session.verificationStatus === 'rejected' && !isRetryingMode && (
        <GlassCard className="border-status-danger/40 bg-status-danger/10 space-y-3">
          <div className="flex items-center gap-2 text-alert-danger font-semibold">
            <XCircle className="h-5 w-5" aria-hidden="true" />
            <span>Verification Not Approved</span>
          </div>
          <p className="text-sm text-ink-secondary">
            {session.reviewerNotes ||
              'The submitted answers did not sufficiently match the hidden identifying cues on file.'}
          </p>
        </GlassCard>
      )}

      {session.verificationStatus === 'submitted' &&
        !isRetryingMode &&
        canRetry &&
        session.aiAssessment?.recommendation !== 'strong_match' && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsRetryingMode(true)}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Add Updated Answers / Retry Verification ({attemptsUsed}/{maxAttempts})
            </Button>
          </div>
        )}

      {attemptsUsed >= maxAttempts && session.verificationStatus !== 'approved' && (
        <GlassCard className="border-status-warning/40 bg-status-warning/10 text-xs text-alert-warning">
          Maximum verification attempts ({maxAttempts}/{maxAttempts}) reached. This case is routed
          to human review to prevent abuse.
        </GlassCard>
      )}

      {/* Question Form (Initial or Retry) */}
      {(session.verificationStatus === 'pending' || isRetryingMode) && (
        <GlassCard>
          {isRetryingMode && (
            <div className="mb-4 flex items-center justify-between rounded-md border border-status-info/40 bg-status-info/10 px-3 py-2 text-xs text-alert-info">
              <span>
                Re-verification Attempt {attemptsUsed + 1} of {maxAttempts}. Previous attempts remain
                preserved for human review.
              </span>
              <button
                type="button"
                onClick={() => setIsRetryingMode(false)}
                className="font-semibold underline"
              >
                Cancel Retry
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {session.questions.map((q, index) => (
              <FormField
                key={q.id}
                id={`verify-${q.id}`}
                label={`Question ${index + 1}: ${q.prompt}`}
                required
                helperText={q.hint}
              >
                <textarea
                  id={`verify-${q.id}`}
                  rows={2}
                  value={answers[q.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Provide your specific identifying answer..."
                  className={inputBaseClasses}
                />
              </FormField>
            ))}

            {isRetryingMode && (
              <FormField
                id="verify-extra-clue"
                label="Additional Context for the Reviewer (Optional)"
                helperText="This is claimant-provided context, not a reference answer. It is retained with this attempt for review."
              >
                <input
                  id="verify-extra-clue"
                  type="text"
                  value={additionalClue}
                  onChange={(e) => setAdditionalClue(e.target.value)}
                  placeholder="Add context that may help the reviewer assess your answers."
                  className={inputBaseClasses}
                />
              </FormField>
            )}

            <div className="flex justify-end">
              <Button type="submit" isLoading={submitting}>
                {isRetryingMode ? 'Submit Re-verification Answers' : 'Submit Verification Answers'}
              </Button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Audit History */}
      {session.attemptHistory && session.attemptHistory.length > 0 && (
        <GlassCard className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Verification Attempt History
            </h2>
            <span className="font-mono text-xs text-ink-muted">
              Attempts: {attemptsUsed}/{maxAttempts}
            </span>
          </div>
          <div className="space-y-2.5">
            {[...session.attemptHistory].reverse().map((attempt) => (
              <div
                key={attempt.attemptNumber}
                className="rounded-md border border-border-subtle bg-subtle p-3 space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink-primary">
                    Attempt #{attempt.attemptNumber} ({attempt.statusAtTime.replace(/_/g, ' ')})
                  </span>
                  <span className="text-ink-muted">
                    {new Date(attempt.submittedAt).toLocaleString()}
                  </span>
                </div>
                {attempt.aiAssessment && (
                  <p className="text-ink-secondary">
                    AI Advisory: <strong>{attempt.aiAssessment.recommendation.replace('_', ' ')}</strong>{' '}
                    — {attempt.aiAssessment.alignmentSummary}
                  </p>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Demo State Previewer (explicitly labelled) */}
      {session.isDemo && (
        <GlassCard className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-ink-muted">
              Demo UI State Preview (for testing Pending / Approved / Rejected states):
            </span>
            <div className="flex flex-wrap gap-2">
              {(['pending', 'submitted', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => previewStatus(st)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize border ${
                    session.verificationStatus === st
                      ? 'border-accent-primary bg-accent-primary text-white'
                      : 'border-border-subtle text-ink-secondary hover:bg-hoverbg hover:text-ink-primary'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </GlassCard>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FilePenLine,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { NearbyItemsMap } from '@/components/maps/NearbyItemsMap';
import { GlassCard } from '@/components/ui/GlassCard';
import { DemoNoticeBanner, EmptyState, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { workflowService } from '@/services/workflowService';
import type { MatchCandidate } from '@/types/domain';

export function MatchDetailsPage() {
  const { id = '' } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [match, setMatch] = useState<MatchCandidate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    workflowService
      .getMatchById(id, isAuthenticated)
      .then((res) => {
        if (active) setMatch(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isAuthenticated]);

  if (loading) return <LoadingState message="Loading match dossier..." />;

  if (!match) {
    return (
      <EmptyState
        title="Match Not Found"
        description="The requested match dossier does not exist or you do not have access to view it."
        action={
          <Link
            to="/matches"
            className="rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white"
          >
            Back to Discover Matches
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Discover Matches</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {!match.isDemo && user && match.lostItem.userId === user.id && (
            <Link
              to={`/edit-report/lost/${match.lostItem.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-hoverbg"
            >
              <FilePenLine className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
              <span>Edit Lost Report</span>
            </Link>
          )}
          {!match.isDemo && user && match.foundItem.userId === user.id && (
            <Link
              to={`/edit-report/found/${match.foundItem.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-hoverbg"
            >
              <FilePenLine className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
              <span>Edit Found Report</span>
            </Link>
          )}
          <StatusBadge label={`${match.matchScore}% Similarity Lead`} tone="info" />
        </div>
      </div>

      {match.isDemo && (
        <DemoNoticeBanner
          title="Demo Match Explanation"
          message="This side-by-side explanation is a sample preview. Live Gemini multimodal matching runs automatically on submitted reports."
        />
      )}

      {/* Side-by-Side Comparison */}
      <div className="grid gap-5 lg:grid-cols-2">
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-status-danger/15 px-3 py-1 text-xs font-semibold text-alert-danger border border-status-danger/35">
              Lost Item Report
            </span>
            <span className="text-xs text-ink-muted">{match.lostItem.category}</span>
          </div>
          <h1 className="font-display text-xl font-bold text-ink-primary">
            {match.lostItem.itemName}
          </h1>
          {match.lostItem.imageUrl ? (
            <img
              src={match.lostItem.imageUrl}
              alt={match.lostItem.itemName}
              loading="lazy"
              className="h-48 w-full rounded-md object-cover border border-border-subtle"
            />
          ) : (
            <div className="rounded-md border border-dashed border-border-subtle bg-subtle p-4 text-xs text-ink-muted">
              No photograph provided (text-only lost report)
            </div>
          )}
          <p className="text-sm text-ink-secondary">{match.lostItem.description}</p>
          <div className="space-y-1.5 text-xs text-ink-muted">
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
              {match.lostItem.location}
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-accent-violet" aria-hidden="true" />
              {new Date(match.lostItem.date).toLocaleString()}
            </p>
          </div>
        </GlassCard>

        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-status-success/15 px-3 py-1 text-xs font-semibold text-alert-success border border-status-success/35">
              Found Item Submission
            </span>
            <span className="text-xs text-ink-muted">{match.foundItem.category}</span>
          </div>
          <h2 className="font-display text-xl font-bold text-ink-primary">
            {match.foundItem.itemName}
          </h2>
          {match.foundItem.imageUrl ? (
            <img
              src={match.foundItem.imageUrl}
              alt={match.foundItem.itemName}
              loading="lazy"
              className="h-48 w-full rounded-md object-cover border border-border-subtle"
            />
          ) : (
            <div className="rounded-md border border-dashed border-border-subtle bg-subtle p-4 text-xs text-ink-muted">
              No public photograph attached
            </div>
          )}
          <p className="text-sm text-ink-secondary">{match.foundItem.description}</p>
          <div className="space-y-1.5 text-xs text-ink-muted">
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
              {match.foundItem.location}{' '}
              {match.proximityKm !== null
                ? `(${match.proximityKm} km from lost point)`
                : '(approximate location)'}
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-accent-violet" aria-hidden="true" />
              {new Date(match.foundItem.date).toLocaleString()}
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Matching Characteristics & Uncertainties */}
      <div className="grid gap-5 md:grid-cols-2">
        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-alert-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Matching Characteristics</span>
          </div>
          <ul className="space-y-2 text-sm text-ink-secondary">
            {match.matchingReasons.map((reason) => (
              <li key={reason} className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-status-success" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </GlassCard>

        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-alert-warning">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span>Differences &amp; Uncertainties</span>
          </div>
          <ul className="space-y-2 text-sm text-ink-secondary">
            {match.differencesAndUncertainties.map((diff) => (
              <li key={diff} className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-status-warning" />
                <span>{diff}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>

      {/* Location Map Overview */}
      {!match.isDemo && isAuthenticated && <NearbyItemsMap />}

      {/* AI Match Explanation & Verification CTA */}
      <GlassCard className="space-y-5 border-border-strong">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-cyan">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{match.isDemo ? 'Demo Match Explanation' : 'AI Detective Reasoning'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {match.matchingMode && (
                <StatusBadge label={`Mode: ${match.matchingMode.replace(/_/g, ' ')}`} tone="info" />
              )}
              {match.confidenceLevel && (
                <StatusBadge
                  label={`${match.confidenceLevel} confidence`}
                  tone={match.confidenceLevel === 'high' ? 'success' : 'info'}
                />
              )}
              {match.workflowId && (
                <span className="rounded-md border border-border-subtle bg-subtle px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                  Workflow: {match.workflowId}
                </span>
              )}
            </div>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">{match.explanation}</p>
        </div>

        {match.scoreBreakdown && (
          <div className="grid gap-3 rounded-lg border border-border-subtle bg-subtle p-4 sm:grid-cols-5">
            {[
              { label: 'Semantic', val: match.scoreBreakdown.semanticScore },
              { label: 'Visual', val: match.scoreBreakdown.visualScore },
              { label: 'Traits', val: match.scoreBreakdown.characteristicScore },
              { label: 'Location', val: match.scoreBreakdown.locationScore },
              { label: 'Time', val: match.scoreBreakdown.temporalScore }
            ].map((metric) => (
              <div key={metric.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">{metric.label}</span>
                  <span className="font-mono font-semibold text-ink-primary">
                    {metric.val !== null ? `${metric.val}%` : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full bg-accent-primary"
                    style={{ width: `${metric.val ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {match.missingInformation && match.missingInformation.length > 0 && (
          <div className="rounded-lg border border-border-subtle bg-subtle p-3.5 space-y-1.5">
            <p className="text-xs font-semibold text-ink-primary">Missing Information</p>
            <ul className="space-y-1 text-xs text-ink-secondary">
              {match.missingInformation.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-4 border-t border-border-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-alert-warning">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
            <span>
              Similarity score does not confirm ownership. Complete challenge verification to claim.
            </span>
          </div>

          <Link
            to={`/verify/${match.id}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-accent-primary hover:bg-accent-hover px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Start Ownership Verification</span>
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}

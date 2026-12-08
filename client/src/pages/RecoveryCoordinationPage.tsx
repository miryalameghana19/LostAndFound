import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  MessageSquare,
  ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { DemoNoticeBanner, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { DEMO_RECOVERIES } from '@/data/mockData';
import { workflowService } from '@/services/workflowService';
import type { RecoveryRecord, RecoveryStatus } from '@/types/domain';

const TIMELINE_STEPS: Array<{ key: RecoveryStatus; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'verification', label: 'Verification' },
  { key: 'approved', label: 'Approved' },
  { key: 'handover_scheduled', label: 'Handover Scheduled' },
  { key: 'recovered', label: 'Recovered' }
];

export function RecoveryCoordinationPage() {
  const { matchId } = useParams();
  const { isAuthenticated } = useAuth();
  const [record, setRecord] = useState<RecoveryRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const [locationInput, setLocationInput] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    workflowService
      .listRecoveries(isAuthenticated)
      .then((res) => {
        if (!active) return;
        const found =
          (matchId ? res.items.find((r) => r.matchId === matchId) : res.items[0]) ??
          DEMO_RECOVERIES[0];
        setRecord(found);
        setLocationInput(found.handoverLocation ?? '');
        setDateInput(found.proposedHandoverDate ?? '');
        setNotesInput(found.coordinationNotes ?? '');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, isAuthenticated]);

  if (loading || !record) {
    return <LoadingState message="Loading recovery coordination details..." />;
  }

  const activeStepIndex = Math.max(
    0,
    TIMELINE_STEPS.findIndex((s) => s.key === record.recoveryStatus)
  );

  const handleScheduleHandover = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (locationInput.trim().length < 3 || !dateInput) {
      setError('Please provide both a safe public meeting location and handover date/time.');
      return;
    }

    setRecord((prev) =>
      prev
        ? {
            ...prev,
            handoverLocation: locationInput.trim(),
            proposedHandoverDate: dateInput,
            coordinationNotes: notesInput.trim(),
            recoveryStatus: 'handover_scheduled'
          }
        : prev
    );
    setFeedback('Handover meeting details updated and scheduled.');
  };

  const handleConfirmRecovery = () => {
    setError(null);
    setRecord((prev) =>
      prev
        ? {
            ...prev,
            ownerConfirmed: true,
            finderConfirmed: true,
            recoveryStatus: 'recovered'
          }
        : prev
    );
    setFeedback('Recovery confirmed! Case status updated to Recovered.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-ink-primary">
            Recovery Coordination
          </h1>
          <p className="text-sm text-ink-secondary">
            Item: <strong className="text-ink-primary">{record.itemName}</strong>
          </p>
        </div>

        <StatusBadge
          label={TIMELINE_STEPS[activeStepIndex]?.label ?? 'Approved'}
          tone={record.recoveryStatus === 'recovered' ? 'success' : 'info'}
        />
      </div>

      {record.isDemo && (
        <DemoNoticeBanner
          title="Demo Recovery Coordination"
          message="This handover coordination view uses a verified demo case. Live recovery transitions persist to MongoDB via /api/v1/recoveries once verification is approved."
        />
      )}

      {/* 5-Stage Recovery Timeline */}
      <GlassCard className="space-y-4">
        <h2 className="font-display text-base font-semibold text-ink-primary">
          Recovery Status Timeline
        </h2>
        <ol className="grid gap-3 sm:grid-cols-5">
          {TIMELINE_STEPS.map((step, idx) => {
            const done = idx <= activeStepIndex;
            const current = idx === activeStepIndex;
            return (
              <li
                key={step.key}
                className={`rounded-lg border p-3 text-xs transition ${
                  current
                    ? 'border-accent-primary bg-accent-primary text-white'
                    : done
                      ? 'border-status-success/40 bg-status-success/10 text-alert-success'
                      : 'border-border-subtle bg-subtle text-ink-muted'
                }`}
              >
                <span className="block font-mono text-[10px]">0{idx + 1}</span>
                <span className="mt-1 block font-semibold">{step.label}</span>
              </li>
            );
          })}
        </ol>
      </GlassCard>

      {/* Coordination & Safe Meeting Info */}
      <div className="grid gap-5 md:grid-cols-2">
        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
            <MessageSquare className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
            <span>Contact &amp; Coordination Relay</span>
          </div>
          <p className="text-sm text-ink-secondary">{record.contactRelayLabel}</p>
          <p className="text-xs text-ink-muted">
            Always meet in well-lit, staffed public locations such as campus security desks or
            transit lost-and-found counters.
          </p>
        </GlassCard>

        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
            <MapPin className="h-4 w-4 text-accent-violet" aria-hidden="true" />
            <span>Meeting Location Information</span>
          </div>
          <p className="text-sm font-medium text-ink-primary">
            {record.handoverLocation || 'No meeting point scheduled yet'}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <Calendar className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
            <span>
              {record.proposedHandoverDate
                ? new Date(record.proposedHandoverDate).toLocaleString()
                : 'Select a date & time below'}
            </span>
          </p>
        </GlassCard>
      </div>

      {/* Handover Scheduling Form */}
      <GlassCard className="space-y-5">
        <h2 className="font-display text-lg font-semibold text-ink-primary">
          Schedule Safe Handover
        </h2>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
          >
            {error}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="rounded-md border border-status-success/40 bg-status-success/10 px-4 py-3 text-sm text-alert-success"
          >
            {feedback}
          </div>
        )}

        <form onSubmit={handleScheduleHandover} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="handover-location" label="Meeting Location" required>
              <input
                id="handover-location"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="e.g., Central Library Security Desk"
                className={inputBaseClasses}
              />
            </FormField>

            <FormField id="handover-date" label="Proposed Date & Time" required>
              <input
                id="handover-date"
                type="datetime-local"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <FormField id="handover-notes" label="Coordination Notes">
            <textarea
              id="handover-notes"
              rows={3}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Desk attendant name, confirmation code, or ID check note..."
              className={inputBaseClasses}
            />
          </FormField>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button type="submit" variant="secondary">
              Save Handover Schedule
            </Button>

            {record.recoveryStatus !== 'recovered' && (
              <Button
                type="button"
                onClick={handleConfirmRecovery}
                leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              >
                Confirm Recovery Complete
              </Button>
            )}
          </div>
        </form>

        {record.recoveryStatus === 'recovered' && (
          <div className="flex items-center gap-2 rounded-md border border-status-success/40 bg-status-success/10 p-3 text-sm text-alert-success">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Both parties confirmed handover. Case closed as Recovered.</span>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

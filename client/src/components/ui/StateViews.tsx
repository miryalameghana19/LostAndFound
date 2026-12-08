import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Info, Loader2 } from 'lucide-react';
import { GlassCard } from './GlassCard';

export function LoadingState({ message = 'Loading data...' }: { message?: string }) {
  return (
    <GlassCard className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-accent-primary" aria-hidden="true" />
      <p className="text-sm text-ink-secondary">{message}</p>
    </GlassCard>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <GlassCard className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border-subtle bg-subtle text-ink-muted">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-semibold text-ink-primary">{title}</h3>
      <p className="max-w-md text-sm text-ink-secondary">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </GlassCard>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  action
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-status-danger/40 bg-status-danger/10 p-5 text-alert-danger"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-status-danger" aria-hidden="true" />
        <div className="space-y-1.5">
          <h3 className="font-display text-sm font-semibold text-ink-primary">{title}</h3>
          <p className="text-sm text-alert-danger">{message}</p>
          {action && <div className="pt-2">{action}</div>}
        </div>
      </div>
    </div>
  );
}

export function DemoNoticeBanner({
  title = 'Sample Preview',
  message
}: {
  title?: string;
  message: string;
}) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-status-info/35 bg-status-info/10 px-4 py-3 text-xs sm:text-sm text-alert-info"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-status-info" aria-hidden="true" />
      <div>
        <span className="font-semibold text-ink-primary">{title}: </span>
        <span>{message}</span>
      </div>
    </div>
  );
}

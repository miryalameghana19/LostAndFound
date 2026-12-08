import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, Check, CheckCheck, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { DemoNoticeBanner, EmptyState, LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/AuthContext';
import {
  enablePushNotifications,
  fetchPushStatus,
  type PushRegistrationOutcome
} from '@/services/pushNotificationService';
import { workflowService } from '@/services/workflowService';
import type { NotificationItem, NotificationType } from '@/types/domain';

type FilterType = 'all' | 'unread' | NotificationType;

const TYPE_META: Record<NotificationType, { label: string; icon: typeof Bell }> = {
  potential_match: { label: 'Potential Match', icon: Sparkles },
  verification_update: { label: 'Verification Update', icon: ShieldCheck },
  recovery_update: { label: 'Recovery Update', icon: Truck },
  system: { label: 'System', icon: Bell }
};

export function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [pushOutcome, setPushOutcome] = useState<PushRegistrationOutcome | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [registeredDevices, setRegisteredDevices] = useState<number>(0);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchPushStatus()
      .then((res) => setRegisteredDevices(res.registeredDeviceCount ?? 0))
      .catch(() => setRegisteredDevices(0));
  }, [isAuthenticated]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      const outcome = await enablePushNotifications();
      setPushOutcome(outcome);
      if (outcome.status === 'enabled') {
        setRegisteredDevices((c) => Math.max(1, c));
      }
    } finally {
      setPushBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    workflowService
      .listNotifications(isAuthenticated)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setIsDemo(res.isDemo);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'unread') return items.filter((n) => !n.isRead);
    return items.filter((n) => n.type === filter);
  }, [items, filter]);

  const handleMarkAsRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await workflowService.markNotificationRead(id, isAuthenticated);
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await workflowService.markAllNotificationsRead(isAuthenticated);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-ink-primary">Notifications</h1>
          <p className="text-sm text-ink-secondary">
            Stay updated on potential matches, ownership verifications, and handover schedules.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={unreadCount === 0}
          onClick={() => void handleMarkAllRead()}
          leftIcon={<CheckCheck className="h-4 w-4" aria-hidden="true" />}
        >
          Mark All as Read ({unreadCount})
        </Button>
      </div>

      {isDemo && (
        <DemoNoticeBanner
          title="Demo Notifications"
          message="Showing sample alerts while signed out. Sign in to load and persist your real notifications from MongoDB."
        />
      )}

      {/* Push Notification Controls (Firebase Cloud Messaging) */}
      <GlassCard className="p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-accent-cyan" aria-hidden="true" />
            <div className="space-y-0.5">
              <h2 className="font-display text-sm font-semibold text-ink-primary">
                Browser Push Alerts
              </h2>
              <p className="text-xs text-ink-secondary">
                Get notified about potential matches, ownership checks, and handover updates even
                when this tab is closed.{' '}
                {registeredDevices > 0 && (
                  <span className="text-alert-success font-medium">
                    ({registeredDevices} device{registeredDevices > 1 ? 's' : ''} registered)
                  </span>
                )}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            isLoading={pushBusy}
            onClick={() => void handleEnablePush()}
          >
            Enable Push Alerts
          </Button>
        </div>

        {pushOutcome && (
          <p
            role="status"
            className={`mt-3 rounded-md px-3 py-2 text-xs ${
              pushOutcome.status === 'enabled'
                ? 'border border-status-success/40 bg-status-success/10 text-alert-success'
                : 'border border-border-subtle bg-subtle text-ink-secondary'
            }`}
          >
            {pushOutcome.message}
          </p>
        )}
      </GlassCard>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter notifications">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'unread', label: 'Unread' },
            { id: 'potential_match', label: 'Potential Matches' },
            { id: 'verification_update', label: 'Verification' },
            { id: 'recovery_update', label: 'Recovery' }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition border ${
              filter === tab.id
                ? 'border-accent-primary bg-accent-primary text-white'
                : 'border-border-subtle bg-surface text-ink-secondary hover:bg-hoverbg hover:text-ink-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No Notifications Here"
          description="You are all caught up! Alerts for potential matches, verifications, and recoveries will appear here."
          action={
            filter !== 'all' ? (
              <Button variant="secondary" onClick={() => setFilter('all')}>
                View All Notifications
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const meta = TYPE_META[item.type] ?? TYPE_META.system;
            const Icon = meta.icon;
            return (
              <GlassCard
                key={item.id}
                className={`p-5 transition ${
                  !item.isRead ? 'border-accent-cyan/45' : 'opacity-85'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border-strong bg-accent-violet/15 text-accent-cyan">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isRead && (
                          <span
                            aria-label="Unread notification"
                            className="h-2 w-2 rounded-full bg-accent-cyan"
                          />
                        )}
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-cyan">
                          {meta.label}
                        </span>
                        <span className="text-xs text-ink-muted">
                          • {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <h2 className="font-display text-base font-semibold text-ink-primary">
                        {item.title}
                      </h2>
                      <p className="text-sm text-ink-secondary">{item.message}</p>
                      {item.relatedReportOrMatchId && (
                        <div className="pt-1">
                          <Link
                            to={`/matches/${item.relatedReportOrMatchId}`}
                            className="text-xs font-medium text-accent-cyan hover:underline"
                          >
                            Inspect Related Case &rarr;
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>

                  {!item.isRead && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleMarkAsRead(item.id)}
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      className="shrink-0"
                    >
                      Mark as Read
                    </Button>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

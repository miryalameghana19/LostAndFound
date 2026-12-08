import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  FilePenLine,
  FilePlus2,
  FolderSearch,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { aiService } from '@/services/aiService';
import { reportService } from '@/services/reportService';
import { workflowService } from '@/services/workflowService';
import type {
  AgentWorkflowRecord,
  ItemReport,
  MatchCandidate,
  NotificationItem,
  RecoveryRecord,
  VerificationSession
} from '@/types/domain';

type DashboardTab =
  | 'lost'
  | 'found'
  | 'matches'
  | 'workflows'
  | 'verifications'
  | 'recoveries'
  | 'notifications';

export function DashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('lost');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [lostReports, setLostReports] = useState<ItemReport[]>([]);
  const [foundReports, setFoundReports] = useState<ItemReport[]>([]);
  const [matches, setMatches] = useState<MatchCandidate[]>([]);
  const [workflows, setWorkflows] = useState<AgentWorkflowRecord[]>([]);
  const [scanningReportId, setScanningReportId] = useState<string | null>(null);
  const [verifications, setVerifications] = useState<VerificationSession[]>([]);
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    async function loadDashboard() {
      try {
        const [lostRes, foundRes, matchRes, notifRes, recoveryRes, verifyRes, workflowRes] =
          await Promise.all([
            reportService.listLostItems({ mine: true, limit: 20 }),
            reportService.listFoundItems({ mine: true, limit: 20 }),
            workflowService.listMyMatches(),
            workflowService.listMyNotifications(),
            workflowService.listMyRecoveries(),
            workflowService.listMyVerifications(),
            aiService.listWorkflows().catch(() => [])
          ]);
        if (!active) return;
        setLostReports(lostRes.items);
        setFoundReports(foundRes.items);
        setMatches(matchRes);
        setNotifications(notifRes.items);
        setRecoveries(recoveryRes);
        setVerifications(verifyRes);
        setWorkflows(workflowRes);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your dashboard right now. Please try again.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleDeleteLost = async (id: string) => {
    await reportService.deleteLostItem(id);
    setLostReports((prev) => prev.filter((item) => item._id !== id));
  };

  const handleDeleteFound = async (id: string) => {
    await reportService.deleteFoundItem(id);
    setFoundReports((prev) => prev.filter((item) => item._id !== id));
  };

  const handleRunInvestigation = async (reportType: 'lost' | 'found', reportId: string) => {
    setScanningReportId(reportId);
    try {
      const result = await aiService.investigateReport(reportType, reportId, true);
      setWorkflows((prev) => [
        result.workflow,
        ...prev.filter((w) => w.workflowId !== result.workflow.workflowId)
      ]);
      const updatedMatches = await workflowService.listMyMatches().catch(() => matches);
      setMatches(updatedMatches);
      setActiveTab('workflows');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute AI investigation.');
    } finally {
      setScanningReportId(null);
    }
  };

  const overviewStats = [
    { label: 'My Lost Reports', value: lostReports.length },
    { label: 'My Found Reports', value: foundReports.length },
    { label: 'Potential Matches', value: matches.length },
    { label: 'Active Recoveries', value: recoveries.length }
  ];

  const tabs: Array<{ id: DashboardTab; label: string; count: number }> = [
    { id: 'lost', label: 'My Lost Reports', count: lostReports.length },
    { id: 'found', label: 'My Found Reports', count: foundReports.length },
    { id: 'matches', label: 'Potential Matches', count: matches.length },
    { id: 'workflows', label: 'AI Workflows', count: workflows.length },
    { id: 'verifications', label: 'Verification Requests', count: verifications.length },
    { id: 'recoveries', label: 'Recovery Status', count: recoveries.length },
    { id: 'notifications', label: 'Notifications', count: notifications.length }
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-ink-primary">
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="text-sm text-ink-secondary">
            Manage your lost and found reports, check potential matches, and follow your item recoveries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-xs font-semibold text-white shadow-glow"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Report Lost Item</span>
          </Link>
          <Link
            to="/report-found"
            className="glass-panel inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-hoverbg hover:border-border-strong"
          >
            <FilePlus2 className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>Report Found Item</span>
          </Link>
          <Link
            to="/matches"
            className="glass-panel inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-hoverbg hover:border-border-strong"
          >
            <FolderSearch className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>View Matches</span>
          </Link>
        </div>
      </div>

      {/* Overview Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewStats.map((stat) => (
          <GlassCard key={stat.label} className="p-5">
            <p className="text-xs text-ink-muted">{stat.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-ink-primary">{stat.value}</p>
          </GlassCard>
        ))}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex flex-wrap gap-2 border-b border-border-subtle pb-3"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition border ${
              activeTab === tab.id
                ? 'border-accent-primary bg-accent-primary text-white'
                : 'border-border-subtle bg-surface text-ink-secondary hover:bg-hoverbg hover:text-ink-primary'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-subtle text-ink-primary'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {loading ? (
        <LoadingState message="Loading your reports and activity..." />
      ) : error ? (
        <ErrorState title="Could not load dashboard" message={error} />
      ) : (
        <div role="tabpanel">
          {activeTab === 'lost' &&
            (lostReports.length === 0 ? (
              <EmptyState
                title="No Lost Reports Yet"
                description="You haven't reported any lost items yet. Start by creating your first report."
                action={
                  <Link
                    to="/report-lost"
                    className="inline-flex items-center gap-2 rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white shadow-glow"
                  >
                    Report Lost Item
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {lostReports.map((item) => (
                  <GlassCard key={item._id} className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <StatusBadge label={item.category} tone="info" />
                        <h2 className="mt-2 font-display text-lg font-semibold text-ink-primary">
                          {item.itemName}
                        </h2>
                      </div>
                      <StatusBadge label={item.status.replace('_', ' ')} tone="warning" />
                    </div>
                    <p className="text-sm text-ink-secondary">{item.description}</p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <MapPin className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
                      {item.location}
                    </p>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
                      <Link
                        to={`/edit-report/lost/${item._id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-hoverbg"
                      >
                        <FilePenLine className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                        <span>Edit Report</span>
                      </Link>
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={scanningReportId === item._id}
                        onClick={() => void handleRunInvestigation('lost', item._id)}
                        leftIcon={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Run AI Scan
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void handleDeleteLost(item._id)}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Delete
                      </Button>
                    </div>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'found' &&
            (foundReports.length === 0 ? (
              <EmptyState
                title="No Found Reports Yet"
                description="You haven't logged any found items yet. If you find a lost belonging, submit a report to help return it."
                action={
                  <Link
                    to="/report-found"
                    className="inline-flex items-center gap-2 rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white shadow-glow"
                  >
                    Report Found Item
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {foundReports.map((item) => (
                  <GlassCard key={item._id} className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <StatusBadge label={item.category} tone="info" />
                        <h2 className="mt-2 font-display text-lg font-semibold text-ink-primary">
                          {item.itemName}
                        </h2>
                      </div>
                      <StatusBadge label={item.status.replace('_', ' ')} tone="success" />
                    </div>
                    <p className="text-sm text-ink-secondary">{item.description}</p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <MapPin className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
                      {item.location}
                    </p>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
                      <Link
                        to={`/edit-report/found/${item._id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-hoverbg"
                      >
                        <FilePenLine className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                        <span>Edit Report</span>
                      </Link>
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={scanningReportId === item._id}
                        onClick={() => void handleRunInvestigation('found', item._id)}
                        leftIcon={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Run AI Scan
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void handleDeleteFound(item._id)}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Delete
                      </Button>
                    </div>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'matches' &&
            (matches.length === 0 ? (
              <EmptyState
                title="No Potential Matches Yet"
                description="When a possible match is found for your reports, it will appear here for you to review and verify."
                action={
                  <Link
                    to="/matches"
                    className="rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white"
                  >
                    Go to Matches
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {matches.map((m) => (
                  <GlassCard key={m.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-semibold text-ink-primary">
                        {m.lostItem.itemName}
                      </h2>
                      <StatusBadge label={`${m.matchScore}% Match Lead`} tone="info" />
                    </div>
                    <p className="text-xs text-ink-secondary">{m.explanation}</p>
                    <Link
                      to={`/matches/${m.id}`}
                      className="inline-block text-xs font-semibold text-accent-cyan hover:underline"
                    >
                      Inspect Match Details &rarr;
                    </Link>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'verifications' &&
            (verifications.length === 0 ? (
              <EmptyState
                title="No Verification Requests"
                description="Once you select a potential match, you will be asked private questions here to confirm ownership."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {verifications.map((v) => (
                  <GlassCard key={v.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                        <ShieldCheck className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
                        {v.itemName}
                      </span>
                      <StatusBadge label={v.verificationStatus} tone="warning" />
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {v.questions.length} verification questions.
                    </p>
                    <Link
                      to={`/verify/${v.matchId}`}
                      className="inline-block text-xs font-semibold text-accent-cyan hover:underline"
                    >
                      Open Verification &rarr;
                    </Link>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'recoveries' &&
            (recoveries.length === 0 ? (
              <EmptyState
                title="No Active Recoveries"
                description="After ownership is verified, your handover schedule and recovery progress will show up here."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {recoveries.map((r) => (
                  <GlassCard key={r.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                        <Truck className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
                        {r.itemName}
                      </span>
                      <StatusBadge label={r.recoveryStatus.replace('_', ' ')} tone="success" />
                    </div>
                    <p className="text-xs text-ink-secondary">
                      Meeting point: {r.handoverLocation || 'Pending scheduling'}
                    </p>
                    <Link
                      to={`/recovery/${r.matchId}`}
                      className="inline-block text-xs font-semibold text-accent-cyan hover:underline"
                    >
                      Manage Handover &rarr;
                    </Link>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'workflows' &&
            (workflows.length === 0 ? (
              <EmptyState
                title="No AI Investigation Runs Yet"
                description="When a report is submitted or scanned with the 6-agent pipeline, real agent step timings, statuses, and match counts are recorded here."
              />
            ) : (
              <div className="space-y-4">
                {workflows.map((wf) => (
                  <GlassCard key={wf.workflowId} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Sparkles className="h-4 w-4 text-accent-primary" aria-hidden="true" />
                          <span className="font-mono text-xs font-semibold text-ink-primary">
                            {wf.workflowId}
                          </span>
                          <StatusBadge
                            label={`${wf.triggerReportType} report`}
                            tone="info"
                          />
                        </div>
                        <p className="text-xs text-ink-muted">
                          Started {new Date(wf.startedAt).toLocaleString()}
                          {typeof wf.totalDurationMs === 'number'
                            ? ` • ${wf.totalDurationMs} ms`
                            : ''}
                          {` • ${wf.matchesCreatedCount} match(es)`}
                        </p>
                      </div>
                      <StatusBadge
                        label={wf.overallStatus.replace('_', ' ')}
                        tone={
                          wf.overallStatus === 'completed'
                            ? 'success'
                            : wf.overallStatus === 'failed'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    </div>

                    <div className="space-y-2 border-t border-border-subtle pt-3">
                      {wf.steps.map((s) => (
                        <div
                          key={`${wf.workflowId}-${s.agentName}`}
                          className="flex flex-col gap-1 rounded-md border border-border-subtle bg-subtle px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-ink-primary">
                              {s.agentName}
                            </p>
                            <p className="text-xs text-ink-secondary">{s.summary}</p>
                            {s.error && (
                              <p className="text-[11px] text-alert-danger">{s.error}</p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-mono text-[11px] text-ink-muted">
                              {s.durationMs} ms
                            </span>
                            <StatusBadge
                              label={s.status}
                              tone={
                                s.status === 'completed'
                                  ? 'success'
                                  : s.status === 'failed'
                                    ? 'danger'
                                    : 'info'
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                ))}
              </div>
            ))}

          {activeTab === 'notifications' &&
            (notifications.length === 0 ? (
              <EmptyState
                title="No Notifications Yet"
                description="You will receive alerts here when potential matches, verification updates, or handover plans arrive."
              />
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <GlassCard key={n.id} className="flex items-start justify-between gap-4 p-4">
                    <div className="flex items-start gap-3">
                      <Bell className="mt-0.5 h-4 w-4 text-accent-cyan" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-ink-primary">{n.title}</p>
                        <p className="text-xs text-ink-secondary">{n.message}</p>
                      </div>
                    </div>
                    <Link
                      to="/notifications"
                      className="shrink-0 text-xs font-medium text-accent-cyan hover:underline"
                    >
                      View
                    </Link>
                  </GlassCard>
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';
import { NearbyItemsMap } from '@/components/maps/NearbyItemsMap';
import { Button } from '@/components/ui/Button';
import { inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  DemoNoticeBanner,
  EmptyState,
  LoadingState
} from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { aiService } from '@/services/aiService';
import { reportService } from '@/services/reportService';
import { workflowService } from '@/services/workflowService';
import { ITEM_CATEGORIES, type MatchCandidate, type MatchingMode } from '@/types/domain';

type SortOption = 'confidence_desc' | 'date_desc' | 'proximity_asc';

function formatMatchingModeLabel(mode?: MatchingMode): string | null {
  if (mode === 'image_to_image') return 'Image + Image';
  if (mode === 'text_to_image') return 'Text + Image';
  if (mode === 'text_to_text') return 'Text + Text';
  return null;
}

export function DiscoverMatchesPage() {
  const { isAuthenticated } = useAuth();
  const [matches, setMatches] = useState<MatchCandidate[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scanningAi, setScanningAi] = useState(false);
  const [scanStatusMsg, setScanStatusMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState('');
  const [minConfidence, setMinConfidence] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>('confidence_desc');

  useEffect(() => {
    let active = true;
    setLoading(true);
    workflowService
      .listMatches(isAuthenticated)
      .then((res) => {
        if (!active) return;
        setMatches(res.items);
        setIsDemo(res.isDemo);
      })
      .catch(() => {
        if (!active) return;
        setMatches([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const loadSamplePreview = () => {
    setMatches(workflowService.getDemoMatches());
    setIsDemo(true);
  };

  const handleRunAiScan = async () => {
    if (!isAuthenticated) return;
    setScanningAi(true);
    setScanStatusMsg(null);
    try {
      const [lostRes, foundRes] = await Promise.all([
        reportService.listLostItems({ mine: true, limit: 3 }),
        reportService.listFoundItems({ mine: true, limit: 3 })
      ]);
      const targets: Array<{ type: 'lost' | 'found'; id: string }> = [
        ...lostRes.items.map((i) => ({ type: 'lost' as const, id: i._id })),
        ...foundRes.items.map((i) => ({ type: 'found' as const, id: i._id }))
      ].slice(0, 3);

      if (targets.length === 0) {
        setScanStatusMsg('Submit a lost or found report first so the 6-agent pipeline can compare candidates.');
        return;
      }

      let totalFound = 0;
      for (const target of targets) {
        const res = await aiService.investigateReport(target.type, target.id, true);
        totalFound += res.matchesCreatedCount;
      }
      const updated = await workflowService.listMatches(true);
      setMatches(updated.items);
      setIsDemo(false);
      setScanStatusMsg(
        `AI Detective investigated ${targets.length} report(s) and found ${totalFound} qualifying match candidate(s).`
      );
    } catch (err) {
      setScanStatusMsg(err instanceof Error ? err.message : 'Unable to run AI scan right now.');
    } finally {
      setScanningAi(false);
    }
  };

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const now = Date.now();

    const filtered = matches.filter((m) => {
      if (categoryFilter !== 'ALL' && m.lostItem.category !== categoryFilter) {
        return false;
      }
      if (m.matchScore < minConfidence) {
        return false;
      }
      if (loc) {
        const hay = `${m.lostItem.location} ${m.foundItem.location}`.toLowerCase();
        if (!hay.includes(loc)) return false;
      }
      if (dateFilter !== 'ALL') {
        const days = dateFilter === '24h' ? 1 : dateFilter === '7d' ? 7 : 30;
        const createdMs = new Date(m.createdAt).getTime();
        if (!Number.isNaN(createdMs) && now - createdMs > days * 86400000) {
          return false;
        }
      }
      if (q) {
        const hay = [
          m.lostItem.itemName,
          m.lostItem.description,
          m.foundItem.itemName,
          m.foundItem.description,
          m.lostItem.location,
          m.foundItem.location,
          ...m.matchingReasons
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'confidence_desc') return b.matchScore - a.matchScore;
      if (sortBy === 'proximity_asc') {
        return (a.proximityKm ?? Number.MAX_SAFE_INTEGER) - (b.proximityKm ?? Number.MAX_SAFE_INTEGER);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [matches, searchQuery, categoryFilter, dateFilter, locationFilter, minConfidence, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setDateFilter('ALL');
    setLocationFilter('');
    setMinConfidence(0);
    setSortBy('confidence_desc');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold text-ink-primary">Discover Matches</h1>
          <p className="text-sm text-ink-secondary">
            Review potential lost-and-found pairings across text, image, location, and time clues.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated && (
            <Button
              size="sm"
              variant="secondary"
              isLoading={scanningAi}
              onClick={() => void handleRunAiScan()}
              leftIcon={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Run AI Match Scan
            </Button>
          )}
          <StatusBadge
            label={isDemo ? 'Demo Match Dataset' : 'Live Gemini Matches'}
            tone={isDemo ? 'info' : 'success'}
          />
        </div>
      </div>

      {scanStatusMsg && (
        <div
          role="status"
          className="rounded-lg border border-status-info/40 bg-status-info/10 px-4 py-3 text-xs text-alert-info"
        >
          {scanStatusMsg}
        </div>
      )}

      {/* Mandatory Similarity Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-status-warning/40 bg-status-warning/10 p-4 text-sm text-alert-warning"
      >
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" aria-hidden="true" />
        <p>
          <strong>Important:</strong> A similarity score indicates a potential match.{' '}
          <strong className="text-ink-primary">It is NOT proof of ownership.</strong> Every candidate must
          pass ownership verification before recovery coordination.
        </p>
      </div>

      {isDemo && (
        <DemoNoticeBanner
          title="Demo Preview Data"
          message="These sample candidates illustrate the multimodal matching and verification flow. Sign in and submit reports to run live Gemini investigations."
        />
      )}

      {/* Location Map & Nearby Open Reports */}
      <NearbyItemsMap />

      {/* Search & Filter Controls */}
      <GlassCard className="p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          <SlidersHorizontal className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
          <span>Search &amp; Investigation Filters</span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search matches"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item, clue, or keyword..."
              className={`${inputBaseClasses} pl-9`}
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={inputBaseClasses}
          >
            <option value="ALL">All Categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Location (e.g., Library)"
            className={inputBaseClasses}
          />

          <select
            aria-label="Filter by confidence"
            value={minConfidence}
            onChange={(e) => setMinConfidence(Number(e.target.value))}
            className={inputBaseClasses}
          >
            <option value={0}>Any Confidence</option>
            <option value={70}>70%+ Match</option>
            <option value={80}>80%+ Match</option>
            <option value={90}>90%+ Match</option>
          </select>

          <select
            aria-label="Sort matches"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className={inputBaseClasses}
          >
            <option value="confidence_desc">Sort: Highest Match %</option>
            <option value="date_desc">Sort: Most Recent</option>
            <option value="proximity_asc">Sort: Closest Location</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span>Date window:</span>
            {(['ALL', '24h', '7d', '30d'] as const).map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setDateFilter(win)}
                className={`rounded px-2 py-1 font-medium transition ${
                  dateFilter === win
                    ? 'bg-accent-primary text-white'
                    : 'hover:bg-hoverbg text-ink-secondary'
                }`}
              >
                {win === 'ALL' ? 'All Dates' : `Last ${win}`}
              </button>
            ))}
          </div>
          <span>
            Showing <strong className="text-ink-primary">{filteredMatches.length}</strong> of{' '}
            {matches.length} candidates
          </span>
        </div>
      </GlassCard>

      {/* Results */}
      {loading ? (
        <LoadingState message="Checking your reports for potential matches..." />
      ) : filteredMatches.length === 0 ? (
        <EmptyState
          title={matches.length === 0 ? 'No Matches Found Yet' : 'No Matching Candidates Found'}
          description={
            matches.length === 0
              ? 'We have not found any potential matches for your reports yet. You can try a sample walkthrough to preview how match review and ownership verification work.'
              : 'Try broadening your search terms, lowering the confidence threshold, or clearing location filters.'
          }
          action={
            matches.length === 0 ? (
              <Button variant="secondary" onClick={loadSamplePreview}>
                Preview Sample Match Walkthrough
              </Button>
            ) : (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredMatches.map((match) => (
            <GlassCard key={match.id} hoverable className="flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={match.lostItem.category} tone="info" />
                      {formatMatchingModeLabel(match.matchingMode) && (
                        <span className="rounded-full border border-border-subtle bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                          {formatMatchingModeLabel(match.matchingMode)}
                        </span>
                      )}
                      {match.confidenceLevel && (
                        <StatusBadge
                          label={`${match.confidenceLevel} confidence`}
                          tone={
                            match.confidenceLevel === 'high'
                              ? 'success'
                              : match.confidenceLevel === 'medium'
                                ? 'info'
                                : 'warning'
                          }
                        />
                      )}
                      {!match.lostItem.imageUrl && !match.matchingMode && (
                        <span className="rounded-full border border-border-subtle bg-subtle px-2.5 py-0.5 text-[11px] text-ink-muted">
                          Text-Only Report
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-ink-primary">
                      {match.lostItem.itemName}
                    </h2>
                  </div>

                  <div className="rounded-lg border border-status-info/35 bg-status-info/10 px-3 py-1.5 text-right">
                    <span className="block font-mono text-lg font-bold text-alert-info">
                      {match.matchScore}%
                    </span>
                    <span className="block text-[10px] uppercase tracking-wider text-alert-info">
                      Similarity Lead
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 rounded-lg border border-border-subtle bg-subtle p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-alert-danger">
                      Lost Report
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                      {match.lostItem.description}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-alert-success">
                      Found Submission
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                      {match.foundItem.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-ink-primary">Matching Reasons</p>
                  <ul className="space-y-1 text-xs text-ink-secondary">
                    {match.matchingReasons.slice(0, 3).map((reason) => (
                      <li key={reason} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-cyan" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
                    {match.foundItem.location}{' '}
                    {match.proximityKm !== null
                      ? `(${match.proximityKm} km apart)`
                      : '(Distance N/A)'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-accent-violet" aria-hidden="true" />
                    {new Date(match.foundItem.date).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-subtle pt-4">
                <span className="text-xs text-ink-muted">Verification required</span>
                <Link
                  to={`/matches/${match.id}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary hover:bg-accent-hover px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <span>Inspect Match</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}

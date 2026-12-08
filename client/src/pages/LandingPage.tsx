import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  CameraOff,
  ChevronDown,
  Handshake,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAuth } from '@/context/AuthContext';
import { motionTokens } from '@/theme/tokens';

const FEATURE_CARDS = [
  {
    icon: Sparkles,
    title: 'Smart Item Matching',
    description:
      'Our AI compares descriptions, images, colours and item details to identify possible matches.'
  },
  {
    icon: CameraOff,
    title: 'Report Without a Photo',
    description:
      "Can't find a picture of your lost item? No problem. Describe it using simple questions."
  },
  {
    icon: ShieldCheck,
    title: 'Ownership Verification',
    description:
      'Answer private questions to help establish whether a found item belongs to you.'
  },
  {
    icon: MapPin,
    title: 'Location Intelligence',
    description:
      'Use where and when an item was lost or found to help identify relevant matches.'
  },
  {
    icon: BellRing,
    title: 'Instant Match Notifications',
    description: 'Get notified when a potential match is identified.'
  },
  {
    icon: Handshake,
    title: 'Easy Recovery Coordination',
    description: "Coordinate the handover and track your item's recovery."
  }
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Describe What Was Lost or Found',
    description:
      'Share the item name, colour, where and when it was last seen, and any memorable details. Adding a photo is completely optional.'
  },
  {
    step: '02',
    title: 'We Search for Possible Matches',
    description:
      'Our system compares lost reports and found submissions across descriptions, photos, locations, and dates.'
  },
  {
    step: '03',
    title: 'Verify True Ownership Privately',
    description:
      'Before anyone sees personal details, you answer simple private questions about unique features only the owner would know.'
  },
  {
    step: '04',
    title: 'Arrange a Safe Handover',
    description:
      'Once verified, pick a convenient public meeting spot and confirm when your item is safely returned.'
  }
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [showBehindScenes, setShowBehindScenes] = useState(false);

  const reportLostTarget = isAuthenticated ? '/report-lost' : '/login';
  const reportFoundTarget = isAuthenticated ? '/report-found' : '/login';

  return (
    <div className="space-y-16 pb-8">
      {/* Hero Section */}
      <motion.section
        initial={motionTokens.fadeSlideUp.initial}
        animate={motionTokens.fadeSlideUp.animate}
        transition={motionTokens.fadeSlideUp.transition}
        aria-labelledby="hero-heading"
        className="relative pt-4 sm:pt-8"
      >
        <div className="mx-auto max-w-4xl text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-accent-primary/10 px-4 py-1.5 text-xs font-medium text-accent-primary">
            <Sparkles className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>Safe, Guided Lost &amp; Found Recovery</span>
          </div>

          <h1
            id="hero-heading"
            className="font-display text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-6xl"
          >
            Lost Something?{' '}
            <span className="text-gradient-brand">Let&apos;s Find It.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Report lost or found items, discover potential matches using AI, verify ownership
            securely, and coordinate recovery — all in one place.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <Link
              to={reportLostTarget}
              state={isAuthenticated ? undefined : { from: '/report-lost' }}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-accent-primary hover:bg-accent-hover px-6 py-3 text-sm font-semibold text-white shadow-glow transition sm:w-auto"
            >
              <span>Report Lost Item</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              to={reportFoundTarget}
              state={isAuthenticated ? undefined : { from: '/report-found' }}
              className="glass-panel inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-border-strong px-6 py-3 text-sm font-semibold text-ink-primary transition hover:bg-hoverbg sm:w-auto"
            >
              <SearchCheck className="h-4 w-4 text-accent-primary" aria-hidden="true" />
              <span>Report Found Item</span>
            </Link>
          </div>

          <p className="text-xs text-ink-muted">
            {isAuthenticated
              ? 'You are signed in and ready to file a report or check your dashboard.'
              : 'Sign in or create a free account to submit a report and keep your item details private.'}
          </p>
        </div>
      </motion.section>

      {/* Lost & Found Reporting Explanation */}
      <section aria-labelledby="reporting-overview-heading" className="grid gap-5 md:grid-cols-2">
        <GlassCard className="space-y-2 p-6">
          <h2 id="reporting-overview-heading" className="font-display text-lg font-semibold text-ink-primary">
            If You Lost Something
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Answer a few simple questions about what you lost, where you last had it, and any small
            details that make it yours. You do not need a photograph to create a report.
          </p>
        </GlassCard>

        <GlassCard className="space-y-2 p-6">
          <h2 className="font-display text-lg font-semibold text-ink-primary">
            If You Found Something
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Log where you found the item and describe it briefly so we can alert the owner. Private
            details stay protected so only the genuine owner can verify and claim it.
          </p>
        </GlassCard>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 id="how-it-works-heading" className="font-display text-2xl font-bold text-ink-primary sm:text-3xl">
            How It Works
          </h2>
          <p className="text-sm text-ink-secondary sm:text-base">
            Four clear steps from reporting an item to getting it back safely.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <GlassCard key={item.step} hoverable className="p-5">
              <span className="font-mono text-xs font-semibold text-accent-cyan">
                STEP {item.step}
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink-primary">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{item.description}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Plain-English Feature Cards */}
      <section aria-labelledby="features-heading" className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 id="features-heading" className="font-display text-2xl font-bold text-ink-primary sm:text-3xl">
            Everything You Need to Recover Belongings Safely
          </h2>
          <p className="text-sm text-ink-secondary sm:text-base">
            Designed so anyone can report an item in minutes and verify ownership with confidence.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURE_CARDS.map((feature) => {
            const Icon = feature.icon;
            return (
              <GlassCard key={feature.title} hoverable className="p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border-strong bg-accent-indigo/15 text-accent-cyan">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-semibold text-ink-primary">
                      {feature.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* Sign-In & Registration CTA Band */}
      <section aria-labelledby="cta-heading">
        <GlassCard className="border-border-strong p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <h2 id="cta-heading" className="font-display text-2xl font-bold text-ink-primary">
                {isAuthenticated ? 'Go to Your Workspace' : 'Ready to Start Searching?'}
              </h2>
              <p className="max-w-xl text-sm text-ink-secondary">
                {isAuthenticated
                  ? 'View your reports, potential matches, and notifications inside your personal dashboard.'
                  : 'Create a free account or sign in to submit lost or found reports and track recovery updates privately.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-accent-primary hover:bg-accent-hover px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-accent-primary hover:bg-accent-hover px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    to="/login"
                    className="glass-panel inline-flex min-h-[44px] items-center justify-center rounded-md px-5 py-2.5 text-sm font-medium text-ink-primary hover:bg-hoverbg"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Optional plain-language behind-the-scenes section */}
          <div className="mt-6 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => setShowBehindScenes((prev) => !prev)}
              aria-expanded={showBehindScenes}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
            >
              <span>How our investigation helpers work behind the scenes</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showBehindScenes ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showBehindScenes && (
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                When reports are submitted, specialized background helpers organize item traits from
                text or photos, compare nearby reports by date and location, generate private
                ownership check questions, and keep both people updated until handover is complete.
              </p>
            )}
          </div>
        </GlassCard>
      </section>
    </div>
  );
}

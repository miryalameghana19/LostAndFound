import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-12">
      <GlassCard className="space-y-4 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-violet/15 text-accent-cyan">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-accent-cyan">Error 404</p>
        <h1 className="font-display text-2xl font-bold text-ink-primary">Case File Not Found</h1>
        <p className="text-sm text-ink-secondary">
          The route you requested does not exist in Lost &amp; Found Detective.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/"
            className="rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-semibold text-white shadow-glow"
          >
            Return Home
          </Link>
          <Link
            to="/login"
            className="glass-panel rounded-md px-4 py-2 text-sm font-medium text-ink-primary hover:bg-hoverbg"
          >
            Sign In
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}

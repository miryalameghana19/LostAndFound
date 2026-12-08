import { Link } from 'react-router-dom';
import { Compass, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function Footer() {
  const { isAuthenticated } = useAuth();

  return (
    <footer className="relative z-10 border-t border-border-subtle bg-midnight/90 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-accent-cyan" aria-hidden="true" />
              <span className="font-display text-base font-semibold text-ink-primary">
                Lost &amp; Found Detective
              </span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Helping people reunite with lost belongings through clear reporting, smart matching,
              and private ownership verification.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Quick Links
            </h3>
            <ul className="space-y-1.5 text-xs text-ink-muted">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to="/dashboard" className="hover:text-ink-primary">
                      My Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link to="/report-lost" className="hover:text-ink-primary">
                      Report Lost Item
                    </Link>
                  </li>
                  <li>
                    <Link to="/report-found" className="hover:text-ink-primary">
                      Report Found Item
                    </Link>
                  </li>
                  <li>
                    <Link to="/matches" className="hover:text-ink-primary">
                      View Potential Matches
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login" className="hover:text-ink-primary">
                      Sign In
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-ink-primary">
                      Create an Account
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Ownership Privacy
            </h3>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" aria-hidden="true" />
              <span>
                A match score only highlights a possible connection. You must answer private
                verification questions before any handover is arranged.
              </span>
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-border-subtle pt-6 text-center text-xs text-ink-muted">
          &copy; {new Date().getFullYear()} Lost &amp; Found Detective
        </div>
      </div>
    </footer>
  );
}

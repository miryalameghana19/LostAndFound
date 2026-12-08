import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  User as UserIcon,
  X
} from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { workflowService } from '@/services/workflowService';

const AUTHENTICATED_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/matches', label: 'Matches', icon: Search },
  { to: '/report-lost', label: 'Report Lost', icon: PlusCircle },
  { to: '/report-found', label: 'Report Found', icon: PlusCircle },
  { to: '/notifications', label: 'Notifications', icon: Bell }
];

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    let active = true;
    workflowService
      .listNotifications(true)
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount);
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-midnight/95 backdrop-blur-lg transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent-primary text-white shadow-glow">
            <Compass className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block font-display text-sm font-bold tracking-tight text-ink-primary sm:text-base">
              Lost &amp; Found Detective
            </span>
            <span className="hidden text-[11px] text-ink-muted sm:block">
              Smart Item Recovery
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {isAuthenticated ? (
            AUTHENTICATED_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-accent-primary/15 text-accent-primary border border-border-strong'
                      : 'text-ink-secondary hover:bg-hoverbg hover:text-ink-primary border border-transparent'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} unread notifications`}
                    className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-primary px-1.5 text-[11px] font-bold text-white"
                  >
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            ))
          ) : (
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `inline-flex items-center rounded-md px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-accent-primary/15 text-accent-primary border border-border-strong'
                    : 'text-ink-secondary hover:bg-hoverbg hover:text-ink-primary border border-transparent'
                }`
              }
            >
              Home
            </NavLink>
          )}
        </nav>

        {/* Desktop Theme Toggle + Auth Controls */}
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-hoverbg hover:border-border-strong"
              >
                <UserIcon className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-status-danger/40 hover:bg-status-danger/10 hover:text-alert-danger"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-md px-3 py-2 text-sm font-medium text-ink-secondary hover:bg-hoverbg hover:text-ink-primary"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-accent-primary hover:bg-accent-hover px-3.5 py-2 text-sm font-medium text-white shadow-glow"
              >
                Register
              </Link>
            </>
          )}
        </div>

        {/* Mobile Theme Toggle + Menu Button */}
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-border-subtle bg-surface text-ink-primary hover:bg-hoverbg"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="border-t border-border-subtle bg-midnight px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {isAuthenticated ? (
              AUTHENTICATED_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-accent-primary/15 text-accent-primary border border-border-strong'
                        : 'text-ink-secondary hover:bg-hoverbg hover:text-ink-primary'
                    }`
                  }
                >
                  <span>{item.label}</span>
                  {item.to === '/notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-accent-primary px-2 py-0.5 text-xs font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              ))
            ) : (
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-accent-primary/15 text-accent-primary border border-border-strong'
                      : 'text-ink-secondary hover:bg-hoverbg hover:text-ink-primary'
                  }`
                }
              >
                Home
              </NavLink>
            )}

            <div className="mt-2 flex items-center justify-between rounded-md border border-border-subtle bg-subtle px-3 py-2">
              <span className="text-xs font-medium text-ink-secondary">Appearance</span>
              <ThemeToggle showLabel />
            </div>

            <div className="mt-2 border-t border-border-subtle pt-3 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="px-3 text-xs text-ink-muted">
                    Signed in as <span className="font-medium text-ink-primary">{user.email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex items-center gap-2 rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2.5 text-sm font-medium text-alert-danger"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-border-subtle bg-surface px-3 py-2.5 text-center text-sm font-medium text-ink-primary hover:bg-hoverbg"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md bg-accent-primary hover:bg-accent-hover px-3 py-2.5 text-center text-sm font-medium text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

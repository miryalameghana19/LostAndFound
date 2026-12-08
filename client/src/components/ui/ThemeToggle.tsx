import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const nextLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={`${isDark ? 'Dark Mode' : 'Light Mode'} active — ${nextLabel}`}
      className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-hoverbg"
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
      )}
      {showLabel ? (
        <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
      ) : (
        <span className="sr-only">Current theme: {theme}</span>
      )}
    </button>
  );
}

import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-bg-canvas)',
        midnight: 'var(--color-bg-midnight)',
        surface: 'var(--color-surface-elevated)',
        subtle: 'var(--color-surface-subtle)',
        glass: 'var(--color-surface-glass)',
        hoverbg: 'var(--color-hover-surface)',
        ink: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)'
        },
        input: {
          bg: 'var(--color-input-bg)',
          border: 'var(--color-input-border)'
        },
        accent: {
          primary: 'var(--color-btn-primary)',
          hover: 'var(--color-btn-primary-hover)',
          violet: 'var(--color-accent-violet)',
          indigo: 'var(--color-accent-indigo)',
          cyan: 'var(--color-accent-cyan)'
        },
        status: {
          success: 'var(--color-status-success)',
          warning: 'var(--color-status-warning)',
          danger: 'var(--color-status-danger)',
          info: 'var(--color-status-info)'
        },
        alert: {
          success: 'var(--color-alert-success)',
          warning: 'var(--color-alert-warning)',
          danger: 'var(--color-alert-danger)',
          info: 'var(--color-alert-info)'
        },
        border: {
          subtle: 'var(--color-border-subtle)',
          strong: 'var(--color-border-strong)'
        }
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)']
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)'
      },
      boxShadow: {
        glass: 'var(--shadow-glass)',
        glow: 'var(--shadow-glow-violet)',
        'glow-cyan': 'var(--shadow-glow-cyan)'
      },
      backgroundImage: {
        'detective-aurora': 'var(--gradient-aurora)',
        'detective-accent': 'var(--gradient-accent)',
        'detective-surface': 'var(--gradient-surface)'
      }
    }
  },
  plugins: []
};

export default config;

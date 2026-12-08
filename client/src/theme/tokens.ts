/**
 * Typed design tokens for Framer Motion transitions and Light/Dark status badges.
 */

export const motionTokens = {
  easeOutExpo: [0.22, 1, 0.36, 1] as const,
  springSnappy: {
    type: 'spring' as const,
    stiffness: 380,
    damping: 30
  },
  fadeSlideUp: {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const }
  }
};

export const statusStyles = {
  success: {
    bg: 'bg-status-success/15',
    border: 'border-status-success/40',
    text: 'text-alert-success',
    dot: 'bg-status-success'
  },
  warning: {
    bg: 'bg-status-warning/15',
    border: 'border-status-warning/40',
    text: 'text-alert-warning',
    dot: 'bg-status-warning'
  },
  danger: {
    bg: 'bg-status-danger/15',
    border: 'border-status-danger/40',
    text: 'text-alert-danger',
    dot: 'bg-status-danger'
  },
  info: {
    bg: 'bg-status-info/15',
    border: 'border-status-info/40',
    text: 'text-alert-info',
    dot: 'bg-status-info'
  }
} as const;

export type StatusTone = keyof typeof statusStyles;

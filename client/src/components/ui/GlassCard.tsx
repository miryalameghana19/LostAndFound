import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { motionTokens } from '@/theme/tokens';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
}

export function GlassCard({ children, className = '', hoverable = false }: GlassCardProps) {
  return (
    <motion.div
      initial={motionTokens.fadeSlideUp.initial}
      animate={motionTokens.fadeSlideUp.animate}
      transition={motionTokens.fadeSlideUp.transition}
      whileHover={hoverable ? { y: -2, borderColor: 'rgba(139, 92, 246, 0.45)' } : undefined}
      className={`glass-panel rounded-lg p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}

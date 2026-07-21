import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

const variants = {
  initial: { opacity: 0, scale: 0.98, filter: 'blur(6px)' },
  animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  exit: { opacity: 0, scale: 1.02, filter: 'blur(6px)' },
};

/**
 * Soft blur-dissolve transition used between every route change
 * (Intro -> Home Hub -> Game Modes), so navigating always feels like one
 * continuous application unfolding rather than separate pages loading.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? undefined : 'initial'}
      animate="animate"
      exit={prefersReducedMotion ? undefined : 'exit'}
      variants={variants}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen"
    >
      {children}
    </motion.div>
  );
}

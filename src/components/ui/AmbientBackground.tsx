import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface Particle {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
}

function generateParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    left: Math.random() * 100,
    size: 6 + Math.random() * 10,
    duration: 14 + Math.random() * 10,
    delay: Math.random() * 10,
  }));
}

/**
 * Shared decorative backdrop: soft glow blobs, a faint dot grid, and slow
 * floating particles. Used behind the Intro, Home Hub, and Game Modes pages
 * so the app never feels empty without ever feeling busy or distracting.
 */
export function AmbientBackground({ particleCount = 14 }: { particleCount?: number }) {
  const prefersReducedMotion = useReducedMotion();
  const particles = useMemo(() => generateParticles(particleCount), [particleCount]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{ background: 'var(--glow1)', opacity: 0.5 }}
      />
      <div
        className="absolute -bottom-28 -right-20 h-[380px] w-[380px] rounded-full blur-3xl"
        style={{ background: 'var(--glow2)', opacity: 0.45 }}
      />
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(rgba(33,150,243,0.14) 1.4px, transparent 1.4px)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(circle at 50% 40%, black 10%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 40%, black 10%, transparent 72%)',
        }}
      />
      {!prefersReducedMotion &&
        particles.map((p) => (
          <motion.span
            key={p.id}
            className="absolute rounded-full"
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              bottom: -20,
              background: 'rgba(33,150,243,0.25)',
            }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: '-100vh', opacity: [0, 1, 0.5, 0] }}
            transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'linear' }}
          />
        ))}
    </div>
  );
}

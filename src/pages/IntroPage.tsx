import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { introFeatures, tickerNames } from '../data/introContent';

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

export function IntroPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const tickerLoop = [...tickerNames, ...tickerNames];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <AmbientBackground particleCount={14} />

      <div className="relative z-10 flex max-w-2xl flex-col items-center gap-5 text-center">
        <motion.div
          custom={0.05}
          initial={prefersReducedMotion ? undefined : 'hidden'}
          animate="show"
          variants={fadeUp}
          className="glass-panel rounded-full px-5 py-2 text-xs font-extrabold uppercase tracking-[0.2em]"
          style={{ color: 'var(--accent-dim)' }}
        >
          🏏 Season 1 &middot; Fantasy Cricket
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.9, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full overflow-hidden rounded-[28px] px-8 py-10 shadow-2xl sm:px-16"
          style={{ background: 'linear-gradient(135deg, var(--banner1), var(--banner2))' }}
        >
          {!prefersReducedMotion && (
            <motion.div
              className="pointer-events-none absolute inset-y-0 w-2/5 -skew-x-12 bg-white/40"
              initial={{ left: '-60%' }}
              animate={{ left: '140%' }}
              transition={{ duration: 1.6, delay: 1, ease: 'easeInOut' }}
            />
          )}
          <h1 className="text-4xl font-black uppercase leading-none tracking-[0.1em] text-white drop-shadow sm:text-6xl">
            Cricket
          </h1>
          <h2 className="mt-2 text-lg font-extrabold uppercase tracking-[0.35em] text-white/90 sm:text-2xl">
            Draft Arena
          </h2>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em] text-white/85 sm:text-sm">
            Where Strategy Builds Champions
          </p>
        </motion.div>

        <motion.p
          custom={0.5}
          initial={prefersReducedMotion ? undefined : 'hidden'}
          animate="show"
          variants={fadeUp}
          className="max-w-md text-sm font-semibold"
          style={{ color: 'var(--ink-soft)' }}
        >
          Draft dream XIs, run tournaments, and more — all in one arena.
        </motion.p>

        <motion.div
          custom={0.65}
          initial={prefersReducedMotion ? undefined : 'hidden'}
          animate="show"
          variants={fadeUp}
          className="flex flex-wrap justify-center gap-3"
        >
          {introFeatures.map((f) => (
            <span
              key={f.label}
              className="glass-panel flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold"
              style={{ color: 'var(--ink)' }}
            >
              <span className="text-sm" aria-hidden="true">
                {f.icon}
              </span>{' '}
              {f.label}
            </span>
          ))}
        </motion.div>

        <motion.button
          type="button"
          custom={0.85}
          initial={prefersReducedMotion ? undefined : 'hidden'}
          animate="show"
          variants={fadeUp}
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('/hub')}
          className="mt-1 rounded-full px-10 py-4 text-sm font-black uppercase tracking-[0.2em] text-white shadow-lg"
          style={{ background: 'linear-gradient(135deg, var(--banner1), var(--accent-dim))' }}
        >
          Enter Arena
        </motion.button>

        <motion.div
          custom={1.05}
          initial={prefersReducedMotion ? undefined : 'hidden'}
          animate="show"
          variants={fadeUp}
          className="mt-2 w-full max-w-xl overflow-hidden border-y py-2.5"
          style={{
            borderColor: 'var(--line)',
            maskImage: 'linear-gradient(90deg, transparent, black 12%, black 88%, transparent)',
            WebkitMaskImage: 'linear-gradient(90deg, transparent, black 12%, black 88%, transparent)',
          }}
        >
          <motion.div
            className="flex w-max gap-7 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--ink-soft)' }}
            animate={prefersReducedMotion ? undefined : { x: ['0%', '-50%'] }}
            transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          >
            {tickerLoop.map((name, i) => (
              <span key={`${name}-${i}`} className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full" style={{ background: 'var(--accent)' }} />
                {name}
              </span>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

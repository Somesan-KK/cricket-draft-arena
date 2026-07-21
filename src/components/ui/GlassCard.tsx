import { motion } from 'framer-motion';

interface GlassCardProps {
  icon: string;
  title: string;
  description: string;
  onActivate: () => void;
  locked?: boolean;
  ctaLabel?: string;
  index?: number;
}

/**
 * A single reusable card used by both the Home Hub and the Game Modes page.
 * Any future hub card or game mode is just a new entry in the relevant data
 * registry (src/data) — this component never needs to change.
 */
export function GlassCard({
  icon,
  title,
  description,
  onActivate,
  locked = false,
  ctaLabel,
  index = 0,
}: GlassCardProps) {
  return (
    <motion.button
      type="button"
      onClick={onActivate}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileHover={locked ? undefined : { y: -6 }}
      whileTap={{ scale: 0.98 }}
      className="glass-panel group relative flex flex-col items-center gap-2 rounded-3xl px-6 py-8 text-center shadow-lg"
      style={{ color: 'var(--ink)' }}
      aria-label={locked ? `${title} — coming soon` : title}
    >
      {locked && (
        <span className="absolute right-4 top-4 text-base" aria-hidden="true">
          🔒
        </span>
      )}
      <span className="text-4xl" aria-hidden="true">
        {icon}
      </span>
      <span className="text-sm font-extrabold uppercase tracking-wide">{title}</span>
      <span className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
        {description}
      </span>
      <span
        className="mt-3 rounded-full px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-white transition-transform duration-300 group-hover:-translate-y-0.5"
        style={{
          background: locked
            ? 'var(--ink-soft)'
            : 'linear-gradient(135deg, var(--banner1), var(--accent-dim))',
        }}
      >
        {ctaLabel ?? (locked ? 'Coming Soon' : 'Open')}
      </span>
    </motion.button>
  );
}

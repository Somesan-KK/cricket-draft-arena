import { AnimatePresence, motion } from 'framer-motion';

interface ComingSoonModalProps {
  open: boolean;
  onClose: () => void;
}

export function ComingSoonModal({ open, onClose }: ComingSoonModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[300] flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
        >
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(6, 20, 34, 0.45)', backdropFilter: 'blur(4px)' }}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="coming-soon-title"
            className="glass-panel relative w-full max-w-sm rounded-3xl p-8 text-center shadow-2xl"
            style={{ color: 'var(--ink)' }}
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 text-3xl" aria-hidden="true">🚧</div>
            <h2 id="coming-soon-title" className="mb-2 text-lg font-extrabold uppercase tracking-wide">
              Coming Soon
            </h2>
            <p className="text-sm" style={{ color: 'var(--ink-soft)' }}>
              This feature is under development and will be available in a future update.
            </p>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className="mt-6 rounded-full px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
              style={{ background: 'linear-gradient(135deg, var(--banner1), var(--accent-dim))' }}
            >
              Got it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

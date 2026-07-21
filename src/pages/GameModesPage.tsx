import { gameModes } from '../data/gameModes';
import { useComingSoon } from '../hooks/useComingSoon';
import { GlassCard } from '../components/ui/GlassCard';

export function GameModesPage() {
  const { showComingSoon } = useComingSoon();

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-10 text-center">
        <h1
          className="text-2xl font-black uppercase tracking-[0.12em] sm:text-4xl"
          style={{ color: 'var(--ink)' }}
        >
          Game Modes
        </h1>
        <p className="mt-2 text-sm font-medium" style={{ color: 'var(--ink-soft)' }}>
          Pick a mode to jump into. More modes are on the way.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {gameModes.map((mode, i) => (
          <GlassCard
            key={mode.id}
            index={i}
            icon={mode.icon}
            title={mode.title}
            description={mode.description}
            locked={mode.status !== 'available'}
            ctaLabel={mode.status === 'available' ? 'Play' : 'Coming Soon'}
            onActivate={() => {
              if (mode.status === 'available' && mode.href) {
                // Static passthrough page for now (Phase 1) — Draft XI's existing
                // vanilla game is untouched, served straight from /public.
                window.location.href = mode.href;
              } else {
                showComingSoon();
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { hubCards } from '../data/hubCards';
import { useComingSoon } from '../hooks/useComingSoon';
import { GlassCard } from '../components/ui/GlassCard';

export function HomeHubPage() {
  const navigate = useNavigate();
  const { showComingSoon } = useComingSoon();

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-10 text-center">
        <h1
          className="text-2xl font-black uppercase tracking-[0.12em] sm:text-4xl"
          style={{ color: 'var(--ink)' }}
        >
          Home Hub
        </h1>
        <p className="mt-2 text-sm font-medium" style={{ color: 'var(--ink-soft)' }}>
          Your launcher for everything in Cricket Draft Arena.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {hubCards.map((card, i) => (
          <GlassCard
            key={card.id}
            index={i}
            icon={card.icon}
            title={card.title}
            description={card.description}
            locked={card.action.type === 'comingSoon'}
            ctaLabel={card.action.type === 'route' ? 'Open' : undefined}
            onActivate={() => {
              if (card.action.type === 'route') {
                navigate(card.action.to);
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

import { Link } from 'react-router-dom';
import { useComingSoon } from '../../hooks/useComingSoon';
import { ThemeToggle } from './ThemeToggle';

export function NavBar() {
  const { showComingSoon } = useComingSoon();

  return (
    <header className="fixed left-1/2 top-4 z-50 w-[min(1100px,92%)] -translate-x-1/2">
      <nav
        className="glass-panel flex items-center justify-between rounded-full px-4 py-2.5 shadow-lg sm:px-6 sm:py-3"
        aria-label="Primary"
      >
        <Link
          to="/hub"
          className="whitespace-nowrap text-xs font-extrabold uppercase tracking-widest sm:text-sm"
          style={{ color: 'var(--ink)' }}
        >
          🏏 Cricket Draft Arena
        </Link>

        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <button type="button" onClick={showComingSoon} className="nav-link hidden sm:inline-flex">
            About
          </button>
          <button type="button" onClick={showComingSoon} className="nav-link hidden sm:inline-flex">
            Leaderboard
          </button>
          <button type="button" onClick={showComingSoon} className="nav-link">
            Settings
          </button>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}

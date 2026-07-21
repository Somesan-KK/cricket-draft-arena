import { Outlet } from 'react-router-dom';
import { NavBar } from './NavBar';
import { AmbientBackground } from '../ui/AmbientBackground';

/**
 * Persistent chrome for every screen past the Intro: ambient background,
 * floating glass nav bar, and a content outlet. New app-level routes
 * (Leaderboard, Settings, About, future modes) all render inside this shell.
 */
export function AppShell() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <AmbientBackground particleCount={10} />
      <NavBar />
      <main className="relative z-10 px-4 pb-16 pt-28 sm:pt-32">
        <Outlet />
      </main>
    </div>
  );
}

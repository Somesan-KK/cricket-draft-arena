import type { GameModeMeta } from '../types';

/**
 * Registry of playable game modes shown on the Game Modes page.
 * Adding a new mode later is just adding a new entry here —
 * no page/layout changes required (per the "future scalability" requirement).
 */
export const gameModes: GameModeMeta[] = [
  {
    id: 'draft-xi',
    title: 'Draft XI',
    description: 'Fantasy cricket draft duel — build your dream XI round by round.',
    icon: '🏏',
    status: 'available',
    // Phase 1: Draft XI's existing vanilla HTML/CSS/JS game is served as-is
    // from /public/games/draft-xi/, completely untouched. Phase 2 will migrate
    // it into a native React route without changing any game behavior.
    href: '/games/draft-xi/index.html',
  },
  {
    id: 'draft-auction',
    title: 'Draft Auction',
    description: 'Bid against the clock in a live player auction format.',
    icon: '🔨',
    status: 'locked',
  },
];

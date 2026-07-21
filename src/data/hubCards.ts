import type { HubCardMeta } from '../types';

/**
 * Registry of Home Hub launcher cards. Future cards (Profile, Achievements,
 * Statistics, Events, Multiplayer, Friends, Store, ...) integrate by adding
 * an entry here — the Home Hub layout never needs to change.
 */
export const hubCards: HubCardMeta[] = [
  {
    id: 'play',
    title: 'Play',
    description: 'Jump into Game Modes and start a match.',
    icon: '▶',
    action: { type: 'route', to: '/modes' },
  },
  {
    id: 'leaderboard',
    title: 'Leaderboard',
    description: 'Player rankings across the Arena.',
    icon: '🏆',
    action: { type: 'comingSoon' },
  },
  {
    id: 'settings',
    title: 'Settings',
    description: 'Preferences, theme, and future options.',
    icon: '⚙',
    action: { type: 'comingSoon' },
  },
  {
    id: 'about',
    title: 'About',
    description: 'Learn what Cricket Draft Arena is all about.',
    icon: 'ℹ',
    action: { type: 'comingSoon' },
  },
];

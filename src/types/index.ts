export type GameStatus = 'available' | 'locked' | 'placeholder';

export interface GameModeMeta {
  id: string;
  title: string;
  description: string;
  icon: string;
  status: GameStatus;
  /** Where "Play" should send the user. Static pages for now (Phase 1);
   *  can become an internal route once a mode is migrated into React. */
  href?: string;
}

export type HubCardAction =
  | { type: 'route'; to: string }
  | { type: 'comingSoon' };

export interface HubCardMeta {
  id: string;
  title: string;
  description: string;
  icon: string;
  action: HubCardAction;
}

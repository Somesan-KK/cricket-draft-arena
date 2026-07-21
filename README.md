# Cricket Draft Arena — Platform Shell (Phase 1)

React + Vite + TypeScript rebuild of the Cricket Draft Arena entry experience:
**Intro -> Enter Arena -> Home Hub -> Play -> Game Modes -> Draft XI.**

## What this phase includes

- **Intro Experience** (`/`) - premium hero, feature chips, scrolling ticker, "Enter Arena" button.
- **Home Hub** (`/hub`) - glass launcher cards: Play (works), Leaderboard / Settings / About
  (placeholder "Coming Soon" modal - no backend yet).
- **Game Modes** (`/modes`) - Draft XI (playable) and Draft Auction (locked/"Coming Soon").
- **Floating glass nav bar** - persistent from Home Hub onward, with the same theme toggle.
- **Light/dark theme** - smooth-interpolating, persisted in `localStorage`, respects system
  preference on first visit.
- **Page transitions** - soft blur-dissolve between every route, via Framer Motion + `AnimatePresence`.
- **`prefers-reduced-motion`** respected throughout (disables decorative motion, keeps functionality).

## What's intentionally NOT changed

**Draft XI's existing game is untouched.** Its original `index.html` / `style.css` / `script.js`
(drag-and-drop drafting, tournament mode, scoring engine, wildcard system, localStorage-persisted
custom player pool) are copied byte-for-byte into `public/games/draft-xi/` and served as a static
page. The "Draft XI" card in Game Modes does a plain navigation to
`/games/draft-xi/index.html` - no React, no rewrite, zero risk to working game logic.
A **Phase 2** migration can later refactor Draft XI into native React components/hooks without
changing any gameplay, scoring, or UI behavior.

## Architecture

```
src/
  main.tsx                     - app entry: BrowserRouter + ThemeProvider + ComingSoonProvider
  App.tsx                      - routes + AnimatePresence page-transition wiring
  index.css                    - design tokens (CSS custom properties) + glass component classes
  theme/
    ThemeContext.tsx           - theme state + <html data-theme> sync + localStorage persistence
    useTheme.ts                - consumer hook
  hooks/
    ComingSoonContext.tsx      - global "Coming Soon" modal state + provider
    useComingSoon.ts           - consumer hook
  components/
    layout/
      AppShell.tsx             - persistent shell (ambient bg + nav) for all post-Intro routes
      NavBar.tsx                - floating glass nav bar
      ThemeToggle.tsx           - animated light/dark switch
      PageTransition.tsx        - shared blur-dissolve route transition
    ui/
      AmbientBackground.tsx     - glow blobs + dot grid + floating particles (reused everywhere)
      GlassCard.tsx             - reusable card (Home Hub cards AND Game Mode cards)
      ComingSoonModal.tsx       - glass modal shown for any unimplemented feature
  data/
    hubCards.ts                - registry of Home Hub launcher cards
    gameModes.ts                - registry of playable/locked game modes
    introContent.ts             - intro feature chips + ticker player names
  pages/
    IntroPage.tsx
    HomeHubPage.tsx
    GameModesPage.tsx
  types/index.ts                - shared TS types (GameModeMeta, HubCardMeta, ...)
public/
  games/draft-xi/                - Draft XI's existing game, untouched, served as a static page
```

### Adding a future game mode or hub card

No layout/component changes needed - just add an entry to the relevant registry:

```ts
// src/data/gameModes.ts
{
  id: 'salary-cap-draft',
  title: 'Salary Cap Draft',
  description: 'Draft under a fixed budget.',
  icon: 'dollar',
  status: 'available', // or 'locked' until it's ready
  href: '/games/salary-cap-draft/index.html',
}
```

The `GlassCard` component and the Game Modes grid both pick it up automatically.

## Running locally

```bash
npm install
npm run dev
```

Visit the printed local URL (typically `http://localhost:5173`).

## Building for production

```bash
npm run build   # runs `tsc -b` then `vite build` - outputs to dist/
npm run preview # serve the production build locally to sanity-check
```

## Deploying to Vercel

This replaces the previous static-file deployment. On Vercel:

1. Connect this repo (or push these files to your existing GitHub repo, replacing everything).
2. Vercel auto-detects the **Vite** framework preset - no manual config needed:
   - Build command: `npm run build`
   - Output directory: `dist`
3. `vercel.json` is included so client-side routes (`/hub`, `/modes`) resolve correctly on direct
   load or refresh (`/games/**` is passed through untouched for Draft XI's static files).

## Accessibility notes

- Semantic landmarks (`<header>`, `<nav>`, `<main>`).
- All interactive cards/buttons are real `<button>`/`<a>` elements - keyboard and screen-reader
  operable.
- Modal uses `role="dialog"`, `aria-modal`, `aria-labelledby`, and auto-focuses its close button.
- Theme toggle uses `role="switch"` + `aria-checked`.
- Visible `:focus-visible` outline throughout.
- All decorative-only elements (`AmbientBackground`, badges, icons) are `aria-hidden`.
- `prefers-reduced-motion: reduce` disables non-essential animation site-wide.

## Known follow-ups (not in this phase)

- Draft XI game logic itself is still vanilla JS (by design, per Phase 1 scope) - Phase 2 migrates
  it into React components/hooks.
- Leaderboard, Settings, and About are placeholders only - no backend/data exists yet.
- No automated tests yet.

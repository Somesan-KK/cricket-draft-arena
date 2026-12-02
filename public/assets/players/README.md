# Player Images Directory

This directory hosts player portraits for **The Willow Pavilion — Draft XI**.

## Drop-in Swap Instructions
To add real player photography, simply place image files directly into this folder:
- **Location**: `/public/assets/players/`
- **File Naming**: Lowercase slug of the player's name with `.webp` extension.
  - Example: `virat-kohli.webp`, `pat-cummins.webp`, `ben-stokes.webp`
- **Recommended Size & Aspect Ratio**:
  - Format: WebP (`.webp`)
  - Resolution: 800 × 1000 px (Fixed 4:5 aspect ratio)
  - Subject framing: Centered head and shoulders, facing forward or slight 3/4 turn.
- **Zero Code Changes**:
  - The `<PlayerImage />` component automatically resolves `/assets/players/{player-slug}.webp` or `player.imageUrl`.
  - If a file is added, it will load immediately; if missing or if loading fails, it seamlessly falls back to the theme-aware player silhouette placeholder.

<!-- TODO: Real photos will also need licensing/usage-rights clearance before launch. (Not legal advice). -->

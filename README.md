# Fresnel Periscope — Phase 20 (Final Build)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Live Deployment (GitHub Pages)
- Repository: https://github.com/kousikkrishna28/Fresnel_Periscope
- GitHub Pages URL (once enabled in **Settings → Pages → Deploy from `main` / `(root)`**):
  https://kousikkrishna28.github.io/Fresnel_Periscope/

## Highlights (Phases 01–20)
- **5 Unique Levels** with distinct sky/lighting palettes:
  1. **Coastal Shore** — 2 prisms, 1 receiver, wide safe corridor, exit `+096°`
  2. **Dark Cliff Caves** — 4 prisms, cliff pillars, dense fog, 2 sentries, 2 receivers, exit `+118°`
  3. **Abandoned Harbor** — 5 prisms, moving dock/barge obstacles, 3 fog bands, 3 sentries, 3 receivers, exit `+124°`
  4. **Stormy Coastal Fortress** — 6 prisms, storm lightning, fast obstacles & sentries, 3 receivers, exit `+126°`
  5. **Grand Final Lighthouse** — massive tower, twilight aurora, 7 prisms, 5 fog bands, 4 sentries, 4 receivers, exit `+130°`
- **Optics & Core Gameplay**: rotatable prism stalks, beam reflection, beacon activation, safe light corridors, patrolling sentries, 3s delayed shadow hazard, and moving sea fog bands with optical refraction shimmer.
- **Full UI & Persistence**: Main Menu, Continue Game, Player Registration, Instructions, Settings, Pause/Resume, Victory, Game Over, Top-10 Scoreboard (XSS-safe), Star Ratings (`1–3 ★`), Time & Stealth bonuses, and `localStorage` persistence.

## Controls
- `A` / `D` or `←` / `→` — Pan periscope left/right (with bulkhead limits)
- `W` / `S`, `↑` / `↓`, or `Mouse Wheel` — Zoom optics
- `Mouse` / `Touch Drag` — Aim reticle (and drag to pan)
- `Space` / `Click` — Lock beacon, rotate prism stalk, or enter unlocked exit gate
- `E` — Rotate prism stalk under reticle
- `P` — Pause / Resume
- `R` — Reset watch

## Running Locally
Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server.

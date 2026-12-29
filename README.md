# Fresnel Periscope — Phase 16 (HUD & Screens)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 16: Complete HUD & End-State Screens
- **Top HUD**: Bearing, Score, **Objective** (`x/y` receivers or `EXIT OPEN`), Timer, Level badge, Pause/Resume, and Reset
- **Dedicated Screens**: Main Menu, Register, Instructions, Settings, Pause/Resume, **Victory** (with stars, breakdown, **Next Level**, Replay, Menu), and **Game Over**
- Preserves all 5 levels (`Coastal Shore`, `Dark Cliff Caves`, `Abandoned Harbor`, `Stormy Coastal Fortress`, `Grand Final Lighthouse`) and `localStorage` persistence (`unlockedLevel`, `lastLevel`, `levelBest`, `totalStars`)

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

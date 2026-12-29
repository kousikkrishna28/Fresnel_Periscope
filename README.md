# Fresnel Periscope — Phase 15 (Save & Continue)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 15: Reliable LocalStorage Persistence
- Saves **player registration** (`name`, `rank`), **unlocked levels** (`unlockedLevel`), **per-level best scores** (`levelBest`), **overall best score**, **total stars**, and **last played level** (`lastLevel`)
- **Continue Game** button on the Main Menu jumps directly back to the player's latest unlocked level
- Locked levels display a lock state (`🔒`) until the previous level is cleared
- Preserves **Restart** across HUD Reset, Pause Restart, and New Watch, plus all 5 levels and Phase 01–14 features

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

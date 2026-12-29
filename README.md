# Fresnel Periscope — Phase 14 (Scoring & Stars)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 14: Scoring, Stars & Bonuses
- **Base Points**: lock beacons (`+1`), prism-activated beacons (`+2`), receivers (`+3`), exit clear (`+10`)
- **Completion Bonuses**: **Time Bonus** (`+1` per second left) and **Stealth Bonus** (`+15` for zero hits)
- **Star Rating (`1–3 ★`)**: awarded based on completion, hits taken, and remaining time; saved to `localStorage` (`totalStars` & `bestScore`)
- Preserves all 5 playable levels (`Coastal Shore`, `Dark Cliff Caves`, `Abandoned Harbor`, `Stormy Coastal Fortress`, `Grand Final Lighthouse`) and all Phase 01–13 systems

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

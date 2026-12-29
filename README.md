# Fresnel Periscope — Phase 06

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 06 Scope
- **Safe Light Corridors** (`[-64°, -36°]` and `[+30°, +56°]`) shielding the observer from patrolling sentry cones
- **Environmental Obstacles** (coastal sea-stack pillars along the horizon)
- **Beacon Receivers** (`-22°`, `+64°`): charge them to 100% using reflected prism beams (`+3` points each)
- **Harbor Exit Gate** (`+118°`): unlocks once all receivers are charged; click or press `Space` while aiming at it to complete the sector (`+10` bonus)
- **Patrolling Sentries**: sweeping red searchlight cones that accelerate watch timer drain if you are caught outside a safe corridor
- Preserves all Phase 01–05 features (engine loop, lighthouse world, main menu, registration, settings, `localStorage`, wall limits, animations, rotatable prism stalks, drifting beacons)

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

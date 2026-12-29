# Fresnel Periscope — Phase 07

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 07 Scope
- **3-Second Delayed Shadow Hazard**: records the player's bearing and reticle path and replays it after `3.0s` as a crimson echo with a fading trail
- **Fair Dodging**: 3s spawn grace period, `1.4s` hit cooldown, visual warning glow, and safe light corridors shield the player from shadow hits (`-3s` watch time penalty on contact outside corridors)
- Preserves all Phase 01–06 features (engine loop, lighthouse world, main menu, registration, settings, `localStorage`, wall limits, animations, rotatable prism stalks, drifting beacons, safe corridors, receivers, obstacles, sentries, and Harbor Exit Gate)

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

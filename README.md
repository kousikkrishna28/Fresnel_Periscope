# Fresnel Periscope — Phase 02

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 02 Scope
- Fixed-timestep (`1/60s`) game engine loop with clamped frame delta for smooth, stable animation
- Smooth damped camera with angular follow, FOV zoom easing, subtle ocean sway, and lock recoil
- Player controller with accelerated/damped horizontal panning and reticle aiming
- Lighthouse world environment: twinkling stars, moon with sea shimmer, drifting clouds, coastal islands, and a hero Fresnel lighthouse with a rotating light beam
- Dynamic game objects: drifting signal beacons (lockable for score), cruising ships with navigation lights, and gliding seabirds
- Preserves all Phase 01 UI, HUD, responsive DPR-aware canvas, and controls

## Controls
- `A` / `D` or `←` / `→` — Pan periscope left/right
- `W` / `S`, `↑` / `↓`, or `Mouse Wheel` — Zoom optics
- `Mouse` / `Touch Drag` — Aim reticle (and drag to pan)
- `Space` / `Click` — Lock beacon inside reticle
- `P` — Pause / Resume
- `R` — Reset watch

## Running Locally
Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server.

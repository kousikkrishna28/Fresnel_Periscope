# Fresnel Periscope — Phase 03

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 03 Scope
- Attractive Main Menu with **Start Watch**, **Register**, **Instructions**, and **Settings**
- Player registration (name & rank) with validation, saved to `localStorage` (`fresnel_periscope_player_v1`)
- Automatic persistence of **best score** and **games played**
- Persistent **Settings** (watch duration, default zoom FOV, ocean horizon sway) saved to `localStorage` (`fresnel_periscope_settings_v1`)
- Preserves all Phase 01 & Phase 02 features (fixed-timestep engine, lighthouse world, rotating Fresnel beam, camera zoom/sway, beacons, ships, birds, pause/reset)

## Controls
- `A` / `D` or `←` / `→` — Pan periscope left/right
- `W` / `S`, `↑` / `↓`, or `Mouse Wheel` — Zoom optics
- `Mouse` / `Touch Drag` — Aim reticle (and drag to pan)
- `Space` / `Click` — Lock beacon inside reticle
- `P` — Pause / Resume
- `R` — Reset watch

## Running Locally
Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server.

# Fresnel Periscope — Phase 04

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 04 Scope
- Smooth player movement with keyboard acceleration & damping (`A`/`D` or `←`/`→`) and responsive pointer drag
- Hard bulkhead wall collision clamping at `[-140°, +140°]` with soft recoil bounce, camera shake, status feedback, and edge glow
- Clear player animations: velocity-based reticle bank tilt, dynamic crosshair spread, and a sector movement limit bar inside the lens
- Preserves all Phase 01–03 features (fixed-timestep engine, lighthouse world, rotating Fresnel beam, main menu, registration, instructions, settings, `localStorage` persistence)

## Controls
- `A` / `D` or `←` / `→` — Pan periscope left/right (with bulkhead limits)
- `W` / `S`, `↑` / `↓`, or `Mouse Wheel` — Zoom optics
- `Mouse` / `Touch Drag` — Aim reticle (and drag to pan)
- `Space` / `Click` — Lock beacon inside reticle
- `P` — Pause / Resume
- `R` — Reset watch

## Running Locally
Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server.

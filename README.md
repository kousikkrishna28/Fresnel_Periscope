# Fresnel Periscope — Phase 05

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Phase 05 Scope
- Rotatable **Prism Stalks** mounted along the horizon (`-52°`, `+42°`, `+96°`)
- Lighthouse beam **capture & reflection**: when the sweeping Fresnel beam hits a prism stalk, it redirects a secondary cyan beam East or West
- Automatic **beacon activation** (`+2` bonus points) when a reflected beam illuminates a drifting signal beacon
- Rotate prisms via **`E`**, **`Space`**, or **Click** when aimed at a stalk
- Preserves all Phase 01–04 features (fixed-timestep engine, lighthouse world, smooth camera/zoom, main menu, registration, settings, `localStorage`, wall limits, and reticle animations)

## Controls
- `A` / `D` or `←` / `→` — Pan periscope left/right (with bulkhead limits)
- `W` / `S`, `↑` / `↓`, or `Mouse Wheel` — Zoom optics
- `Mouse` / `Touch Drag` — Aim reticle (and drag to pan)
- `Space` / `Click` — Lock beacon or rotate prism stalk
- `E` — Rotate prism stalk under reticle
- `P` — Pause / Resume
- `R` — Reset watch

## Running Locally
Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server.

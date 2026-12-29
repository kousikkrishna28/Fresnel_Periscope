# Fresnel Periscope — Phase 10 (Levels 01 & 02)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Levels
- **Level 01 — Coastal Shore**: 2 simple prisms (`-38°`, `+38°`), 1 beacon receiver (`+72°`), wide safe corridor (`[-48°, +108°]`), gentle sentry, and exit at `+096°`.
- **Level 02 — Dark Cliff Caves**: 4 prisms (`-82°`, `-34°`, `+28°`, `+84°`), tall cliff rock obstacles forming narrow pathways, dense moving sea fog bands, narrow safe corridors (`[-44°, -24°]`, `[+54°, +74°]`), 2 patrolling sentries, 2 beacon receivers (`-12°`, `+66°`), and exit at `+118°`.

## Preserved Features (Phases 01–08)
- Fixed-timestep game engine, smooth damped camera & zoom, bulkhead wall limits `[-140°, +140°]`
- Main menu with Start, Level 01 / Level 02 select, Register, Instructions, and Settings (`localStorage`)
- Rotatable prism stalks, beam reflection, beacon activation, safe corridors, receivers, obstacles, sentries, exit gate
- 3-second delayed shadow hazard replaying the player's path
- Moving sea fog bands with optical refraction shimmer and `LOW VISIBILITY — FOG` warning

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

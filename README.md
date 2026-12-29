# Fresnel Periscope — Level 01 (Coastal Shore)

A responsive 2D HTML5 Canvas game built with vanilla **HTML**, **CSS**, and **JavaScript**.

## Level 01: Coastal Shore
- Gentle coastal shore environment with clear sightlines and a wide **Safe Light Corridor** (`[-48°, +108°]`)
- **2 Simple Prisms** (`-38°` and `+38°`): rotate the `+38°` prism East (`E` / `Space` / Click) to redirect the lighthouse beam
- **Beacon Receiver** (`+72°`): charges automatically when illuminated by the reflected beam (`+3` points)
- **Safe Exit Gate** (`+96°`): unlocks once the receiver is powered — aim and press `Space` / Click to complete Level 01 (`+10` bonus)
- Dynamic on-lens objective guide that updates as you solve the puzzle
- Preserves all Phase 01–08 systems (engine loop, main menu, registration, settings, `localStorage`, wall limits, animations, sentries, 3s delayed shadow hazard, and moving sea fog bands)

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

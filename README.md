# FRESNEL PERISCOPE (G0727)

**Fresnel Periscope** is a 2D top-down/side-chamber coastal horror puzzle game built with HTML5 Canvas 2D, CSS3, and Vanilla JavaScript (ES Modules).

Trapped inside an abandoned outer-reef lighthouse, you must realign ancient Fresnel prism mechanisms, redirect optical beacon rays through drifting sea fog, evade automated sentry patrols and a shadow replay echoing three seconds behind your footsteps, and unseal all seven stairwell exits to escape.

---

## Story & Concept

Station **G0727** has gone dark along the outer coast. Inside its stone chambers, a network of brass-mounted Fresnel prisms still channels high-energy beacon beams across sealed bulkheads. With every deck rising closer to the lantern room, the station's security systems and coastal anomalies awaken—demanding spatial optical reasoning, careful routing, and deliberate movement.

---

## Core Gameplay Mechanics

- **Exploration & Collision:** Four-directional and normalized diagonal movement inside a fixed `1280 × 720` logical world scaled responsively to desktop and mobile screens with AABB wall, obstacle, and closed-door collision response.
- **Doors & Unsealed Exits:** Toggle bulkhead doors using `E`. Stairwell exits remain locked until all puzzle groups on the deck are satisfied.
- **Prism Stalks & 90° Rotation:** Approach a brass prism stalk and press `E` once to select it, then press `E` again to rotate it smoothly clockwise through `0° → 90° → 180° → 270°`.
- **Optical Beam Reflection:** Lighthouse light sources project beams obstructed by masonry and closed doors. Lit prisms redirect beams deterministically with infinite-loop protection.
- **Beacon Receivers & Puzzle Validation:** Each receiver activates only when struck by a beam from its required incoming angle. Activating every receiver in a group unlocks the corresponding exit.
- **Patrolling Sentries:** Armed station wardens traverse multi-point patrol routes, scanning with line-of-sight cones blocked by solid walls and transitioning across `PATROL → ALERT → SEARCH → RETURN_TO_PATROL`.
- **Three-Second Shadow Replay:** A bounded path recorder tracks your coordinates over time; in shadow chambers, an Echo replays your route exactly **3.0 seconds** behind you, triggering proximity warnings (`ECHO NEAR` / `ECHO DANGER`) and failure if caught.
- **Moving Sea-Fog Refraction:** Translucent coastal fog bands patrol chamber lanes and deterministically bend light beams crossing them without obscuring critical gameplay sprites.
- **HUD, Audio & Pooled Visual Effects:** Real-time watch timer, objective tracker, receiver progress counter, prioritized non-overlapping notifications, pooled Canvas 2D particle sparks/rings, and procedural Web Audio API synthesis.

---

## Controls

| Action | Input |
| :--- | :--- |
| Move (4-way + diagonals) | `W A S D` or `Arrow Keys` |
| Select / Rotate Prism, Toggle Door | `E` |
| Pause / Resume / Back to Menu | `Esc` |
| Navigate Menus | `Arrow Up / Down`, `Tab`, `Enter`, or Mouse Click |
| Dev Test Shortcuts *(while playing)* | `F8` (Game Over), `F9` (Victory) |

---

## Seven-Level Campaign Overview

| Deck | Title | Core Focus |
| :---: | :--- | :--- |
| **01** | **Lighthouse Entrance** | Movement, spatial exploration, interactive bulkhead door, and exit unlocking. |
| **02** | **First Prism** | Single rotatable Fresnel prism redirecting a lighthouse beam into a beacon receiver. |
| **03** | **Double Reflection** | Two-stage optical relay puzzle coordinating multiple independent prism angles. |
| **04** | **Sea Fog** | Optical puzzle solved alongside moving sea-fog bands causing deterministic beam refraction. |
| **05** | **The Following Shadow** | Navigating corridors and aligning prisms while managing your 3-second trailing Shadow Echo. |
| **06** | **Sentry Watch** | Multi-room optical routing through patrolling sentry sightlines and sea fog. |
| **07** | **The Final Beacon** | Full campaign climax uniting multiple light sources, prisms, receivers, sentries, sea fog, and shadow replay. |

---

## Technology Stack

- **HTML5 & CSS3** — Responsive layout, accessible overlays, high-contrast coastal dark palette (`#07111F`, `#102A43`, `#36D6E7`, `#F5C76A`, `#15131D`, `#A9BAC8`, `#E05252`).
- **Vanilla JavaScript (ES Modules)** — Modular state machine, entity/system architecture, zero third-party frameworks or build tools required.
- **HTML5 Canvas 2D** — Logical `1280 × 720` scaling with high-DPI support, cached static tile layers, beams, fog, lighting, and pooled particle effects.
- **Web Audio API & LocalStorage** — Procedural SFX/ambience synthesis, autoplay unlock, persisted volume/mute/effects settings, and saved campaign progression (`Continue` & `Level Select`).

---

## Project Folder Structure

```text
Fresnel_Periscope/
├── index.html
├── style.css
├── README.md
├── .gitignore
├── assets/
│   ├── images/
│   ├── sounds/
│   └── fonts/
├── docs/
│   ├── GAME_DESIGN_DOCUMENT.md
│   ├── VISUAL_ASSET_GUIDE.md
│   ├── BUG_REPORT.md
│   └── QUALITY_ASSURANCE_REPORT.md
└── src/
    ├── main.js
    ├── core/
    │   ├── inputManager.js
    │   ├── loop.js
    │   ├── stateManager.js
    │   └── viewport.js
    ├── entities/
    │   ├── beaconReceiver.js
    │   ├── door.js
    │   ├── exit.js
    │   ├── player.js
    │   ├── prism.js
    │   ├── sentry.js
    │   └── shadow.js
    ├── levels/
    │   ├── index.js
    │   └── level01.js ... level07.js
    ├── render/
    │   ├── beamRenderer.js
    │   ├── entityRenderer.js
    │   ├── fogRenderer.js
    │   ├── lighthouseScene.js
    │   └── playerRenderer.js
    ├── systems/
    │   ├── audioManager.js
    │   ├── collisionSystem.js
    │   ├── effectsSystem.js
    │   ├── gameTimer.js
    │   ├── levelCompletion.js
    │   ├── levelManager.js
    │   ├── lightBeamSystem.js
    │   ├── pathRecorder.js
    │   ├── puzzleSystem.js
    │   └── seaFogSystem.js
    ├── ui/
    │   ├── hud.js
    │   ├── notificationSystem.js
    │   └── uiManager.js
    └── world/
        ├── map.js
        └── tileMap.js
```

---

## How to Run Locally

Because the project uses native JavaScript ES Modules (`<script type="module">`), serve the folder over a local HTTP server rather than opening `index.html` directly via `file://`:

```powershell
# Using Python 3 from the repository root
python -m http.server 8080
```

Then open `http://localhost:8080` in a modern desktop browser. Any other static server (such as `npx serve` or the VS Code Live Server extension) works equivalently.

---

## Browser Compatibility

- **Verified:** Current desktop builds of **Google Chrome** and **Microsoft Edge** (tested across all 7 levels, responsive resizing, audio/settings persistence, and headless CDP automation).
- **Standards-Based Support:** Built on standard Web APIs (ES Modules, Canvas 2D, Web Audio API, Fullscreen API, `localStorage`), making it compatible with current desktop browsers including **Mozilla Firefox** *(Firefox was not installed locally for direct runtime verification)*.

---

## Asset Credits & Licenses

- **Art, Sprites & Lighting:** All character silhouettes, prisms, receivers, sentries, shadows, tiles, fog bands, and optical particles are generated procedurally in-engine via HTML5 Canvas 2D (`src/render/` and `src/systems/effectsSystem.js`).
- **Audio:** All UI cues, footsteps, door latches, prism rotations, optical activations, sentry alerts, and coastal ambience are synthesized in real time via the Web Audio API (`src/systems/audioManager.js`).
- **External Assets & Libraries:** None used. Placeholder subdirectories under `assets/` contain `.gitkeep` markers with zero third-party copyrighted files.

---

## Known Limitations

- **Browser Tab Closing:** Clicking **EXIT TO DESKTOP** on the Main Menu invokes `window.close()`, which browser security blocks on tabs not opened by script; when blocked, an on-screen message informs the player they may close the tab safely.
- **Audio Autoplay Policy:** Web Audio playback remains suspended until the player clicks or presses a key inside the page.
- **Persistence Scope:** Campaign unlocks (`fresnel_periscope_progress_v1`) and audio/visual settings (`fresnel_periscope_audio_settings_v1`) are stored locally per browser profile/origin via `localStorage`.

---

## Repository

- **Project ID:** `G0727`
- **GitHub Remote:** `https://github.com/kousikkrishna28/Fresnel_Periscope.git`

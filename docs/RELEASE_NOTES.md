# FRESNEL PERISCOPE (G0727) — Release Notes

**Title:** Fresnel Periscope  
**Project ID:** G0727  
**Version:** v1.0.0 (Phase 27 Release Candidate)  
**Release Date:** 2026-12-15  
**Target Platform:** Desktop & Responsive Mobile Web Browsers (Static HTML5 / ES Modules)

---

## 1. Release Summary

**Fresnel Periscope (G0727)** v1.0.0 is a complete, static-hosted 2D coastal horror puzzle game built with Vanilla JavaScript (ES Modules), HTML5 Canvas 2D, CSS3, and real-time Web Audio API synthesis. Across seven hand-crafted lighthouse decks, players rotate Fresnel prism mechanisms to redirect beacon rays into locked receivers, evade automated patrolling sentries and a three-second trailing Shadow Echo, compensate for moving sea-fog optical refraction, and reach each deck's unsealed stairwell exit.

---

## 2. Seven-Level Campaign Overview

| Level | Name | Summary |
| :--- | :--- | :--- |
| **01** | **Lighthouse Entrance** | Introduces movement, environmental collision, `[E]` bulkhead door interaction, and active stairwell exits. |
| **02** | **First Prism** | Teaches prism selection, `90°` clockwise rotation, single-stage beam reflection, and beacon receiver activation. |
| **03** | **Double Reflection** | Coordinates two independent prism stalks across interior bulkheads to form a multi-stage beam path. |
| **04** | **Sea Fog** | Combines prism alignment with moving coastal sea-fog bands that deterministically refract beams passing through them. |
| **05** | **The Following Shadow** | Introduces the three-second delayed Shadow Echo replaying the player's recorded route with `ECHO NEAR` / `ECHO DANGER` warnings. |
| **06** | **Sentry Watch** | Features multi-stage optical circuits, moving sea fog, and patrolling sentries with wall-occluded sight cones. |
| **07** | **The Final Beacon** | Climax chamber integrating dual gold/cyan light sources, three prisms, two receivers, patrolling sentry watch, sea fog, and the three-second shadow replay to trigger **Final Victory**. |

---

## 3. Main Gameplay Features

- **Responsive 16:9 Canvas Architecture:** Fixed `1280 × 720` logical world coordinate space with crisp DPI-aware letterboxing and adaptive mobile/desktop UI overlays.
- **Optical Prism & Beam Engine:** Deterministic ray-casting and four-way (`0° / 90° / 180° / 270°`) prism reflection with infinite-loop protection, wall/closed-door obstruction, and receiver entry-direction validation.
- **Coastal Hazards:** Multi-state patrolling sentries (`PATROL → ALERT → SEARCH → RETURN_TO_PATROL`) with line-of-sight wall occlusion, a `3.0s` interpolated Shadow Echo hazard, and deterministic sea-fog refraction bands.
- **Complete UI & Campaign Progression:** Main Menu with Lighthouse crest, conditional `Continue` button backed by `localStorage`, unlockable 7-deck `Level Select`, illustrated `Instructions`, `Settings` (Master/Music/SFX volume, Mute, Optical Effects toggle, Fullscreen toggle, Reset Defaults), `Credits`, Pause/Retry/Victory screens, watch timer, objective tracker, and non-overlapping status notifications.
- **Procedural Audio & Pooled Effects:** Zero external audio/image pack dependencies; synthesizes ambience and cues via Web Audio API and renders pre-allocated particle sparks/rings via Canvas 2D.

---

## 4. Controls

| Action | Input |
| :--- | :--- |
| Move (4-way + normalized diagonals) | `W A S D` or `Arrow Keys` |
| Select / Rotate Prism, Toggle Door | `E` |
| Pause / Resume / Back to Menu | `Esc` |
| Navigate Menus | `Arrow Up / Down`, `Tab`, `Enter`, or Mouse Click |
| Dev Shortcuts *(during active gameplay)* | `F8` (Game Over), `F9` (Level Victory) |

---

## 5. Known Limitations

- **Mozilla Firefox Runtime Check (`ENV-01`):** Verified locally in desktop Google Chrome and Microsoft Edge; desktop Mozilla Firefox was not installed on the build machine for direct automated testing.
- **Browser Tab Closing:** The Main Menu `EXIT TO DESKTOP` control invokes `window.close()`, which standard browser security blocks on tabs not opened via script (showing a safe close-tab notice instead).
- **Audio Autoplay Restriction:** Procedural Web Audio ambience and sound effects remain suspended until the player interacts with the page via mouse click or key press.
- **Local Storage Persistence:** Saved settings (`fresnel_periscope_audio_settings_v1`) and campaign unlocks (`fresnel_periscope_progress_v1`) are stored per browser origin in `localStorage`.

---

## 6. Asset Credits & Licenses

- **Art, Tiles, Sprites & VFX:** First-party procedural HTML5 Canvas 2D artwork and CSS3 styling created specifically for **Fresnel Periscope (G0727)**.
- **Sound Effects & Ambience:** First-party real-time procedural synthesis generated via the browser's Web Audio API (`src/systems/audioManager.js`).
- **Third-Party Libraries & Packs:** None used (zero external npm packages, fonts, image packs, or audio files). `assets/*` contains empty directory structure markers (`.gitkeep`) only.

---

## 7. Deployment Information

- **Hosting Type:** Pure static website (`index.html` at repository root, zero backend or bundler required).
- **Configured Git Remote:** `origin` → `https://github.com/kousikkrishna28/Fresnel_Periscope.git` (`main` branch).
- **Expected GitHub Pages Source:** Branch `main`, folder `/ (root)`.
- **Deployment Status:** Release files are prepared locally; **not yet pushed or published live** (`https://kousikkrishna28.github.io/Fresnel_Periscope/` returned `HTTP 404 Not Found` prior to push and GitHub Pages activation).

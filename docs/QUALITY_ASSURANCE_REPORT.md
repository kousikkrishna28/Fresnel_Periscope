# Fresnel Periscope (G0727) – Quality Assurance Report

**Project:** Fresnel Periscope (G0727)  
**Phase:** Phase 25 – Complete Game Testing and Bug Fixing  
**Date:** 2026-12-15

---

## 1. Systems Tested

All core engine, entity, level, audio, and UI modules were audited and exercised in live browser runs:
- **Core Loop & Viewport:** `src/core/loop.js`, `src/core/viewport.js`, `src/core/stateManager.js`, `src/core/inputManager.js` (focus/visibility clearing, WASD + Arrows, mouse logical coordinate conversion, Escape/Enter menu navigation, responsive 16:9 scaling).
- **World & Map:** `src/world/tileMap.js`, `src/world/map.js`, `src/levels/level01.js` – `level07.js`, `src/systems/levelManager.js` (config schema validation, duplicate-ID/bounds checks, level loading/restarting/progression).
- **Gameplay Mechanics:** `src/entities/player.js`, `src/systems/collisionSystem.js`, `src/entities/door.js`, `src/entities/exit.js`, `src/systems/levelCompletion.js`, `src/entities/prism.js`, `src/systems/lightBeamSystem.js`, `src/entities/beaconReceiver.js`, `src/systems/puzzleSystem.js`, `src/entities/sentry.js`, `src/systems/pathRecorder.js`, `src/entities/shadow.js`, `src/systems/seaFogSystem.js`.
- **UI, Audio & Effects:** `src/ui/hud.js`, `src/ui/notificationSystem.js`, `src/ui/uiManager.js`, `src/systems/gameTimer.js`, `src/systems/audioManager.js`, `src/systems/effectsSystem.js`, `src/render/*`.

---

## 2. Seven-Level Campaign Test Results (Google Chrome)

Verified continuously from a fresh campaign start (`MAIN_MENU` -> `START GAME` -> Level 1 through Level 7 -> `FINAL VICTORY` -> Replay Level 1 -> Pause -> Main Menu) with **zero console errors** and **zero HTTP 4XX errors**:

| Level | Name | Verified Flow & Result |
| :--- | :--- | :--- |
| **Level 1** | `LIGHTHOUSE ENTRANCE` | **PASS** — Spawned `(140, 460)`, HUD showed `RECEIVERS: NONE`, closed bulkhead blocked passage until opened with `[E]`, active East Stairwell completed level (`LEVEL 01 // LIGHTHOUSE ENTRANCE`), **CONTINUE** loaded Level 2. |
| **Level 2** | `FIRST PRISM` | **PASS** — Locked exit refused completion prior to solve; rotating `Primary Relay Prism` (`0° -> 90°`) redirected gold beam into Southern Receiver (`RECEIVERS: 1/1 (ALIGNED)`), emitted particle ring + audio + exit unseal notifications, completed level (`LEVEL 02 // FIRST PRISM`), Pause & Restart verified. |
| **Level 3** | `DOUBLE REFLECTION` | **PASS** — Rotating only `Upper Gallery Prism` kept receiver unlit; chaining both prisms (`Lower Corner Prism 270°` -> `Upper Gallery Prism 0°`) energized non-latching Northeast Receiver (`RECEIVERS: 1/1 (ALIGNED)`), unsealed exit, and completed level (`LEVEL 03 // DOUBLE REFLECTION`). |
| **Level 4** | `SEA FOG` | **PASS** — Drifting sea-fog bands deterministically bent active beam (`BEAM REFRACTED` status & cyan shimmer); clear oscillation window permanently locked `North Gallery Receiver` and unlocked exit (`LEVEL 04 // SEA FOG`). |
| **Level 5** | `THE FOLLOWING SHADOW` | **PASS** — `3.0s` Shadow replay triggered `ECHO NEAR` warning + `GAME OVER` on catch, **RETRY** reset history/timer cleanly; running the outer loop aligned both prisms and completed level (`LEVEL 05 // THE FOLLOWING SHADOW`). |
| **Level 6** | `SENTRY WATCH` | **PASS** — Multi-stage 3-prism puzzle locked stage 1 (`RECEIVERS: 1/2`), evaded `Central Watchman` & `Observatory Guard` patrols behind cover walls, passed sea-fog window to lock stage 2 (`RECEIVERS: 2/2 (ALIGNED)`), and unlocked exit (`LEVEL 06 // SENTRY WATCH`). |
| **Level 7** | `THE FINAL BEACON` | **PASS** — Combined dual gold+cyan emitters, 3 prisms, 2 permanent cupola receivers (`RECEIVERS: 2/2 (ALIGNED)`), 2 sea-fog bands, `Summit Dome Watchman`, and `3.0s` Shadow; summit exit triggered **`FINAL VICTORY`**, **PLAY AGAIN (LEVEL 01)** reset cleanly to Level 1 (`RECEIVERS: NONE`, `00:00`), and Pause -> Main Menu returned cleanly to title screen. |

---

## 3. Cross-Browser Compatibility Results

| Browser | Tested Version / Executable | Status | Observations |
| :--- | :--- | :--- | :--- |
| **Google Chrome** | `C:\Program Files\Google\Chrome\Application\chrome.exe` (headless CDP) | **PASS** | Full 7-level campaign, Credits/Settings persistence, mouse clicks, keyboard navigation, responsive resize (`1280×760`, `720×540`, `390×844`), `consoleErrors: []`, `httpErrors: []`. |
| **Microsoft Edge** | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` (headless CDP) | **PASS** | Verified boot, Canvas rendering, keyboard + `[E]` bulkhead & prism interaction, Level 1 & Level 2 completions (`LEVEL 01 // LIGHTHOUSE ENTRANCE`, `LEVEL 02 // FIRST PRISM`), 16:9 responsive resize (`720×405`), `consoleErrors: []`, `httpErrors: []`. |
| **Mozilla Firefox** | Not installed on test machine | **NOT TESTED** | No local Firefox binary available in environment; requires verification on a machine with desktop Firefox installed. |

---

## 4. Performance Observations

Sampled during live Level 7 gameplay (dual beams, 2 fog bands, 1 sentry cone, 3s shadow replay, pooled `EffectsSystem`, HUD + beacon sweep active):
- **Frame Timing (`60`-frame `requestAnimationFrame` sample):**
  - Average frame time: **`16.53 ms`** (~**`60.5 FPS`** effective display cadence)
  - Worst sampled frame time: **`16.8 ms`** (no frame drops or GC spikes observed)
- **Memory (`performance.memory.usedJSHeapSize`):**
  - Before Level 7 puzzle run: `3,906,825` bytes
  - After Level 7 puzzle + escape run: `3,445,628` bytes (no monotonic leak; pre-allocated `PathRecorder` ring buffer, `EffectsSystem` pools, cached offscreen static tiles, cached mist tiles, and cached `vignetteCache` prevented heap bloat).

---

## 5. Bugs Fixed in QA

Seven issues were logged and resolved in [BUG_REPORT.md](file:///c:/Users/KOUSIKKRISHNA/Downloads/2D%20game/Fresnel_Periscope/docs/BUG_REPORT.md):
- `BUG-01`: Level 6 receiver/prism wall placement
- `BUG-02`: `Shadow.setEnabled` reset persistence bug across levels
- `BUG-03`: Level 6 row-5 crate obstruction & hardcoded `(0/2)` objective copy
- `BUG-04`: Level 7 `stair_sign` badge overlap
- `BUG-05`: Missing `/favicon.ico` 404 console error
- `BUG-06`: `AudioManager` background-tab suspension on `visibilitychange`
- `BUG-07`: `LighthouseScene` per-frame vignette gradient allocation

---

## 6. Remaining Known Issues & Features Needing Attention

- **Mozilla Firefox Runtime Check (`ENV-01`):** Needs manual verification on a host with Mozilla Firefox installed.
- **Original GDD Optional/Stretch Features Not in Top-Down 90° Build (Deferred / Out of Scope for Phases 01–25):**
  - Collectible Brass Key inventory pickups (doors currently unlock via interactive toggle or optical circuit locks)
  - Vertical ladders/jumping platformer traversal and `45°` diagonal reflection steps (gameplay uses 4-directional interior exploration and crisp `0°/90°/180°/270°` prism orientation steps)
  - Sentry temporary optical beam-dazzle stun
- **Final Release Packaging / Polish (Phases 26–27):** README, deployment/packaging review, and final release checklist remain for the upcoming final phases.

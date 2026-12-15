# Fresnel Periscope (G0727) – Bug Report

**Document Scope:** Phase 25 Quality Assurance & Defect Log  
**Date:** 2026-12-15  
**Target Build:** `src/main.js` (Phases 01–25)

---

## 1. Fixed Bugs

| Bug ID | Affected Level / System | Description | Steps to Reproduce | Severity | Fix Applied | Retest Result |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | `src/levels/level06.js` (`receiver-l6-south`) | Initial draft placed `receiver-l6-south` and `prism-l6-east` on column `26.5`, landing inside solid `#` wall masonry on row `14` and an `O` crate on row `11`. | Run tile walkability validation across `CAMPAIGN_LEVELS` on Level 6. | **High** | Moved `prism-l6-east` and `receiver-l6-south` to clear open column `28.5` (and patrol sentry to `29.5`). | **Fixed & Verified** (`allValid: true`, Level 6 solvable end-to-end). |
| **BUG-02** | `src/entities/shadow.js` (`Shadow.setEnabled`) | `setEnabled(false)` did not update `initialEnabled`. Calling `Shadow.reset()` during level load restored `enabled = true`, causing the Shadow hazard to stay active in Levels 1–4 and 6. | Transition into Level 2 (`shadow.enabled: false`), stand still for >3s, and observe Game Over trigger. | **Critical** | Updated `Shadow.setEnabled(enabled, updateInitial = true)` to persist `initialEnabled` and reset active/warning/trigger flags when disabled. | **Fixed & Verified** (Shadow stays inactive on Levels 1–4 & 6; active on Levels 5 & 7). |
| **BUG-03** | `src/levels/level06.js` (`prism-l6-north`, `prism-l6-east`, `objectives.default`) | Horizontal beam along `row 5.5` struck `O` supply crates at `(col 14, row 5)` and `(col 19, row 5)` before reaching `prism-l6-east`; objective text hardcoded `(0/2)` even after stage 1 activated (`1/2`). | Rotate `Corridor Relay Prism` East on Level 6 and trace beam toward `East Gallery Prism`. | **High** | Shifted `prism-l6-north` and `prism-l6-east` onto unobstructed `row 6.5` through both gates and removed hardcoded `(0/2)` from `objectives.default`. | **Fixed & Verified** (Level 6 solves cleanly `0/2 -> 1/2 -> 2/2 (ALIGNED)`). |
| **BUG-04** | `src/levels/level07.js` (`stair_sign`) | Floor `stair_sign` decoration at `row 3.4` partially overlapped the bottom edge of the `EXIT ACTIVE` pill badge (`exit-l7-summit`). | Solve Level 7 and inspect the Summit Escape Hatch area. | **Low** | Repositioned `stair_sign` downward to `row 4.05` cleanly below the exit badge. | **Fixed & Verified** (Visually confirmed crisp separation in Level 7 screenshot). |
| **BUG-05** | `index.html` (`<head>`) | Browser automatically requested `/favicon.ico`, producing a `404 File not found` console/network error during local serving. | Launch game with DevTools Network/Log enabled on local HTTP server. | **Low** | Added inline SVG Fresnel diamond `<link rel="icon" type="image/svg+xml">` in `index.html`. | **Fixed & Verified** (`httpErrors: []`, `consoleErrors: []` across Chrome & Edge). |
| **BUG-06** | `src/systems/audioManager.js` (`visibilitychange`) | Coastal background ambience stayed active when switching to another browser tab (`document.hidden === true`) unless manually paused. | Start Level 1 with audio active and switch browser tabs cleanly. | **Medium** | Bound `visibilitychange` listener inside `AudioManager.unlock()` (and cleaned up in `destroy()`) to `suspend()` `AudioContext` when hidden and `resume()` on return if not paused. | **Fixed & Verified** (Clean listener registration/teardown and state gating verified). |
| **BUG-07** | `src/render/lighthouseScene.js` (`#drawFrameVignette`) | Created a new `1280×720` `createRadialGradient` every frame (`60+ FPS`) for a completely static frame vignette overlay. | Audit per-frame Canvas draw allocations in `LighthouseScene`. | **Low (Perf)** | Pre-rendered static vignette once onto an offscreen `this.vignetteCache` canvas and blitted via `ctx.drawImage`. | **Fixed & Verified** (`avgFrameMs: 16.53`, `estFps: 60.5`, stable heap on Level 7). |

---

## 2. Unresolved / Untested Items

| ID | Affected Scope | Description | Status | Recommended Follow-Up |
| :--- | :--- | :--- | :--- | :--- |
| **ENV-01** | Mozilla Firefox Compatibility | Mozilla Firefox is not installed on the current QA workstation (`C:\Program Files\Mozilla Firefox\firefox.exe` missing), so runtime compatibility in Firefox could not be executed directly. | **Open (Not Run)** | Test `index.html` over local HTTP server in a current desktop Mozilla Firefox installation before final release sign-off. |

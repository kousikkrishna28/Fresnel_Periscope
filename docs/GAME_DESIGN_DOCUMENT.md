# FRESNEL PERISCOPE (G0727) — Game Design Document

**Document Version:** 1.0 (Phase 02)  
**Game ID:** G0727  
**Target:** Complete Playable 7-Level 2D Horror Puzzle Game  

---

## 1. Game Information

| Field | Specification |
| :--- | :--- |
| **Game Title** | Fresnel Periscope |
| **Game ID** | G0727 |
| **Genre** | 2D Horror Puzzle |
| **Platform** | Desktop Browser (Chrome, Edge, Firefox, Safari; responsive scaling supported) |
| **Technology** | HTML5, CSS3, Vanilla JavaScript (ES Modules), HTML5 Canvas 2D |
| **Perspective** | 2D Side-View (cross-sectional lighthouse chambers & platforms) |
| **Minimum Levels** | 7 handcrafted, distinct levels |
| **Target Scope** | Complete playable browser game with full UI flow, audio-visual atmosphere, and deterministic optical physics |

### 1.1 High-Level Concept & Design Pillars

**Fresnel Periscope** is a tense, atmospheric 2D side-view horror puzzle game set inside **Station G0727 (Outer Reef Light)**—an isolated, storm-lashed coastal lighthouse whose ancient Fresnel lens assembly has been repurposed into an unsettling optical containment grid.

1. **Tactile Optical Puzzles:** Every chamber centers on steering, bouncing, and compensating a physical beam of golden-amber light across a 2D cross-section using rotatable prisms, mirrors, and optical switches.
2. **Spatial & Temporal Dread:** Danger comes not from combat, but from exposure and hesitation—mechanical/spectral sentries sweep the dark corridors, and a temporal shadow entity retraces the player's exact footsteps three seconds behind.
3. **Atmospheric Isolation:** High-contrast chiaroscuro lighting (deep abyssal navy `#04070c` vs. warm Fresnel amber `#e2a74f`), drifting sea fog, storm silhouettes, and stark industrial HUD instrumentation create constant psychological tension.

### 1.2 Technical Architecture Overview (Vanilla JS + Canvas 2D)

To preserve clean modularity without external libraries, the codebase scales from Phase 01's `src/main.js` into focused ES modules:

```text
src/
├── main.js               # Entry point, Game bootstrap, top-level state machine
├── core/
│   ├── loop.js           # Fixed-timestep update (60 Hz) + rAF render interpolation
│   ├── input.js          # Keyboard & mouse handler with buffered inputs
│   └── state.js          # Game state transitions & localStorage progression
├── world/
│   ├── levelLoader.js    # Parses level JSON/JS definitions into collision & entities
│   └── levels/           # Level 01–07 data modules
├── entities/
│   ├── player.js         # 2D side-view kinematics, ladders, interaction, history recorder
│   ├── prism.js          # Rotatable optical prisms & angle snapping
│   ├── receiver.js       # Beacon receivers & charge/lock timers
│   ├── door.js           # Keys, mechanical locks, optical bulkheads, level exits
│   ├── sentry.js         # Patrolling sentries & line-of-sight detection cones
│   ├── shadow.js         # 3.0-second delayed path-replay shadow entity
│   └── fogBand.js        # Moving sea-fog refraction strata
├── optics/
│   └── raycaster.js      # 2D segment/AABB raycaster, prism reflection, fog refraction
├── render/
│   ├── atmosphere.js     # Coastal storm backdrop, grain, vignette
│   └── renderer.js       # World geometry, volumetric light beams, entities, lighting
└── ui/
    └── uiManager.js      # Title, HUD, Pause, Level Complete, Game Over overlays
```

---

## 2. Story

### 2.1 Premise

You play as a marine surveyor dispatched to **Station G0727**, an abandoned 19th-century reef lighthouse off a fog-choked coast, after maritime distress charts reported erratic, unscheduled sweeps from its supposedly decommissioned lamp.

Moments after stepping through the corroded iron entrance, the heavy sea-lock slams shut behind you. The stairwell downward is flooded and sealed by rusted pressure bulkheads. The only escape lies **upward and through the optical core**—seven sealed decks rising from the storm-battered foundation to the crowning Fresnel lantern room.

### 2.2 The Optical Anomaly

Station G0727 was not merely a navigational beacon. Its late keeper retrofitted the tower's massive stepped **Fresnel lens** with brass-mounted **rotating prisms**, **photo-optical beacon receivers**, and **periscope conduits** designed to channel high-intensity light through every floor.

As you ascend, you discover why the keeper vanished:
- **The Optical Seals:** Bulkhead doors are wired to optical receivers; only an unbroken, properly angled Fresnel beam can unlock the ascent.
- **The Fog & Sentries:** Cracked storm shutters allow dense **sea-fog bands** to drift directly through the chambers, warping light paths, while autonomous **patrolling sentries** guard the upper gallery.
- **The Echo in the Dark:** Inside the middle decks, the lighthouse's unnatural refraction leaves a **temporal shadow**—a dark silhouette that repeats your exact movements three seconds in the past, turning your own path into a lethal pursuer.

### 2.3 Narrative Arc Across Seven Decks

1. **Deck 1 (Lighthouse Entrance):** Trapped below deck; discover the dead keeper's brass key and emergency lantern relay.
2. **Deck 2 (First Prism):** Encounter the first rotatable Fresnel prism and learn to bend light toward an unreachable receiver.
3. **Deck 3 (Double Reflection):** Navigate multi-tiered catwalks where two prisms must cooperate across broken vertical shafts.
4. **Deck 4 (Sea Fog):** Storm breaches fill the lens hall with shifting fog bands that bend light out of alignment.
5. **Deck 5 (The Following Shadow):** Residual optical distortion manifests the Following Shadow, forcing calculated routing and never doubling back blindly.
6. **Deck 6 (Sentry Watch):** Reach the inner watchman corridors where relentless patrolling sentries force stealth timing alongside prism alignment.
7. **Deck 7 (The Final Beacon):** Enter the grand Fresnel Periscope dome at the summit, align the master optical array amid fog, shadow, and sentries, and ignite the final beacon to unseal the exterior rescue hatch.

### 2.4 Atmosphere & Tone

- **Visual Mood:** Cold slate shadows, stark silhouettes, volumetric amber light shafts slicing through dark teal coastal fog, faint CRT/periscope vignette.
- **Suspense & Isolation:** Silence punctuated by distant waves, metallic prism ratchets, low electrical hums as beacon receivers charge, and rhythmic footsteps—yours, and three seconds later, the Shadow's.

---

## 3. Core Gameplay

All gameplay runs in a **2D side-view** world at a fixed **60 Hz physics/logic tick** (`dt = 1/60s`) for deterministic optical raycasting and exact 3-second shadow path replay.

---

### 3.1 Player Movement

- **Perspective & Space:** Side-view 2D movement across solid stone floors, iron catwalks, vertical ladders, and small ledges.
- **Rules:**
  - Horizontal acceleration/deceleration on ground (`maxSpeed ≈ 180 px/s`), snappy air control, and deterministic gravity (`~980 px/s²`).
  - Vertical climbing on ladders (`climbSpeed ≈ 130 px/s`) without gravity while attached.
  - Player bounding box (AABB, e.g., `24 × 44 px`) collides cleanly against walls, closed doors, and floor tiles.
  - Standing in the path of a light beam **occludes (blocks)** the beam unless the player steps out of the beam's line of sight (critical puzzle rule: you cannot stand inside a beam and expect the receiver behind you to stay powered!).
- **Player Interaction:**
  - `A` / `D` or `Left` / `Right` Arrow: Move left / right.
  - `W` / `Space` / `Up` Arrow: Jump (when grounded) or climb up (when overlapping a ladder).
  - `S` / `Down` Arrow: Climb down a ladder or drop through one-way catwalk grates.
  - `E` / `Enter`: Interact with adjacent objects (pick up keys, open unlocked doors, inspect/activate switches).
- **Failure Conditions:**
  - Falling into open flooded abyss pits (present in lower/damaged shaft chambers) triggers immediate drowning/fall failure.
  - Getting caught by a Sentry or touched by the Following Shadow triggers immediate Game Over.

---

### 3.2 Prism Rotation

- **Concept:** Brass-mounted optical prisms placed on fixed pedestals or floor tracks throughout each chamber.
- **Rules:**
  - Each prism has a center pivot, an optical interaction radius (`~40 px` from player), and a discrete set of **8 snap angles** (`0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°`) or **16 fine angles** (`22.5°` steps in advanced fog levels).
  - Discrete angle snapping prevents frustrating pixel-hunting while maintaining genuine geometric puzzle depth.
  - Each prism defines an **optical reflection face normal** (double-sided reflective mirror facet or triangular Fresnel refraction facet depending on prism type; clearly drawn with a bright reflective edge and angle indicator tick).
  - Some prisms may be **locked** until a power switch or key plate is triggered, visually indicated by a red/amber brass clamp.
- **Player Interaction:**
  - Stand within interaction range of a prism (a subtle amber highlight ring and `[Q / E]` or `[R]` prompt appear).
  - Press `Q` (rotate counter-clockwise one step) or `E` / `R` (rotate clockwise one step).
  - Optional desktop mouse support: clicking the left/right side of a hovered nearby prism rotates it smoothly to the next snap angle.
- **Failure Conditions:**
  - Rotating a prism does not directly kill the player, **but**:
    - Misaligning a prism can cut power to a beacon-locked bridge/door while the player is on the wrong side (mitigated by ensuring prisms remain reachable from puzzle checkpoints, or allowing level restart via `R` / Pause menu if the player wishes to reset).
    - Spending too long adjusting a prism while the **Following Shadow** or a **Sentry** approaches leaves the player exposed.

---

### 3.3 Light Beam Reflection

- **Concept:** Continuous 2D optical raycasting emitted from wall-mounted or ceiling-mounted **Fresnel Emitters**.
- **Rules:**
  - Every emitter fires a primary ray from `(originX, originY)` along direction vector $\vec{d}$.
  - On each physics/render step, the raycaster computes the nearest intersection among:
    1. Solid level geometry & closed doors (beam **terminates/absorbs**).
    2. Player AABB (beam **terminates** on the player's silhouette—casting a dark shadow behind the player).
    3. Patrolling Sentries (beam **terminates** on the sentry hull; optional gameplay synergy: direct Fresnel beam momentarily **stuns/dazzles** a sentry for `1.5s` in Level 6–7 if explicitly designed, or blocks the beam—defined per level).
    4. Active Sea-Fog Refraction Bands (beam **bends** on entry/exit—see Section 3.8).
    5. Prism optical faces (beam **reflects** across the surface normal $\vec{n}$ using $\vec{r} = \vec{d} - 2(\vec{d} \cdot \vec{n})\vec{n}$).
  - **Bounce Cap:** Maximum `8` reflections per emitter to prevent infinite mirror loops and guarantee sub-millisecond performance.
  - **Visual Clarity:** Reflected beam segments render with a bright hot-white core, glowing amber aura, and subtle dust motes along active paths.
- **Player Interaction:**
  - Indirectly controlled via Prism Rotation, stepping into/out of beams (body occlusion), opening/closing optical shutters, and timing around moving fog bands.
- **Failure Conditions:**
  - If a beam reflects back onto a blocked surface or misses its target, connected receivers lose charge and sealed exits remain locked.
  - If an emitter's beam is broken by the player's own body while trying to cross an optically held door, the door can close behind or ahead of the player (requiring careful routing or latching receivers).

---

### 3.4 Beacon Receivers

- **Concept:** Photo-optical brass dishes / glass eye lenses embedded in walls, ceilings, or plinths that convert sustained Fresnel light into mechanical power.
- **Rules:**
  - A receiver activates when an active light ray intersects its sensor lens within its acceptance cone (e.g., `±60°` of its front normal).
  - **Charge & Hold Mechanics:**
    - **Instant / Latched Receiver (`LATCH`):** Once illuminated continuously for `0.6 seconds`, the receiver charges to `100%` and **locks open** its linked door or lift permanently for that level attempt.
    - **Sustained Receiver (`HOLD`):** Remains active only while continuously illuminated; if the beam is broken (by moving a prism, fog refraction, or walking through the beam), power drains over `0.4 seconds` and the linked mechanism reverts.
  - Each receiver displays a segmented circular amber ring (`0% → 100%`) and a color-coded conduit wire leading visually to the door/device it powers.
- **Player Interaction:**
  - Align prisms so light hits the receiver face cleanly; hold position clear of the beam until charge completes (or keep the beam uninterrupted for `HOLD` receivers).
- **Failure Conditions:**
  - Stepping into a `HOLD` beam cuts power prematurely, trapping the player outside the exit until they clear the beam again—or dropping a retractable bridge while the player crosses it.

---

### 3.5 Optical Puzzle Validation

- **Concept:** Deterministic verification system determining when a chamber's optical circuit is satisfied.
- **Rules:**
  - Evaluated every fixed update tick (`60 Hz`) after all prism angles, fog band positions, doors, and player positions are updated.
  - Each level defines an **Optical Circuit Goal**:
    - Single-receiver levels validate when `receiver.charge >= 1.0`.
    - Multi-receiver levels require **all** required receivers in a circuit group to be powered simultaneously (`AND` condition) OR allow sequential latching (`LATCH` receivers) before powering the final node.
  - Validation requires **stable illumination** (`>= 0.5s` unbroken beam contact) so fleeting accidental sweeps during prism rotation or fog drift do not falsely trigger completion.
  - **Zero-False-Positive Guarantee:** Raycaster checks exact line-of-sight geometry; if any wall, closed shutter, or entity blocks the ray, validation immediately reads `FALSE`.
- **Player Interaction:**
  - Player observes real-time feedback: emitter hum, beam path illumination, receiver charge ring filling, conduit lines lighting up, and mechanical clunk when the target door/exit unseals.
- **Failure Conditions:**
  - Incomplete or unstable optical alignment prevents exit doors from opening, leaving the player stranded in the chamber with patrolling threats or rising tension.

---

### 3.6 Patrolling Sentries

- **Concept:** Uncanny clockwork-and-corpse watchman automatons (or phantom keepers) patrolling fixed decks in upper levels with cold cyan/pale-blue lantern cones.
- **Rules:**
  - Each sentry walks back and forth along a defined patrol segment `[minX, maxX]` at a steady patrol speed (`~75 px/s`), pausing `1.0s` at endpoints before turning around.
  - **Detection Cone:** Projects a forward-facing vision cone (`length ≈ 190 px`, `half-angle ≈ 22°`) occluded by solid walls and closed doors (raycasted sight check).
  - **Alert States:**
    - `PATROL` (pale cyan cone): Normal sweeping rhythm.
    - `SUSPICIOUS` (flickering orange cone, `0.45s` grace window): Triggered the moment the player enters the unobstructed cone, giving a split-second audio cue and visual flash to duck behind cover or drop off a ledge.
    - `CAPTURED` (crimson flare): Triggered if the player remains in the sight cone past the `0.45s` grace window or physically touches the sentry's collision box.
  - **Light Interaction (Level 6–7 Tactical Option):** Shining a focused Fresnel beam directly onto a sentry's faceplate temporarily **overloads/blinds** it for `2.0s` (collapsing its vision cone while sparks fly), creating an optional puzzle-stealth window.
- **Player Interaction:**
  - Time movement across catwalks when the sentry faces away, hide behind solid pillars/crates/elevation changes, or redirect a prism beam into a sentry's path to stun it.
- **Failure Conditions:**
  - Remaining in a sentry's unobstructed sight cone for `> 0.45s` or colliding directly with a sentry triggers **Game Over** (*"Spotted by the Watch"*).

---

### 3.7 Shadow Hazard (3-Second Delayed Path Replay)

- **Concept:** A dark, distorted silhouette of the player spawned by the lighthouse's temporal refraction anomaly that replays the player's exact path **exactly 3.0 seconds later**.
- **Rules:**
  - **Path Recording:** Every fixed tick (`60 Hz`), the player's state `{ x, y, animState, facing }` is pushed into a circular ring buffer of length `180 frames` (`3.0 seconds × 60 fps`).
  - **Activation:** In levels featuring the Following Shadow (Levels 5 and 7), once `180 frames` have elapsed after entering the active shadow zone (clearly signaled by a 3-second audible heartbeat countdown and distortion halo at the spawn point), the Shadow materializes and begins reading `buffer[oldestIndex]` every tick.
  - **Movement Fidelity:** Because it reads the exact recorded coordinates, the Shadow walks, jumps, and climbs ladders along the player's identical route—ignoring closed doors/walls only where the player already passed through, and arriving at every point `3.0s` after the player did.
  - **Standing Still Rule:** If the player stops moving, the Shadow continues advancing through the 3-second buffer and **catches up to the player's position after 3.0 seconds**, forcing continuous forward planning or safe-zone routing.
  - **Safe Zones / Dispersion:** Reaching a lit **Beacon Safe Alcove** (or completing the level exit) freezes or dissipates the Shadow. Backtracking directly into your own 3-second trail causes head-on collision.
- **Player Interaction:**
  - Plan routes ahead of time; avoid unnecessary backtracking; use vertical loops (dropping from a catwalk rather than reversing down the same narrow hall) so the 3-second delayed Shadow passes harmlessly behind or above/below you.
- **Failure Conditions:**
  - Any AABB overlap (`~18 × 36 px` hitbox) between the active Following Shadow and the player triggers **Game Over** (*"Consumed by Your Echo"*).

---

### 3.8 Moving Sea-Fog Refraction Bands

- **Concept:** Dense, semi-transparent bands of electrified coastal sea fog drifting horizontally or vertically through breached lighthouse chambers.
- **Rules:**
  - Each fog band is defined as a moving rectangular/soft-edged region (`width × height`) oscillating along a smooth sinusoidal or linear patrol path (`speed ≈ 35–60 px/s`).
  - **Refraction Physics:** When a Fresnel light ray enters a sea-fog band, its angle is deflected by a deterministic **refraction offset** ($\Delta \theta$, typically `+15°` or `-15°` indicated visually by directional chevron mist particles inside the band) while inside the fog, and resumes straight propagation upon exit (or shifts its effective beam angle).
  - **Timing vs. Compensation:**
    - Some fog bands **periodically drift across** a beam path (requiring the player to time `HOLD` beam alignment or wait for a `LATCH` receiver to charge between fog passes).
    - Persistent fog layers require the player to **pre-compensate** by angling a prism one step opposite the fog's refraction offset so the bent beam lands squarely on the receiver.
  - Player movement through sea-fog bands is slowed slightly (`-15%` speed) and shrouded visually, without dealing direct damage.
- **Player Interaction:**
  - Read the fog band's drift direction and refraction angle indicator; either wait for a clear gap to charge a `LATCH` receiver or angle a prism to aim *through* the refracting fog onto the receiver.
- **Failure Conditions:**
  - Failure to account for refraction causes the beam to miss the receiver, keeping exits sealed or causing `HOLD` mechanisms to drop mid-crossing.

---

### 3.9 Doors, Keys, and Exits

- **Concept:** Physical progression barriers combining tactile exploration (keys/locks) and optical engineering (beacon-powered bulkheads).
- **Rules:**
  - **Brass Keys:** Collectible physical items resting on ledges or alcoves. Walking over or pressing `E` collects the key into the HUD key slot (`keysHeld += 1`). Keys persist within the current level attempt and reset on level restart.
  - **Keyed Iron Doors:** Locked doors requiring `1` matching brass key. Interacting (`E`) when adjacent consumes the key and permanently opens the door for that attempt (also opening line-of-sight for light beams!).
  - **Optical Bulkhead Doors:** Heavy steel doors wired directly to one or more **Beacon Receivers**. Open smoothly when their linked optical circuit validates (`LATCH` stays open; `HOLD` closes if beam breaks).
  - **Level Exit Hatch / Stairwell:** Marked with a glowing green-amber brass placard (`EXIT`) and an upward stairwell/hatch silhouette. Locked until the chamber's completion condition is met.
- **Player Interaction:**
  - Collect keys, solve optical circuits to unseal bulkheads, and step into the active Exit Hatch (pressing `W`/`E` or walking into the open exit trigger) to complete the level.
- **Failure Conditions:**
  - Attempting to pass an unpowered bulkhead blocks movement.
  - Dropping through a one-way grate before grabbing a required key or aligning a required prism could softlock a naive layout—**design rule**: every level layout guarantees a return ladder/loop to all keys and prisms, plus an instant single-key level restart (`R` held or via Pause menu).

---

### 3.10 Level Progression

- **Concept:** Seven sequential, escalating chambers ascending Station G0727 from the sea-level entrance to the lantern dome.
- **Rules:**
  - Levels unlock sequentially (`Level 1 → Level 7`) upon completing each chamber's exit condition.
  - Completion state (`highestUnlockedLevel`, best completion time per level) is saved automatically in browser `localStorage` under a clean namespace (e.g., `fresnel_periscope_g0727_save`).
  - Completing Level 7 triggers the **Escape Ending Sequence**, showing total watch time, deaths/resets, and unlocking free **Level Select** across all 7 decks.
- **Player Interaction:**
  - Progress seamlessly from level to level via the **Level Completion** screen (`NEXT DECK`), or replay any unlocked deck from the Main Menu's **Select Deck** option.
- **Failure Conditions:**
  - Dying in any level resets **only the current level** cleanly (all prisms, keys, sentries, and the 3-second shadow buffer reset to the chamber's starting state) without erasing unlocked campaign progress.

---

## 4. Seven Level Design

Every level features a distinct side-view architectural cross-section, bespoke puzzle geometry, clear visual sightlines, and progressive introduction of mechanics.

---

### Level 1: Lighthouse Entrance

- **Story Objective:** You wake inside the flooded lower vestibule of Station G0727 as the iron sea-door bolts shut behind you. Find the keeper's maintenance key and restore power to the emergency stairwell bulkhead to climb into the tower.
- **Map Layout Concept:** Wide, low-ceilinged stone entry hall with a raised upper catwalk on the right, a central flooded sump pit bridged by wooden planks, a locked iron maintenance locker on the lower right, and a vertical ladder on the left leading to the upper landing and the Exit Stairwell.
  ```text
  [Emitter ->] ======================== [Receiver] -> [EXIT HATCH]
  | [Ladder]                                          | (Bulkhead)
  |___[Key Alcove]___   [Plank Bridge]   ___[Door]____|
                     \__[Flooded Pit]__/
  ```
- **Puzzle Objective:** Locate the Brass Key on the lower-left alcove, use it to unlock the maintenance shutter blocking the pre-aligned wall Emitter's beam, and step clear so the beam hits the Entrance Receiver and unseals the Exit Hatch.
- **Obstacles:** A small flooded floor pit (hazard gap requiring a simple jump across planks) and a locked shutter gate obstructing the fixed beam path.
- **New Mechanic:** **Player Movement, Keys & Doors, and Beam Occlusion** (discovering that standing in the newly unblocked beam blocks the receiver until you step aside).
- **Completion Condition:** Maintenance shutter unlocked with the Brass Key, Entrance Receiver charged to `100%` (uninterrupted for `0.6s`), and player enters the unsealed Exit Hatch.
- **Difficulty:** **1 / 7 (Tutorial / Very Easy)** — Introduces controls, vertical ladders, jumping over a pit, picking up a key, and how light beams power doors.

---

### Level 2: First Prism

- **Story Objective:** Ascending to the lower optical service deck, you find the stairwell sealed by an angled bulkhead. The keeper left an operable brass prism pedestal in the center of the room.
- **Map Layout Concept:** Tall, two-tier vertical shaft chamber. A fixed Fresnel Emitter mounted on the upper-left wall fires horizontally right—missing the Receiver mounted near the floor on the far right. A catwalk in the upper-center holds **Prism A** on a pedestal directly in the emitter's path.
  ```text
  [Emitter] -----------> [Prism A (Catwalk)]
                               \
  [Start]  [Ladder]             \ (45 deg down-right)
  ============================== \====================
                                  [Receiver] -> [EXIT]
  ```
- **Puzzle Objective:** Climb the central ladder to the upper catwalk, rotate **Prism A** until the horizontal beam reflects downward at a diagonal (`45°` down-right) directly onto the ground-floor Receiver, then descend without blocking the beam to reach the Exit.
- **Obstacles:** Multi-level platforming (ladders + ledge gap) and a floor recess that requires jumping past the illuminated Receiver safely.
- **New Mechanic:** **Prism Rotation & Light Beam Reflection** (`Q` / `E` angle snapping and aiming reflections across floors).
- **Completion Condition:** Prism A angled correctly (`100%` charge on the `LATCH` Receiver) and player enters the opened Exit Hatch on the lower right.
- **Difficulty:** **2 / 7 (Easy)** — Teaches prism interaction and predicting 2D reflection angles.

---

### Level 3: Double Reflection

- **Story Objective:** The central gear shaft is collapsed, forcing light to travel around a heavy central stone pillar before it can reach the upper gallery bulkhead.
- **Map Layout Concept:** Symmetric split-chamber divided by a thick solid central masonry column that blocks direct horizontal sightlines. Two rotatable prisms sit on opposite levels: **Prism A** on a lower-right platform, and **Prism B** suspended on an upper-center scaffold above the pillar. A vertical Emitter fires downward on the left.
  ```text
  [Emitter]               [Prism B] --------> [Receiver]
      |                    ^                    |
      v       [PILLAR]    /                     [EXIT]
  [Prism A] -------------/
  [Start]   [Bridge]   [Ladder Up]
  ```
- **Puzzle Objective:** Route the vertical left-side beam off **Prism A** diagonally up-right over/around the central masonry pillar to hit **Prism B**, then climb to the upper scaffold and rotate **Prism B** to redirect the beam horizontally into the `HOLD` Receiver guarding the upper-right Exit.
- **Obstacles:** Central masonry occlusion column, narrow scaffold jumps, and a **Sustained (`HOLD`) Receiver**—meaning the player must use the lower bypass tunnel after aligning Prism B so they do not step through the upper beam and close the Exit.
- **New Mechanic:** **Multi-Prism Chained Reflection & `HOLD` vs. `LATCH` Receivers** (route planning to avoid occluding your own beam).
- **Completion Condition:** Both Prism A and Prism B aligned simultaneously, `HOLD` Receiver powered continuously as the player traverses the bypass route into the Exit Hatch.
- **Difficulty:** **3 / 7 (Moderate)** — Requires spatial reasoning across two bounces and understanding self-occlusion.

---

### Level 4: Sea Fog

- **Story Objective:** A shattered storm window lets dense, luminous coastal fog drift straight through the refraction gallery, bending the lighthouse's beams off course.
- **Map Layout Concept:** Long horizontal gallery with three arched storm-breach windows. An Emitter on the far left shoots across a wide open void toward a mid-air **Prism A**, which aims through a **moving vertical/horizontal Sea-Fog Refraction Band** toward a `LATCH` Receiver and an upper-right Exit. A secondary Brass Key sits on a low beam-underpass ledge to unlock a storm shutter.
  ```text
  [Emitter] ---> [Shutter (Key)] ---> [Prism A] ~~[SEA FOG BAND]~~> [Receiver]
                                                      (bends -15 deg)
  [Start]  [Low Alcove: Key]    [Ladder]                            [EXIT]
  ```
- **Puzzle Objective:**
  1. Grab the Brass Key in the lower storm alcove to raise the shutter blocking the Emitter.
  2. Observe the **Sea-Fog Band** drifting across the right half of the hall (`-15°` downward refraction).
  3. Either pre-compensate **Prism A** (`+15°` upward aim so the fog bends it dead-center onto the Receiver) or time a clean charge during the fog band's oscillation window to lock the `LATCH` Receiver and unseal the Exit.
- **Obstacles:** Drifting sea-fog band distorting beam trajectory, reduced player walk speed inside the fog, and a small storm-drain pit beneath the shutter.
- **New Mechanic:** **Moving Sea-Fog Refraction Bands** (beam deflection physics and optical compensation).
- **Completion Condition:** Storm shutter unlocked, Receiver charged (`100%`) despite/using fog refraction, and player exits upper right.
- **Difficulty:** **4 / 7 (Moderate-Hard)** — Introduces dynamic environmental interference in optical paths.

---

### Level 5: The Following Shadow

- **Story Objective:** Near the heart of the tower, the Fresnel distortion fractures time itself. Your shadow detaches from the wall—three seconds behind every step you take—hunting you through the prism catwalks.
- **Map Layout Concept:** Vertical figure-eight loop chamber designed specifically for non-overlapping traversal: two stacked catwalk tiers connected by two ladders (left and right) and a central one-way drop grate. Contains **Prism A** (left upper), **Prism B** (right lower), a `LATCH` Receiver on the upper-right, and a lit **Beacon Safe Alcove** near the Exit.
  ```text
  [Start] -> [Ladder L] -> [Prism A] --(drop grate)-- [Safe Alcove / EXIT]
     |                         \                            ^
     v                          \                           |
  [Lower Hall] ------------> [Prism B] -------------> [Receiver]
  ```
- **Puzzle Objective:** Keep moving forward along the figure-eight loop: climb Ladder L to rotate **Prism A**, drop through the central one-way grate (preventing a head-on collision with your Shadow climbing up behind you), rotate **Prism B** on the lower tier to complete the beam to the upper-right Receiver, then ascend Ladder R into the Exit before your 3-second delayed Shadow catches up.
- **Obstacles:** **The Following Shadow** replaying your exact `(x, y)` trajectory `3.0s` behind; narrow corridors where stopping for more than `3.0s` or reversing direction is lethal.
- **New Mechanic:** **Shadow Hazard (3-Second Delayed Path Replay)** — turns hesitation and backtracking into fatal errors.
- **Completion Condition:** Both prisms aligned to power the Receiver while evading the Following Shadow, and player reaches the Exit Hatch.
- **Difficulty:** **5 / 7 (Hard)** — Combines real-time spatial routing pressure with a two-prism puzzle.

---

### Level 6: Sentry Watch

- **Story Objective:** You reach the automated inner watch deck. Corrupted brass Sentries pace the upper and lower walkways, sweeping cold lantern cones across the prism pedestals.
- **Map Layout Concept:** Multi-level industrial watch hall with solid iron cover pillars, dark recessed maintenance niches, two patrolling Sentries (one on the middle catwalk, one guarding the lower-right approach), two rotatable prisms (**Prism A** & **Prism B**), and an optional tactical **Dazzle Beam** angle that can sweep directly through Sentry 1's patrol line.
  ```text
  [Emitter] ---> [Prism A] ===[Cover Pillar]=== [Sentry 1 Patrol] ===> [Receiver 1]
                    |                                                       |
  [Start] -> [Dark Niche] ---> [Sentry 2 Patrol] ---> [Prism B] ---------> [EXIT]
  ```
- **Puzzle Objective:** Slip past Sentry 2 using cover pillars and timing to reach **Prism B**; use **Prism A** either to charge Receiver 1 (opening the upper bypass) or momentarily aim the Fresnel beam into Sentry 1's faceplate to stun it (`2.0s` overload) while crossing the exposed middle catwalk to activate the Exit circuit.
- **Obstacles:** Two patrolling Sentries with raycasted `0.45s`-alert sight cones, exposed catwalks, and two-stage optical alignment.
- **New Mechanic:** **Patrolling Sentries** (stealth cover, sight-cone timing, and optional Fresnel dazzle stun).
- **Completion Condition:** Both receivers charged without being captured by either Sentry, and player enters the Exit Hatch.
- **Difficulty:** **6 / 7 (Very Hard)** — Demands stealth discipline alongside multi-step optical routing.

---

### Level 7: The Final Beacon

- **Story Objective:** You step into the towering **Fresnel Periscope Dome** at the summit of Station G0727. All systems converge—drifting sea fog, a patrolling dome Sentry, and your Following Shadow—around the shattered Master Array. Align the three master prisms to ignite the Final Beacon, banish the anomaly, and unseal the exterior rescue hatch.
- **Map Layout Concept:** Grand circular/arched 3-tier dome interior (`1.5×` chamber height). Central Master Fresnel Emitter shines straight up into a broken periscope splitter; **Prism A** (left balcony), **Prism B** (center-right catwalk behind a patrolling Sentry), and **Prism C** (upper gallery crossed by a Sea-Fog Refraction Band) must all link sequentially into the **Master Beacon Receiver** at the top-center cupola, unsealing the exterior cliffside rescue hatch.
  ```text
                 [Master Beacon Receiver] ---> [FINAL ESCAPE HATCH]
                        ^          ^
                        |          | ~~[Sea-Fog Band]~~
  [Prism A] ------------+     [Prism C]
     ^                           ^
     |         [Sentry]          |
  [Emitter] -> [Central Splitter] -> [Prism B]
  [Start (Shadow Spawns after 3s)]
  ```
- **Puzzle Objective:**
  1. Immediately move off the entry platform to establish a clean loop ahead of the **Following Shadow**.
  2. Set **Prism A** on the left balcony to feed the upper-left convergence leg.
  3. Time the dome **Sentry's** sweep (or bounce Prism A briefly to dazzle it) to reach **Prism B** on the center-right catwalk.
  4. Ascend to the upper gallery and angle **Prism C** to compensate for the **Sea-Fog Refraction Band**, locking the beam into the Master Beacon Receiver.
  5. Hold clear as the Final Beacon ignites—dispersing the Shadow and overloading the Sentry—and escape through the unsealed summit hatch.
- **Obstacles:** Following Shadow (`3.0s` delay), patrolling dome Sentry, oscillating Sea-Fog Refraction Band, and 3-prism optical alignment across 3 vertical tiers.
- **New Mechanic:** **Master Periscope Convergence (All Mechanics Combined)** — full culmination of movement, 3-prism reflection, fog refraction compensation, stealth, and 3-second shadow evasion.
- **Completion Condition:** Master Beacon Receiver reaches `100%` charge (triggering the Beacon Ignition climax that neutralizes the hazards) and player steps through the Final Escape Hatch.
- **Difficulty:** **7 / 7 (Climax / Master)** — Tests mastery of every mechanic introduced in Levels 1–6.

---

## 5. Game UI

All UI screens preserve the Phase 01 visual language: deep abyssal slate glass (`rgba(7, 13, 20, 0.78)`), weathered brass borders (`rgba(212, 160, 84, 0.36)`), warm Fresnel amber accents (`#e2a74f`), serif display headers, and crisp monospace readouts.

### 5.1 Main Menu

- **Visual Layout:** Fullscreen animated Canvas 2D dark coastal lighthouse backdrop (sweeping Fresnel beam over dark ocean swells) with a centered glassmorphic title card.
- **Elements:**
  - Station tag: `STATION G0727 // OUTER REEF LIGHT`
  - Game title: `FRESNEL PERISCOPE`
  - Primary CTA: `START GAME` (begins Level 1 or resumes highest unlocked deck)
  - Secondary buttons:
    - `SELECT DECK` (opens compact 1–7 level grid showing locked/unlocked decks and best times)
    - `CONTROLS` (collapsible modal listing movement, prism rotation, interact, pause, and quick-restart keys)
    - `AUDIO: ON / OFF` toggle

### 5.2 Start Game

- **Behavior:** Clicking `START GAME` (or pressing `Enter` on the Main Menu) triggers a brief atmospheric transition (`0.5s` lamp flare & fade-in), initializes the selected level's entity state, resets the 3-second shadow buffer, and enters active gameplay (`STATE: PLAYING`) with the HUD fading smoothly into the corners.

### 5.3 Pause Menu

- **Trigger:** Pressing `Esc` or `P` (or clicking the subtle top-right `PAUSE` icon).
- **Behavior:** Freezes the fixed-timestep simulation (`dt = 0` for physics, sentries, fog, and shadow buffer) while keeping subtle UI responsiveness; dims the canvas behind a centered modal.
- **Options:**
  - `RESUME WATCH` (returns immediately to gameplay)
  - `RESTART DECK` (resets current level cleanly)
  - `CONTROLS` (quick reference overlay)
  - `RETURN TO MENU` (confirms and exits to Main Menu; preserves unlocked deck progress)

### 5.4 HUD (In-Game Heads-Up Display)

Designed to stay minimal and unobtrusive along the viewport edges so the dark optical field remains unobstructed:

- **Top-Left Cluster:**
  - Current Deck Badge: e.g., `DECK 04 // SEA FOG`
  - Elapsed Level Timer (`MM:SS`)
- **Top-Center / Contextual Prompt:**
  - Appears dynamically only near interactive objects (e.g., `[Q / E] ROTATE PRISM`, `[E] PICK UP BRASS KEY`, `[E] UNLOCK SHUTTER`)
  - **Shadow Warning Pill** (Levels 5 & 7): Subtle pulsing indicator when the 3-second Shadow is active (`ECHO ACTIVE — DO NOT STOP`).
- **Top-Right Cluster:**
  - **Key Indicator:** Brass key icon + count (`×1` when held).
  - **Optical Circuit Status:** Compact node dots showing Receivers powered (e.g., `BEACONS 1 / 2`).
  - Subtle `PAUSE [ESC]` button.

### 5.5 Level Completion Screen

- **Trigger:** Stepping into an unsealed Level Exit Hatch.
- **Visuals:** Brief golden beacon flash (`0.6s`) transitioning into a calm, brass-framed debrief overlay over the paused lit chamber.
- **Elements:**
  - Header: `DECK 0X CLEARED` (or `BEACON IGNITED — ESCAPED` on Level 7)
  - Stats summary: Completion time, Best time, Number of resets on this deck.
  - Actions:
    - `NEXT DECK` (primary focused button; advances directly to Level `N + 1`, or shows Ending Summary on Level 7)
    - `REPLAY DECK` (try for a faster time)
    - `MAIN MENU`

### 5.6 Game Over Screen

- **Trigger:** Caught by a Sentry, touched by the Following Shadow, or falling into a flooded abyss pit.
- **Visuals:** Sharp static/vignette contraction (`0.35s`) with a stark crimson-amber brass card naming the exact cause of failure:
  - *Spotted by the Watch* (Sentry capture)
  - *Consumed by Your Echo* (3-second Shadow contact)
  - *Lost to the Flood* (Pit fall)
- **Elements:**
  - `RETRY DECK` (primary auto-focused action—press `Enter` or `Space` for zero-friction instant retry)
  - `MAIN MENU`

### 5.7 Restart

- **Quick Restart:** Holding or tapping `R` (when not rotating a prism—e.g., dedicated `Shift + R` or `Backspace`, or clicking `RESTART DECK` inside Pause / Game Over) immediately resets the active level in under `100ms` without reloading the browser page.
- **Reset Scope:** Restores player to deck spawn, resets all prisms to initial angles, restores keys/doors, resets sentry patrol positions, clears the 180-frame Shadow ring buffer, and resets the level timer—while preserving unlocked level progression in `localStorage`.

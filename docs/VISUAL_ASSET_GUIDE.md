# FRESNEL PERISCOPE (G0727) — Visual Theme & Asset Planning Guide

**Document Version:** 1.0 (Phase 03)  
**Game ID:** G0727  
**References:** `README.md`, `docs/GAME_DESIGN_DOCUMENT.md`  

---

## 1. Visual Style

**Fresnel Periscope** pairs **atmospheric 2D pixel art** with **modern Canvas 2D additive lighting** to evoke an isolated, storm-battered 19th-century coastal lighthouse (**Station G0727**).

### 1.1 Aesthetic & Rendering Pillars

- **Atmospheric 2D Pixel Art:** All world tiles, characters, machinery, and environmental props use crisp pixel art drawn on a unified **`16×16 px` base tile grid** and rendered with `ctx.imageSmoothingEnabled = false` (nearest-neighbor upscaling, typically `2×` or integer viewport scaling) so every silhouette remains razor-sharp.
- **Dark Coastal Lighthouse Environment:** Stone masonry walls, rusted iron catwalks, riveted pressure bulkheads, brass Fresnel lens rings, and storm-lashed arched windows establish claustrophobic maritime architecture.
- **Horror Puzzle Aesthetic:** High-contrast chiaroscuro lighting keeps unlit chambers shrouded in cold abyssal blues and deep shadow, while active Fresnel beams, beacon receivers, and sentry cones carve high-visibility islands of danger and puzzle clarity out of the darkness.
- **Consistent Sprite Proportions:**
  - **Tile Unit:** `16×16 px` (wall blocks, grates, ladders, trim).
  - **Humanoid Scale (`1:3` grid ratio):** Player (`32×48 px` sprite frame matching a `24×44 px` physics AABB), Sentries (`36×52 px` towering clockwork frame), and Shadow Creature (`32×48 px` identical silhouette to the Player).
  - **Interactive Mechanisms:** Prisms (`32×48 px` stalk + crystal head), Beacon Emitters/Receivers (`32×32 px`), Doors (`24×64 px` or `32×64 px`).
- **Smooth & Readable Animations:**
  - Walk cycles use `6–8 frames` (`10–12 FPS`) with clear leg/arm separation and subtle lantern bob so player motion is unmistakable in dark rooms.
  - Mechanical ratchets (prisms, doors, receivers) animate with crisp `4–6 frame` stepped motion plus sub-pixel highlight flashes.
- **Glowing Optical Effects:** While sprites and tiles stay pixel-crisp, optical light beams, lens flares, fog refraction chevrons, and warning pulses layer cleanly via Canvas 2D `screen` / `lighter` compositing—keeping gameplay readability instantaneous even during tense chases.

---

## 2. Colour Palette

Every sprite, tile, optical effect, and UI element adheres strictly to the core **Station G0727 Colour Palette**:

| Swatch Name | Exact Hex | Primary Visual Roles |
| :--- | :--- | :--- |
| **Background** | `#07111F` | Deep abyssal night sky, void fills, flooded pit depths, outer vignette, base UI card backing |
| **Deep Blue** | `#102A43` | Lighthouse stone masonry, wet iron catwalks, storm clouds, ocean swells, inactive mechanical housings |
| **Cyan** | `#36D6E7` | Sentry patrol vision cones (`PATROL`), cold electrical sparks, `LATCH` completion accents, HUD telemetry highlights |
| **Gold** | `#F5C76A` | Fresnel light beams, beacon emitter cores, active prism facets, brass keys, charged receivers, primary CTA glow |
| **Shadow** | `#15131D` | Following Shadow creature body, foreground silhouette pillars, deep recessed alcoves, horror contrast outlines |
| **Fog** | `#A9BAC8` | Sea-fog refraction bands, weathered metal highlights, moonlight mist, readable body text & control hints |
| **Warning Red** | `#E05252` | Sentry `SUSPICIOUS`/`CAPTURED` alerts, Following Shadow proximity pulse, locked/blocked circuits, Game Over accents |

### 2.1 Shading & Contrast Rules

1. **Pixel Ramp Discipline:** Derive intermediate pixel highlights/shadows only by adjusting luminance within `#07111F → #102A43 → #A9BAC8` for cold surfaces, or `#15131D → #F5C76A` for warm brass/gold—never introduce saturated neon greens or magentas that break the coastal horror mood.
2. **Silhouette Readability:** Interactive elements (Prisms, Keys, Receivers) always carry a `#F5C76A` or `#36D6E7` rim pixel cluster so they remain detectable against `#102A43` masonry even before a beam hits them.
3. **Danger Colour Separation:** `#E05252` is reserved strictly for hostile detection, temporal shadow danger, and failure states; `#F5C76A` is reserved for safe/solvable optical power.

---

## 3. Player Assets

The player character is a **marine surveyor** wearing a dark oilskin coat (`#102A43` / `#15131D`), damp boots, and a small brass shoulder clasp (`#F5C76A`) that catches nearby light.

| Asset Name | Purpose | Suggested Path & Format | Suggested Dimensions & Frames | Visual & Animation Direction |
| :--- | :--- | :--- | :--- | :--- |
| `player_idle` | Default standing breath state when grounded and stationary | `assets/images/player/player_idle.png` (PNG sprite sheet) | `128×48 px` (`4` frames @ `32×48 px`, `5 FPS`) | Subtle shoulder/coat rise-and-fall, slight head turn scanning the dark room; `#A9BAC8` collar rim light. |
| `player_walk` | Horizontal side-view locomotion across stone and catwalks | `assets/images/player/player_walk.png` (PNG sprite sheet) | `256×48 px` (`8` frames @ `32×48 px`, `12 FPS`) | Deliberate, weighted strides; coat hem trails 1–2 px behind motion; crisp boot contact frames for 60 Hz sync. |
| `player_interact` | Rotating prisms, unlocking doors, picking up brass keys, climbing | `assets/images/player/player_interact.png` (PNG sprite sheet) | `192×48 px` (`6` frames @ `32×48 px`, `12 FPS`) | Forward two-handed brass-crank reach (`frames 0–3`) + key-turn/push follow-through (`frames 4–5`); supports ladder-climb loop reuse (`2–4` key poses). |
| `player_defeat` | Failure animation on Sentry capture, Shadow contact, or flood fall | `assets/images/player/player_defeat.png` (PNG sprite sheet) | `256×48 px` (`8` frames @ `32×48 px`, `14 FPS`, non-looping) | Recoil backward, silhouette fractures into `#15131D` shadow wisps and `#E05252` static flicker before collapsing into dark mist. |

---

## 4. Game Object Assets

Optical mechanisms and physical progression props must communicate state immediately without text clutter.

| Asset Name | Purpose | Suggested Path & Format | Suggested Dimensions & Frames | Visual & Animation Direction |
| :--- | :--- | :--- | :--- | :--- |
| `prism_stalk` | Fixed brass pedestal & rotating Fresnel crystal assembly (`8` or `16` snap angles) | `assets/images/prisms/prism_stalk.png` (PNG sprite sheet) | `128×48 px` (`4` base/clamp frames @ `32×48 px`) + `32×32 px` rotatable crystal head (`prism_head.png`) | Riveted `#102A43` pedestal with `#F5C76A` brass gear teeth; separate rotatable triangular/angled crystal head with bright `#F5C76A` reflective edge and `#A9BAC8` bevels. |
| `beacon_source` | Wall/ceiling-mounted Fresnel Emitter projecting primary light rays | `assets/images/prisms/beacon_source.png` (PNG sprite sheet) | `128×32 px` (`4` frames @ `32×32 px`, `8 FPS`) | Heavy brass aperture housing with stepped concentric Fresnel lens glass pulsing softly in `#F5C76A` and `#A9BAC8`. |
| `light_receiver` | Photo-optical Beacon Receiver (`LATCH` and `HOLD` variants) | `assets/images/prisms/light_receiver.png` (PNG sprite sheet) | `192×32 px` (`6` frames @ `32×32 px`: `0%` unlit → `100%` charged) | Dish collector with `#102A43` frame; fills radially in `#F5C76A` (`HOLD`) or locks with a `#36D6E7` core ring (`LATCH`). |
| `optical_beam_fx` | Volumetric beam glow, dust motes, and reflection impact flares | `assets/images/effects/optical_beam_fx.png` (PNG sprite sheet) + Canvas 2D additive rays | `128×32 px` (`4` flare/spark frames @ `32×32 px`, `12 FPS`) | Core ray drawn procedurally (`#FFFFFF` center + `#F5C76A` outer aura); sprite sheet supplies pixel hit-sparks at prism bounce and occlusion points. |
| `door_bulkhead` | Keyed iron shutters and optically powered bulkhead doors | `assets/images/environment/door_bulkhead.png` (PNG sprite sheet) | `192×64 px` (`6` frames @ `32×64 px`: closed → open) | Heavy riveted steel door (`#102A43`) with `#E05252` lock lamp when sealed, shifting to `#F5C76A`/`#36D6E7` as bolts retract vertically. |
| `key_brass` | Collectible keeper's brass key for mechanical shutters | `assets/images/prisms/key_brass.png` (PNG sprite sheet) | `64×16 px` (`4` frames @ `16×16 px`, `6 FPS`) | Classic warded lighthouse key in `#F5C76A` with subtle 1 px `#A9BAC8` glint cycle so it stands out on dark ledges. |
| `exit_portal` | Level Exit Hatch / upward stairwell gateway | `assets/images/environment/exit_portal.png` (PNG sprite sheet) | `192×64 px` (`4` frames @ `48×64 px`, `6 FPS`) | Locked iron bulkhead stair frame (`#102A43` / `#E05252` closed lamp) opening to reveal warm ascending `#F5C76A` stairwell light when circuit validates. |

---

## 5. Enemy Assets

Hazards visually embody the two horror pillars: **cold mechanical surveillance** (`#36D6E7` / `#E05252`) and **temporal shadow dread** (`#15131D`).

| Asset Name | Purpose | Suggested Path & Format | Suggested Dimensions & Frames | Visual & Animation Direction |
| :--- | :--- | :--- | :--- | :--- |
| `shadow_creature` | 3-second delayed temporal shadow entity mirroring player path | `assets/images/enemies/shadow_creature.png` (PNG sprite sheet) | `256×48 px` (`8` frames @ `32×48 px`, `12 FPS`) | Uncanny `#15131D` void silhouette matching player proportions, with jagged smoky edges, hollow `#E05252` pinpoint eyes, and `#07111F` inner core. |
| `shadow_replay_fx` | Trail distortion, 3-second spawn countdown halo, and afterimage echo | `assets/images/effects/shadow_replay_fx.png` (PNG sprite sheet) | `192×48 px` (`6` frames @ `32×48 px`, `10 FPS`) | Translucent `#15131D` / `#E05252` temporal smear particles and decaying breadcrumb rings linking the Shadow back along the 180-frame path buffer. |
| `sentry_patrol` | Automated clockwork-and-corpse watchman patrolling upper corridors | `assets/images/enemies/sentry_patrol.png` (PNG sprite sheet) | `288×52 px` (`8` frames @ `36×52 px`, `10 FPS`) | Tall hunched diving-bell/brass automaton (`#102A43` & `#15131D`) carrying a forward lantern head glowing `#36D6E7` (or `#E05252` when alerted, flickering `#F5C76A` when dazzled). |
| `sentry_detect_icon` | Overhead alert badge for `SUSPICIOUS` (`0.45s` grace) and `CAPTURED` states | `assets/images/effects/sentry_detect_icon.png` (PNG sprite sheet) | `64×16 px` (`4` frames @ `16×16 px`, `12 FPS`) | Pixel `!` and `?` beacon glyphs rising above sentry head in `#F5C76A` (suspicious) pulsing sharply into `#E05252` (captured). |
| `warning_effects` | Screen-edge danger vignette, dazzle sparks, and sea-fog refraction ripples | `assets/images/effects/warning_effects.png` (PNG sprite sheet) | `128×32 px` (`4` frames @ `32×32 px`, `12 FPS`) | Pixelated `#E05252` static bursts, `#36D6E7` overload arcs when a sentry is dazzled by a prism beam, and `#A9BAC8` directional fog refraction chevrons. |

---

## 6. Environment Assets

All seven levels share a modular **`16×16 px` structural tileset** (`tileset_lighthouse.png`, `256×256 px`) plus **distinct atmospheric backdrop/prop layers** tailored to each chamber's vertical cross-section and narrative identity.

| Level & Asset Name | Purpose | Suggested Path & Format | Suggested Dimensions & Layering | Environmental & Architectural Direction |
| :--- | :--- | :--- | :--- | :--- |
| **Shared Structural Tileset** (`tileset_lighthouse`) | Stone walls, one-way iron grates, ladders, pillars, flooded pit rims | `assets/images/environment/tileset_lighthouse.png` (PNG atlas) | `256×256 px` (`16×16` grid of `16×16 px` tiles) | Damp `#102A43` ashlar blocks, `#07111F` deep mortar shadows, `#A9BAC8` wet specular edges, rusted ladder rungs. |
| **Level 1: Lighthouse Entrance** (`bg_entrance`) | Flooded lower sea-lock vestibule & maintenance locker | `assets/images/environment/bg_entrance.png` (PNG backdrop + prop sheet) | `640×360 px` native pixel canvas (scales cleanly to 1280×720 / 1920×1080) | Heavy bolted sea-door silhouette on left, lapping `#07111F`/`#102A43` bilge water below planks, dripping masonry pipes. |
| **Level 2: First Prism** (`bg_prism_chamber`) | Two-tier lower optical service shaft with brass pedestal catwalk | `assets/images/environment/bg_prism_chamber.png` (PNG backdrop) | `640×360 px` native pixel canvas | Tall gear tracks, hanging chains, stone arches framing the diagonal reflection path from upper catwalk to floor receiver. |
| **Level 3: Double Reflection** (`bg_reflection_chamber`) | Split-shaft chamber divided by collapsed central masonry pillar | `assets/images/environment/bg_reflection_chamber.png` (PNG backdrop) | `640×360 px` native pixel canvas | Cracked central load-bearing column (`#15131D` shadow face), broken gear teeth, upper steel scaffolding & bypass tunnel arches. |
| **Level 4: Sea Fog** (`bg_fog_corridor`) | Storm-breached refraction gallery with drifting fog bands | `assets/images/environment/bg_fog_corridor.png` (PNG backdrop) + `fog_band.png` (`128×64 px` tileable overlay) | `640×360 px` backdrop; `128×64 px` fog sprite | Three shattered arched storm windows revealing `#07111F` lightning sky; animated `#A9BAC8` mist strata with subtle `#36D6E7` refraction arrows. |
| **Level 5: Shadow Tower** (`bg_shadow_tower`) | Vertical figure-eight core distorted by temporal refraction | `assets/images/environment/bg_shadow_tower.png` (PNG backdrop) | `640×360 px` native pixel canvas | Tall curved iron staircases, cracked observation mirrors reflecting `#15131D` distortion ripples, warm `#F5C76A` safe-alcove sconce. |
| **Level 6: Sentry Watch** (`bg_sentry_observatory`) | Industrial upper watchman corridors & patrol pillars | `assets/images/environment/bg_sentry_observatory.png` (PNG backdrop) | `640×360 px` native pixel canvas | Riveted bulkhead bays, recessed `#15131D` stealth alcoves, wall-mounted conduit gauges glowing faintly `#36D6E7`. |
| **Level 7: Final Beacon** (`bg_final_beacon`) | Grand domed Fresnel Periscope summit housing the Master Array | `assets/images/environment/bg_final_beacon.png` (PNG backdrop) | `640×480 px` extended vertical dome canvas | Sweeping curved glass cupola, colossal brass Fresnel lens rings overhead, swirling storm sky outside, exterior escape hatch silhouette. |

---

## 7. UI Assets

UI frames blend crisp CSS/HTML overlays with pixel-art iconography so menus remain legible on desktop screens while matching the world's brass-and-slate aesthetic.

| Asset Name | Purpose | Suggested Path & Format | Suggested Dimensions & States | Visual & Layout Direction |
| :--- | :--- | :--- | :--- | :--- |
| `ui_main_menu_frame` | Ornate coastal brass border & lighthouse emblem for Title Screen | `assets/images/ui/ui_main_menu_frame.png` (PNG 9-slice / emblem) | `64×64 px` 9-slice panel + `96×96 px` crest icon | `#07111F` translucent slate fill, `#102A43` inner bevel, `#F5C76A` weathered brass corner rivets. |
| `ui_buttons` | Interactive states for `START GAME`, `SELECT DECK`, `RESUME`, `RETRY` | `assets/images/ui/ui_buttons.png` (PNG sprite sheet) | `192×48 px` (`3` states @ `64×48 px` 9-slice: normal, hover, pressed) | Normal (`#102A43` fill, `#A9BAC8` border), Hover (`#F5C76A` glow border), Pressed (`#15131D` inset), Danger/Quit (`#E05252` accent). |
| `ui_hud_icons` | Key slot, Beacon Receiver status pips, Audio mute, Pause icon | `assets/images/ui/ui_hud_icons.png` (PNG icon atlas) | `128×32 px` (`8` icons @ `16×16 px` each) | Pixel key (`#F5C76A`), lit/unlit beacon diamond (`#F5C76A` / `#102A43`), latched cyan lock (`#36D6E7`), speaker & pause bars (`#A9BAC8`). |
| `ui_danger_indicator` | Sentry suspicion gauge & 3-second Following Shadow warning pulse | `assets/images/ui/ui_danger_indicator.png` (PNG sprite sheet) | `96×24 px` (`4` pulse frames @ `24×24 px`) | Eye/echo waveform glyph shifting from `#A9BAC8` idle to `#E05252` throbbing alert when Shadow distance closes or Sentry spots player. |
| `ui_pause_panel` | Dimmed modal overlay for Pause & Controls reference | `assets/images/ui/ui_pause_panel.png` (PNG 9-slice) / CSS glass panel | `48×48 px` 9-slice frame | `#07111F` at `88%` opacity over blurred canvas, crisp `#F5C76A` divider lines and `#A9BAC8` keycap badges. |
| `ui_level_complete` | Debrief card showing cleared deck, time, and `NEXT DECK` prompt | `assets/images/ui/ui_level_complete.png` (PNG crest + 9-slice) | `64×64 px` lit Fresnel crest | Golden beacon starburst (`#F5C76A`) with `#36D6E7` telemetry ticks celebrating unbroken circuit validation. |
| `ui_game_over` | Stark failure card displaying failure cause & instant `RETRY DECK` CTA | `assets/images/ui/ui_game_over.png` (PNG broken-lens emblem) | `64×64 px` cracked lens icon | Shattered Fresnel ring in `#15131D` and `#E05252`, static scanline overlay, high-contrast retry focus ring. |

---

## 8. Asset Directory

Exact directory layout created under `assets/` (empty target folders ready for Phase 04+ asset creation; no placeholder image or audio binaries added):

```text
assets/
├── images/
│   ├── player/        # Player idle, walk, interact, defeat sprite sheets
│   ├── enemies/       # Shadow creature & patrolling sentry sprite sheets
│   ├── environment/   # Shared 16x16 tileset, doors, exits, 7 chamber backdrops
│   ├── prisms/        # Prism stalks, crystal heads, beacon emitters, receivers, keys
│   ├── effects/       # Beam sparks, shadow replay trails, detection & warning FX
│   └── ui/            # Menu frames, 9-slice buttons, HUD icons, danger & status crests
├── sounds/
│   ├── ambience/      # Coastal wind, distant surf, interior tower creaks
│   ├── effects/       # Prism ratchet, beam hum, receiver latch, key pickup, sentry alert
│   └── music/         # Minimalist dark drone & climax beacon theme
└── fonts/             # Optional pixel/monospace display font files (.woff2 / .ttf)
```

---

## 9. Complete Asset Documentation Matrix

Detailed specifications for every planned visual, audio, and typography asset across Station G0727:

### 9.1 Visual Assets

| Asset Name | Purpose | Suggested Format & Path | Suggested Size / Spec |
| :--- | :--- | :--- | :--- |
| `player_idle` | Player standing breath cycle | PNG / `assets/images/player/player_idle.png` | `128×48 px` (4 frames, `32×48`, 5 FPS) |
| `player_walk` | Player side-view run/walk cycle | PNG / `assets/images/player/player_walk.png` | `256×48 px` (8 frames, `32×48`, 12 FPS) |
| `player_interact` | Player prism rotation, key pickup, & ladder climb | PNG / `assets/images/player/player_interact.png` | `192×48 px` (6 frames, `32×48`, 12 FPS) |
| `player_defeat` | Player capture / shadow / flood defeat sequence | PNG / `assets/images/player/player_defeat.png` | `256×48 px` (8 frames, `32×48`, 14 FPS) |
| `prism_stalk` | Fixed brass mounting base for prisms | PNG / `assets/images/prisms/prism_stalk.png` | `128×48 px` (4 frames, `32×48`) |
| `prism_head` | Rotatable Fresnel crystal prism head | PNG / `assets/images/prisms/prism_head.png` | `32×32 px` (1–2 crisp sprites, rotated in-engine) |
| `beacon_source` | Primary Fresnel emitter lamp housing | PNG / `assets/images/prisms/beacon_source.png` | `128×32 px` (4 frames, `32×32`, 8 FPS) |
| `light_receiver` | Photo-optical `LATCH`/`HOLD` beacon sensor | PNG / `assets/images/prisms/light_receiver.png` | `192×32 px` (6 charge frames, `32×32`) |
| `key_brass` | Collectible keeper brass key | PNG / `assets/images/prisms/key_brass.png` | `64×16 px` (4 sparkle frames, `16×16`, 6 FPS) |
| `optical_beam_fx` | Beam bounce sparks & occlusion flare particles | PNG / `assets/images/effects/optical_beam_fx.png` | `128×32 px` (4 frames, `32×32`, 12 FPS) |
| `shadow_creature` | 3-second delayed temporal shadow pursuer | PNG / `assets/images/enemies/shadow_creature.png` | `256×48 px` (8 frames, `32×48`, 12 FPS) |
| `shadow_replay_fx` | Shadow spawn distortion & path-echo trail | PNG / `assets/images/effects/shadow_replay_fx.png` | `192×48 px` (6 frames, `32×48`, 10 FPS) |
| `sentry_patrol` | Clockwork watchman sentry patrol & stun states | PNG / `assets/images/enemies/sentry_patrol.png` | `288×52 px` (8 frames, `36×52`, 10 FPS) |
| `sentry_detect_icon` | Overhead `?` / `!` suspicion and capture indicators | PNG / `assets/images/effects/sentry_detect_icon.png` | `64×16 px` (4 frames, `16×16`, 12 FPS) |
| `warning_effects` | Dazzle sparks, danger static, fog chevrons | PNG / `assets/images/effects/warning_effects.png` | `128×32 px` (4 frames, `32×32`, 12 FPS) |
| `door_bulkhead` | Keyed shutters & optical bulkhead doors | PNG / `assets/images/environment/door_bulkhead.png` | `192×64 px` (6 frames, `32×64`) |
| `exit_portal` | Unsealing chamber Exit Hatch / stairwell | PNG / `assets/images/environment/exit_portal.png` | `192×64 px` (4 frames, `48×64`, 6 FPS) |
| `tileset_lighthouse` | Modular masonry, catwalks, ladders, pits | PNG / `assets/images/environment/tileset_lighthouse.png` | `256×256 px` (`16×16 px` tile grid) |
| `fog_band` | Drifting sea-fog refraction band texture | PNG / `assets/images/environment/fog_band.png` | `128×64 px` (horizontally tileable, `65%` alpha) |
| `bg_entrance` | Level 1 flooded vestibule backdrop | PNG / `assets/images/environment/bg_entrance.png` | `640×360 px` native pixel resolution |
| `bg_prism_chamber` | Level 2 optical service shaft backdrop | PNG / `assets/images/environment/bg_prism_chamber.png` | `640×360 px` native pixel resolution |
| `bg_reflection_chamber` | Level 3 split-pillar shaft backdrop | PNG / `assets/images/environment/bg_reflection_chamber.png` | `640×360 px` native pixel resolution |
| `bg_fog_corridor` | Level 4 storm-breached gallery backdrop | PNG / `assets/images/environment/bg_fog_corridor.png` | `640×360 px` native pixel resolution |
| `bg_shadow_tower` | Level 5 figure-eight tower core backdrop | PNG / `assets/images/environment/bg_shadow_tower.png` | `640×360 px` native pixel resolution |
| `bg_sentry_observatory` | Level 6 watchman corridor backdrop | PNG / `assets/images/environment/bg_sentry_observatory.png` | `640×360 px` native pixel resolution |
| `bg_final_beacon` | Level 7 Fresnel Periscope dome backdrop | PNG / `assets/images/environment/bg_final_beacon.png` | `640×480 px` native pixel resolution |
| `ui_main_menu_frame` | Title card brass frame & lighthouse crest | PNG / `assets/images/ui/ui_main_menu_frame.png` | `64×64 px` 9-slice + `96×96 px` crest |
| `ui_buttons` | 3-state pixel brass buttons | PNG / `assets/images/ui/ui_buttons.png` | `192×48 px` (3 × `64×48 px` 9-slice states) |
| `ui_hud_icons` | Key, beacon pips, audio, pause pixel icons | PNG / `assets/images/ui/ui_hud_icons.png` | `128×32 px` (`16×16 px` icon atlas) |
| `ui_danger_indicator` | Pulsing Sentry / Shadow threat glyph | PNG / `assets/images/ui/ui_danger_indicator.png` | `96×24 px` (4 frames, `24×24 px`) |
| `ui_pause_panel` | Pause & Controls overlay border | PNG / `assets/images/ui/ui_pause_panel.png` | `48×48 px` 9-slice panel |
| `ui_level_complete` | Golden beacon cleared crest | PNG / `assets/images/ui/ui_level_complete.png` | `64×64 px` crest icon |
| `ui_game_over` | Shattered crimson Fresnel emblem | PNG / `assets/images/ui/ui_game_over.png` | `64×64 px` crest icon |

### 9.2 Audio & Typography Assets

| Asset Name | Purpose | Suggested Format & Path | Suggested Spec / Notes |
| :--- | :--- | :--- | :--- |
| `amb_coastal_storm` | Seamless storm wind & distant reef surf loop | OGG/MP3 / `assets/sounds/ambience/amb_coastal_storm.ogg` | `20–30s` seamless loop, `-18 LUFS` subtle low-pass bed |
| `amb_tower_hum` | Interior optical resonance & creaking iron loop | OGG/MP3 / `assets/sounds/ambience/amb_tower_hum.ogg` | `15–20s` seamless loop, low electrical drone |
| `sfx_prism_ratchet` | Tactile brass gear click on prism rotation | OGG/MP3 / `assets/sounds/effects/sfx_prism_ratchet.ogg` | `0.15s` crisp metallic click (or Web Audio synth fallback) |
| `sfx_receiver_charge` | Rising harmonic hum & latch chime on validation | OGG/MP3 / `assets/sounds/effects/sfx_receiver_charge.ogg` | `0.6s` rising chime + solid relay clunk |
| `sfx_key_door` | Brass key pickup jingle & heavy iron unlock | OGG/MP3 / `assets/sounds/effects/sfx_key_door.ogg` | `0.25s` chime / `0.5s` bolt slide |
| `sfx_sentry_alert` | Sharp metallic whistle on `SUSPICIOUS`/`CAPTURED` | OGG/MP3 / `assets/sounds/effects/sfx_sentry_alert.ogg` | `0.3s` rising warning tone / `0.5s` alarm buzz |
| `sfx_shadow_heartbeat` | 3-second spawn pulse & proximity thrum | OGG/MP3 / `assets/sounds/effects/sfx_shadow_heartbeat.ogg` | `1.0s` rhythmic sub-bass pulse |
| `mus_lighthouse_drone` | Sparse dark coastal horror ambient underscore | OGG/MP3 / `assets/sounds/music/mus_lighthouse_drone.ogg` | `60–90s` seamless loop, minor-key glass & cello textures |
| `mus_final_beacon` | Climactic ignition theme on Level 7 completion | OGG/MP3 / `assets/sounds/music/mus_final_beacon.ogg` | `30–45s` resolution swell |
| `font_display_serif` | Atmospheric serif title typography (or crisp fallback) | WOFF2 / `assets/fonts/fresnel_display.woff2` | Lightweight subset (`A–Z`, `0–9`, punctuation); fallback `Georgia, serif` |
| `font_hud_pixel` | Readable pixel/monospace font for HUD & timers | WOFF2 / `assets/fonts/fresnel_mono.woff2` | Tabular numerals (`0–9`, `:`, `/`); fallback `Consolas, monospace` |

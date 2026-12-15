/**
 * Lighthouse Map Definitions & Factory
 *
 * Stores structured map layouts, player spawn points, environmental
 * decorations, lighting points, and foreground overlays separately from rendering.
 */

import { TileMap } from './tileMap.js';
import { Door } from '../entities/door.js';
import { ExitZone } from '../entities/exit.js';
import { Prism } from '../entities/prism.js';
import { BeaconReceiver } from '../entities/beaconReceiver.js';
import { Sentry } from '../entities/sentry.js';
import { LightSource } from '../systems/lightBeamSystem.js';
import { FogBand } from '../systems/seaFogSystem.js';

/**
 * Primary Lighthouse Interior Map (32 x 18 tiles at 40px = 1280 x 720)
 *
 * Regions:
 * - Entrance Vestibule (bottom-left, cols 1..7, rows 6..16)
 * - NW Keeper's Storage (top-left side room, cols 1..7, rows 1..4)
 * - West Connecting Corridor (cols 8..10, rows 10..11)
 * - Central Optical Hall (cols 11..20, rows 5..13)
 * - N Watchman's Study (top-center side room, cols 11..20, rows 1..3)
 * - S Blocked Maintenance Vault (unreachable sealed room, cols 11..20, rows 15..16)
 * - East Connecting Corridor (cols 21..23, rows 7..8)
 * - NE Upper Lighthouse Staircase Access (cols 24..30, rows 1..10)
 * - SE Pump & Pipe Room (bottom-right side room, cols 24..30, rows 12..16)
 */
export const LIGHTHOUSE_INTERIOR_MAP = Object.freeze({
  id: 'lighthouse-ground-deck',
  levelNumber: 1,
  name: 'DECK 01 // LIGHTHOUSE INTERIOR',
  completionMessage: 'Upper stairwell reached. Ascent to the next deck awaits.',
  timer: {
    mode: 'countup',
    durationSeconds: 0,
  },
  tileSize: 40,
  spawn: {
    col: 4.0,
    row: 11.0,
  },
  // 32 columns x 18 rows (exact 1 + 7 + 3 + 10 + 3 + 7 + 1 per row)
  layout: [
    '################################',
    '#O....O.###O..,...,O.###..SSSS.#',
    '#..,,,..###...,,,....###..SSSS.#',
    '#.......###..........###..,,,,.#',
    '#.......#######DD#######.......#',
    '###DD######..........###.O....O#',
    '#.......###...,,,,...###.......#',
    '#..,,,..###..O,,,,O..D,D,......#',
    '#.......###...,,,,...D,D,......#',
    '#.......###...,,,,...###.......#',
    '#..,,,..D,D..O,,,,O..###.......#',
    '#.......D,D...,,,,...#######DD##',
    '#.......###..........###.......#',
    '#..,,,..###..........###.O...O.#',
    '#.......#######OO#######..,,,..#',
    '#.O.....###.O..##..O.###.......#',
    '#.O..,,,###..,,##,,..###.OO..O.#',
    '################################',
  ],
  // Non-blocking architectural props & furniture details (tile coordinates)
  decorations: [
    { kind: 'sea_lock_door', col: 0.15, row: 7.4, widthTiles: 0.75, heightTiles: 2.4 },
    { kind: 'storm_window', col: 12.2, row: 4.12, widthTiles: 1.8, heightTiles: 0.78 },
    { kind: 'storm_window', col: 17.8, row: 4.12, widthTiles: 1.8, heightTiles: 0.78 },
    { kind: 'storm_window', col: 25.0, row: 0.12, widthTiles: 1.6, heightTiles: 0.78 },
    { kind: 'study_desk', col: 14.0, row: 1.15, widthTiles: 2.2, heightTiles: 0.7 },
    { kind: 'pipe_run', col: 24.4, row: 12.1, widthTiles: 5.2, heightTiles: 0.3 },
    { kind: 'gauge_panel', col: 29.75, row: 6.2, widthTiles: 0.4, heightTiles: 0.9 },
    { kind: 'blocked_grate', col: 15.0, row: 14.1, widthTiles: 2.0, heightTiles: 0.8 },
    { kind: 'stair_sign', col: 26.8, row: 3.9, widthTiles: 2.4, heightTiles: 0.55 },
  ],
  // Ambient wall sconces & indicator lights
  lights: [
    { col: 1.25, row: 8.5, color: 'gold', radius: 165 },
    { col: 15.5, row: 6.0, color: 'gold', radius: 220 },
    { col: 27.5, row: 2.5, color: 'gold', radius: 195 },
    { col: 29.5, row: 6.6, color: 'cyan', radius: 85 },
    { col: 15.5, row: 15.3, color: 'red', radius: 90 },
  ],
  // Foreground arch headers drawn above the player when passing underneath
  foregroundLintels: [
    { col: 3, row: 5, widthTiles: 2, heightPx: 10 },
    { col: 15, row: 4, widthTiles: 2, heightPx: 10 },
    { col: 28, row: 11, widthTiles: 2, heightPx: 10 },
    { col: 8, row: 10, widthTiles: 3, heightPx: 9 },
    { col: 21, row: 7, widthTiles: 3, heightPx: 9 },
  ],
  // Interactive doors (tile coordinates)
  doors: [
    {
      id: 'door-west-corridor',
      col: 8,
      row: 10,
      widthTiles: 1,
      heightTiles: 2,
      orientation: 'vertical',
      isOpen: false,
      label: 'West Corridor Bulkhead',
    },
    {
      id: 'door-study',
      col: 15,
      row: 4,
      widthTiles: 2,
      heightTiles: 1,
      orientation: 'horizontal',
      isOpen: false,
      label: "Watchman's Study Door",
    },
    {
      id: 'door-east-corridor',
      col: 21,
      row: 7,
      widthTiles: 1,
      heightTiles: 2,
      orientation: 'vertical',
      isOpen: true,
      label: 'East Stairwell Bulkhead',
    },
  ],
  // Rectangular exit zones (tile coordinates)
  exits: [
    {
      id: 'exit-storage-hatch',
      col: 2.5,
      row: 2,
      widthTiles: 2,
      heightTiles: 1,
      active: false,
      label: 'Sealed Auxiliary Hatch',
    },
    {
      id: 'exit-upper-stairwell',
      col: 26,
      row: 1,
      widthTiles: 4,
      heightTiles: 2,
      active: false,
      label: 'Upper Deck Stairwell',
    },
  ],
  // Photo-optical beacon receivers (tile coordinates)
  receivers: [
    {
      id: 'receiver-stairwell',
      col: 26.5,
      row: 2.8,
      requiredDirection: 270, // Expects beam traveling Upward (270°)
      permanent: false,
      puzzleGroupId: 'stairwell-unlock',
      label: 'Stairwell Optical Receiver',
    },
    {
      id: 'receiver-entrance-latch',
      col: 5.5,
      row: 14.5,
      requiredDirection: 90, // Expects beam traveling Downward (90°)
      permanent: true,
      puzzleGroupId: 'entrance-latch',
      label: 'Entrance Auxiliary Latch',
    },
  ],
  // Puzzle validation groups
  puzzleGroups: [
    {
      id: 'stairwell-unlock',
      mode: 'ALL',
      latchSolved: false,
      targetExitIds: ['exit-upper-stairwell'],
      label: 'Upper Stairwell Circuit',
    },
    {
      id: 'entrance-latch',
      mode: 'ALL',
      latchSolved: true,
      label: 'Entrance Auxiliary Latch',
    },
  ],
  // Shadow replay configuration (future levels can customize delay or toggle enabled)
  shadow: {
    enabled: true,
    delaySeconds: 3.0,
    proximityWarningRange: 120,
    hazardRadius: 24,
  },
  // Moving sea-fog refraction bands (tile coordinates)
  seaFog: {
    enabled: true,
    bands: [
      {
        id: 'fog-central-west',
        col: 11.6,
        row: 9.2,
        widthTiles: 3.6,
        heightTiles: 1.6,
        direction: 'down',
        speed: 36,
        boundaryMode: 'reverse',
        bounds: { minCol: 11.2, maxCol: 20.8, minRow: 5.2, maxRow: 13.8 },
        opacity: 0.34,
        refractionStrength: 6,
        edgeFeather: 10,
        active: true,
        label: 'Central Optical Sea-Fog',
      },
      {
        id: 'fog-central-east',
        col: 16.2,
        row: 5.4,
        widthTiles: 3.6,
        heightTiles: 1.6,
        direction: 'down',
        speed: 30,
        boundaryMode: 'reverse',
        bounds: { minCol: 16.0, maxCol: 20.8, minRow: 5.2, maxRow: 13.8 },
        opacity: 0.32,
        refractionStrength: -5,
        edgeFeather: 10,
        active: true,
        label: 'Optical Hall Cross-Drift',
      },
      {
        id: 'fog-east-wing',
        col: 27.2,
        row: 4.4,
        widthTiles: 2.6,
        heightTiles: 1.6,
        direction: 'left',
        speed: 34,
        boundaryMode: 'reverse',
        bounds: { minCol: 24.1, maxCol: 30.8, minRow: 3.2, maxRow: 9.8 },
        opacity: 0.32,
        refractionStrength: 7,
        edgeFeather: 10,
        active: true,
        label: 'East Gallery Drift Band',
      },
    ],
  },
  // Patrolling lighthouse sentries (tile coordinates)
  sentries: [
    {
      id: 'sentry-central-hall',
      routeMode: 'loop',
      speed: 78,
      detectionRange: 175,
      fovHalfAngleDeg: 42,
      waypoints: [
        { col: 12.5, row: 12.5 },
        { col: 19.5, row: 12.5 },
        { col: 19.5, row: 6.5 },
        { col: 12.5, row: 6.5 },
      ],
      label: 'Central Hall Watchman',
    },
    {
      id: 'sentry-east-wing',
      routeMode: 'pingpong',
      speed: 72,
      detectionRange: 165,
      fovHalfAngleDeg: 45,
      waypoints: [
        { col: 28.5, row: 4.5 },
        { col: 28.5, row: 9.5 },
      ],
      label: 'Stairwell Watchman',
    },
  ],
  // Lighthouse optical beam sources (tile coordinates)
  lightSources: [
    {
      id: 'emitter-entrance',
      col: 1.1,
      row: 11.5,
      direction: 0,
      maxLength: 2600,
      width: 6,
      color: 'gold',
      active: true,
      label: 'Primary Fresnel Emitter',
    },
  ],
  // Optical Fresnel prism stalks (tile coordinates; 0, 90, 180, 270 degrees)
  prisms: [
    {
      id: 'prism-entrance',
      col: 5.5,
      row: 11.5,
      orientation: 270,
      active: true,
      label: 'Entrance Relay Prism',
    },
    {
      id: 'prism-central-north',
      col: 15.5,
      row: 8.5,
      orientation: 0,
      active: true,
      label: 'Central North Prism',
    },
    {
      id: 'prism-central-south',
      col: 15.5,
      row: 11.5,
      orientation: 270,
      active: true,
      label: 'Central South Prism',
    },
    {
      id: 'prism-study-dormant',
      col: 18.5,
      row: 2.5,
      orientation: 180,
      active: false,
      label: 'Dormant Study Prism',
    },
    {
      id: 'prism-east-wing',
      col: 26.5,
      row: 8.5,
      orientation: 270,
      active: true,
      label: 'Stairwell Approach Prism',
    },
  ],
});

/**
 * Instantiate a playable map object from a structured map definition.
 * @param {typeof LIGHTHOUSE_INTERIOR_MAP} [mapData]
 */
export function createGameMap(mapData = LIGHTHOUSE_INTERIOR_MAP) {
  const tileMap = new TileMap({
    layout: mapData.layout,
    tileSize: mapData.tileSize,
  });

  const size = tileMap.tileSize;
  const spawn = {
    x: tileMap.originX + mapData.spawn.col * size,
    y: tileMap.originY + mapData.spawn.row * size,
  };

  const doors = (mapData.doors ?? []).map(
    (d) =>
      new Door({
        ...d,
        x: tileMap.originX + d.col * size,
        y: tileMap.originY + d.row * size,
        width: d.widthTiles * size,
        height: d.heightTiles * size,
      })
  );

  const exits = (mapData.exits ?? []).map(
    (e) =>
      new ExitZone({
        ...e,
        x: tileMap.originX + e.col * size,
        y: tileMap.originY + e.row * size,
        width: e.widthTiles * size,
        height: e.heightTiles * size,
      })
  );

  const prisms = (mapData.prisms ?? []).map(
    (p) =>
      new Prism({
        ...p,
        x: tileMap.originX + p.col * size,
        y: tileMap.originY + p.row * size,
      })
  );

  const lightSources = (mapData.lightSources ?? []).map(
    (s) =>
      new LightSource({
        ...s,
        x: tileMap.originX + s.col * size,
        y: tileMap.originY + s.row * size,
      })
  );

  const receivers = (mapData.receivers ?? []).map(
    (r) =>
      new BeaconReceiver({
        ...r,
        x: tileMap.originX + r.col * size,
        y: tileMap.originY + r.row * size,
      })
  );

  const sentries = (mapData.sentries ?? []).map(
    (s) =>
      new Sentry({
        ...s,
        waypoints: (s.waypoints ?? []).map((wp) => ({
          x: tileMap.originX + wp.col * size,
          y: tileMap.originY + wp.row * size,
        })),
      })
  );

  const seaFogRaw = mapData.seaFog ?? { enabled: false, bands: [] };
  const fogBands = (seaFogRaw.bands ?? []).map((b) => {
    const rawBounds = b.bounds ?? {};
    return new FogBand({
      ...b,
      x: tileMap.originX + b.col * size,
      y: tileMap.originY + b.row * size,
      width: (b.widthTiles ?? 3.5) * size,
      height: (b.heightTiles ?? 1.6) * size,
      bounds: {
        minX: rawBounds.minCol !== undefined ? tileMap.originX + rawBounds.minCol * size : undefined,
        maxX: rawBounds.maxCol !== undefined ? tileMap.originX + rawBounds.maxCol * size : undefined,
        minY: rawBounds.minRow !== undefined ? tileMap.originY + rawBounds.minRow * size : undefined,
        maxY: rawBounds.maxRow !== undefined ? tileMap.originY + rawBounds.maxRow * size : undefined,
      },
    });
  });

  return {
    id: mapData.id,
    levelNumber: mapData.levelNumber ?? 1,
    name: mapData.name,
    description: mapData.description ?? '',
    completionMessage: mapData.completionMessage ?? '',
    tutorialHint: mapData.tutorialHint ?? null,
    delayedHints: Array.isArray(mapData.delayedHints) ? mapData.delayedHints : [],
    objectives: mapData.objectives ?? null,
    timerConfig: mapData.timer ?? { mode: 'countup', durationSeconds: 0 },
    tileMap,
    spawn,
    colliders: tileMap.extractColliders(),
    doors,
    exits,
    prisms,
    receivers,
    sentries,
    shadowConfig: mapData.shadow ?? { enabled: true, delaySeconds: 3.0 },
    seaFogConfig: {
      enabled: Boolean(seaFogRaw.enabled ?? true),
      bands: fogBands,
    },
    puzzleGroups: mapData.puzzleGroups ?? [],
    lightSources,
    decorations: mapData.decorations ?? [],
    lights: mapData.lights ?? [],
    foregroundLintels: mapData.foregroundLintels ?? [],
  };
}

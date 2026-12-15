/**
 * Level 5 – The Following Shadow
 * Introduces the 3-second delayed player path replay hazard around a loop chamber.
 */
export const LEVEL_05 = Object.freeze({
  id: 'level-05',
  levelNumber: 5,
  name: 'THE FOLLOWING SHADOW',
  description: 'Keep moving forward along the tower loop while aligning both prisms ahead of your echo.',
  completionMessage: 'Outran the temporal echo. Entering the Sentry Watch deck.',
  tileSize: 40,
  spawn: { col: 3.5, row: 13.5 },
  timer: { mode: 'countup', durationSeconds: 0 },
  objectives: {
    default: 'Evade your 3-second Shadow and align both loop prisms',
    solved: 'Loop circuit charged — Escape via the Northeast Stairwell',
  },
  layout: [
    '################################',
    '#..............................#',
    '#..,,,,......,,,,......,,,,.SS.#',
    '#...........................SS.#',
    '#..............................#',
    '#....#######........#######....#',
    '#....#######........#######....#',
    '#....#######........#######....#',
    '#..............................#',
    '#..............................#',
    '#....#######........#######....#',
    '#....#######........#######....#',
    '#....#######........#######....#',
    '#..............................#',
    '#..,,,,......,,,,......,,,,....#',
    '#..............................#',
    '#..............................#',
    '################################',
  ],
  decorations: [
    { kind: 'storm_window', col: 14.2, row: 0.12, widthTiles: 2.0, heightTiles: 0.78 },
    { kind: 'stair_sign', col: 25.5, row: 5.0, widthTiles: 2.4, heightTiles: 0.55 },
  ],
  lights: [
    { col: 3.0, row: 13.5, color: 'gold', radius: 170 },
    { col: 15.5, row: 8.5, color: 'cyan', radius: 210 },
    { col: 28.0, row: 3.0, color: 'gold', radius: 185 },
  ],
  foregroundLintels: [],
  doors: [],
  exits: [
    {
      id: 'exit-l5-stairwell',
      col: 26,
      row: 2,
      widthTiles: 4,
      heightTiles: 2,
      active: false,
      label: 'Shadow Tower Stairwell',
    },
  ],
  lightSources: [
    {
      id: 'emitter-l5-west',
      col: 1.1,
      row: 3.5,
      direction: 0,
      maxLength: 2400,
      width: 6,
      color: 'gold',
      active: true,
      label: 'Upper Loop Emitter',
    },
  ],
  prisms: [
    {
      id: 'prism-l5-west',
      col: 13.5,
      row: 3.5,
      orientation: 90, // Rotate to 0° East
      active: true,
      label: 'North Loop Prism',
    },
    {
      id: 'prism-l5-east',
      col: 23.5,
      row: 3.5,
      orientation: 180, // Rotate to 90° South
      active: true,
      label: 'East Loop Prism',
    },
  ],
  receivers: [
    {
      id: 'receiver-l5-south',
      col: 23.5,
      row: 14.5,
      requiredDirection: 90,
      permanent: true,
      puzzleGroupId: 'l5-circuit',
      label: 'Lower Loop Receiver',
    },
  ],
  puzzleGroups: [
    {
      id: 'l5-circuit',
      mode: 'ALL',
      latchSolved: true,
      receiverIds: ['receiver-l5-south'],
      targetExitIds: ['exit-l5-stairwell'],
      label: 'Shadow Loop Circuit',
    },
  ],
  sentries: [],
  shadow: {
    enabled: true,
    delaySeconds: 3.0,
    proximityWarningRange: 125,
    hazardRadius: 24,
  },
  seaFog: { enabled: false, bands: [] },
});

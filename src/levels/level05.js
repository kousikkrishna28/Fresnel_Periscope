/**
 * Level 5 – The Following Shadow
 * Introduces the 3-second delayed player path replay mechanic inside a
 * multi-lane loop chamber with clear sightlines and non-overlapping bypass routes.
 */
export const LEVEL_05 = Object.freeze({
  id: 'level-05',
  levelNumber: 5,
  name: 'THE FOLLOWING SHADOW',
  description: 'Keep moving forward along the tower loop while aligning both prisms ahead of your 3-second echo.',
  completionMessage: 'Outran the temporal echo. Ascending to the Sentry Watch deck.',
  tutorialHint: 'Your Shadow retraces your path 3 seconds behind — keep moving forward around the loop!',
  delayedHints: [
    {
      delaySeconds: 18,
      text: 'Hint: Route North Loop Prism East along the upper hall, then East Loop Prism South.',
    },
    {
      delaySeconds: 36,
      text: 'Hint: Use the center hall lanes to circle safely rather than reversing back into your shadow.',
    },
  ],
  tileSize: 40,
  spawn: { col: 3.5, row: 13.5 },
  timer: { mode: 'countup', durationSeconds: 0 },
  objectives: {
    default: 'Evade your 3-second Shadow and align both prisms to unlock the stairwell',
    solved: 'Loop circuit locked — Reach the Northeast Stairwell while evading the Shadow',
  },
  // 32 columns x 18 rows (exact 1 + 4 + 6 + 6 + 6 + 8 + 1 on pillar rows)
  layout: [
    '################################',
    '#...........................SSS#',
    '#..,,,,......,,,,......,,,,.SSS#',
    '#..............................#',
    '#..............................#',
    '#....######......######........#',
    '#....######......######........#',
    '#....######......######........#',
    '#..............................#',
    '#..............................#',
    '#....######......######........#',
    '#....######......######........#',
    '#....######......######........#',
    '#..............................#',
    '#..,,,,......,,,,......,,,,....#',
    '#..............................#',
    '#..............................#',
    '################################',
  ],
  decorations: [
    { kind: 'sea_lock_door', col: 0.15, row: 12.2, widthTiles: 0.75, heightTiles: 2.2 },
    { kind: 'storm_window', col: 6.2, row: 0.12, widthTiles: 2.0, heightTiles: 0.78 },
    { kind: 'storm_window', col: 14.0, row: 0.12, widthTiles: 2.0, heightTiles: 0.78 },
    { kind: 'storm_window', col: 21.8, row: 0.12, widthTiles: 2.0, heightTiles: 0.78 },
    { kind: 'study_desk', col: 12.8, row: 15.85, widthTiles: 2.2, heightTiles: 0.7 },
    { kind: 'pipe_run', col: 5.5, row: 8.65, widthTiles: 4.5, heightTiles: 0.28 },
    { kind: 'gauge_panel', col: 30.6, row: 8.2, widthTiles: 0.4, heightTiles: 0.9 },
    { kind: 'stair_sign', col: 27.6, row: 4.1, widthTiles: 2.4, heightTiles: 0.55 },
  ],
  lights: [
    { col: 3.5, row: 13.5, color: 'gold', radius: 175 },
    { col: 13.8, row: 8.8, color: 'cyan', radius: 195 },
    { col: 13.5, row: 3.5, color: 'cyan', radius: 135 },
    { col: 24.5, row: 3.5, color: 'cyan', radius: 135 },
    { col: 24.5, row: 14.5, color: 'cyan', radius: 120 },
    { col: 29.0, row: 2.2, color: 'gold', radius: 185 },
  ],
  foregroundLintels: [],
  doors: [],
  exits: [
    {
      id: 'exit-l5-stairwell',
      col: 27,
      row: 1,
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
      orientation: 270, // Rotate 90° clockwise to 0° East toward prism-l5-east
      active: true,
      label: 'North Loop Prism',
    },
    {
      id: 'prism-l5-east',
      col: 24.5,
      row: 3.5,
      orientation: 0, // Rotate 90° clockwise to 90° South toward receiver-l5-south
      active: true,
      label: 'East Loop Prism',
    },
  ],
  receivers: [
    {
      id: 'receiver-l5-south',
      col: 24.5,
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

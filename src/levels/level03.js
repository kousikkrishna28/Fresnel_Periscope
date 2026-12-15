/**
 * Level 3 – Double Reflection
 * Requires chaining two prisms across a divided chamber around a stone bulkhead.
 */
export const LEVEL_03 = Object.freeze({
  id: 'level-03',
  levelNumber: 3,
  name: 'DOUBLE REFLECTION',
  description: 'Chain two Fresnel prisms around the central wall to energize the upper receiver.',
  completionMessage: 'Double reflection aligned. Entering the storm-breached gallery.',
  tileSize: 40,
  spawn: { col: 3.5, row: 14.0 },
  timer: { mode: 'countup', durationSeconds: 0 },
  objectives: {
    default: 'Chain both prisms to illuminate the Northeast Receiver',
    solved: 'Receiver locked — Ascend via the Southeast Stairwell',
  },
  layout: [
    '################################',
    '#........###..........###......#',
    '#..,,,,..###..........###......#',
    '#........###..........###......#',
    '#........###...................#',
    '#........###...................#',
    '#..O.....###....OO....###......#',
    '#........###..........###......#',
    '#........###..........###......#',
    '#........###..........######DD##',
    '#.....................###......#',
    '#.....................###......#',
    '#..,,,,...............D,D.SSSS.#',
    '#.....................D,D.SSSS.#',
    '#.....................###......#',
    '#.....................###......#',
    '#..O...........,,,,...###......#',
    '################################',
  ],
  decorations: [
    { kind: 'storm_window', col: 14.2, row: 0.12, widthTiles: 1.8, heightTiles: 0.78 },
    { kind: 'blocked_grate', col: 9.0, row: 9.1, widthTiles: 2.0, heightTiles: 0.7 },
    { kind: 'stair_sign', col: 26.2, row: 10.8, widthTiles: 2.4, heightTiles: 0.55 },
  ],
  lights: [
    { col: 2.5, row: 13.5, color: 'gold', radius: 170 },
    { col: 20.5, row: 9.0, color: 'cyan', radius: 195 },
    { col: 27.5, row: 13.0, color: 'gold', radius: 185 },
  ],
  foregroundLintels: [{ col: 22, row: 12, widthTiles: 3, heightPx: 9 }],
  doors: [
    {
      id: 'door-l3-exit-approach',
      col: 23,
      row: 12,
      widthTiles: 1,
      heightTiles: 2,
      orientation: 'vertical',
      isOpen: true,
      label: 'East Reflection Hatch',
    },
  ],
  exits: [
    {
      id: 'exit-l3-stairwell',
      col: 26,
      row: 12,
      widthTiles: 4,
      heightTiles: 2,
      active: false,
      label: 'Upper Deck Stairwell',
    },
  ],
  lightSources: [
    {
      id: 'emitter-l3-lower',
      col: 1.1,
      row: 13.5,
      direction: 0,
      maxLength: 2400,
      width: 6,
      color: 'gold',
      active: true,
      label: 'Lower Hall Emitter',
    },
  ],
  prisms: [
    {
      id: 'prism-l3-a',
      col: 20.5,
      row: 13.5,
      orientation: 180, // Rotate to 270° Up to reach prism-l3-b
      active: true,
      label: 'Lower Corner Prism',
    },
    {
      id: 'prism-l3-b',
      col: 20.5,
      row: 4.5,
      orientation: 90, // Rotate to 0° East into receiver-l3-ne
      active: true,
      label: 'Upper Gallery Prism',
    },
  ],
  receivers: [
    {
      id: 'receiver-l3-ne',
      col: 28.5,
      row: 4.5,
      requiredDirection: 0,
      permanent: false,
      puzzleGroupId: 'l3-circuit',
      label: 'Northeast Gallery Receiver',
    },
  ],
  puzzleGroups: [
    {
      id: 'l3-circuit',
      mode: 'ALL',
      latchSolved: false,
      receiverIds: ['receiver-l3-ne'],
      targetExitIds: ['exit-l3-stairwell'],
      label: 'Double Reflection Array',
    },
  ],
  sentries: [],
  shadow: { enabled: false, delaySeconds: 3.0 },
  seaFog: { enabled: false, bands: [] },
});

/**
 * Level 2 – First Prism
 * Introduces one rotatable prism, one light source, and one beacon receiver.
 */
export const LEVEL_02 = Object.freeze({
  id: 'level-02',
  levelNumber: 2,
  name: 'FIRST PRISM',
  description: 'Rotate the Fresnel prism to redirect the beam into the Southern Receiver.',
  completionMessage: 'First optical relay restored. Ascending to the Reflection Chamber.',
  tileSize: 40,
  spawn: { col: 4.0, row: 12.5 },
  timer: { mode: 'countup', durationSeconds: 0 },
  objectives: {
    default: 'Rotate the center prism to power the Southern Receiver',
    solved: 'Receiver energized — Enter the Upper East Stairwell',
  },
  layout: [
    '################################',
    '#........###........###...SSSS.#',
    '#..,,,,..###..,,,,..###...SSSS.#',
    '#........###........###........#',
    '#........###........###........#',
    '#........###........######DD####',
    '#........###........###........#',
    '#........###........D,D........#',
    '#...................D,D........#',
    '#...................###........#',
    '#..,,,,......,,,,...###........#',
    '#...................###...,,,..#',
    '#........###........###........#',
    '#........###........###........#',
    '#........###........###........#',
    '#..O.....###........###..O...O.#',
    '#........###........###........#',
    '################################',
  ],
  decorations: [
    { kind: 'storm_window', col: 13.0, row: 0.12, widthTiles: 1.8, heightTiles: 0.78 },
    { kind: 'stair_sign', col: 26.3, row: 4.1, widthTiles: 2.4, heightTiles: 0.55 },
  ],
  lights: [
    { col: 3.0, row: 8.5, color: 'gold', radius: 170 },
    { col: 15.5, row: 9.0, color: 'cyan', radius: 180 },
    { col: 27.5, row: 3.5, color: 'gold', radius: 180 },
  ],
  foregroundLintels: [{ col: 20, row: 7, widthTiles: 3, heightPx: 9 }],
  doors: [
    {
      id: 'door-l2-east',
      col: 21,
      row: 7,
      widthTiles: 1,
      heightTiles: 2,
      orientation: 'vertical',
      isOpen: true,
      label: 'Service Chamber Door',
    },
  ],
  exits: [
    {
      id: 'exit-l2-stairwell',
      col: 26,
      row: 1,
      widthTiles: 4,
      heightTiles: 2,
      active: false,
      label: 'Upper Deck Stairwell',
    },
  ],
  lightSources: [
    {
      id: 'emitter-l2-west',
      col: 1.1,
      row: 8.5,
      direction: 0,
      maxLength: 2200,
      width: 6,
      color: 'gold',
      active: true,
      label: 'Deck 02 Emitter',
    },
  ],
  prisms: [
    {
      id: 'prism-l2-main',
      col: 15.5,
      row: 8.5,
      orientation: 0, // Rotate 90° clockwise (to 90° South) to energize receiver-l2-south
      active: true,
      label: 'Primary Relay Prism',
    },
  ],
  receivers: [
    {
      id: 'receiver-l2-south',
      col: 15.5,
      row: 14.5,
      requiredDirection: 90,
      permanent: true,
      puzzleGroupId: 'l2-circuit',
      label: 'Southern Beacon Receiver',
    },
  ],
  puzzleGroups: [
    {
      id: 'l2-circuit',
      mode: 'ALL',
      latchSolved: true,
      receiverIds: ['receiver-l2-south'],
      targetExitIds: ['exit-l2-stairwell'],
      label: 'Deck 02 Optical Relay',
    },
  ],
  sentries: [],
  shadow: { enabled: false, delaySeconds: 3.0 },
  seaFog: { enabled: false, bands: [] },
});

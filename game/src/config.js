// Manta Relay — mission cards and flight tuning.
// Coordinates are metres on a flat chart: x east, z north, alt above the flats.
// Heading 0 is north and grows clockwise, like a compass.

export const TUNING = {
  stallSpeed: 48,          // knots, clean wing
  stallSpeedFlaps: 39,     // knots, flaps down
  maxSpeed: 168,
  worldRadius: 9200,
  runwayHalfWidth: 46,
  runwayHalfLength: 720,
  ringRadius: 118,
  beaconRadius: 300,
  flareRadius: 210,
};

export const THEMES = [
  { name: 'morning', skyTop: '#2e6fb7', skyMid: '#79b7dd', skyLow: '#f6d9a8',
    sun: '#fff3c4', sunX: 0.78, sunY: 0.2, fog: 'rgba(214,232,240,0.55)',
    ridge: '#5d7f96', ridgeFar: '#8fb0c2' },
  { name: 'golden', skyTop: '#31558f', skyMid: '#7fa8c9', skyLow: '#ffb877',
    sun: '#ffe9b0', sunX: 0.18, sunY: 0.34, fog: 'rgba(250,214,178,0.5)',
    ridge: '#5a6d8c', ridgeFar: '#93a3b8' },
  { name: 'stormdusk', skyTop: '#27355e', skyMid: '#5d6f9e', skyLow: '#e88ca0',
    sun: '#ffd9c9', sunX: 0.66, sunY: 0.42, fog: 'rgba(168,170,205,0.55)',
    ridge: '#414e73', ridgeFar: '#6d779c' },
];

// Objective kinds: ring (thread it), beacon (low pass lights it),
// flare (drop a marker flare with SPACE), land (touch down and stop).
export const MISSIONS = [
  {
    name: 'Saltflat Circuit',
    tag: 'Learn the wing',
    briefing: 'Thread 6 sky-gates over the salt pans and the lagoon, ' +
      'then bring the Manta home to strip 36. Gentle air, full cells.',
    theme: 0, fuel: 100, flares: 0, timeLimit: 300,
    wind: { x: 2, z: 0, gust: 0.4 },
    objectives: [
      { type: 'ring', x: 0, z: 1900, alt: 230, label: 'Gate 1 — climb out over the pans' },
      { type: 'ring', x: 950, z: 3100, alt: 330, label: 'Gate 2 — bank east' },
      { type: 'ring', x: 2100, z: 2600, alt: 270, label: 'Gate 3 — over the lagoon shore' },
      { type: 'ring', x: 2350, z: 1100, alt: 390, label: 'Gate 4 — high over the spires' },
      { type: 'ring', x: 1200, z: -350, alt: 300, label: 'Gate 5 — turn for home' },
      { type: 'ring', x: 150, z: -1750, alt: 210, label: 'Gate 6 — line up on final' },
      { type: 'land', x: 0, z: 0, alt: 0, label: 'Land on strip 36 and roll to a stop' },
    ],
    pickups: [
      { type: 'cell', x: 1500, z: 1800, alt: 300 },
      { type: 'kit', x: 600, z: -900, alt: 240 },
    ],
    storms: [],
    drones: [{ x: 1700, z: 2000, alt: 340, r: 420, speed: 0.22 }],
  },
  {
    name: 'Beacon Rescue',
    tag: 'Low, slow, precise',
    briefing: 'Four rescue beacons wait dark on the shore. Light each with a ' +
      'low pass, mark the raft with a flare, mind the crosswind, land home.',
    theme: 1, fuel: 88, flares: 4, timeLimit: 360,
    wind: { x: -7, z: 2, gust: 1.6 },
    objectives: [
      { type: 'beacon', x: -1250, z: 2350, alt: 90, label: 'Beacon A — low pass under 260 m' },
      { type: 'ring', x: -300, z: 3500, alt: 300, label: 'Gate — climb over the channel' },
      { type: 'beacon', x: 1450, z: 3300, alt: 90, label: 'Beacon B — lagoon point' },
      { type: 'flare', x: 2300, z: 1750, alt: 0, label: 'Mark the raft — SPACE drops a flare' },
      { type: 'beacon', x: 1750, z: 150, alt: 90, label: 'Beacon C — spire shore' },
      { type: 'beacon', x: -1550, z: -650, alt: 90, label: 'Beacon D — salt village' },
      { type: 'ring', x: -250, z: -1900, alt: 220, label: 'Gate — final approach' },
      { type: 'land', x: 0, z: 0, alt: 0, label: 'Land on strip 36 and roll to a stop' },
    ],
    pickups: [
      { type: 'cell', x: 500, z: 2700, alt: 320 },
      { type: 'kit', x: -900, z: 600, alt: 260 },
      { type: 'cell', x: 900, z: -1200, alt: 280 },
    ],
    storms: [{ x: 700, z: 3900, alt: 420, r: 620 }],
    drones: [
      { x: -700, z: 2900, alt: 300, r: 500, speed: 0.3 },
      { x: 1900, z: 900, alt: 320, r: 460, speed: -0.26 },
    ],
  },
  {
    name: 'Stormglass Run',
    tag: 'Short cells, hard air',
    briefing: 'Eight tight gates through storm cells at dusk on half charge. ' +
      'Sun-cells top you up; the cells will shake the wing apart if you linger.',
    theme: 2, fuel: 52, flares: 2, timeLimit: 330,
    wind: { x: 5, z: -4, gust: 4.2 },
    objectives: [
      { type: 'ring', x: 350, z: 1800, alt: 260, label: 'Gate 1 — into the murk' },
      { type: 'ring', x: 1450, z: 2700, alt: 430, label: 'Gate 2 — high and tight' },
      { type: 'ring', x: 2650, z: 2150, alt: 300, label: 'Gate 3 — skirt the cell' },
      { type: 'ring', x: 2900, z: 750, alt: 480, label: 'Gate 4 — over the spires' },
      { type: 'ring', x: 1900, z: -450, alt: 280, label: 'Gate 5 — dive for the shore' },
      { type: 'ring', x: 650, z: -1250, alt: 380, label: 'Gate 6 — climb through rain' },
      { type: 'ring', x: -950, z: -1650, alt: 260, label: 'Gate 7 — west pan turn' },
      { type: 'ring', x: -350, z: -2600, alt: 200, label: 'Gate 8 — last light' },
      { type: 'land', x: 0, z: 0, alt: 0, label: 'Land on strip 36 and roll to a stop' },
    ],
    pickups: [
      { type: 'cell', x: 2000, z: 1500, alt: 380 },
      { type: 'cell', x: 1100, z: -800, alt: 320 },
      { type: 'kit', x: -500, z: -2100, alt: 240 },
    ],
    storms: [
      { x: 2050, z: 2450, alt: 430, r: 700 },
      { x: 2400, z: 250, alt: 400, r: 760 },
      { x: 100, z: -1750, alt: 380, r: 680 },
    ],
    drones: [
      { x: 900, z: 2200, alt: 380, r: 540, speed: 0.38 },
      { x: 2300, z: 1300, alt: 420, r: 520, speed: -0.34 },
      { x: 200, z: -700, alt: 340, r: 480, speed: 0.3 },
    ],
  },
];

export const CONTROLS = [
  ['W / S', 'throttle'],
  ['A D or ← →', 'bank'],
  ['↑ / ↓', 'climb / descend'],
  ['SPACE', 'drop flare'],
  ['F · G · B', 'flaps · gear · brake'],
  ['C', 'chase / cockpit'],
  ['P · M · R', 'pause · mute · restart'],
  ['drag / wheel', 'steer / throttle'],
];

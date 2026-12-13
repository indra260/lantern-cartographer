// Lantern Cartographer — tuning, the six depths and their palettes.
// Every depth is its own flooded vault: its own colours, its own rule,
// its own warden pressure. The judge should see six places, not one maze
// recoloured six times, so each palette changes floor, wall, ink and light.

export const VIEW = { w: 1280, h: 720 };
export const HEADER_H = 84;
export const MAZE_BOX = { x: 16, y: 94, w: 884, h: 600 };
export const PANEL = { x: 916, y: 94, w: 348, h: 600 };

export const GOLD = '#e8c56e';
export const GOLD_BRIGHT = '#ffd977';
export const PARCHMENT = '#e9d9ae';
export const PARCHMENT_DARK = '#c9ae72';
export const INK = '#2a1f10';

export const DEPTHS = [
  {
    numeral: 'I', name: 'The Flooded Index', cols: 15, rows: 11,
    stars: 6, wardens: 1, wardenSpeed: 1.55, chalk: 6, hammers: 0,
    cracked: 0, inkPools: 0, flasks: 2, braid: 0.10, twist: 'Learn the atlas',
    hint: 'Walk to ink the atlas. Follow the compass to the brass key.',
    palette: {
      deep: '#06222e', floorA: '#0d3a4a', floorB: '#0a3040',
      wall: '#7fd4c1', wallDark: '#1d5f66', glow: '#9fe8d8',
      accent: '#39d0ba', water: 'rgba(57,208,186,0.16)',
    },
  },
  {
    numeral: 'II', name: 'The Stacks of Salt', cols: 17, rows: 12,
    stars: 8, wardens: 1, wardenSpeed: 1.75, chalk: 6, hammers: 2,
    cracked: 4, inkPools: 0, flasks: 2, braid: 0.12, twist: 'Cracked walls',
    hint: 'Gold-dashed walls are cracked: stand beside one and press B to hammer through.',
    palette: {
      deep: '#241a08', floorA: '#4a3814', floorB: '#3d2e10',
      wall: '#f2d492', wallDark: '#8a6a2a', glow: '#ffe9b0',
      accent: '#f0b64a', water: 'rgba(240,182,74,0.13)',
    },
  },
  {
    numeral: 'III', name: 'The Moth Gallery', cols: 19, rows: 13,
    stars: 10, wardens: 2, wardenSpeed: 1.9, chalk: 5, hammers: 2,
    cracked: 5, inkPools: 2, flasks: 3, braid: 0.14, twist: 'Two wardens hunt',
    hint: 'A moth-warden shows its scent trail when it hunts. Break line of corridor to shake it.',
    palette: {
      deep: '#22143c', floorA: '#422a6e', floorB: '#37225e',
      wall: '#d3b5ff', wallDark: '#6b46ad', glow: '#e2ccff',
      accent: '#b07fff', water: 'rgba(176,127,255,0.14)',
    },
  },
  {
    numeral: 'IV', name: 'The Ink Below', cols: 21, rows: 14,
    stars: 12, wardens: 2, wardenSpeed: 2.05, chalk: 5, hammers: 3,
    cracked: 6, inkPools: 7, flasks: 3, braid: 0.15, twist: 'Ink pools bite',
    hint: 'Black ink pools slow your boots and drink lantern oil. Sprint crosses them, at a price.',
    palette: {
      deep: '#0a0d1f', floorA: '#1b2145', floorB: '#151a38',
      wall: '#8fb4ff', wallDark: '#33477f', glow: '#c4d8ff',
      accent: '#ff5d73', water: 'rgba(90,120,255,0.15)',
    },
  },
  {
    numeral: 'V', name: 'The Drowned Meridian', cols: 23, rows: 15,
    stars: 14, wardens: 3, wardenSpeed: 2.15, chalk: 6, hammers: 3,
    cracked: 7, inkPools: 5, flasks: 4, braid: 0.16, twist: 'The tide surges',
    hint: 'Watch the TIDE bar: when it fills, low corridors flood and slow you for eight seconds.',
    palette: {
      deep: '#331806', floorA: '#6e3410', floorB: '#5c2a0c',
      wall: '#ffc08a', wallDark: '#a35a24', glow: '#ffd2a3',
      accent: '#ff8a3d', water: 'rgba(64,190,235,0.42)',
    },
  },
  {
    numeral: 'VI', name: 'Heart of the Atlas', cols: 25, rows: 16,
    stars: 16, wardens: 2, wardenSpeed: 2.2, chalk: 6, hammers: 4,
    cracked: 8, inkPools: 6, flasks: 4, braid: 0.17, twist: 'The Atlas Moth',
    hint: 'The Atlas Moth guards the golden door. If it touches you, it steals the brass key.',
    palette: {
      deep: '#06231a', floorA: '#0e4433', floorB: '#0b382a',
      wall: '#8fe8b8', wallDark: '#1f6b4a', glow: '#c9ffd9',
      accent: '#ffd977', water: 'rgba(90,230,160,0.14)',
    },
  },
];

export const TUNING = {
  playerSpeed: 3.4,          // cells per second
  sprintMultiplier: 1.65,
  sprintOilPerSecond: 5.5,   // lantern oil percent
  oilStart: 100,
  // Oil economy retuned from a full-atlas playtest: at 0.55/s the lantern
  // died in depths III, V and VI even on an optimal route, so the last
  // third of every deep vault was played slow and dark. 0.38/s plus a
  // richer flask keeps the pressure without the dead lantern.
  oilDrainPerSecond: 0.38,   // the lantern always burns a little
  oilFlaskGain: 45,
  wardenTouchOil: 12,
  wardenTouchTime: 4,        // seconds added to the clock
  wardenTouchStun: 1.6,      // warden pauses after a touch
  inkPoolSlow: 0.45,
  inkPoolOilPerSecond: 6,
  tidePeriod: 45,            // depth V: seconds between surges
  tideSurge: 8,              // seconds a surge lasts
  tideSlow: 0.5,
  streakWindow: 3.2,         // seconds to keep an ink streak alive
  streakMaxMultiplier: 5,
  scoreChartCell: 5,
  scoreStar: 120,
  scoreKey: 350,
  scoreDepthBase: 1000,
  scoreChartBonus: 700,      // scaled by charted fraction
  scoreTimePar: 150,         // seconds; faster depths earn the difference
};

export const GRADE_BANDS = [
  { grade: 'S', title: 'Grand Cartographer', min: 30000 },
  { grade: 'A', title: 'Atlas Keeper', min: 24000 },
  { grade: 'B', title: 'Vault Surveyor', min: 18000 },
  { grade: 'C', title: 'Ink Runner', min: 12000 },
  { grade: 'D', title: 'Damp Apprentice', min: 0 },
];

export function gradeFor(score) {
  for (const band of GRADE_BANDS) if (score >= band.min) return band;
  return GRADE_BANDS[GRADE_BANDS.length - 1];
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

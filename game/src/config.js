// Lantern Cartographer — The Sunken Atlas.
// A cartographer with a brass lantern charts six flooded vaults of a sunken
// atlas library. Every corridor walked is inked onto the parchment atlas at
// the right of the screen; the golden exit door is always worth finding, but
// the brass key, the moth-wardens and the ink pools decide the route.
//
// This file holds only data: the palette, the six depths, scoring weights and
// small formatting helpers shared by the renderer and the HUD.

export const VIEW = { width: 1280, height: 720 };

// The maze viewport (left) and the parchment atlas panel (right). The top
// strip is the run HUD: time, steps, stars and depth, readable at a glance.
export const LAYOUT = {
  hud: { x: 0, y: 0, w: 1280, h: 76 },
  maze: { x: 22, y: 92, w: 884, h: 606 },
  panel: { x: 922, y: 92, w: 336, h: 606 },
};

export const PALETTE = {
  ink: "#0a1620",
  deepWater: "#0d2436",
  water: "#14344c",
  waterLight: "#1d4a66",
  stone: "#2c4a5e",
  stoneDark: "#1a3247",
  stoneEdge: "#4d7d99",
  parchment: "#e8d5a8",
  parchmentDark: "#c9ab72",
  parchmentInk: "#4a3418",
  brass: "#e0a83c",
  gold: "#ffd75e",
  lantern: "#ffb84d",
  teal: "#3fd6c0",
  star: "#ffe27a",
  danger: "#ff6a5e",
  moth: "#c9a7ff",
  text: "#f4ead2",
  muted: "#9db8c6",
};

// Six depths. Each one grows for a reason: a bigger vault, then a locked
// door, then wardens, then ink pools, then cracked walls worth hammering,
// then everything at once with a thin oil supply.
export const LEVELS = [
  {
    name: "Depth I — The Flooded Index",
    short: "Flooded Index",
    cols: 15, rows: 11, loops: 4,
    stars: 6, oils: 2, chalks: 2, hammers: 0,
    lockedDoor: false, wardens: 0, traps: 0, cracked: 0,
    oilStart: 100, parSeconds: 75,
    lesson: "Walk to ink the atlas. Follow the compass to the golden door.",
  },
  {
    name: "Depth II — Stacks of Salt",
    short: "Stacks of Salt",
    cols: 19, rows: 13, loops: 6,
    stars: 8, oils: 2, chalks: 2, hammers: 1,
    lockedDoor: true, wardens: 0, traps: 2, cracked: 2,
    oilStart: 100, parSeconds: 105,
    lesson: "A brass key opens the golden lock. Cracked walls break with B.",
  },
  {
    name: "Depth III — The Moth Gallery",
    short: "Moth Gallery",
    cols: 21, rows: 15, loops: 7,
    stars: 10, oils: 3, chalks: 3, hammers: 1,
    lockedDoor: true, wardens: 1, traps: 3, cracked: 3,
    oilStart: 95, parSeconds: 130,
    lesson: "A moth-warden patrols. Its touch spills oil and costs time.",
  },
  {
    name: "Depth IV — Ink Below",
    short: "Ink Below",
    cols: 25, rows: 17, loops: 9,
    stars: 12, oils: 3, chalks: 3, hammers: 2,
    lockedDoor: true, wardens: 2, traps: 6, cracked: 4,
    oilStart: 92, parSeconds: 160,
    lesson: "Ink pools slow your boots and drink lantern oil. Route around.",
  },
  {
    name: "Depth V — The Drowned Meridian",
    short: "Drowned Meridian",
    cols: 27, rows: 19, loops: 11,
    stars: 14, oils: 4, chalks: 4, hammers: 2,
    lockedDoor: true, wardens: 2, traps: 7, cracked: 6,
    oilStart: 90, parSeconds: 190,
    lesson: "Hammer a cracked shortcut, or chalk the long way and save oil.",
  },
  {
    name: "Depth VI — Heart of the Atlas",
    short: "Heart of the Atlas",
    cols: 31, rows: 21, loops: 13,
    stars: 16, oils: 4, chalks: 5, hammers: 3,
    lockedDoor: true, wardens: 3, traps: 9, cracked: 7,
    oilStart: 88, parSeconds: 230,
    lesson: "Three wardens, one key, one golden door. Chart it all.",
  },
];

export const SCORE = {
  star: 150,
  exploredCell: 4,
  depthClear: 500,
  parSecondBonus: 6,
  stepCost: 1,
  wardenHit: -120,
};

export const PLAYER = {
  radius: 0.30,
  walkSpeed: 4.6,      // cells per second
  sprintSpeed: 6.6,
  lanternRadius: 3.6,  // cells of bright light
  dimRadius: 2.1,      // when the oil is gone
  oilDrain: 0.55,      // per second while walking
  sprintDrain: 2.4,
  trapDrain: 7.0,
};

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
}

export function gradeFor(score, maxScore) {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.62) return { letter: "S", word: "Master Cartographer" };
  if (ratio >= 0.5) return { letter: "A", word: "Atlas Keeper" };
  if (ratio >= 0.38) return { letter: "B", word: "Chart Runner" };
  if (ratio >= 0.26) return { letter: "C", word: "Lantern Bearer" };
  return { letter: "D", word: "Still Dripping" };
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

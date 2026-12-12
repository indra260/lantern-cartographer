// Lantern Cartographer — The Sunken Atlas: boot, state and the one loop.
//
// You are a cartographer with a brass lantern in six flooded vaults. Walk
// (WASD/arrows) or click a corridor to pathfind there; every corridor you
// tread is inked onto the parchment atlas. Find the brass key, open the
// golden lock, dodge moth-wardens and ink pools, hammer cracked shortcuts,
// chalk your route, mind the lantern oil — and reach the glowing EXIT door
// on a timed, counted run. Depth by depth the vaults grow and the tools
// matter more; the final atlas is graded S to D.
//
// ?seed=N fixes the vaults. ?shot=cover|title|depth|win stages a real
// played-forward scene for screenshots and sets window.__shotReady.

import { LEVELS, PLAYER, SCORE, clamp } from "./config.js";
import { createRandom, hashSeed } from "./random.js";
import { generateMaze } from "./maze-gen.js";
import { bfsPath, cellIndex } from "./pathfind.js";
import { atLockedDoor, createPlayer, facedCrackedWall, movePlayer } from "./player.js";
import { createWardens, updateWardens } from "./wardens.js";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { drawWorld, mazeGeometry } from "./render.js";
import {
  drawDepthClearScreen, drawMessageBanner, drawPauseScreen,
  drawSidePanel, drawTitleScreen, drawTopHud, drawWinScreen,
} from "./hud.js";
import { stageShot } from "./shots.js";

const BEST_KEY = "lantern-cartographer-best";
const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
const seedParam = Number.parseInt(params.get("seed") ?? "", 10);
const baseSeed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? "0", 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode */ }
}

// The most score a perfect atlas could hold, for the final grade.
const MAX_SCORE = LEVELS.reduce((sum, level) => sum
  + SCORE.depthClear + level.stars * SCORE.star
  + level.parSeconds * SCORE.parSecondBonus
  + level.cols * level.rows * SCORE.exploredCell, 0);

const state = {
  screen: "title",
  levelIndex: 0,
  maze: null,
  player: null,
  wardens: [],
  explored: new Set(),
  markers: new Set(),
  brokenWalls: new Set(),
  particles: [],
  floaters: [],
  buttons: [],
  time: 0,
  steps: 0,
  starsGot: 0,
  starsTotal: 0,
  keys: 0,
  keyTaken: false,
  chalk: 2,
  hammer: 0,
  oil: 100,
  score: 0,
  scoreAtDepthStart: 0,
  penalty: 0,
  message: "",
  banner: "",
  bannerClock: 0,
  shake: 0,
  waypointPath: null,
  lastMarker: null,
  depthStats: [],
  totalTime: 0,
  totalSteps: 0,
  totalStarsGot: 0,
  totalStars: 0,
  bestScore: readBest(),
  maxScore: MAX_SCORE,
  rng: createRandom(baseSeed),
  splashClock: 0,
  lockedClock: 0,
};

function announce(text) {
  statusLine.textContent = text;
}

function setBanner(text) {
  state.banner = text;
  state.bannerClock = 3.2;
}

function burst(x, y, color, count = 14, speed = 2.2) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random() * 0.6) * speed;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.7,
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.95,
      color,
      size: 2 + Math.random() * 3.2,
    });
  }
}

function floater(x, y, text, color = "#ffd75e") {
  state.floaters.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
}

function revealAround(cellX, cellY) {
  const radius = PLAYER.lanternRadius;
  const maze = state.maze;
  for (let y = Math.max(0, cellY - 4); y <= Math.min(maze.rows - 1, cellY + 4); y += 1) {
    for (let x = Math.max(0, cellX - 4); x <= Math.min(maze.cols - 1, cellX + 4); x += 1) {
      if (Math.hypot(x - cellX, y - cellY) <= radius) {
        state.explored.add(cellIndex(maze, x, y));
      }
    }
  }
}

function refreshScore() {
  state.score = state.scoreAtDepthStart
    + state.starsGot * SCORE.star
    + state.explored.size * SCORE.exploredCell
    - state.steps * SCORE.stepCost
    - state.penalty;
}

function startLevel(index) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.rng = createRandom(baseSeed + hashSeed(level.name) + index * 7919);
  state.maze = generateMaze(level, state.rng);
  state.player = createPlayer(state.maze);
  state.wardens = createWardens(state.maze, state.rng);
  state.explored = new Set();
  state.markers = new Set();
  state.brokenWalls = new Set();
  state.particles = [];
  state.floaters = [];
  state.time = 0;
  state.steps = 0;
  state.starsGot = 0;
  state.starsTotal = state.maze.stars.size;
  state.keys = 0;
  state.keyTaken = false;
  state.chalk = 2;
  state.hammer = index >= 1 ? 1 : 0;
  state.oil = level.oilStart;
  state.penalty = 0;
  state.waypointPath = null;
  state.lastMarker = null;
  state.message = level.lesson;
  state.scoreAtDepthStart = state.score;
  revealAround(state.maze.start.x, state.maze.start.y);
  refreshScore();
  setBanner(level.name);
  announce(level.name + ". " + level.lesson);
}

function resetRunTotals() {
  state.score = 0;
  state.scoreAtDepthStart = 0;
  state.depthStats = [];
  state.totalTime = 0;
  state.totalSteps = 0;
  state.totalStarsGot = 0;
  state.totalStars = 0;
}

function startRun() {
  resetRunTotals();
  startLevel(0);
  state.screen = "play";
  audio.unlock();
  audio.click();
}

// Entering a cell: count the step, ink the atlas, collect what lies there.
function enterCell(cellX, cellY, options = {}) {
  const maze = state.maze;
  const idx = cellIndex(maze, cellX, cellY);
  if (!options.isStart) state.steps += 1;
  revealAround(cellX, cellY);
  const px = cellX + 0.5;
  const py = cellY + 0.5;
  if (maze.stars.has(idx)) {
    maze.stars.delete(idx);
    state.starsGot += 1;
    burst(px, py, "#ffe27a", 16);
    floater(px, py - 0.4, "+" + SCORE.star + " ★");
    if (!options.fromShot) audio.star();
    state.message = "Ink-star charted (" + state.starsGot + "/" + state.starsTotal + "). Dead ends hide the best stars.";
  }
  if (maze.oils.has(idx)) {
    maze.oils.delete(idx);
    state.oil = clamp(state.oil + 38, 0, 100);
    burst(px, py, "#ffb84d", 12);
    floater(px, py - 0.4, "OIL +38", "#ffb84d");
    if (!options.fromShot) audio.oil();
  }
  if (maze.chalks.has(idx)) {
    maze.chalks.delete(idx);
    state.chalk += 2;
    floater(px, py - 0.4, "CHALK +2", "#bff3e8");
    if (!options.fromShot) audio.chalk();
  }
  if (maze.hammers.has(idx)) {
    maze.hammers.delete(idx);
    state.hammer += 1;
    floater(px, py - 0.4, "HAMMER +1", "#d8e6ee");
    if (!options.fromShot) audio.hammer();
  }
  if (maze.keyCell && !state.keyTaken && cellX === maze.keyCell.x && cellY === maze.keyCell.y) {
    state.keyTaken = true;
    state.keys += 1;
    burst(px, py, "#ffd75e", 22, 2.8);
    floater(px, py - 0.5, "BRASS KEY!", "#ffd75e");
    setBanner("Brass key held — open the golden lock");
    state.message = "You hold the brass key. The compass points to the golden door; the lock is on the way.";
    if (!options.fromShot) audio.key();
  }
  refreshScore();
}

function finishDepth(options = {}) {
  const level = LEVELS[state.levelIndex];
  const parBonus = Math.max(0, Math.round((level.parSeconds - state.time) * SCORE.parSecondBonus));
  refreshScore();
  state.score += SCORE.depthClear + parBonus;
  const depthScore = Math.round(state.score - state.scoreAtDepthStart);
  state.depthStats.push({
    name: level.name,
    short: level.short,
    time: state.time,
    par: level.parSeconds,
    steps: state.steps,
    solutionLength: state.maze.solutionLength,
    starsGot: state.starsGot,
    starsTotal: state.starsTotal,
    chartedPct: Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100),
    score: depthScore,
  });
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  state.totalStarsGot += state.starsGot;
  state.totalStars += state.starsTotal;
  state.scoreAtDepthStart = state.score;
  if (!options.fromShot) {
    burst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, "#ffd75e", 42, 3.4);
  }
  if (state.levelIndex >= LEVELS.length - 1) {
    state.screen = "win";
    if (Math.round(state.score) > state.bestScore) {
      state.bestScore = Math.round(state.score);
      saveBest(state.bestScore);
    }
    if (!options.fromShot) audio.win();
    announce("The atlas is complete. Final score " + Math.round(state.score));
  } else {
    state.screen = "clear";
    if (!options.fromShot) audio.clear();
    announce(level.name + " charted in " + Math.round(state.time) + " seconds.");
  }
}

function dropChalkMarker() {
  const idx = cellIndex(state.maze, state.player.cellX, state.player.cellY);
  if (state.markers.has(idx)) {
    state.message = "Already chalked. A warden hit returns you to your last chalk mark.";
    return;
  }
  if (state.chalk <= 0) {
    state.message = "No chalk left — find a chalk stick in the vault.";
    audio.locked();
    return;
  }
  state.chalk -= 1;
  state.markers.add(idx);
  state.lastMarker = { x: state.player.cellX, y: state.player.cellY };
  floater(state.player.x, state.player.y - 0.5, "✕ CHALKED", "#ffffff");
  state.message = "Chalked. If a moth-warden touches you, you return to this mark.";
  audio.marker();
}

function swingHammer() {
  const target = facedCrackedWall(state);
  if (!target) {
    state.message = "No cracked wall within reach. Gold-dashed cracks can be hammered open.";
    return;
  }
  if (state.hammer <= 0) {
    state.message = "A cracked wall! But no hammer charges left — find a hammer in the vault.";
    audio.locked();
    return;
  }
  state.hammer -= 1;
  state.brokenWalls.add(target.edge);
  state.shake = Math.max(state.shake, 0.55);
  burst(target.midX, target.midY, "#b9c9d4", 26, 3);
  floater(target.midX, target.midY - 0.4, "SHORTCUT!", "#bff3e8");
  setBanner("Cracked wall hammered open — new route!");
  state.message = "The hammer opens a shortcut the atlas never promised. Wardens can use it too.";
  audio.hammer();
  state.waypointPath = null;
}

function wardenHit() {
  const player = state.player;
  player.invulnerable = 2.5;
  state.oil = clamp(state.oil - 18, 0, 100);
  state.penalty += -SCORE.wardenHit;
  state.time += 5;
  state.shake = 1;
  state.waypointPath = null;
  burst(player.x, player.y, "#c9a7ff", 24, 3);
  floater(player.x, player.y - 0.6, "WARDEN! OIL −18 · +5s", "#ff9a8e");
  const refuge = state.lastMarker ?? state.maze.start;
  player.x = refuge.x + 0.5;
  player.y = refuge.y + 0.5;
  player.cellX = refuge.x;
  player.cellY = refuge.y;
  revealAround(refuge.x, refuge.y);
  setBanner(state.lastMarker ? "Knocked back to your chalk mark" : "Knocked back to the entrance");
  state.message = "The moth-warden spills your oil. Chalk marks (X) are refuges; sprint (Shift) breaks a hunt.";
  audio.hit();
  refreshScore();
}

function updatePlay(dt) {
  const player = state.player;
  state.time += dt;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.bumpClock = Math.max(0, player.bumpClock - dt);
  state.splashClock = Math.max(0, state.splashClock - dt);
  state.lockedClock = Math.max(0, state.lockedClock - dt);

  // Movement: held keys win over a click waypoint.
  let vector = input.moveVector();
  if (vector) state.waypointPath = null;
  if (!vector && state.waypointPath && state.waypointPath.length > 0) {
    const cell = state.waypointPath[0];
    const dx = cell.x + 0.5 - player.x;
    const dy = cell.y + 0.5 - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.09) {
      state.waypointPath.shift();
      if (state.waypointPath.length === 0) state.waypointPath = null;
    } else {
      vector = { dx: dx / distance, dy: dy / distance };
    }
  }

  const inInk = state.maze.traps.has(cellIndex(state.maze, player.cellX, player.cellY));
  player.moving = Boolean(vector);
  player.sprinting = Boolean(vector) && input.sprinting && state.oil > 0;
  if (vector) {
    let speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (inInk) speed *= 0.45;
    if (state.oil <= 0) speed *= 0.82;
    if (vector.dx !== 0) player.facing = vector.dx > 0 ? 1 : -1;
    player.walkPhase += dt * (player.sprinting ? 13 : 9.5);
    const bumped = movePlayer(state, vector.dx * speed, vector.dy * speed, dt);
    if (bumped && player.bumpClock <= 0) {
      player.bumpClock = 0.28;
      audio.bump();
    }
    player.stepClock -= dt * (player.sprinting ? 1.5 : 1);
    if (player.stepClock <= 0) {
      player.stepClock = 0.34;
      if (inInk) audio.splash(); else audio.step(player.sprinting);
    }
    state.oil = clamp(state.oil
      - dt * (player.sprinting ? PLAYER.sprintDrain : PLAYER.oilDrain)
      - (inInk ? dt * PLAYER.trapDrain : 0), 0, 100);
    if (inInk && state.splashClock <= 0) {
      state.splashClock = 0.5;
      burst(player.x, player.y + 0.3, "#6a5acd", 6, 1.2);
      state.message = "Ink pool! Boots drag and the lantern drinks oil. Route around the dark pools.";
    }
  } else {
    state.oil = clamp(state.oil - dt * PLAYER.oilDrain * 0.35, 0, 100);
  }
  if (state.oil <= 0 && state.message.indexOf("oil is gone") === -1) {
    state.message = "The lantern oil is gone — light shrinks and steps slow. Find an oil flask.";
  }

  // Cell entry: steps, atlas, pickups.
  const cellX = clamp(Math.floor(player.x), 0, state.maze.cols - 1);
  const cellY = clamp(Math.floor(player.y), 0, state.maze.rows - 1);
  if (cellX !== player.cellX || cellY !== player.cellY) {
    player.cellX = cellX;
    player.cellY = cellY;
    enterCell(cellX, cellY);
  }

  // The golden lock.
  if (atLockedDoor(state)) {
    if (state.keys > 0) {
      state.keys -= 1;
      state.maze.doorOpen = true;
      state.shake = Math.max(state.shake, 0.4);
      setBanner("The golden lock opens!");
      state.message = "Through the golden door. The EXIT beacon is close now — stars or speed?";
      audio.door();
      state.waypointPath = null;
    } else if (state.lockedClock <= 0) {
      state.lockedClock = 1.6;
      setBanner("Locked — find the brass key");
      state.message = "The golden lock needs the brass key. It glints somewhere behind you; the atlas shows where you have not been.";
      audio.locked();
    }
  }

  const events = [];
  updateWardens(state, dt, state.rng, events);
  for (const event of events) {
    if (event.type === "wardenAlert") {
      audio.wardenNear();
      state.message = "A moth-warden has your lantern-light. Break line of sight or sprint.";
    }
    if (event.type === "wardenHit") wardenHit();
  }

  // The way out.
  if (player.cellX === state.maze.exit.x && player.cellY === state.maze.exit.y) {
    finishDepth();
  }
  refreshScore();
}

function updateEffects(dt) {
  state.bannerClock = Math.max(0, state.bannerClock - dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 3.2 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= dt * 0.55;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function handleAction(action) {
  audio.unlock();
  if (action === "mute") {
    const muted = audio.toggleMute();
    state.message = muted ? "Sound off." : "Sound on.";
    return;
  }
  if (state.screen === "title" && (action === "confirm")) { startRun(); return; }
  if (state.screen === "win" && action === "confirm") { startRun(); return; }
  if (state.screen === "clear" && action === "confirm") {
    startLevel(state.levelIndex + 1);
    state.screen = "play";
    audio.click();
    return;
  }
  if (action === "pause") {
    if (state.screen === "play") state.screen = "pause";
    else if (state.screen === "pause") state.screen = "play";
    audio.click();
    return;
  }
  if (action === "restart" && (state.screen === "play" || state.screen === "pause")) {
    state.score = state.scoreAtDepthStart;
    startLevel(state.levelIndex);
    state.screen = "play";
    audio.click();
    return;
  }
  if (state.screen !== "play") return;
  if (action === "chalk") dropChalkMarker();
  if (action === "hammer") swingHammer();
}

function handleClick(x, y) {
  audio.unlock();
  for (const button of state.buttons) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      if (button.action === "start" || button.action === "again") startRun();
      else if (button.action === "resume") { state.screen = "play"; audio.click(); }
      else if (button.action === "restart") handleAction("restart");
      else if (button.action === "next") {
        startLevel(state.levelIndex + 1);
        state.screen = "play";
        audio.click();
      }
      return;
    }
  }
  if (state.screen !== "play") return;
  const geo = mazeGeometry(state.maze);
  const cellX = Math.floor((x - geo.originX) / geo.tile);
  const cellY = Math.floor((y - geo.originY) / geo.tile);
  if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
  const path = bfsPath(state.maze, state.player.cellX, state.player.cellY, cellX, cellY, {
    hasKey: state.keys > 0,
    broken: state.brokenWalls,
  });
  if (path.length > 1) {
    state.waypointPath = path.slice(1);
    state.message = "Walking the charted route (" + (path.length - 1) + " cells). Any movement key takes back control.";
    audio.click();
  } else if (path.length === 0) {
    state.message = state.maze.doorEdge && !state.maze.doorOpen && state.keys === 0
      ? "No route there — the golden lock blocks the way. Find the brass key first."
      : "No corridor leads there from here. A cracked wall might, with a hammer.";
    audio.locked();
  }
}

const input = createInput(canvas, handleAction, handleClick);

function draw(time) {
  state.buttons = [];
  ctx.fillStyle = "#071018";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, state, time);
  drawTopHud(ctx, state);
  drawSidePanel(ctx, state, time);
  if (state.screen === "play" || state.screen === "pause") drawMessageBanner(ctx, state);
  if (state.screen === "title") drawTitleScreen(ctx, state, time);
  if (state.screen === "pause") drawPauseScreen(ctx, state);
  if (state.screen === "clear") drawDepthClearScreen(ctx, state);
  if (state.screen === "win") drawWinScreen(ctx, state);
}

const helpers = { startLevel, enterCell, finishDepth, resetRunTotals, refreshScore };

if (shotName) {
  resetRunTotals();
  stageShot(state, shotName, helpers);
  let painted = 0;
  const paint = () => {
    draw(12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  startLevel(0);
  state.screen = "title";
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (state.screen === "play") updatePlay(dt);
    updateEffects(dt);
    audio.updateMusic(dt, state.screen === "play");
    draw(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

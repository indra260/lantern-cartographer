// Lantern Cartographer — The Sunken Atlas.
// Six flooded vaults, one brass lantern, a parchment atlas that inks in as
// you walk. Find the brass key in each depth, slip past the moth-wardens
// whose scent trails show their hunt, and reach the golden EXIT door.
// Every run is timed and counted: time, steps, ink-stars, charted percent,
// ink streak and score, graded S to D over the whole atlas.
//
// This module owns the state machine and the fixed-step simulation; the
// maze, wardens, player, rendering, screens, audio and juice each live in
// their own file with one job.

import { VIEW, DEPTHS, TUNING, formatTime } from './config.js';
import { generateDepth } from './maze-gen.js';
import { findPath, cellIndex, neighbours } from './pathfind.js';
import { makeRng } from './random.js';
import { spawnPlayer, updatePlayer, setRoute, dropChalk, hammerCrackedWall, streakMultiplier } from './player.js';
import { spawnWardens, updateWardens, nearestWardenDistance } from './wardens.js';
import { LanternAudio } from './audio.js';
import { Juice } from './particles.js';
import { Input, pointInRect } from './input.js';
import {
  mazeGeometry, cellCentre, drawBackdrop, drawHeader, drawBanner,
  drawPanel, drawHintLine, drawMazeScene,
} from './render.js';
import { drawTitle, drawDepthClear, drawVictory, drawPause } from './screens.js';
import { applyShotStaging } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.focus();

const state = {
  screen: 'title',
  paused: false,
  seed: 'sunken-atlas',
  depthIndex: 0,
  depth: DEPTHS[0],
  level: null,
  player: null,
  wardens: [],
  charted: new Set(),
  visited: new Set(),
  chalkMarks: new Set(),
  score: 0,
  depthScore: 0,
  depthTime: 0,
  time: 0,
  screenTimer: 0,
  banner: '',
  bannerTimer: 0,
  bannerTotal: 0,
  hint: '',
  goalCells: 0,
  tideTimer: TUNING.tidePeriod,
  tideSurge: 0,
  depthRecords: [],
  bestScore: 0,
  rng: makeRng('sunken-atlas'),
  juice: new Juice(),
  audio: new LanternAudio(),
  shotMode: false,
  lockedBannerAt: -10,
  titleButton: null,
  clearButton: null,
  victoryButton: null,
};

try {
  state.bestScore = Number(localStorage.getItem('lantern-cartographer-best') || 0) || 0;
} catch { state.bestScore = 0; }

function showBanner(text, seconds = 2.6) {
  state.banner = text;
  state.bannerTimer = seconds;
  state.bannerTotal = seconds;
}

function chartAround(x, y) {
  // The lantern inks the cell you stand in and glimpses its open neighbours
  // on the atlas, so the parchment always runs a little ahead of your boots.
  const { level } = state;
  const before = state.charted.size;
  state.charted.add(cellIndex(level.maze, x, y));
  for (const n of neighbours(level.maze, x, y)) {
    state.charted.add(cellIndex(level.maze, n.x, n.y));
  }
  return state.charted.size - before;
}

export function loadDepth(index) {
  state.depthIndex = index;
  state.depth = DEPTHS[index];
  state.level = generateDepth(state.depth, state.seed);
  state.player = spawnPlayer(state.level, state.depth);
  state.wardens = spawnWardens(state.level, index);
  state.charted = new Set();
  state.visited = new Set([cellIndex(state.level.maze, state.level.start.x, state.level.start.y)]);
  state.chalkMarks = new Set();
  state.depthScore = 0;
  state.depthTime = 0;
  state.tideTimer = TUNING.tidePeriod;
  state.tideSurge = 0;
  state.rng = makeRng(`${state.seed}:patrol:${index}`);
  chartAround(state.level.start.x, state.level.start.y);
  state.hint = state.depth.hint;
  updateGoalCells();
  if (!state.shotMode) state.audio.startDrone(index);
}

export function newRun(seed) {
  if (seed) state.seed = seed;
  state.score = 0;
  state.depthRecords = [];
  loadDepth(0);
  state.screen = 'play';
  state.paused = false;
  showBanner(`Depth I — ${DEPTHS[0].name}`, 3);
}

function updateGoalCells() {
  const { level, player } = state;
  const goal = level.key.held ? level.exit : level.key;
  const path = findPath(level.maze, Math.floor(player.x), Math.floor(player.y), goal.x, goal.y);
  state.goalCells = path ? path.length : 0;
}

function addScore(points, at, label, colour) {
  state.depthScore += points;
  if (at) {
    const geo = mazeGeometry(state.level);
    state.juice.floatText(geo.ox + at.x * geo.cell, geo.oy + at.y * geo.cell - 14,
      label || `+${points}`, colour);
  }
}

function handlePlayerEvents(events) {
  const { level, player } = state;
  for (const event of events) {
    if (event.type === 'enter-cell') {
      const wasVisited = state.visited.has(event.idx);
      state.visited.add(event.idx);
      chartAround(event.x, event.y);
      if (!wasVisited) {
        player.streak++;
        player.streakTimer = TUNING.streakWindow;
        player.bestStreak = Math.max(player.bestStreak, player.streak);
        const points = TUNING.scoreChartCell * streakMultiplier(player);
        state.depthScore += points;
        if (player.streak > 0 && player.streak % 12 === 0) {
          addScore(0, player, `INK STREAK ${player.streak} · ×${streakMultiplier(player)}`, '#ffd977');
          state.audio.chart(player.streak);
        }
      }
    } else if (event.type === 'bump') {
      state.audio.bump();
    }
  }
  void level;
}

function checkPickups() {
  const { level, player } = state;
  const geo = mazeGeometry(level);
  const px = geo.ox + player.x * geo.cell, py = geo.oy + player.y * geo.cell;
  for (const star of level.stars) {
    if (star.taken) continue;
    if (Math.hypot(player.x - (star.x + 0.5), player.y - (star.y + 0.5)) < 0.55) {
      star.taken = true;
      const points = TUNING.scoreStar * streakMultiplier(player);
      addScore(points, player, `★ +${points}`);
      state.juice.burst(px, py, { count: 22, colour: '#ffd977', speed: 150 });
      state.juice.ring(px, py, '#ffd977');
      state.audio.star(streakMultiplier(player));
      const got = level.stars.filter((s) => s.taken).length;
      state.hint = `Ink-star charted (${got}/${level.stars.length}). Dead ends hide the rest.`;
    }
  }
  for (const flask of level.flasks) {
    if (flask.taken) continue;
    if (Math.hypot(player.x - (flask.x + 0.5), player.y - (flask.y + 0.5)) < 0.55) {
      flask.taken = true;
      player.oil = Math.min(100, player.oil + TUNING.oilFlaskGain);
      addScore(0, player, `+${TUNING.oilFlaskGain} OIL`, '#ffb84d');
      state.juice.burst(px, py, { count: 16, colour: '#ffb84d', speed: 110 });
      state.audio.flask();
    }
  }
  if (!level.key.held
    && Math.hypot(player.x - (level.key.x + 0.5), player.y - (level.key.y + 0.5)) < 0.58) {
    level.key.held = true;
    addScore(TUNING.scoreKey, player, `KEY +${TUNING.scoreKey}`);
    showBanner('Brass key held — the golden lock awaits');
    state.hint = 'Key in hand. The atlas is filling and the golden door is marked.';
    state.juice.burst(px, py, { count: 30, colour: '#f7c948', speed: 180 });
    state.juice.ring(px, py, '#f7c948');
    state.audio.key();
    updateGoalCells();
  }
  if (Math.hypot(player.x - (level.exit.x + 0.5), player.y - (level.exit.y + 0.5)) < 0.6) {
    if (level.key.held) {
      completeDepth();
    } else if (state.time - state.lockedBannerAt > 2.4) {
      state.lockedBannerAt = state.time;
      showBanner('Locked — the brass key is still in the vault');
      state.audio.locked();
      state.juice.addShake(2.5);
    }
  }
}

function completeDepth() {
  const { level, player, depth } = state;
  const chartedFrac = state.charted.size / (level.maze.cols * level.maze.rows);
  const timeBonus = Math.max(0, Math.round((TUNING.scoreTimePar - state.depthTime) * 8));
  const clearBonus = TUNING.scoreDepthBase
    + Math.round(TUNING.scoreChartBonus * chartedFrac) + timeBonus;
  state.depthScore += clearBonus;
  state.score += state.depthScore;
  const record = {
    name: depth.name,
    time: state.depthTime,
    steps: player.steps,
    stars: level.stars.filter((s) => s.taken).length,
    starsTotal: level.stars.length,
    charted: Math.round(chartedFrac * 100),
    bestStreak: player.bestStreak,
    score: state.depthScore,
  };
  state.depthRecords[state.depthIndex] = record;
  state.depthScore = 0;
  state.screen = 'clear';
  state.screenTimer = 0;
  const geo = mazeGeometry(level);
  const exitC = cellCentre(geo, level.exit.x, level.exit.y);
  state.juice.burst(exitC.x, exitC.y, { count: 70, colour: '#ffd977', speed: 260, life: 1.1 });
  state.juice.ring(exitC.x, exitC.y, '#ffd977');
  state.juice.addFlash('255,217,119', 0.22);
  if (state.depthIndex === 5) state.audio.victory();
  else state.audio.depthClear();
  state.audio.stopDrone();
}

function handleWardenEvents(events) {
  const { level, player } = state;
  const geo = mazeGeometry(level);
  for (const event of events) {
    if (event.type === 'warden-alert') {
      state.hint = event.warden.boss
        ? 'The Atlas Moth has your scent — it will steal the key!'
        : 'A moth-warden is hunting: watch its dotted scent trail.';
    }
    if (event.type === 'warden-touch') {
      const warden = event.warden;
      warden.stun = TUNING.wardenTouchStun;
      warden.alert = 0.2;
      player.touchCooldown = 1.8;
      player.oil = Math.max(0, player.oil - TUNING.wardenTouchOil);
      state.depthTime += TUNING.wardenTouchTime;
      const lostStreak = player.streak;
      player.streak = 0;
      const px = geo.ox + player.x * geo.cell, py = geo.oy + player.y * geo.cell;
      state.juice.burst(px, py, { count: 26, colour: '#ff4d6d', speed: 190 });
      state.juice.floatText(px, py - 26,
        `-${TUNING.wardenTouchOil} OIL · +${TUNING.wardenTouchTime}s`, '#ff8fa3', 23);
      if (lostStreak >= 6) {
        state.juice.floatText(px, py - 52, `STREAK ${lostStreak} LOST`, '#ff8fa3', 19);
      }
      state.juice.addShake(8);
      state.juice.addFlash('255,77,109', 0.3);
      state.audio.wardenTouch();
      if (warden.boss && level.key.held) {
        level.key.held = false;
        level.key.x = Math.floor(warden.x);
        level.key.y = Math.floor(warden.y);
        showBanner('The Atlas Moth stole the brass key!');
        state.hint = 'The key lies where the Atlas Moth dropped it. Take it back.';
        state.audio.keyStolen();
        updateGoalCells();
      } else {
        showBanner(warden.boss ? 'The Atlas Moth struck!' : 'A moth-warden struck your lantern!');
      }
    }
  }
}

function updateTide(dt) {
  if (state.depthIndex !== 4) return;
  if (state.tideSurge > 0) {
    state.tideSurge -= dt;
    if (state.tideSurge <= 0) {
      state.tideTimer = TUNING.tidePeriod;
      state.hint = 'The tide ebbs. Chart fast before it returns.';
    }
  } else {
    state.tideTimer -= dt;
    if (state.tideTimer <= 0) {
      state.tideSurge = TUNING.tideSurge;
      showBanner('🌊 The tide surges — low corridors flood');
      state.audio.tide();
    }
  }
}

export function stepSimulation(dt, input) {
  state.time += dt;
  state.screenTimer += dt;
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  state.juice.update(dt);
  if (state.screen !== 'play' || state.paused) return;
  state.depthTime += dt;
  updateTide(dt);
  const events = updatePlayer(state, dt, input);
  handlePlayerEvents(events);
  const wardenEvents = updateWardens(state, dt, {
    sprinting: state.player.sprinting,
    hammerNoise: state.player.hammerNoise,
  });
  handleWardenEvents(wardenEvents);
  checkPickups();
  updateGoalCells();
  if (state.player.moving) {
    state.audio.step(state.player.sprinting);
    const geo = mazeGeometry(state.level);
    if (Math.random() < 0.5) {
      state.juice.trail(geo.ox + state.player.x * geo.cell,
        geo.oy + state.player.y * geo.cell, 'rgba(255,205,110,0.8)');
    }
  }
  const danger = nearestWardenDistance(state);
  if (danger < 2.2 && state.player.oil > 0) {
    state.hint = 'Wings behind you — sprint, or break the corridor line!';
  }
}

export function advance(seconds, input = null) {
  const step = 1 / 60;
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(step, left);
    stepSimulation(dt, input);
    left -= dt;
  }
}

// Walk the click-route to a cell and wait until arrival (shot staging and
// the automated playtest share this honest path through the real rules).
export function walkRouteTo(x, y, maxSeconds = 240) {
  if (!setRoute(state, x, y)) return false;
  let waited = 0;
  while (state.player.route.length && waited < maxSeconds && state.screen === 'play') {
    advance(0.25, null);
    waited += 0.25;
  }
  return Math.floor(state.player.x) === x && Math.floor(state.player.y) === y;
}

function render() {
  const geo = mazeGeometry(state.level);
  drawBackdrop(ctx, state.depth.palette, state.time);
  const shake = state.juice.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  // Maze floor, walls and contents are drawn by render.js helpers through
  // the same geometry the simulation uses for particles and clicks.
  drawMazeScene(ctx, state, geo);
  state.juice.draw(ctx);
  ctx.restore();
  drawHeader(ctx, state);
  drawPanel(ctx, state);
  drawHintLine(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'clear') drawDepthClear(ctx, state);
  if (state.screen === 'victory') drawVictory(ctx, state);
  if (state.paused && state.screen === 'play') drawPause(ctx, state);
  state.juice.drawFlash(ctx, VIEW.w, VIEW.h);
}

const input = new Input(canvas, VIEW);

function handleActions() {
  for (const action of input.drainActions()) {
    state.audio.resume();
    if (action === 'mute') {
      const muted = state.audio.toggleMute();
      showBanner(muted ? 'Sound off' : 'Sound on', 1.4);
    }
    if (action === 'pause' && state.screen === 'play') state.paused = !state.paused;
    if (action === 'confirm') {
      if (state.screen === 'title') newRun();
      else if (state.screen === 'clear') advanceFromClear();
      else if (state.screen === 'victory') newRun();
      else if (state.paused) state.paused = false;
    }
    if (state.screen !== 'play' || state.paused) continue;
    if (action === 'chalk') {
      if (dropChalk(state)) {
        state.audio.chalk();
        state.hint = `Chalk mark dropped (${state.player.chalk} left). It shows on the atlas.`;
      } else {
        state.hint = state.player.chalk <= 0 ? 'No chalk left in the pouch.' : 'This junction is already marked.';
      }
    }
    if (action === 'hammer') {
      const broken = hammerCrackedWall(state);
      if (broken) {
        const geo = mazeGeometry(state.level);
        const wx = geo.ox + (broken.x + broken.nx + 1) / 2 * geo.cell;
        const wy = geo.oy + (broken.y + broken.ny + 1) / 2 * geo.cell;
        state.juice.burst(wx, wy, { count: 34, colour: '#ffb37a', speed: 220 });
        state.juice.addShake(6);
        state.audio.hammer();
        showBanner('Cracked wall hammered open — the wardens heard that');
        updateGoalCells();
      } else {
        state.hint = state.player.hammers <= 0
          ? 'No hammers left. Gold-dashed walls stay shut.'
          : 'Stand beside a gold-dashed cracked wall, then press B.';
      }
    }
    if (action === 'restart') {
      const index = state.depthIndex;
      loadDepth(index);
      showBanner(`Depth ${state.depth.numeral} restarted — ${state.depth.name}`, 2.2);
    }
  }
  for (const click of input.drainClicks()) {
    state.audio.resume();
    if (state.screen === 'title' && pointInRect(click, state.titleButton)) { newRun(); continue; }
    if (state.screen === 'clear' && pointInRect(click, state.clearButton)) { advanceFromClear(); continue; }
    if (state.screen === 'victory' && pointInRect(click, state.victoryButton)) { newRun(); continue; }
    if (state.screen !== 'play' || state.paused) continue;
    const geo = mazeGeometry(state.level);
    const cellX = Math.floor((click.x - geo.ox) / geo.cell);
    const cellY = Math.floor((click.y - geo.oy) / geo.cell);
    if (cellX >= 0 && cellY >= 0 && cellX < state.level.maze.cols && cellY < state.level.maze.rows) {
      if (setRoute(state, cellX, cellY)) {
        state.hint = 'Golden route set. Any WASD key takes back control.';
      }
    }
  }
}

function advanceFromClear() {
  if (state.depthIndex >= 5) {
    state.screen = 'victory';
    state.screenTimer = 0;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      try { localStorage.setItem('lantern-cartographer-best', String(state.bestScore)); } catch { /* private mode */ }
    }
  } else {
    loadDepth(state.depthIndex + 1);
    state.screen = 'play';
    showBanner(`Depth ${state.depth.numeral} — ${state.depth.name} · ${state.depth.twist}`, 3.2);
  }
}

loadDepth(0);
state.screen = 'title';
state.hint = 'Six depths, one lantern. Chart them all.';
const staged = applyShotStaging(state, { newRun, loadDepth, advance, walkRouteTo, showBanner, setRoute });
if (staged) {
  render();
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleActions();
    stepSimulation(dt, input.movement());
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Hooks for the automated playtest and screenshot staging. The game itself
// never reads these; they only expose the same state a player sees.
window.__lantern = {
  state, newRun, loadDepth, advance, walkRouteTo, stepSimulation,
  formatTime,
};
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});

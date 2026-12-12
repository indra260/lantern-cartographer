// The cartographer: smooth corridor movement with wall sliding, click-to-
// pathfind route following, sprinting that burns lantern oil, chalk marks,
// hammering cracked walls, and the ink streak that rewards charting new
// corridors in a flowing line. Wrong turns cost: a dead end breaks the
// streak, ink pools and tide water slow the boots, wardens cost oil+time.

import { TUNING } from './config.js';
import { DIRS, cellIndex, isOpen, findPath } from './pathfind.js';

export function spawnPlayer(level, depth) {
  return {
    x: level.start.x + 0.5, y: level.start.y + 0.5,
    cellX: level.start.x, cellY: level.start.y,
    facing: 1, moving: false, sprinting: false,
    oil: TUNING.oilStart,
    chalk: depth.chalk, hammers: depth.hammers,
    route: [], routeTarget: null,
    steps: 0, lastCell: cellIndex(level.maze, level.start.x, level.start.y),
    streak: 0, streakTimer: 0, bestStreak: 0,
    touchCooldown: 0, hammerNoise: 0,
    inInk: false, inTide: false,
  };
}

function cellAt(level, x, y) {
  return level.maze.cells[cellIndex(level.maze,
    Math.max(0, Math.min(level.maze.cols - 1, Math.floor(x))),
    Math.max(0, Math.min(level.maze.rows - 1, Math.floor(y))))];
}

// Collision: the player is a circle of radius r in cell units; a wall
// segment blocks the axis that would cross it. Axis-separated movement
// gives the wall-slide that makes corners feel forgiving.
function tryMove(state, dx, dy) {
  const { level, player } = state;
  const r = 0.3;
  const maze = level.maze;
  if (dx !== 0) {
    const nx = player.x + dx;
    const edge = dx > 0 ? nx + r : nx - r;
    const cellX = Math.floor(player.x), cellY = Math.floor(player.y);
    const dir = dx > 0 ? DIRS[1] : DIRS[3];
    const boundary = dx > 0 ? cellX + 1 : cellX;
    if ((dx > 0 ? edge >= boundary : edge <= boundary) && !isOpen(maze, cellX, cellY, dir)) {
      player.x = dx > 0 ? boundary - r - 0.001 : boundary + r + 0.001;
    } else {
      player.x = Math.max(r, Math.min(maze.cols - r, nx));
    }
  }
  if (dy !== 0) {
    const ny = player.y + dy;
    const edge = dy > 0 ? ny + r : ny - r;
    const cellX = Math.floor(player.x), cellY = Math.floor(player.y);
    const dir = dy > 0 ? DIRS[2] : DIRS[0];
    const boundary = dy > 0 ? cellY + 1 : cellY;
    if ((dy > 0 ? edge >= boundary : edge <= boundary) && !isOpen(maze, cellX, cellY, dir)) {
      player.y = dy > 0 ? boundary - r - 0.001 : boundary + r + 0.001;
    } else {
      player.y = Math.max(r, Math.min(maze.rows - r, ny));
    }
  }
}

export function setRoute(state, gx, gy) {
  const { level, player } = state;
  const path = findPath(level.maze, Math.floor(player.x), Math.floor(player.y), gx, gy);
  if (path && path.length) {
    player.route = path;
    player.routeTarget = { x: gx, y: gy };
    return true;
  }
  player.route = [];
  player.routeTarget = null;
  return false;
}

export function clearRoute(player) {
  player.route = [];
  player.routeTarget = null;
}

// One simulation step. `input` is {x, y, sprint} from the keyboard, or null
// when the click-route should drive. Returns events for score/audio/juice.
export function updatePlayer(state, dt, input) {
  const { level, player } = state;
  const events = [];
  player.touchCooldown = Math.max(0, player.touchCooldown - dt);
  player.hammerNoise = Math.max(0, player.hammerNoise - dt);
  player.streakTimer -= dt;
  if (player.streakTimer <= 0 && player.streak > 0) {
    events.push({ type: 'streak-end', streak: player.streak });
    player.streak = 0;
  }

  const cellX = Math.floor(player.x), cellY = Math.floor(player.y);
  player.inInk = level.inkPools.some((p) => p.x === cellX && p.y === cellY);
  player.inTide = state.tideSurge > 0
    && level.lowCells.some((p) => p.x === cellX && p.y === cellY);

  let vx = 0, vy = 0;
  if (input && (input.x !== 0 || input.y !== 0)) {
    clearRoute(player);
    const len = Math.hypot(input.x, input.y);
    vx = input.x / len; vy = input.y / len;
  } else if (player.route.length) {
    const target = player.route[0];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const dx = tx - player.x, dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) {
      player.route.shift();
      if (!player.route.length) {
        events.push({ type: 'route-done', target: player.routeTarget });
        player.routeTarget = null;
      }
    } else {
      vx = dx / dist; vy = dy / dist;
    }
  }

  player.moving = vx !== 0 || vy !== 0;
  player.sprinting = Boolean(input && input.sprint && player.moving && player.oil > 1);
  if (vx !== 0) player.facing = vx > 0 ? 1 : -1;

  let speed = TUNING.playerSpeed;
  if (player.sprinting) speed *= TUNING.sprintMultiplier;
  if (player.inInk) speed *= TUNING.inkPoolSlow;
  if (player.inTide) speed *= TUNING.tideSlow;
  if (player.oil <= 0) speed *= 0.72; // a dark lantern is a slow lantern

  if (player.moving) {
    const beforeX = player.x, beforeY = player.y;
    tryMove(state, vx * speed * dt, 0);
    tryMove(state, 0, vy * speed * dt);
    if (Math.abs(player.x - beforeX) < 0.0004 && Math.abs(player.y - beforeY) < 0.0004
      && input && (input.x !== 0 || input.y !== 0)) {
      events.push({ type: 'bump' });
    }
  }

  // Oil: the lantern always burns; sprinting and ink pools burn it faster.
  player.oil -= TUNING.oilDrainPerSecond * dt;
  if (player.sprinting) player.oil -= TUNING.sprintOilPerSecond * dt;
  if (player.inInk && player.moving) player.oil -= TUNING.inkPoolOilPerSecond * dt;
  player.oil = Math.max(0, Math.min(100, player.oil));

  // Entering a new cell: steps, charting, streak, pickups.
  const newCellX = Math.floor(player.x), newCellY = Math.floor(player.y);
  const idx = cellIndex(level.maze, newCellX, newCellY);
  if (idx !== player.lastCell) {
    player.lastCell = idx;
    player.cellX = newCellX; player.cellY = newCellY;
    player.steps++;
    events.push({ type: 'enter-cell', x: newCellX, y: newCellY, idx });
  }
  return events;
}

// Drop a chalk X on the current cell (or pick the habit of marking the
// junction you are about to leave). Returns true when a mark was spent.
export function dropChalk(state) {
  const { player } = state;
  const key = `${Math.floor(player.x)},${Math.floor(player.y)}`;
  if (state.chalkMarks.has(key) || player.chalk <= 0) return false;
  state.chalkMarks.add(key);
  player.chalk--;
  return true;
}

// Hammer a cracked wall beside the player. The loudest tool in the vault:
// it opens a shortcut and tells every warden roughly where you are.
export function hammerCrackedWall(state) {
  const { level, player } = state;
  if (player.hammers <= 0) return null;
  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  const cell = cellAt(level, player.x, player.y);
  // Prefer the wall the player faces, then any cracked neighbour.
  const order = player.facing > 0 ? [DIRS[1], DIRS[0], DIRS[2], DIRS[3]]
    : [DIRS[3], DIRS[0], DIRS[2], DIRS[1]];
  for (const dir of order) {
    if (!cell.cracked[dir.wall]) continue;
    const nx = cx + dir.dx, ny = cy + dir.dy;
    const other = level.maze.cells[cellIndex(level.maze, nx, ny)];
    cell.walls[dir.wall] = false;
    cell.cracked[dir.wall] = false;
    other.walls[(dir.wall + 2) % 4] = false;
    other.cracked[(dir.wall + 2) % 4] = false;
    player.hammers--;
    player.hammerNoise = 2.2;
    clearRoute(player);
    return { x: cx, y: cy, dir, nx, ny };
  }
  return null;
}

export function streakMultiplier(player) {
  return Math.min(TUNING.streakMaxMultiplier, 1 + Math.floor(player.streak / 6));
}

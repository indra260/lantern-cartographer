// Moth-warden behaviour. A warden patrols between far corners of its vault
// until the cartographer's lantern light (or a sprint, or a hammer blow)
// gives the scent away; then it hunts along the true shortest corridor path
// and shows that path as a dotted scent trail, so being chased is readable
// and escapable rather than random. The Atlas Moth of depth VI is bigger,
// faster, guards the golden door, and steals the brass key on a touch.

import { findPath, distanceField, cellIndex } from './pathfind.js';

export function spawnWardens(level, depthIndex) {
  return level.wardenSpawns.map((spot, i) => ({
    x: spot.x + 0.5, y: spot.y + 0.5,
    cellX: spot.x, cellY: spot.y,
    path: [], pathAt: 0,
    mode: 'patrol',
    patrolTarget: null,
    stun: 0,
    repath: i * 0.11,
    boss: depthIndex === 5 && i === 0,
    speedScale: depthIndex === 5 && i === 0 ? 1.22 : 1,
    trail: [],
    alert: 0,
  }));
}

function moveAlongPath(warden, dt, speed) {
  if (!warden.path.length) return true;
  const target = warden.path[0];
  const tx = target.x + 0.5, ty = target.y + 0.5;
  const dx = tx - warden.x, dy = ty - warden.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= step) {
    warden.x = tx; warden.y = ty;
    warden.cellX = target.x; warden.cellY = target.y;
    warden.path.shift();
    return warden.path.length === 0;
  }
  warden.x += (dx / dist) * step;
  warden.y += (dy / dist) * step;
  warden.cellX = Math.floor(warden.x);
  warden.cellY = Math.floor(warden.y);
  return false;
}

function pickPatrolTarget(level, warden, rng) {
  const { maze, start } = level;
  const dist = distanceField(maze, warden.cellX, warden.cellY);
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d >= 7 && !(x === start.x && y === start.y)) candidates.push({ x, y, d });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.d - a.d);
  const pool = candidates.slice(0, Math.max(4, Math.floor(candidates.length / 4)));
  return rng ? rng.pick(pool) : pool[0];
}

// Advance every warden. `senses` tells them how loud the player is being:
// sprinting and hammering carry farther than careful walking, and a dim
// lantern (low oil) is harder to smell than a bright one.
export function updateWardens(state, dt, senses) {
  const { level, player, depth } = state;
  const events = [];
  for (const warden of state.wardens) {
    if (warden.stun > 0) {
      warden.stun -= dt;
      warden.trail = [];
      continue;
    }
    const distToPlayer = Math.hypot(warden.x - player.x, warden.y - player.y);
    const smellRange = (warden.boss ? 8.5 : 6.5)
      + (senses.sprinting ? 2.5 : 0)
      + (senses.hammerNoise > 0 ? 4 : 0)
      - (player.oil < 30 ? 1.5 : 0);
    const wasHunting = warden.mode === 'hunt';
    if (distToPlayer <= smellRange) warden.alert = Math.min(1, warden.alert + dt * 1.8);
    else warden.alert = Math.max(0, warden.alert - dt * 0.22);
    warden.mode = warden.alert > 0.45 ? 'hunt' : 'patrol';
    if (warden.mode === 'hunt' && !wasHunting) events.push({ type: 'warden-alert', warden });

    warden.repath -= dt;
    const speed = depth.wardenSpeed * warden.speedScale
      * (warden.mode === 'hunt' ? 1 : 0.62);

    if (warden.mode === 'hunt') {
      if (warden.repath <= 0 || !warden.path.length) {
        warden.repath = 0.35;
        const path = findPath(level.maze, warden.cellX, warden.cellY,
          Math.floor(player.x), Math.floor(player.y));
        if (path) {
          warden.path = path;
          // The visible scent trail: the next few corridors it will take.
          warden.trail = path.slice(0, 7);
        }
      }
    } else {
      warden.trail = [];
      if (!warden.path.length) {
        // The boss never strays far from the golden door it guards.
        const anchor = warden.boss ? level.exit : null;
        const target = anchor && Math.hypot(warden.cellX - anchor.x, warden.cellY - anchor.y) > 6
          ? anchor
          : pickPatrolTarget(level, warden, state.rng);
        if (target) {
          const path = findPath(level.maze, warden.cellX, warden.cellY, target.x, target.y);
          if (path) warden.path = path;
        }
      }
    }
    moveAlongPath(warden, dt, speed);

    if (distToPlayer < (warden.boss ? 0.72 : 0.55) && player.touchCooldown <= 0) {
      events.push({ type: 'warden-touch', warden });
    }
  }
  return events;
}

export function nearestWardenDistance(state) {
  let best = Infinity;
  for (const warden of state.wardens) {
    const d = Math.hypot(warden.x - state.player.x, warden.y - state.player.y);
    if (d < best) best = d;
  }
  return best;
}

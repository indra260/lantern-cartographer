// Moth-wardens: pale moths the size of dogs that patrol the flooded stacks.
// They wander between far cells, but if the cartographer's lantern comes
// within sight they hunt along the corridors (the same BFS routes the player
// walks). A touch spills lantern oil, costs score and time, and knocks the
// cartographer back to the last chalk marker — or the depth entrance.
// Wardens never cross the locked golden door: the key route stays a refuge.

import { bfsPath } from "./pathfind.js";

const PATROL_SPEED = 1.7;   // cells per second
const HUNT_SPEED = 2.55;    // slower than the player's walk, faster than dawdling
const SIGHT_CELLS = 6.5;
const TOUCH_CELLS = 0.55;

export function createWardens(maze, rng) {
  return maze.wardenSpawns.map((spawn, index) => ({
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    homeX: spawn.x,
    homeY: spawn.y,
    path: [],
    pathIndex: 0,
    hunting: false,
    wingPhase: rng.range(0, Math.PI * 2),
    repathClock: index * 0.23,
    alertClock: 0,
    id: index,
  }));
}

function pickPatrolTarget(state, warden, rng) {
  const maze = state.maze;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const x = rng.int(0, maze.cols - 1);
    const y = rng.int(0, maze.rows - 1);
    const path = bfsPath(maze, Math.floor(warden.x), Math.floor(warden.y), x, y, {
      forWarden: true, broken: state.brokenWalls,
    });
    if (path.length >= 7) return path;
  }
  return [];
}

export function updateWardens(state, dt, rng, events) {
  const player = state.player;
  for (const warden of state.wardens) {
    warden.wingPhase += dt * (warden.hunting ? 22 : 13);
    warden.repathClock -= dt;
    warden.alertClock -= dt;

    const distanceToPlayer = Math.hypot(player.x - warden.x, player.y - warden.y);
    const seesPlayer = distanceToPlayer < SIGHT_CELLS && state.screen === "play";
    if (seesPlayer && !warden.hunting && warden.alertClock <= 0) {
      events.push({ type: "wardenAlert", warden });
      warden.alertClock = 4;
    }
    warden.hunting = seesPlayer;

    if (warden.repathClock <= 0) {
      warden.repathClock = warden.hunting ? 0.45 : 1.4;
      if (warden.hunting) {
        warden.path = bfsPath(
          state.maze, Math.floor(warden.x), Math.floor(warden.y),
          player.cellX, player.cellY,
          { forWarden: true, broken: state.brokenWalls },
        );
      } else if (warden.pathIndex >= warden.path.length) {
        warden.path = pickPatrolTarget(state, warden, rng);
      }
      warden.pathIndex = Math.min(1, warden.path.length);
    }

    // Follow the path cell centres; when hunting the last leg is the player.
    let target = null;
    if (warden.pathIndex < warden.path.length) {
      const cell = warden.path[warden.pathIndex];
      target = { x: cell.x + 0.5, y: cell.y + 0.5 };
    } else if (warden.hunting) {
      target = { x: player.x, y: player.y };
    }
    if (target) {
      const dx = target.x - warden.x;
      const dy = target.y - warden.y;
      const distance = Math.hypot(dx, dy);
      const speed = warden.hunting ? HUNT_SPEED : PATROL_SPEED;
      if (distance < 0.08) {
        warden.pathIndex += 1;
      } else {
        const step = Math.min(distance, speed * dt);
        warden.x += (dx / distance) * step;
        warden.y += (dy / distance) * step;
      }
    }

    if (distanceToPlayer < TOUCH_CELLS && player.invulnerable <= 0 && state.screen === "play") {
      events.push({ type: "wardenHit", warden });
    }
  }
}

export function nearestWardenDistance(state) {
  let best = Infinity;
  for (const warden of state.wardens) {
    best = Math.min(best, Math.hypot(state.player.x - warden.x, state.player.y - warden.y));
  }
  return best;
}

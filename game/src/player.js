// The cartographer: smooth continuous movement inside the cell maze, with
// circle-versus-wall-segment collision so corners feel fair, a lantern that
// dims as oil runs out, and the three route-changing tools (chalk markers,
// the wall hammer, and the compass that always points at the golden door).

import { PLAYER, clamp } from "./config.js";
import { DIRS, canCross, cellIndex, edgeKeyBetween } from "./pathfind.js";

export function createPlayer(maze) {
  return {
    x: maze.start.x + 0.5,
    y: maze.start.y + 0.5,
    cellX: maze.start.x,
    cellY: maze.start.y,
    facing: 1,          // 1 right, -1 left, for the sprite
    walkPhase: 0,       // leg-swing animation clock
    moving: false,
    sprinting: false,
    stepClock: 0,
    invulnerable: 0,    // seconds of warden immunity after a hit
    bumpClock: 0,
  };
}

// Is the circle at (x,y) clear of every wall segment around it? Walls are
// the unit segments on cell borders; the locked door and unbroken cracked
// walls count as walls, hammered ones do not.
export function circleClear(maze, x, y, radius, options) {
  const minCellX = Math.floor(x - radius);
  const maxCellX = Math.floor(x + radius);
  const minCellY = Math.floor(y - radius);
  const maxCellY = Math.floor(y + radius);
  for (let cy = minCellY; cy <= maxCellY; cy += 1) {
    for (let cx = minCellX; cx <= maxCellX; cx += 1) {
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) {
        // Outside the vault is solid stone.
        const nearestX = clamp(x, cx, cx + 1);
        const nearestY = clamp(y, cy, cy + 1);
        if (Math.hypot(x - nearestX, y - nearestY) < radius) return false;
        continue;
      }
      for (const dir of DIRS) {
        if (canCross(maze, cx, cy, dir, options)) continue;
        // The wall segment for this side of the cell.
        let x1; let y1; let x2; let y2;
        if (dir.name === "north") { x1 = cx; y1 = cy; x2 = cx + 1; y2 = cy; }
        if (dir.name === "south") { x1 = cx; y1 = cy + 1; x2 = cx + 1; y2 = cy + 1; }
        if (dir.name === "west") { x1 = cx; y1 = cy; x2 = cx; y2 = cy + 1; }
        if (dir.name === "east") { x1 = cx + 1; y1 = cy; x2 = cx + 1; y2 = cy + 1; }
        const segDx = x2 - x1;
        const segDy = y2 - y1;
        const t = clamp(((x - x1) * segDx + (y - y1) * segDy), 0, 1);
        const nearestX = x1 + segDx * t;
        const nearestY = y1 + segDy * t;
        if (Math.hypot(x - nearestX, y - nearestY) < radius) return false;
      }
    }
  }
  return true;
}

// Move the player by a velocity for dt seconds, axis by axis so sliding
// along a wall works. Returns true if a wall stopped part of the move.
export function movePlayer(state, vx, vy, dt) {
  const player = state.player;
  const options = { hasKey: state.keys > 0, broken: state.brokenWalls };
  let bumped = false;
  const nextX = player.x + vx * dt;
  if (circleClear(state.maze, nextX, player.y, PLAYER.radius, options)) {
    player.x = nextX;
  } else if (vx !== 0) {
    bumped = true;
  }
  const nextY = player.y + vy * dt;
  if (circleClear(state.maze, player.x, nextY, PLAYER.radius, options)) {
    player.y = nextY;
  } else if (vy !== 0) {
    bumped = true;
  }
  player.cellX = clamp(Math.floor(player.x), 0, state.maze.cols - 1);
  player.cellY = clamp(Math.floor(player.y), 0, state.maze.rows - 1);
  return bumped;
}

// The compass needle: bearing from the player to the golden exit door.
export function compassBearing(state) {
  const dx = state.maze.exit.x + 0.5 - state.player.x;
  const dy = state.maze.exit.y + 0.5 - state.player.y;
  return { angle: Math.atan2(dy, dx), cells: Math.hypot(dx, dy) };
}

// Which cracked wall is the player facing, if any? Used by the hammer.
export function facedCrackedWall(state) {
  const { player, maze } = state;
  let best = null;
  let bestDistance = 1.05;
  for (const edge of maze.cracked) {
    if (state.brokenWalls.has(edge)) continue;
    const [kind, coords] = edge.split(":");
    const [ex, ey] = coords.split(",").map(Number);
    const midX = kind === "v" ? ex + 1 : ex + 0.5;
    const midY = kind === "v" ? ey + 0.5 : ey + 1;
    const distance = Math.hypot(midX - player.x, midY - player.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { edge, midX, midY };
    }
  }
  return best;
}

// Is the player standing at the locked door, and on which side?
export function atLockedDoor(state) {
  const { player, maze } = state;
  if (!maze.doorEdge || maze.doorOpen) return false;
  const [kind, coords] = maze.doorEdge.split(":");
  const [ex, ey] = coords.split(",").map(Number);
  const midX = kind === "v" ? ex + 1 : ex + 0.5;
  const midY = kind === "v" ? ey + 0.5 : ey + 1;
  return Math.hypot(midX - player.x, midY - player.y) < 0.95;
}

export function playerCellIndex(state) {
  return cellIndex(state.maze, state.player.cellX, state.player.cellY);
}

export { edgeKeyBetween };

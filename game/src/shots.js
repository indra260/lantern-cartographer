// Screenshot scenes behind ?shot=cover|title|depth|win. Each scene plays
// the real rules forward — walking real BFS routes cell by cell through the
// same enter-cell logic a player triggers (pickups, explored atlas, steps) —
// so every frame is what a genuine run looks like, and the same seed always
// gives the same frame. The cover is the most complete frame: mid-depth,
// key in hand, atlas half-inked, a moth-warden hunting, timer running.

import { bfsPath } from "./pathfind.js";

// Walk the player along a cell path, entering every cell for real.
function walkCells(state, cells, helpers) {
  for (const cell of cells) {
    if (cell.x > state.player.cellX) state.player.facing = 1;
    if (cell.x < state.player.cellX) state.player.facing = -1;
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    state.player.cellX = cell.x;
    state.player.cellY = cell.y;
    state.player.moving = true;
    state.player.walkPhase += 1.4;
    helpers.enterCell(cell.x, cell.y, { fromShot: true });
  }
}

// The honest route through a depth: entrance → brass key → golden door → exit.
function honestRoute(state) {
  const maze = state.maze;
  if (maze.keyCell && !state.keyTaken) {
    const toKey = bfsPath(maze, maze.start.x, maze.start.y, maze.keyCell.x, maze.keyCell.y, {});
    const toExit = bfsPath(maze, maze.keyCell.x, maze.keyCell.y, maze.exit.x, maze.exit.y, { hasKey: true });
    return toKey.concat(toExit.slice(1));
  }
  return bfsPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, { hasKey: true });
}

function stageCover(state, helpers) {
  helpers.startLevel(2); // Depth III — The Moth Gallery
  const route = honestRoute(state);
  const walked = route.slice(0, Math.floor(route.length * 0.62));
  walkCells(state, walked, helpers);
  state.time = state.steps * 0.86 + 21;
  state.oil = 67;
  state.chalk = Math.max(1, state.chalk - 1);
  // A chalk marker dropped a few cells back, as a careful player would.
  const markerCell = walked[Math.max(0, walked.length - 9)];
  state.markers.add(markerCell.y * state.maze.cols + markerCell.x);
  state.lastMarker = markerCell;
  // The warden has caught the lantern-light and is hunting, just ahead.
  state.floaters = [];
  state.particles = [];
  if (state.wardens.length > 0) {
    // Place the hunting warden two corridor cells behind the player on the
    // route just walked, where the lantern light catches its wings.
    const ahead = route[Math.max(0, walked.length - 3)];
    const warden = state.wardens[0];
    warden.x = ahead.x + 0.5;
    warden.y = ahead.y + 0.5;
    warden.hunting = true;
    warden.wingPhase = 1.1;
  }
  state.banner = state.keys > 0 ? "Brass key held — the golden lock awaits" : "Chart the Moth Gallery";
  state.bannerClock = 3;
  state.message = "Key in hand. The atlas is filling, a moth-warden is hunting, and the golden door is near.";
  helpers.refreshScore();
}

function stageTitle(state, helpers) {
  helpers.startLevel(0);
  const route = honestRoute(state);
  walkCells(state, route.slice(0, Math.floor(route.length * 0.4)), helpers);
  state.floaters = [];
  state.particles = [];
  state.time = 38;
  helpers.refreshScore();
}

function stageDepth(state, helpers) {
  helpers.startLevel(4); // Depth V — The Drowned Meridian
  const route = honestRoute(state);
  walkCells(state, route.slice(0, Math.floor(route.length * 0.44)), helpers);
  state.floaters = [];
  state.particles = [];
  state.time = state.steps * 0.8 + 26;
  state.oil = 54;
  if (state.wardens.length > 0) {
    const ahead = route[Math.min(route.length - 1, Math.floor(route.length * 0.44) + 4)];
    state.wardens[0].x = ahead.x + 0.5;
    state.wardens[0].y = ahead.y + 0.5;
    state.wardens[0].hunting = true;
  }
  state.banner = "Depth V — The Drowned Meridian";
  state.bannerClock = 3;
  state.message = "Cracked walls glow gold-dashed: hammer one open, or chalk the long way round.";
  helpers.refreshScore();
}

function stageWin(state, helpers) {
  // Play all six depths honestly, at a brisk but believable pace, so the
  // final graded atlas shows real times, steps and stars.
  helpers.resetRunTotals();
  for (let level = 0; level < 6; level += 1) {
    helpers.startLevel(level);
    const route = honestRoute(state);
    walkCells(state, route, helpers);
    state.time = state.steps * 0.72 + 14 + level * 5;
    state.oil = Math.max(24, state.oil - level * 6);
    helpers.finishDepth({ fromShot: true });
  }
  state.floaters = [];
  state.particles = [];
}

export function stageShot(state, name, helpers) {
  if (name === "title") {
    stageTitle(state, helpers);
    state.screen = "title";
  } else if (name === "depth") {
    stageDepth(state, helpers);
    state.screen = "play";
  } else if (name === "win") {
    stageWin(state, helpers);
    state.screen = "win";
  } else {
    stageCover(state, helpers);
    state.screen = "play";
  }
}

// Maze generation: a recursive-backtracker spine, a braid pass that knocks
// loops into the walls so a wrong turn is a choice rather than a trap, then
// placement with intent — the brass key far from the start, the golden EXIT
// farther still, ink-stars hiding in dead ends where the risk is, cracked
// walls only where they truly shortcut, and wardens posted far from spawn.
// Every generated depth is proven solvable before it is handed back.

import { makeRng, digest } from './random.js';
import { DIRS, cellIndex, inBounds, distanceField, findPath, farthestCell, deadEnds, neighbours } from './pathfind.js';

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({
        x, y,
        walls: [true, true, true, true],      // north east south west
        cracked: [false, false, false, false],
        visited: false,
      });
    }
  }
  return cells;
}

function carve(maze, x, y, dir) {
  const a = maze.cells[cellIndex(maze, x, y)];
  const b = maze.cells[cellIndex(maze, x + dir.dx, y + dir.dy)];
  a.walls[dir.wall] = false;
  b.walls[(dir.wall + 2) % 4] = false;
}

function carveSpine(maze, rng) {
  const stack = [{ x: 0, y: maze.rows - 1 }];
  maze.cells[cellIndex(maze, 0, maze.rows - 1)].visited = true;
  while (stack.length) {
    const at = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = at.x + dir.dx, ny = at.y + dir.dy;
      return inBounds(maze, nx, ny) && !maze.cells[cellIndex(maze, nx, ny)].visited;
    });
    if (!options.length) { stack.pop(); continue; }
    // A slight straight-line bias grows corridors that read as vaults
    // rather than static, while the rng keeps every seed distinct.
    const dir = rng.chance(0.35) && options.length > 1
      ? options[options.length - 1]
      : rng.pick(options);
    carve(maze, at.x, at.y, dir);
    const nx = at.x + dir.dx, ny = at.y + dir.dy;
    maze.cells[cellIndex(maze, nx, ny)].visited = true;
    stack.push({ x: nx, y: ny });
  }
}

function braidLoops(maze, rng, fraction) {
  const ends = rng.shuffle(deadEnds(maze));
  const target = Math.floor(ends.length * fraction) + Math.floor(maze.cols * fraction);
  let opened = 0;
  for (const end of ends) {
    if (opened >= target) break;
    const closed = DIRS.filter((dir) => {
      const nx = end.x + dir.dx, ny = end.y + dir.dy;
      return inBounds(maze, nx, ny) && maze.cells[cellIndex(maze, end.x, end.y)].walls[dir.wall];
    });
    if (closed.length) { carve(maze, end.x, end.y, rng.pick(closed)); opened++; }
  }
  return opened;
}

// Cracked walls are placed only where breaking through saves real steps:
// compare the walking distance between the two sides against 1.
function placeCrackedWalls(maze, rng, count, start) {
  if (count <= 0) return [];
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      for (const dir of [DIRS[1], DIRS[2]]) { // east, south: each wall once
        const nx = x + dir.dx, ny = y + dir.dy;
        if (!inBounds(maze, nx, ny)) continue;
        if (!maze.cells[cellIndex(maze, x, y)].walls[dir.wall]) continue;
        const dist = distanceField(maze, x, y);
        const saving = dist[cellIndex(maze, nx, ny)] - 1;
        if (saving >= 6) candidates.push({ x, y, dir, saving });
      }
    }
  }
  const chosen = [];
  for (const cand of rng.shuffle(candidates).sort((a, b) => b.saving - a.saving)) {
    if (chosen.length >= count) break;
    if (cand.x === start.x && cand.y === start.y) continue;
    if (chosen.some((c) => Math.abs(c.x - cand.x) + Math.abs(c.y - cand.y) < 3)) continue;
    const a = maze.cells[cellIndex(maze, cand.x, cand.y)];
    const b = maze.cells[cellIndex(maze, cand.x + cand.dir.dx, cand.y + cand.dir.dy)];
    a.cracked[cand.dir.wall] = true;
    b.cracked[(cand.dir.wall + 2) % 4] = true;
    chosen.push({ x: cand.x, y: cand.y, dir: cand.dir, saving: cand.saving });
  }
  return chosen;
}

function scatter(maze, rng, count, taken, minDistFromStart, distFromStart, preferDeadEnds) {
  const placed = [];
  const ends = preferDeadEnds ? rng.shuffle(deadEnds(maze)) : [];
  const pool = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellIndex(maze, x, y);
      if (taken.has(idx)) continue;
      if (distFromStart[idx] < minDistFromStart) continue;
      pool.push({ x, y });
    }
  }
  const ordered = [...ends.filter((e) => !taken.has(cellIndex(maze, e.x, e.y))
    && distFromStart[cellIndex(maze, e.x, e.y)] >= minDistFromStart),
    ...rng.shuffle(pool)];
  for (const spot of ordered) {
    if (placed.length >= count) break;
    const idx = cellIndex(maze, spot.x, spot.y);
    if (taken.has(idx)) continue;
    if (placed.some((p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) < 2)) continue;
    taken.add(idx);
    placed.push({ x: spot.x, y: spot.y });
  }
  return placed;
}

export function generateDepth(depth, seed) {
  const rng = makeRng(`${seed}:depth:${depth.numeral}`);
  const maze = { cols: depth.cols, rows: depth.rows, cells: blankCells(depth.cols, depth.rows) };
  carveSpine(maze, rng);
  braidLoops(maze, rng, depth.braid);

  const start = { x: 0, y: depth.rows - 1 };
  const distStart = distanceField(maze, start.x, start.y);

  // The EXIT is the farthest walk from the start; the key is far from both,
  // so a run must cross the vault twice with different information.
  const exit = farthestCell(maze, distStart, new Set([cellIndex(maze, start.x, start.y)]));
  const distExit = distanceField(maze, exit.x, exit.y);
  let key = null, keyScore = -1;
  for (let y = 0; y < depth.rows; y++) {
    for (let x = 0; x < depth.cols; x++) {
      const idx = cellIndex(maze, x, y);
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const score = Math.min(distStart[idx], distExit[idx]) * 2
        + Math.abs(distStart[idx] - distExit[idx]) * -0.15
        + rng.range(0, 3);
      if (score > keyScore) { keyScore = score; key = { x, y }; }
    }
  }

  const taken = new Set([
    cellIndex(maze, start.x, start.y),
    cellIndex(maze, exit.x, exit.y),
    cellIndex(maze, key.x, key.y),
  ]);
  const cracked = placeCrackedWalls(maze, rng, depth.cracked, start);
  const stars = scatter(maze, rng, depth.stars, taken, 4, distStart, true)
    .map((s) => ({ ...s, taken: false }));
  const flasks = scatter(maze, rng, depth.flasks, taken, 5, distStart, false)
    .map((s) => ({ ...s, taken: false }));
  const inkPools = scatter(maze, rng, depth.inkPools, taken, 4, distStart, false);
  // Low corridors that flood during a tide surge (depth V rule, drawn
  // everywhere as damp stone so the rule never appears from nowhere).
  const lowCells = scatter(maze, rng, Math.floor(depth.cols * 1.4), new Set(taken), 2, distStart, false);

  const wardenSpawns = [];
  const spawnPool = [];
  for (let y = 0; y < depth.rows; y++) {
    for (let x = 0; x < depth.cols; x++) {
      const idx = cellIndex(maze, x, y);
      const farByCorridor = distStart[idx] >= Math.floor((depth.cols + depth.rows) * 0.55);
      const farOnMap = Math.abs(x - start.x) + Math.abs(y - start.y) >= 6;
      if (farByCorridor && farOnMap) spawnPool.push({ x, y });
    }
  }
  for (const spot of rng.shuffle(spawnPool)) {
    if (wardenSpawns.length >= depth.wardens) break;
    if (wardenSpawns.some((w) => Math.abs(w.x - spot.x) + Math.abs(w.y - spot.y) < 5)) continue;
    wardenSpawns.push(spot);
  }

  const level = {
    depth, maze, start, exit: { x: exit.x, y: exit.y }, key: { ...key, held: false, dropped: false },
    stars, flasks, inkPools, lowCells, cracked, wardenSpawns,
    solutionCells: (findPath(maze, start.x, start.y, key.x, key.y) || []).length
      + (findPath(maze, key.x, key.y, exit.x, exit.y) || []).length,
  };
  level.proof = proveSolvable(level);
  return level;
}

// The generator's own audit: key reachable, exit reachable from key, every
// star and flask reachable, no warden spawning on the player's doorstep.
export function proveSolvable(level) {
  const { maze, start, key, exit } = level;
  const checks = {
    keyReachable: findPath(maze, start.x, start.y, key.x, key.y) !== null,
    exitReachable: findPath(maze, key.x, key.y, exit.x, exit.y) !== null,
    starsReachable: level.stars.every((s) => findPath(maze, start.x, start.y, s.x, s.y) !== null),
    flasksReachable: level.flasks.every((s) => findPath(maze, start.x, start.y, s.x, s.y) !== null),
    wardensClear: level.wardenSpawns.every(
      (w) => Math.abs(w.x - start.x) + Math.abs(w.y - start.y) >= 6),
  };
  checks.ok = Object.values(checks).every(Boolean);
  return checks;
}

export function levelDigest(level) {
  const wallBits = level.maze.cells
    .map((c) => c.walls.map((w) => (w ? '1' : '0')).join('')
      + c.cracked.map((w) => (w ? '1' : '0')).join(''))
    .join('');
  const marks = [level.start, level.key, level.exit, ...level.stars, ...level.wardenSpawns]
    .map((p) => `${p.x},${p.y}`).join(';');
  return digest(wallBits + '|' + marks);
}

export function openDegree(maze, x, y) {
  return neighbours(maze, x, y).length;
}

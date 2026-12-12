// Maze generation for the six depths.
//
// A recursive-backtracker carves a perfect maze, then a few extra walls are
// knocked through so the vault has loops — a wrong turn costs steps and oil,
// but rarely a full backtrack. Placement is distance-aware, using the same
// breadth-first search the player and wardens use:
//
//   exit   — the farthest cell from the start, so the run is a real journey
//   door   — a locked golden door ON the solution path, about 60% along it
//   key    — the farthest cell still reachable without crossing that door,
//            so the key hunt is a detour with a reason, never impossible
//   stars  — ink-stars spread over dead ends and far branches (optional score)
//   cracked— breakable walls joining cells whose detour is long, so the
//            hammer genuinely changes the route
//   traps  — ink pools on corridors, never on the start or the exit
//   wardens— spawned far from the start, on cells they can patrol from

import { DIRS, bfsDistances, bfsPath, cellIndex, edgeKeyBetween, farthestCell, inBounds } from "./pathfind.js";

function carvePerfectMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = rng.pick(options);
    walls[cell.y * cols + cell.x] &= ~chosen.dir.bit;
    walls[chosen.ny * cols + chosen.nx] &= ~chosen.dir.opposite;
    visited[chosen.ny * cols + chosen.nx] = 1;
    stack.push({ x: chosen.nx, y: chosen.ny });
  }
  return walls;
}

function knockThroughLoops(maze, count, rng) {
  let knocked = 0;
  let guard = 0;
  while (knocked < count && guard < count * 60) {
    guard += 1;
    const x = rng.int(0, maze.cols - 1);
    const y = rng.int(0, maze.rows - 1);
    const dir = rng.pick(DIRS);
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    const idx = cellIndex(maze, x, y);
    if ((maze.walls[idx] & dir.bit) === 0) continue;
    maze.walls[idx] &= ~dir.bit;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    // A loop must never offer a way around the locked golden door.
    if (maze.doorEdge && maze.exit) {
      const lockedProbe = bfsDistances(maze, maze.start.x, maze.start.y, { hasKey: false });
      if (lockedProbe[cellIndex(maze, maze.exit.x, maze.exit.y)] !== -1) {
        maze.walls[idx] |= dir.bit;
        maze.walls[cellIndex(maze, nx, ny)] |= dir.opposite;
        continue;
      }
    }
    knocked += 1;
  }
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      let open = 0;
      for (const dir of DIRS) if ((walls & dir.bit) === 0) open += 1;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Spread `count` pickups over candidate cells, preferring far-apart cells so
// collecting them means charting different wings of the vault.
function scatterPickups(maze, candidates, count, rng, taken) {
  const placed = [];
  const pool = rng.shuffle(candidates.filter((c) => !taken.has(cellIndex(maze, c.x, c.y))));
  for (const cell of pool) {
    if (placed.length >= count) break;
    const tooClose = placed.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 4);
    if (tooClose && pool.length > count * 2) continue;
    placed.push(cell);
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  // Top up without the spacing rule if the vault was stingy.
  for (const cell of pool) {
    if (placed.length >= count) break;
    const idx = cellIndex(maze, cell.x, cell.y);
    if (taken.has(idx)) continue;
    placed.push(cell);
    taken.add(idx);
  }
  return placed;
}

function chooseCrackedWalls(maze, count, rng, distances) {
  // A cracked wall is worth hammering when the walk around it is long:
  // score each interior wall by the distance gap between its two cells.
  const scored = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      for (const dir of [DIRS[1], DIRS[2]]) { // east, south: each wall once
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!inBounds(maze, nx, ny)) continue;
        if ((maze.walls[cellIndex(maze, x, y)] & dir.bit) === 0) continue;
        const edge = edgeKeyBetween(x, y, dir);
        if (edge === maze.doorEdge) continue;
        const a = distances[cellIndex(maze, x, y)];
        const b = distances[cellIndex(maze, nx, ny)];
        if (a < 0 || b < 0) continue;
        scored.push({ edge, saving: Math.abs(a - b) });
      }
    }
  }
  scored.sort((p, q) => q.saving - p.saving);
  const best = scored.slice(0, Math.max(count * 3, count));
  return new Set(rng.shuffle(best).slice(0, count).map((s) => s.edge));
}

export function generateMaze(level, rng) {
  const maze = {
    cols: level.cols,
    rows: level.rows,
    walls: carvePerfectMaze(level.cols, level.rows, rng),
    start: { x: 0, y: level.rows - 1 },
    exit: null,
    keyCell: null,
    doorEdge: null,
    doorOpen: false,
    stars: new Set(),
    oils: new Set(),
    chalks: new Set(),
    hammers: new Set(),
    traps: new Set(),
    cracked: new Set(),
    wardenSpawns: [],
    solution: [],
    solutionLength: 0,
  };
  // Exit, door and key are placed on the perfect maze first (every edge a
  // bridge, so the lock truly gates); loops are knocked through afterwards
  // under a guard that keeps the lock meaningful.
  let fromStart = bfsDistances(maze, maze.start.x, maze.start.y, { hasKey: true });
  const exit = farthestCell(maze, fromStart);
  maze.exit = { x: exit.x, y: exit.y };
  maze.solution = bfsPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  maze.solutionLength = Math.max(1, maze.solution.length - 1);

  const taken = new Set([
    cellIndex(maze, maze.start.x, maze.start.y),
    cellIndex(maze, maze.exit.x, maze.exit.y),
  ]);

  if (level.lockedDoor && maze.solution.length > 8) {
    // The locked door must genuinely gate the exit: try solution edges from
    // about 70% along the route backwards and keep the first one whose
    // removal disconnects the exit (loops knocked through earlier must not
    // offer a way around the lock).
    let placed = false;
    const candidates = [];
    for (let at = 2; at < maze.solution.length - 1; at += 1) candidates.push(at);
    candidates.sort((a, b) => Math.abs(a / maze.solution.length - 0.6)
      - Math.abs(b / maze.solution.length - 0.6));
    for (const at of candidates) {
      const before = maze.solution[at - 1];
      const after = maze.solution[at];
      const dir = DIRS.find((d) => before.x + d.dx === after.x && before.y + d.dy === after.y);
      maze.doorEdge = edgeKeyBetween(before.x, before.y, dir);
      const lockedProbe = bfsDistances(maze, maze.start.x, maze.start.y, { hasKey: false });
      if (lockedProbe[cellIndex(maze, maze.exit.x, maze.exit.y)] === -1) {
        placed = true;
        break;
      }
    }
    if (!placed) maze.doorEdge = null;
    if (maze.doorEdge) {
    // The key must be reachable without the door: search with it locked.
    const locked = bfsDistances(maze, maze.start.x, maze.start.y, { hasKey: false });
    const keySpot = farthestCell(maze, locked, taken);
    maze.keyCell = { x: keySpot.x, y: keySpot.y };
    taken.add(cellIndex(maze, maze.keyCell.x, maze.keyCell.y));
    }
  }

  knockThroughLoops(maze, level.loops, rng);
  // Placement distances assume the key is held, so pickups and wardens also
  // populate the vault beyond the golden lock.
  fromStart = bfsDistances(maze, maze.start.x, maze.start.y, { hasKey: true });
  maze.solution = bfsPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, { hasKey: true });
  maze.solutionLength = Math.max(1, maze.solution.length - 1);

  const ends = deadEnds(maze);
  const everywhere = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) everywhere.push({ x, y });
  }
  const farCells = everywhere.filter(
    (c) => fromStart[cellIndex(maze, c.x, c.y)] >= maze.solutionLength * 0.35,
  );

  for (const cell of scatterPickups(maze, ends.concat(farCells), level.stars, rng, taken)) {
    maze.stars.add(cellIndex(maze, cell.x, cell.y));
  }
  for (const cell of scatterPickups(maze, farCells, level.oils, rng, taken)) {
    maze.oils.add(cellIndex(maze, cell.x, cell.y));
  }
  for (const cell of scatterPickups(maze, everywhere, level.chalks, rng, taken)) {
    maze.chalks.add(cellIndex(maze, cell.x, cell.y));
  }
  for (const cell of scatterPickups(maze, ends.concat(farCells), level.hammers, rng, taken)) {
    maze.hammers.add(cellIndex(maze, cell.x, cell.y));
  }
  // Ink pools sit on travelled corridors: on or near the solution path,
  // but never on the start, exit, key or a pickup.
  const trapCandidates = maze.solution.slice(3, -2).concat(farCells);
  for (const cell of scatterPickups(maze, trapCandidates, level.traps, rng, taken)) {
    maze.traps.add(cellIndex(maze, cell.x, cell.y));
  }

  maze.cracked = chooseCrackedWalls(maze, level.cracked, rng, fromStart);

  if (level.wardens > 0) {
    const spawnPool = farCells.filter(
      (c) => fromStart[cellIndex(maze, c.x, c.y)] >= maze.solutionLength * 0.55,
    );
    maze.wardenSpawns = scatterPickups(maze, spawnPool, level.wardens, rng, new Set(taken));
  }

  return maze;
}

// A short human summary of a generated depth, used by the depth-clear card.
export function describeMaze(maze) {
  return {
    cells: maze.cols * maze.rows,
    solutionLength: maze.solutionLength,
    stars: maze.stars.size,
    traps: maze.traps.size,
    cracked: maze.cracked.size,
  };
}

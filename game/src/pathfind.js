// Breadth-first search over the maze grid. One engine serves four jobs:
// click-to-pathfind for the player, the moth-wardens' scent trails, the
// compass distance readout, and the generator's solvability proof.

export const DIRS = [
  { dx: 0, dy: -1, name: 'north', wall: 0 },
  { dx: 1, dy: 0, name: 'east', wall: 1 },
  { dx: 0, dy: 1, name: 'south', wall: 2 },
  { dx: -1, dy: 0, name: 'west', wall: 3 },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// A move is open when the shared wall is absent. Cracked walls count as
// closed until hammered; `throughCracked` lets the generator reason about
// shortcuts without treating them as free passages.
export function isOpen(maze, x, y, dir, throughCracked = false) {
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!inBounds(maze, nx, ny)) return false;
  const cell = maze.cells[cellIndex(maze, x, y)];
  if (!cell.walls[dir.wall]) return true;
  if (throughCracked && cell.cracked[dir.wall]) return true;
  return false;
}

export function neighbours(maze, x, y, throughCracked = false) {
  const out = [];
  for (const dir of DIRS) {
    if (isOpen(maze, x, y, dir, throughCracked)) {
      out.push({ x: x + dir.dx, y: y + dir.dy, dir });
    }
  }
  return out;
}

// Distance field from a source cell; -1 where unreachable.
export function distanceField(maze, sx, sy, throughCracked = false) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    const x = idx % maze.cols, y = Math.floor(idx / maze.cols);
    for (const n of neighbours(maze, x, y, throughCracked)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (dist[ni] === -1) { dist[ni] = dist[idx] + 1; queue.push(ni); }
    }
  }
  return dist;
}

// Shortest path as a list of cells from start (exclusive) to goal
// (inclusive), or null when the goal cannot be reached.
export function findPath(maze, sx, sy, gx, gy, throughCracked = false) {
  if (sx === gx && sy === gy) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const start = cellIndex(maze, sx, sy);
  const goal = cellIndex(maze, gx, gy);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    if (idx === goal) break;
    const x = idx % maze.cols, y = Math.floor(idx / maze.cols);
    for (const n of neighbours(maze, x, y, throughCracked)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (prev[ni] === -2) { prev[ni] = idx; queue.push(ni); }
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  for (let at = goal; at !== start; at = prev[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  return path.reverse();
}

export function farthestCell(maze, dist, taken = new Set()) {
  let best = null, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellIndex(maze, x, y);
      if (taken.has(idx)) continue;
      if (dist[idx] > bestDist) { bestDist = dist[idx]; best = { x, y, dist: bestDist }; }
    }
  }
  return best;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (neighbours(maze, x, y).length === 1) out.push({ x, y });
    }
  }
  return out;
}

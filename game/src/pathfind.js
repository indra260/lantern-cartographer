// Grid pathfinding over the maze cells. One breadth-first search powers the
// click-to-walk waypoint, the moth-warden patrols, the key/door placement in
// the generator and the screenshot autopilot, so they all agree on what a
// legal route is.

export const DIRS = [
  { name: "north", dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: "east", dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: "south", dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: "west", dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// An edge is named by its western/northern cell so both sides agree:
// "v:x,y" is the wall between (x,y) and (x+1,y); "h:x,y" between (x,y),(x,y+1).
export function edgeKeyBetween(x, y, dir) {
  if (dir.dx === 1) return "v:" + x + "," + y;
  if (dir.dx === -1) return "v:" + (x - 1) + "," + y;
  if (dir.dy === 1) return "h:" + x + "," + y;
  return "h:" + x + "," + (y - 1);
}

// Can a walker cross from (x,y) in direction dir? options:
//   hasKey   — the locked golden door may be crossed
//   broken   — Set of hammered edge keys, now open
//   forWarden— wardens never cross the locked door, key or not
export function canCross(maze, x, y, dir, options = {}) {
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (!inBounds(maze, nx, ny)) return false;
  const edge = edgeKeyBetween(x, y, dir);
  if (maze.doorEdge === edge && !maze.doorOpen) {
    return Boolean(options.hasKey) && !options.forWarden;
  }
  if (options.broken && options.broken.has(edge)) return true;
  const walls = maze.walls[cellIndex(maze, x, y)];
  return (walls & dir.bit) === 0;
}

export function openNeighbours(maze, x, y, options = {}) {
  const found = [];
  for (const dir of DIRS) {
    if (canCross(maze, x, y, dir, options)) {
      found.push({ x: x + dir.dx, y: y + dir.dy, dir });
    }
  }
  return found;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function bfsDistances(maze, startX, startY, options = {}) {
  const distances = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: startX, y: startY }];
  distances[cellIndex(maze, startX, startY)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const here = distances[cellIndex(maze, cell.x, cell.y)];
    for (const next of openNeighbours(maze, cell.x, cell.y, options)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (distances[idx] === -1) {
        distances[idx] = here + 1;
        queue.push(next);
      }
    }
  }
  return distances;
}

// Shortest cell path from start to goal, both inclusive; [] if none.
export function bfsPath(maze, startX, startY, goalX, goalY, options = {}) {
  if (startX === goalX && startY === goalY) return [{ x: startX, y: startY }];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: startX, y: startY }];
  cameFrom[cellIndex(maze, startX, startY)] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const next of openNeighbours(maze, cell.x, cell.y, options)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (cameFrom[idx] !== -2) continue;
      cameFrom[idx] = cellIndex(maze, cell.x, cell.y);
      if (next.x === goalX && next.y === goalY) {
        const path = [];
        let cursor = idx;
        while (cursor !== -1) {
          path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
          cursor = cameFrom[cursor];
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

export function farthestCell(maze, distances, exclude = new Set()) {
  let best = null;
  let bestDistance = -1;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const idx = cellIndex(maze, x, y);
      if (exclude.has(idx)) continue;
      if (distances[idx] > bestDistance) {
        bestDistance = distances[idx];
        best = { x, y, distance: distances[idx] };
      }
    }
  }
  return best;
}

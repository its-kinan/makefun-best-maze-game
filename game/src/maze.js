// Maze generation and graph queries.
//
// A maze is a cols x rows grid of cells; each cell records which of its four
// sides still has a wall. Generation is an iterative recursive-backtracker
// (long winding corridors, many dead ends to hide keys in), then a "braid"
// pass knocks out a fraction of the remaining walls so deeper vaults offer
// loops and route choices instead of one forced line.

import { randInt, shuffle } from './rng.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const key = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const cellAt = (maze, x, y) => maze.cells[y * maze.cols + x];

/** Generate a maze. braid is the fraction of dead-end walls to knock out. */
export function generateMaze(rng, cols, rows, braid = 0.12) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, visited: false });
    }
  }
  const maze = { cols, rows, cells };

  // Recursive backtracker, iterative so big vaults cannot blow the stack.
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: inBounds(maze, current.x + d.dx, current.y + d.dy)
        ? cellAt(maze, current.x + d.dx, current.y + d.dy) : null }))
      .filter((o) => o.next && !o.next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { d, next } = options[randInt(rng, options.length)];
    current[d.wall] = false;
    next[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: open extra loops, preferring dead ends, so the warden can cut
  // corners and the player can choose a route instead of backtracking.
  const deadEnds = shuffle(rng, cells.filter((c) => openSides(c) === 1));
  for (const cell of deadEnds) {
    if (rng() > braid) continue;
    const walled = DIRS.filter((d) => cell[d.wall]
      && inBounds(maze, cell.x + d.dx, cell.y + d.dy));
    if (walled.length === 0) continue;
    const d = walled[randInt(rng, walled.length)];
    cell[d.wall] = false;
    cellAt(maze, cell.x + d.dx, cell.y + d.dy)[d.opposite] = false;
  }

  for (const cell of cells) delete cell.visited;
  return maze;
}

export function openSides(cell) {
  return (cell.n ? 0 : 1) + (cell.e ? 0 : 1) + (cell.s ? 0 : 1) + (cell.w ? 0 : 1);
}

/** Neighbours reachable through open passages, optionally treating some cells as blocked. */
export function openNeighbours(maze, x, y, blocked = null) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const d of DIRS) {
    if (cell[d.wall]) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(key(nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

/**
 * Breadth-first distances from a start cell. `blocked` is a Set of "x,y"
 * keys that cannot be entered. Returns a Map of "x,y" -> steps.
 */
export function bfsDistances(maze, start, blocked = null) {
  const dist = new Map([[key(start.x, start.y), 0]]);
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(key(cur.x, cur.y));
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const k = key(next.x, next.y);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

/** Shortest path (list of cells, start first) or null when unreachable. */
export function bfsPath(maze, start, goal, blocked = null) {
  if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];
  const prev = new Map([[key(start.x, start.y), null]]);
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const k = key(next.x, next.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [{ x: goal.x, y: goal.y }];
        let p = cur;
        while (p) {
          path.unshift({ x: p.x, y: p.y });
          p = prev.get(key(p.x, p.y));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

/** All dead-end cells (exactly one open side), excluding the given keys. */
export function deadEndCells(maze, exclude = new Set()) {
  return maze.cells.filter((c) => openSides(c) === 1 && !exclude.has(key(c.x, c.y)));
}

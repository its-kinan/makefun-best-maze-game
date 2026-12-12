// Building one vault: maze plus everything placed inside it.
//
// Placement is the game design. Gates sit ON the shortest route to the exit,
// so they cannot be walked around; each key hides in a dead end in the region
// reachable before its gate, so the route out always detours. Gems reward the
// remaining dead ends, oil flasks sit off the main line, flooded cells slow
// you down, and the Warden wakes in the far corner. All of it is derived
// from the level seed, so a vault is identical every time it is built.

import { makeRng, shuffle } from './rng.js';
import { bfsDistances, bfsPath, deadEndCells, generateMaze, key } from './maze.js';
import { GATE_KINDS, levelConfig } from './levels.js';

/**
 * Build the full level state for a seed + 0-based level index.
 * Returns plain data; game.js owns the mutable run state on top of it.
 */
export function buildLevel(seed, levelIndex) {
  const config = levelConfig(levelIndex);
  const rng = makeRng(seed);
  const maze = generateMaze(rng, config.cols, config.rows, config.braid);

  const start = { x: 0, y: config.rows - 1 };
  const exit = { x: config.cols - 1, y: 0 };
  const solution = bfsPath(maze, start, exit);
  const onSolution = new Set(solution.map((c) => key(c.x, c.y)));
  const reserved = new Set([key(start.x, start.y), key(exit.x, exit.y)]);

  // Gates bar the solution path itself, spaced along its length.
  const gateFractions = config.gates === 1 ? [0.52] : [0.36, 0.7];
  const gates = gateFractions.map((fraction, i) => {
    let at = Math.round(fraction * (solution.length - 1));
    at = Math.max(3, Math.min(solution.length - 4, at));
    while (reserved.has(key(solution[at].x, solution[at].y))) at++;
    const cell = solution[at];
    reserved.add(key(cell.x, cell.y));
    return { x: cell.x, y: cell.y, kind: GATE_KINDS[i], open: false };
  });
  const gateKeys = new Set(gates.map((g) => key(g.x, g.y)));

  // Each key hides before its gate: reachable from the start without passing
  // that gate (earlier gates count as passable, you hold their keys by then),
  // preferably in a dead end far off the solution line.
  const keys = gates.map((gate, i) => {
    const blocked = new Set(gates.slice(i).map((g) => key(g.x, g.y)));
    const reachable = bfsDistances(maze, start, blocked);
    const earlier = new Set(gates.slice(0, i).map((g) => key(g.x, g.y)));
    const candidates = deadEndCells(maze, reserved)
      .filter((c) => reachable.has(key(c.x, c.y)) && !earlier.has(key(c.x, c.y)))
      .sort((a, b) => scoreKeySpot(b) - scoreKeySpot(a));
    function scoreKeySpot(c) {
      const dist = reachable.get(key(c.x, c.y));
      const offLine = onSolution.has(key(c.x, c.y)) ? -1000 : 0;
      return dist + offLine + rng() * 6;
    }
    const spot = candidates[0] ?? solution[Math.max(1, Math.floor(solution.length / 4))];
    reserved.add(key(spot.x, spot.y));
    return { x: spot.x, y: spot.y, kind: gate.kind, taken: false };
  });

  // Gems in the leftover dead ends first, then quiet corners off the line.
  const gemSpots = shuffle(rng, deadEndCells(maze, reserved))
    .concat(shuffle(rng, maze.cells.filter((c) =>
      !reserved.has(key(c.x, c.y)) && !onSolution.has(key(c.x, c.y)))));
  const gems = [];
  for (const spot of gemSpots) {
    if (gems.length >= config.gems) break;
    if (reserved.has(key(spot.x, spot.y))) continue;
    reserved.add(key(spot.x, spot.y));
    gems.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Oil flasks: reachable without any key, so a dark lantern is recoverable.
  const noGate = bfsDistances(maze, start, gateKeys);
  const oilSpots = shuffle(rng, maze.cells.filter((c) =>
    !reserved.has(key(c.x, c.y)) && noGate.has(key(c.x, c.y)) && noGate.get(key(c.x, c.y)) > 4));
  const oilFlasks = [];
  for (const spot of oilSpots) {
    if (oilFlasks.length >= config.oilFlasks) break;
    reserved.add(key(spot.x, spot.y));
    oilFlasks.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Flooded corridors: wading is slow, so water is a route-planning cost.
  const flooded = new Set();
  for (const cell of maze.cells) {
    const k = key(cell.x, cell.y);
    if (reserved.has(k) || gateKeys.has(k)) continue;
    if (rng() < config.flooded) flooded.add(k);
  }

  // The Warden wakes far from the keeper, never on the exit stair.
  const fromStart = bfsDistances(maze, start);
  let wardenSpawn = { x: config.cols - 1, y: config.rows - 1 };
  let best = -1;
  for (const cell of maze.cells) {
    if (cell.x === exit.x && cell.y === exit.y) continue;
    const d = fromStart.get(key(cell.x, cell.y)) ?? 0;
    if (d > best) {
      best = d;
      wardenSpawn = { x: cell.x, y: cell.y };
    }
  }

  return {
    config, maze, start, exit, solution, gates, keys, gems, oilFlasks,
    flooded, wardenSpawn,
  };
}

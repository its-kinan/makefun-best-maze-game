// Deterministic randomness: every maze, placement and stone speckle in
// Lanterndeep comes from a seeded generator, so a seed always rebuilds the
// exact same vault. Nothing in the game calls Math.random() for world state.

/** mulberry32: small, fast, good-enough seeded PRNG returning [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n) from an rng stream. */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Pick one element of a non-empty array. */
export function pick(rng, arr) {
  return arr[randInt(rng, arr.length)];
}

/** Fisher-Yates shuffle driven by the seeded rng; returns the same array. */
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Stable 2D hash in [0, 1) for a cell coordinate and a salt. Rendering uses
 * this for per-stone variation so textures never shimmer between frames.
 */
export function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Derive a child seed for one level of a run from the run seed. */
export function levelSeed(runSeed, levelIndex) {
  return (Math.imul(runSeed ^ 0x9e3779b9, 2654435761) + levelIndex * 40503) >>> 0;
}

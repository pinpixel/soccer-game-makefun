/**
 * random.js — seeded randomness for ROAR LEAGUE.
 *
 * All randomness in the sim and render flows through a seeded mulberry32
 * generator stored on the state object (`state.rng`). That keeps matches,
 * photo-mode staging, and replays deterministic for a given seed.
 * Math.random is never used here.
 */

/** mulberry32: a small, fast, seedable PRNG. Returns a function () => [0, 1). */
export function mulberry32(seed) {
  // Guard: a non-finite or zero seed would still work, but pin it to 1 so
  // every seed maps to a well-defined stream (seed 7 is the default).
  let a = (Number.isFinite(seed) ? Math.floor(seed) : 1) >>> 0;
  if (a === 0) a = 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max) using the given rng function. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] inclusive using the given rng function. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element from an array using the given rng function. */
export function pick(rng, arr) {
  if (!arr || arr.length === 0) return undefined;
  return arr[Math.floor(rng() * arr.length)];
}

/** Fisher–Yates shuffle (returns a new array, does not mutate the input). */
export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** True with probability p (0..1) using the given rng function. */
export function chance(rng, p) {
  return rng() < p;
}

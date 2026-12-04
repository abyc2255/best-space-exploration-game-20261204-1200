// random.js — small seeded generator for Starlight Salvage.
// Every map is built from one integer seed, so ?seed=N always builds the
// same starfield, sites and asteroids. No Math.random anywhere in the sim.

/** mulberry32: a tiny deterministic PRNG. Returns a function giving [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn an arbitrary seed string into a 32-bit integer. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A random float in [min, max) from rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** A random integer in [min, max] from rng. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of an array with rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

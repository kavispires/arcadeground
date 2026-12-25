/** Seeded mulberry32 whose whole state is one integer, so it lives inside the battle state. */

/** Advances `holder.rngState` and returns a float in [0, 1). */
export function random(holder: { rngState: number }): number {
  holder.rngState = (holder.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(holder.rngState ^ (holder.rngState >>> 15), 1 | holder.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomInt(holder: { rngState: number }, maxExclusive: number): number {
  return Math.floor(random(holder) * maxExclusive);
}

export function randomRange(holder: { rngState: number }, min: number, max: number): number {
  return min + random(holder) * (max - min);
}

/** Picks one element uniformly; the array must not be empty. */
export function pick<T>(holder: { rngState: number }, items: readonly T[]): T {
  return items[randomInt(holder, items.length)];
}

/** Fisher–Yates shuffle in place. */
export function shuffle<T>(holder: { rngState: number }, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * A fresh, unpredictable 32-bit seed for a new save: `crypto.getRandomValues` where available,
 * falling back to the clock.
 */
export function freshSeed(): number {
  try {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0] >>> 0;
  } catch {
    return (Date.now() ^ 0x9e3779b9) >>> 0;
  }
}

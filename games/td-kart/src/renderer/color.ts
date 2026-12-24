/** Colour helpers shared by the floor and billboard renderers. No DOM. */

/** '#rrggbb' -> little-endian ABGR word for a Uint32Array view over ImageData. */
export function rgba32(hex: string, alpha = 255): number {
  const v = Number.parseInt(hex.slice(1, 7), 16);
  const r = (v >> 16) & 255;
  const g = (v >> 8) & 255;
  const b = v & 255;
  return ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Mixes two ABGR words; t = 0 gives `a`. */
export function mix32(a: number, b: number, t: number): number {
  const ar = a & 255;
  const ag = (a >> 8) & 255;
  const ab = (a >> 16) & 255;
  const r = Math.round(ar + ((b & 255) - ar) * t);
  const g = Math.round(ag + (((b >> 8) & 255) - ag) * t);
  const bl = Math.round(ab + (((b >> 16) & 255) - ab) * t);
  return ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0;
}

/** Cheap deterministic 2D hash in 0..1 for texture noise. */
export function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const RAINBOW = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
];

/** Distance below which a pixel counts as the magenta key (#FF00FF). */
export const CHROMA_TOLERANCE = 35;

function keyDistance(r: number, g: number, b: number): number {
  return Math.hypot(255 - r, g, 255 - b);
}

/** True when pixel (0, 0) is opaque, near-pure magenta, meaning the sheet uses a chroma background. */
export function hasMagentaBackground(data: Uint8ClampedArray): boolean {
  return data[3] > 200 && keyDistance(data[0], data[1], data[2]) < CHROMA_TOLERANCE;
}

/** Makes near-magenta pixels transparent in place; returns how many were keyed out. */
export function chromaKey(data: Uint8ClampedArray, tolerance = CHROMA_TOLERANCE): number {
  let keyed = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0 && keyDistance(data[i], data[i + 1], data[i + 2]) < tolerance) {
      data[i + 3] = 0;
      keyed += 1;
    }
  }
  return keyed;
}

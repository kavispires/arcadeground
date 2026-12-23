import { describe, expect, it } from 'vitest';
import { chromaKey, hasMagentaBackground } from './chroma';

describe('chroma key', () => {
  it('detects a magenta corner and keys out near-magenta pixels only', () => {
    const data = new Uint8ClampedArray([
      255, 0, 255, 255, 250, 10, 245, 255, 30, 200, 90, 255, 255, 0, 255, 0,
    ]);
    expect(hasMagentaBackground(data)).toBe(true);
    expect(chromaKey(data)).toBe(2);
    expect([data[3], data[7], data[11]]).toEqual([0, 0, 255]);
  });

  it('leaves sheets with a real alpha background alone', () => {
    expect(hasMagentaBackground(new Uint8ClampedArray([0, 0, 0, 0]))).toBe(false);
  });
});

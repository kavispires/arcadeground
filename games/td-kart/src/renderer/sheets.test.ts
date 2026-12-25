import { describe, expect, it } from 'vitest';
import { customRows } from './sheets';

describe('custom sheets drawn before the sheet grew', () => {
  it('keep their rows and leave the newer rows procedural', () => {
    // The user's 4x2 items PNG and slightly oversized square 4x4 objects PNG.
    expect(customRows('items', 512, 256)).toBe(2);
    expect(customRows('objects', 520, 520)).toBe(4);
    expect(customRows('items', 512, 384)).toBe(3);
    expect(customRows('objects', 1024, 1280)).toBe(5);
  });
});

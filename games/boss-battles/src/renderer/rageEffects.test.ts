import { describe, expect, it } from 'vitest';
import { rageLevel, rageTempo } from './rageEffects';

describe('rage effects', () => {
  it('follows the spec tint and tempo steps', () => {
    expect([1, 2, 3].map((p) => rageLevel(p, false).tint)).toEqual([0, 0.12, 0.25]);
    expect([1, 2, 3].map((p) => rageTempo(p, false))).toEqual([1, 1.12, 1.25]);
    expect([1, 2, 3, 4].map((p) => rageLevel(p, true).tint)).toEqual([0, 0.1, 0.18, 0.26]);
    expect(rageLevel(5, true).rainbow).toBe(true);
    expect([1, 2, 3, 4, 5].map((p) => rageTempo(p, true))).toEqual([1, 1.08, 1.16, 1.24, 1.32]);
  });
});

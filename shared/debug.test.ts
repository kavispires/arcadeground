import { describe, expect, it } from 'vitest';
import { isDebugMode } from './debug';

describe('isDebugMode', () => {
  it.each(['localhost', '127.0.0.1', '[::1]'])('is on for %s', (hostname) => {
    expect(isDebugMode({ hostname, search: '' })).toBe(true);
  });

  it('is on elsewhere only with debug=true', () => {
    const hostname = 'www.kavispires.com';
    expect(isDebugMode({ hostname, search: '' })).toBe(false);
    expect(isDebugMode({ hostname, search: '?admin=true' })).toBe(false);
    expect(isDebugMode({ hostname, search: '?debug=1' })).toBe(false);
    expect(isDebugMode({ hostname, search: '?x=1&debug=true' })).toBe(true);
  });
});

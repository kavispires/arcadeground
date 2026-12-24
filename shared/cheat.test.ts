import { describe, expect, it, vi } from 'vitest';
import { CheatCode, KEY_CHEAT_CODE, PAD_CHEAT_CODE } from './cheat';

const BUMPER: Record<string, number> = { L: 4, R: 5 };
const padWith = (letter: string | null) =>
  ({
    buttons: Array.from({ length: 6 }, (_, i) => ({ pressed: letter !== null && BUMPER[letter] === i })),
  }) as unknown as Gamepad;

const typeKeys = (cheat: CheatCode, letters: string, repeat = false, active = true) =>
  [...letters].map((letter) => cheat.key(`Key${letter}`, repeat, active));

describe('CheatCode', () => {
  it('fires on S K I P typed and reports the completing key', () => {
    const onEnter = vi.fn();
    const cheat = new CheatCode(onEnter);
    const results = typeKeys(cheat, `AB${KEY_CHEAT_CODE}`);
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(results.at(-1)).toBe(true);
    expect(results.slice(0, -1).every((r) => !r)).toBe(true);
  });

  it('fires on L R L R pressed on the bumpers', () => {
    const onEnter = vi.fn();
    const cheat = new CheatCode(onEnter);
    for (const letter of PAD_CHEAT_CODE) {
      cheat.pad(padWith(letter));
      cheat.pad(padWith(letter)); // still held: not a new press
      cheat.pad(padWith(null));
    }
    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it('ignores typos, key repeats and presses while inactive', () => {
    const onEnter = vi.fn();
    const cheat = new CheatCode(onEnter);
    typeKeys(cheat, 'SKIO');
    typeKeys(cheat, KEY_CHEAT_CODE, false, false);
    typeKeys(cheat, KEY_CHEAT_CODE, true);
    for (const letter of 'LRRL') {
      cheat.pad(padWith(letter));
      cheat.pad(padWith(null));
    }
    expect(onEnter).not.toHaveBeenCalled();
  });
});

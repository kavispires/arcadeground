import { describe, expect, it, vi } from 'vitest';
import { CHEAT_CODE, CheatCode } from './cheat';

const PAD_INDEX: Record<string, number> = { A: 0, B: 1, X: 2, Y: 3 };
const padWith = (letter: string | null) =>
  ({
    buttons: [0, 1, 2, 3].map((i) => ({ pressed: letter !== null && PAD_INDEX[letter] === i })),
  }) as unknown as Gamepad;

describe('CheatCode', () => {
  it('fires once per completed XYBAXYBA, typed or pressed on the pad', () => {
    const onEnter = vi.fn();
    const cheat = new CheatCode(onEnter);
    for (const letter of `AB${CHEAT_CODE}`) cheat.key(`Key${letter}`);
    expect(onEnter).toHaveBeenCalledTimes(1);
    for (const letter of CHEAT_CODE) {
      cheat.pad(padWith(letter));
      cheat.pad(padWith(letter)); // still held: not a new press
      cheat.pad(padWith(null));
    }
    expect(onEnter).toHaveBeenCalledTimes(2);
  });

  it('ignores typos, key repeats and presses while inactive', () => {
    const onEnter = vi.fn();
    const cheat = new CheatCode(onEnter);
    for (const letter of 'XYBAXYAB') cheat.key(`Key${letter}`);
    for (const letter of CHEAT_CODE) cheat.key(`Key${letter}`, false, false);
    for (const letter of CHEAT_CODE) cheat.key(`Key${letter}`, true);
    expect(onEnter).not.toHaveBeenCalled();
  });
});

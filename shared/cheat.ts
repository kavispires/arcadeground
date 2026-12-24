import { padPressed } from './gamepad';

/** The debug auto-win: X Y B A X Y B A on the pad's face buttons, or those letter keys. */
export const CHEAT_CODE = 'XYBAXYBA';

const PAD_FACE: [number, string][] = [
  [0, 'A'],
  [1, 'B'],
  [2, 'X'],
  [3, 'Y'],
];
const KEY_FACE: Record<string, string> = { KeyA: 'A', KeyB: 'B', KeyX: 'X', KeyY: 'Y' };

/**
 * Watches face-button presses for `CHEAT_CODE` and calls `onEnter` when it is completed. Feed it every
 * key press (`key`) and every gamepad poll (`pad`); presses while `active` is false (e.g. paused) don't count.
 * Games create one only in debug mode (`isDebugMode()`).
 */
export class CheatCode {
  private typed = '';
  private padHeld = new Set<number>();

  constructor(private readonly onEnter: () => void) {}

  key(code: string, repeat = false, active = true): void {
    const letter = KEY_FACE[code];
    if (letter && !repeat && active) this.push(letter);
  }

  pad(pad: Gamepad | null, active = true): void {
    for (const [index, letter] of PAD_FACE) {
      if (!padPressed(pad, index)) this.padHeld.delete(index);
      else if (!this.padHeld.has(index)) {
        this.padHeld.add(index);
        if (active) this.push(letter);
      }
    }
  }

  private push(letter: string): void {
    this.typed = (this.typed + letter).slice(-CHEAT_CODE.length);
    if (this.typed !== CHEAT_CODE) return;
    this.typed = '';
    this.onEnter();
  }
}

import { padPressed } from './gamepad';

/** The debug auto-win typed on the keyboard: S K I P. */
export const KEY_CHEAT_CODE = 'SKIP';
/** The debug auto-win on a gamepad: L R L R on the bumpers (LB, RB). */
export const PAD_CHEAT_CODE = 'LRLR';

const PAD_BUTTONS: [number, string][] = [
  [4, 'L'],
  [5, 'R'],
];

/**
 * Watches for the keyboard code (`KEY_CHEAT_CODE`) and the gamepad code (`PAD_CHEAT_CODE`) and calls
 * `onEnter` when either is completed. Feed it every key press (`key`, before handling pause, so the
 * code's last letter can't pause instead) and every gamepad poll (`pad`); presses while `active` is false
 * (e.g. paused) don't count. Games create one only in debug mode (`isDebugMode()`).
 */
export class CheatCode {
  private typed = '';
  private padTyped = '';
  private padHeld = new Set<number>();

  constructor(private readonly onEnter: () => void) {}

  /** Returns true when this key completed the code (the caller should then ignore the key). */
  key(code: string, repeat = false, active = true): boolean {
    if (repeat || !active || !code.startsWith('Key')) return false;
    this.typed = (this.typed + code.slice(3)).slice(-KEY_CHEAT_CODE.length);
    return this.check('typed', KEY_CHEAT_CODE);
  }

  pad(pad: Gamepad | null, active = true): void {
    for (const [index, letter] of PAD_BUTTONS) {
      if (!padPressed(pad, index)) this.padHeld.delete(index);
      else if (!this.padHeld.has(index)) {
        this.padHeld.add(index);
        if (!active) continue;
        this.padTyped = (this.padTyped + letter).slice(-PAD_CHEAT_CODE.length);
        this.check('padTyped', PAD_CHEAT_CODE);
      }
    }
  }

  private check(buffer: 'typed' | 'padTyped', target: string): boolean {
    if (this[buffer] !== target) return false;
    this[buffer] = '';
    this.onEnter();
    return true;
  }
}

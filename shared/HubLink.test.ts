import { describe, expect, it } from 'vitest';
import { bumpersChord } from './HubLink';

const pad = (...down: number[]) =>
  ({ buttons: Array.from({ length: 6 }, (_, i) => ({ pressed: down.includes(i) })) }) as unknown as Gamepad;

/** Feeds polls through the chord detector the way HubLink does, starting as if the chord were held. */
function fires(polls: Gamepad[]): boolean[] {
  let held = true;
  return polls.map((p) => {
    const chord = bumpersChord(p, held);
    held = chord.held;
    return chord.fire;
  });
}

describe('LB + RB hub shortcut', () => {
  it('fires when both bumpers become held together', () => {
    expect(fires([pad(), pad(4), pad(4, 5), pad(4, 5)])).toEqual([false, false, true, false]);
  });

  it('ignores a chord already held when the screen appears', () => {
    expect(fires([pad(4, 5), pad(4, 5), pad(), pad(4, 5)])).toEqual([false, false, false, true]);
  });

  it('never fires on the L R L R cheat (one bumper at a time)', () => {
    expect(fires([pad(), pad(4), pad(), pad(5), pad(), pad(4), pad(), pad(5)]).some(Boolean)).toBe(false);
  });
});

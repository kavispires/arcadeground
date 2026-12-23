import { INPUT_BUFFER_FRAMES, LONG_MOTION_BUFFER_FRAMES } from './constants';
import type { Button, Dir, DirPress, Facing, InputFrame, Motion } from './types';

export const BUTTONS: readonly Button[] = ['lp', 'hp', 'lk', 'hk'];
/** When several attack buttons land on the same frame, the strongest wins. */
const BUTTON_PRIORITY: readonly Button[] = ['hk', 'hp', 'lk', 'lp'];

export const EMPTY_INPUT: InputFrame = Object.freeze({
  left: false,
  right: false,
  up: false,
  down: false,
  lp: false,
  hp: false,
  lk: false,
  hk: false,
  block: false,
  run: false,
});

export function forwardHeld(input: InputFrame, facing: Facing): boolean {
  return facing === 1 ? input.right && !input.left : input.left && !input.right;
}

export function backHeld(input: InputFrame, facing: Facing): boolean {
  return facing === 1 ? input.left && !input.right : input.right && !input.left;
}

/** Facing-relative directions newly pressed this frame. */
export function newDirPresses(input: InputFrame, prev: InputFrame, facing: Facing): Dir[] {
  const dirs: Dir[] = [];
  const fwd = facing === 1 ? 'right' : 'left';
  const back = facing === 1 ? 'left' : 'right';
  if (input[fwd] && !prev[fwd]) dirs.push('F');
  if (input[back] && !prev[back]) dirs.push('B');
  if (input.down && !prev.down) dirs.push('D');
  if (input.up && !prev.up) dirs.push('U');
  return dirs;
}

export function pressedButton(input: InputFrame, prev: InputFrame): Button | null {
  for (const button of BUTTON_PRIORITY) if (input[button] && !prev[button]) return button;
  return null;
}

/** Appends this frame's direction presses and drops anything older than the buffer window. */
export function recordDirections(buffer: DirPress[], dirs: Dir[], frame: number): DirPress[] {
  const kept = buffer.filter((entry) => frame - entry.frame <= LONG_MOTION_BUFFER_FRAMES);
  for (const dir of dirs) kept.push({ dir, frame });
  return kept;
}

/** Match the most recent taps in order. A diagonal can satisfy one tap, never two. */
export function matchesMotion(buffer: readonly DirPress[], motion: Motion, frame: number): boolean {
  const window = motion.length === 2 ? INPUT_BUFFER_FRAMES : LONG_MOTION_BUFFER_FRAMES;
  let index = buffer.length - 1;
  const last = buffer[index];
  if (!last || frame - last.frame > INPUT_BUFFER_FRAMES) return false;

  for (let tap = motion.length - 1; tap >= 0; tap--) {
    const edge = buffer[index];
    if (!edge || frame - edge.frame > window) return false;

    let matched = false;
    while (buffer[index]?.frame === edge.frame) {
      if (buffer[index].dir === motion[tap]) matched = true;
      index--;
    }
    if (!matched) return false;
  }
  return true;
}

export function mirrorInput(input: InputFrame): InputFrame {
  return { ...input, left: input.right, right: input.left };
}

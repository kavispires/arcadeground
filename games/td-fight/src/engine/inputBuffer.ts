import { INPUT_BUFFER_FRAMES } from './constants';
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
  const kept = buffer.filter((entry) => frame - entry.frame <= INPUT_BUFFER_FRAMES);
  for (const dir of dirs) kept.push({ dir, frame });
  return kept;
}

const MOTION_DIRS: Record<Motion, [Dir, Dir]> = {
  BF: ['B', 'F'],
  DF: ['D', 'F'],
  DD: ['D', 'D'],
};

/** True when the last two buffered presses spell the motion within the buffer window. */
export function matchesMotion(buffer: readonly DirPress[], motion: Motion, frame: number): boolean {
  const recent = buffer.filter((entry) => frame - entry.frame <= INPUT_BUFFER_FRAMES);
  if (recent.length < 2) return false;
  const [first, second] = MOTION_DIRS[motion];
  const last = recent[recent.length - 1];
  if (last.dir !== second) return false;
  for (let i = recent.length - 2; i >= 0; i--) {
    const entry = recent[i];
    if (entry.dir === first && (first !== second || entry.frame < last.frame)) return true;
    // A stray up press breaks a motion; other directions in between (e.g. diagonals) are fine.
    if (entry.dir === 'U') return false;
  }
  return false;
}

export function mirrorInput(input: InputFrame): InputFrame {
  return { ...input, left: input.right, right: input.left };
}

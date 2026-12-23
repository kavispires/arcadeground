import type { GamePhase, Player } from '../engine/types';

/**
 * Bia's sprite sheet layout (`assets/bia/sheet-<outfit>.png`): a 4×3 grid of 128px cells, all facing right, read
 * left to right, top to bottom. Each cell maps to 32×32 arena pixels (4 sheet px per arena px) with Bia's
 * feet on the bottom-center; she should stand about 112px tall, matching her 20×28 play box.
 */
export const BIA_CELL = 128;
export const BIA_COLUMNS = 4;
export const BIA_ROWS = 3;
/** Arena pixels one cell covers. */
export const BIA_DRAW_SIZE = 32;

export const BIA_FRAMES = [
  'idle 1',
  'idle 2',
  'run 1',
  'run 2',
  'run 3',
  'run 4',
  'climb 1',
  'climb 2',
  'shoot',
  'fall',
  'hit',
  'cheer',
] as const;

const frame = (name: (typeof BIA_FRAMES)[number]) => BIA_FRAMES.indexOf(name);

/** Which cell to draw for Bia's current state. */
export function biaFrame(player: Player, phase: GamePhase, y: number, time: number): number {
  if (phase === 'stage_clear' || phase === 'victory') return frame('cheer');
  switch (player.state) {
    case 'hit':
      return frame('hit');
    case 'climb':
      return frame('climb 1') + (Math.floor(y / 6) % 2 === 0 ? 0 : 1);
    case 'fall':
      return frame('fall');
    case 'run':
      return player.shootLockTimer > 0 || player.spraying
        ? frame('shoot')
        : frame('run 1') + (Math.floor(time * 10) % 4);
    case 'shoot':
      return frame('shoot');
    default:
      return player.shootLockTimer > 0 || player.spraying
        ? frame('shoot')
        : frame('idle 1') + (Math.floor(time * 2) % 2);
  }
}

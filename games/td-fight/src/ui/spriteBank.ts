import { SpriteBank } from '../renderer/spriteLoader';

let bank: SpriteBank | null = null;

/** One shared sprite bank so generated and loaded sheets survive between matches. */
export function spriteBank(): SpriteBank {
  bank ??= new SpriteBank();
  return bank;
}

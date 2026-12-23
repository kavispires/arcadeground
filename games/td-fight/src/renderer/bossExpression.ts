import type { BossState } from '../engine/types';

/** Yvolanda's faces, in reading order of the 2×2 `assets/boss/expressions.png` sheet. */
export const BOSS_EXPRESSIONS = ['normal', 'evil', 'hurt', 'defeated'] as const;
export type BossExpression = (typeof BOSS_EXPRESSIONS)[number];

export const BOSS_EXPRESSION_HINTS: Record<BossExpression, string> = {
  normal: 'Smug, floating around',
  evil: 'Winding up an attack · all of phase 3',
  hurt: 'Just got kicked · dizzy',
  defeated: 'K.O.',
};

const CALM_ACTIONS = new Set<BossState['action']>(['patrol', 'recover']);

export function bossExpression(boss: BossState): BossExpression {
  if (boss.action === 'ko') return 'defeated';
  if (boss.action === 'dizzy' || boss.hurtTimer > 0) return 'hurt';
  if (boss.phase === 3 || !CALM_ACTIONS.has(boss.action)) return 'evil';
  return 'normal';
}

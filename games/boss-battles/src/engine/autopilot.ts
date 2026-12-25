import { FIXED_DT } from './constants';
import { NO_INPUT, stepBattle } from './simulation';
import type { BattleState, InputState } from './types';

/**
 * Demo-mode pilot: every few frames it rehearses a handful of short input plans on a copy of
 * the battle and follows the one that hurts the boss most without getting the hero hit.
 */
export type Autopilot = { next(s: BattleState): InputState };

type Plan = { moveX: number; jump: boolean; hold: boolean; fire: boolean; duck: boolean };

const HORIZON = 0.7;
const REPLAN_STEPS = 6;
const PLANS: Plan[] = [];
for (const moveX of [-1, 0, 1]) {
  PLANS.push({ moveX, jump: false, hold: false, fire: false, duck: false });
  PLANS.push({ moveX, jump: true, hold: true, fire: false, duck: false });
  PLANS.push({ moveX, jump: true, hold: false, fire: false, duck: false });
  PLANS.push({ moveX, jump: false, hold: false, fire: true, duck: false });
}
PLANS.push({ moveX: 0, jump: false, hold: false, fire: false, duck: true });

function inputAt(plan: Plan, step: number): InputState {
  return {
    ...NO_INPUT,
    moveX: plan.moveX,
    duck: plan.duck,
    runHeld: plan.moveX !== 0,
    jumpPressed: plan.jump && step === 0,
    jumpHeld: plan.jump && (plan.hold || step < 4),
    firePressed: plan.fire && step % 15 === 0,
  };
}

const TIER_VALUE = { small: 0, big: 1, powered: 2 } as const;

function score(before: BattleState, plan: Plan, home: number): number {
  const s = structuredClone(before);
  s.events = [];
  const steps = Math.round(HORIZON / FIXED_DT);
  let hurtAt = -1;
  for (let i = 0; i < steps; i++) {
    stepBattle(s, inputAt(plan, i));
    if (hurtAt < 0 && s.events.some((e) => e.type === 'player_hurt' || e.type === 'stunned')) hurtAt = i;
    if (s.phase === 'won' || s.phase === 'lost') break;
  }
  const p = s.player;
  const b = s.boss;
  let value = 0;
  if (s.phase === 'won') value += 10_000;
  if (s.phase === 'lost' || p.ko) value -= 10_000;
  if (hurtAt >= 0) value -= 3000 - hurtAt * 10;
  value += (before.boss.hp - b.hp) * 60;
  value += (TIER_VALUE[p.tier] - TIER_VALUE[before.player.tier]) * 400;
  value += (p.starTimer > 0 ? 1 : 0) * 300;
  // Drift toward something worth reaching: the axe, a dropped item, or the boss's head.
  const target = s.axe ? s.axe.x : (s.items[0]?.x ?? b.x);
  value -= Math.abs(p.x - target) * (s.axe || s.items.length ? 1.2 : 0.35);
  value -= Math.abs(p.x - home) * 0.05;
  if (s.block) value -= Math.abs(p.x - s.block.x) * 0.3;
  if (plan.fire && before.player.tier !== 'powered') value -= 5;
  return value;
}

export function createAutopilot(): Autopilot {
  let plan: Plan = PLANS[0];
  let step = 0;
  return {
    next(s) {
      if (s.phase !== 'fighting' && s.phase !== 'axe' && s.phase !== 'phase_shift') {
        step = 0;
        return NO_INPUT;
      }
      if (step % REPLAN_STEPS === 0) {
        let best = -Infinity;
        for (const candidate of PLANS) {
          const value = score(s, candidate, s.boss.x);
          if (value > best) {
            best = value;
            plan = candidate;
          }
        }
        step = 0;
      }
      return inputAt(plan, step++);
    },
  };
}

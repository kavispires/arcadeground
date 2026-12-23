import { isGrounded } from './combat';
import { getFighter } from './fighters';
import { EMPTY_INPUT } from './inputBuffer';
import { getMove } from './moves';
import { random, randomInt } from './prng';
import type {
  Button,
  FighterAction,
  FighterState,
  InputFrame,
  MatchState,
  Motion,
  MotionDir,
  Slot,
  SpecialInput,
} from './types';

/** Facing-relative intent: `f`/`b` are toward/away from the opponent. */
interface Intent {
  f?: boolean;
  b?: boolean;
  d?: boolean;
  u?: boolean;
  button?: Button;
  block?: boolean;
  run?: boolean;
}

interface Snapshot {
  x: number;
  y: number;
  action: FighterAction;
  moveId: string | null;
  moveFrame: number;
  grounded: boolean;
  incomingProjectile: number | null;
}

export interface AiState {
  rngState: number;
  difficulty: number;
  reactionFrames: number;
  history: Snapshot[];
  plan: Intent[];
  cooldown: number;
}

/** Difficulty 0..1: reaction lerps 33 → 11 frames (0.55 s → 0.18 s). */
export function createAi(seed: number, difficulty: number): AiState {
  const d = Math.max(0, Math.min(1, difficulty));
  return {
    rngState: seed >>> 0,
    difficulty: d,
    reactionFrames: Math.round(33 + (11 - 33) * d),
    history: [],
    plan: [],
    cooldown: 0,
  };
}

/** Arcade matches 1–7 map to difficulty 0..1. */
export function ladderDifficulty(matchIndex: number): number {
  return Math.max(0, Math.min(1, matchIndex / 6));
}

function snapshot(state: MatchState, me: FighterState, opp: FighterState): Snapshot {
  let incoming: number | null = null;
  for (const p of state.projectiles) {
    if (p.ownerSlot !== opp.slot) continue;
    const toward = Math.sign(me.x - p.x) === Math.sign(p.vx);
    const dist = Math.abs(me.x - p.x);
    if (toward && (incoming === null || dist < incoming)) incoming = dist;
  }
  return {
    x: opp.x,
    y: opp.y,
    action: opp.action,
    moveId: opp.currentMoveId,
    moveFrame: opp.moveFrame,
    grounded: isGrounded(opp),
    incomingProjectile: incoming,
  };
}

function hold(intent: Intent, frames: number): Intent[] {
  return Array.from({ length: frames }, () => intent);
}

const DIRECTION_INTENT: Record<MotionDir, Intent> = { F: { f: true }, B: { b: true }, D: { d: true } };

function specialScript(motion: Motion, button: Button): Intent[] {
  // Keep the CPU's six-frame windup for both command lengths.
  const tapFrames = motion.length === 2 ? 2 : 1;
  return motion.flatMap((dir, index) => {
    const intent = DIRECTION_INTENT[dir];
    return index === motion.length - 1
      ? [intent, { ...intent, button }]
      : [...hold(intent, tapFrames), ...hold({}, tapFrames)];
  });
}

function comboScript(inputs: Button[]): Intent[] {
  const script: Intent[] = [];
  for (const button of inputs) {
    script.push({ button });
    script.push(...hold({}, getMove(button).startup + 2));
  }
  return script;
}

function chance(ai: AiState, p: number): boolean {
  return random(ai) < p;
}

type SpecialRole = 'ranged' | 'antiAir' | 'heal' | 'close';

function roleOf(special: SpecialInput): SpecialRole {
  const move = getMove(special.moveId);
  const type = move.effect?.type;
  if (type === 'projectile') return 'ranged';
  if (type === 'heal') return 'heal';
  if (type === 'rising' || move.visual === 'pillar') return 'antiAir';
  return 'close';
}

function pick<T>(ai: AiState, items: T[]): T | undefined {
  return items.length ? items[randomInt(ai, items.length)] : undefined;
}

function specialPlan(special: SpecialInput, recovery: number): Intent[] {
  return [...specialScript(special.motion, special.button), ...hold({}, recovery)];
}

function decide(ai: AiState, state: MatchState, me: FighterState, view: Snapshot): Intent[] {
  const d = ai.difficulty;
  const def = getFighter(me.defId);
  const dist = Math.abs(view.x - me.x);
  const blockChance = 0.12 + 0.68 * d;
  const specialChance = 0.08 + 0.4 * d;
  const comboChance = 0.04 + 0.5 * d;

  // Defense first.
  if (view.incomingProjectile !== null && view.incomingProjectile < 150) {
    if (chance(ai, blockChance))
      return chance(ai, 0.5) ? hold({ block: true }, 18) : [{ u: true, f: true }, ...hold({ f: true }, 4)];
  }
  const threatening = (view.action === 'attack' || view.action === 'special') && view.moveId !== null;
  if (threatening && dist < 110) {
    const move = getMove(view.moveId as string);
    if (chance(ai, blockChance)) return hold({ block: true, d: move.height === 'low' }, 14);
  }
  const byRole = (role: SpecialRole) => def.specials.filter((s) => roleOf(s) === role);
  const antiAir = pick(ai, byRole('antiAir'));
  if (!view.grounded && dist < 90 && view.action !== 'knockdown') {
    if (antiAir && chance(ai, 0.1 + 0.45 * d)) return specialPlan(antiAir, 12);
    if (chance(ai, 0.15 + 0.6 * d)) return [{ d: true }, { d: true, button: 'hp' }, ...hold({}, 10)];
    if (chance(ai, blockChance)) return hold({ block: true }, 14);
  }

  const ranged = pick(ai, byRole('ranged'));
  const heal = byRole('heal').find((s) => {
    const effect = getMove(s.moveId).effect;
    return effect?.type === 'heal' && me.runMeter >= effect.meterCost && me.hp <= me.maxHp - effect.amount;
  });
  const otherSpecial = pick(ai, byRole('close'));
  const runMeterOk = me.runMeter > 40;

  if (dist > 170) {
    if (heal && dist > 220 && chance(ai, 0.2 + 0.3 * d)) return specialPlan(heal, 8);
    if (ranged && !state.projectiles.some((p) => p.ownerSlot === me.slot) && chance(ai, specialChance))
      return specialPlan(ranged, 12);
    if (runMeterOk && chance(ai, 0.3 + 0.3 * d)) return hold({ f: true, run: true }, 18 + randomInt(ai, 16));
    if (chance(ai, 0.15)) return [{ u: true, f: true }, ...hold({ f: true }, 6)];
    return hold({ f: true }, 16 + randomInt(ai, 20));
  }

  if (dist > 70) {
    if (otherSpecial && chance(ai, specialChance * 0.6)) return specialPlan(otherSpecial, 16);
    if (chance(ai, 0.18 + 0.12 * d)) {
      const jumpKick: Intent[] = [
        { u: true, f: true },
        ...hold({}, 10),
        { button: chance(ai, 0.7) ? 'hk' : 'hp' },
      ];
      return [...jumpKick, ...hold({}, 30)];
    }
    if (chance(ai, 0.15 * (1 - d))) return hold({ b: true }, 12);
    return hold({ f: true }, 10 + randomInt(ai, 14));
  }

  // Close range.
  if (chance(ai, comboChance)) {
    const combo = chance(ai, 0.5) ? def.signatureCombo.inputs : (['hp', 'hp', 'hk'] as Button[]);
    return comboScript(combo);
  }
  if (otherSpecial && chance(ai, specialChance * 0.4)) return specialPlan(otherSpecial, 16);
  const roll = random(ai);
  if (roll < 0.08 && view.grounded) return [{ f: true }, { f: true, button: 'lp' }, ...hold({}, 20)];
  if (roll < 0.2) return [{ d: true }, { d: true, button: 'hk' }, ...hold({}, 18)];
  if (roll < 0.35) return [{ button: 'lk' }, ...hold({}, 14)];
  if (roll < 0.5) return [{ button: 'lp' }, ...hold({}, 10)];
  if (roll < 0.62) return [{ button: 'hp' }, ...hold({}, 14)];
  if (roll < 0.74) return [{ button: 'hk' }, ...hold({}, 18)];
  if (roll < 0.86) return hold({ block: true, d: chance(ai, 0.5) }, 12);
  return hold({ b: true }, 10);
}

function toInput(intent: Intent | undefined, facing: 1 | -1): InputFrame {
  if (!intent) return EMPTY_INPUT;
  const input: InputFrame = { ...EMPTY_INPUT };
  if (intent.f) input[facing === 1 ? 'right' : 'left'] = true;
  if (intent.b) input[facing === 1 ? 'left' : 'right'] = true;
  if (intent.d) input.down = true;
  if (intent.u) input.up = true;
  if (intent.block) input.block = true;
  if (intent.run) input.run = true;
  if (intent.button) input[intent.button] = true;
  return input;
}

/** One frame of CPU input for the fighter in `slot`, decided from a delayed view of the opponent. */
export function aiInput(ai: AiState, state: MatchState, slot: Slot): InputFrame {
  const me = slot === 0 ? state.p1 : state.p2;
  const opp = slot === 0 ? state.p2 : state.p1;
  if (!me || !opp) return EMPTY_INPUT;
  ai.history.push(snapshot(state, me, opp));
  if (ai.history.length > ai.reactionFrames + 1) ai.history.shift();
  if (state.phase !== 'fighting') {
    ai.plan = [];
    return EMPTY_INPUT;
  }
  const view = ai.history[0];

  const busy =
    me.action === 'hitstun' || me.action === 'knockdown' || me.action === 'wakeup' || me.action === 'ko';
  if (me.action === 'blockstun') return toInput({ block: true, d: me.lowPosture }, me.facing);
  if (busy) {
    ai.plan = [];
    // Higher difficulties hold block on wakeup.
    return me.action === 'wakeup' && random(ai) < ai.difficulty
      ? toInput({ block: true }, me.facing)
      : EMPTY_INPUT;
  }

  if (ai.plan.length === 0) {
    if (ai.cooldown > 0) {
      ai.cooldown -= 1;
      return EMPTY_INPUT;
    }
    ai.plan = decide(ai, state, me, view);
    ai.cooldown = Math.round(6 * (1 - ai.difficulty)) + randomInt(ai, 4);
  }
  return toInput(ai.plan.shift(), me.facing);
}

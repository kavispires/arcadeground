import {
  CROUCH_HEIGHT,
  FLOOR_Y,
  HITSTOP,
  KNOCKDOWN_FRAMES,
  PUSHBACK_FRICTION,
  SPECIAL_CHIP_RATE,
  STAND_HEIGHT,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import { ALL_MOVES, isSpecialKind } from './moves';
import type { Box, Facing, FighterState, HitHeight, MatchState, MoveDefinition, Rect, Slot } from './types';

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function circleOverlapsBox(cx: number, cy: number, r: number, box: Box): boolean {
  const nx = Math.max(box.x, Math.min(cx, box.x + box.w));
  const ny = Math.max(box.y, Math.min(cy, box.y + box.h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
}

/** Converts a facing-relative rect anchored at the feet into a world-space box. */
export function rectToWorld(rect: Rect, x: number, y: number, facing: Facing): Box {
  const left = facing === 1 ? x + rect.x : x - rect.x - rect.w;
  return { x: left, y: y + rect.y, w: rect.w, h: rect.h };
}

export function isGrounded(f: FighterState): boolean {
  return f.y >= FLOOR_Y;
}

function isLowProfile(f: FighterState): boolean {
  if (!f.currentMoveId) return false;
  const effect = getMoveSafe(f.currentMoveId)?.effect;
  return effect?.type === 'dash' && !!effect.lowProfile;
}

export function isCrouchingPosture(f: FighterState): boolean {
  if (f.action === 'crouch' || f.action === 'block_crouch') return true;
  if (f.action === 'hitstun' || f.action === 'blockstun') return f.lowPosture;
  return isLowProfile(f);
}

/** The hurtbox, or null while the fighter cannot be hit (knocked down, waking up, vanished, KO). */
export function hurtbox(f: FighterState): Box | null {
  if (f.action === 'knockdown' || f.action === 'wakeup' || f.action === 'ko' || f.invisible) return null;
  if (!isGrounded(f)) return { x: f.x - 15, y: f.y - 84, w: 30, h: 70 };
  if (isLowProfile(f)) return { x: f.x - 22, y: f.y - 40, w: 44, h: 40 };
  const height = isCrouchingPosture(f) ? CROUCH_HEIGHT : STAND_HEIGHT;
  return { x: f.x - 17, y: f.y - height, w: 34, h: height };
}

export function activeHitbox(f: FighterState, def: MoveDefinition): Box | null {
  if (f.moveFrame < def.startup || f.moveFrame >= def.startup + def.active) return null;
  if (def.hitbox.w === 0) return null;
  return rectToWorld(def.hitbox, f.x, f.y, f.facing);
}

/** Standing block stops everything but lows; crouching block stops everything but overheads. */
export function blockPosture(f: FighterState): 'stand' | 'crouch' | null {
  if (!isGrounded(f)) return null;
  if (f.action === 'block_stand') return 'stand';
  if (f.action === 'block_crouch') return 'crouch';
  if (f.action === 'blockstun') return f.lowPosture ? 'crouch' : 'stand';
  return null;
}

export function blocks(posture: 'stand' | 'crouch' | null, height: HitHeight): boolean {
  if (!posture) return false;
  return posture === 'stand' ? height !== 'low' : height !== 'overhead';
}

function inActiveFrames(f: FighterState, def: MoveDefinition): boolean {
  return f.moveFrame >= def.startup && f.moveFrame < def.startup + def.active;
}

export function isParrying(f: FighterState, def: MoveDefinition | null): boolean {
  return def?.effect?.type === 'parry' && inActiveFrames(f, def);
}

export function isReflecting(f: FighterState): boolean {
  const def = f.currentMoveId ? getMoveSafe(f.currentMoveId) : null;
  return def?.effect?.type === 'reflect' && inActiveFrames(f, def);
}

/** Throws and command grabs ignore blocking and parries. */
export function isUnblockable(def: MoveDefinition): boolean {
  return def.kind === 'throw' || def.effect?.type === 'grab';
}

/** True when the fighter is mid-combo for the opponent (so the next hit extends the counter). */
export function isComboable(f: FighterState): boolean {
  return f.action === 'hitstun' || (f.action === 'knockdown' && !isGrounded(f));
}

export interface HitContext {
  def: MoveDefinition;
  damage: number;
  attacker: FighterState | null;
  source: Slot | 'boss';
  /** Direction the defender gets pushed. */
  dir: Facing;
  isProjectile: boolean;
  x: number;
  y: number;
  color?: string;
  pushback?: number;
}

export type HitOutcome = 'hit' | 'blocked' | 'parried' | 'armored';

/** Pushes the defender; whatever the wall refuses goes back to the attacker (spec edge case 2). */
export function applyPush(
  defender: FighterState,
  amount: number,
  dir: Facing,
  source: FighterState['pushSource'],
) {
  defender.pushV = amount;
  defender.pushDir = dir;
  defender.pushSource = source;
}

export function stepPush(state: MatchState, f: FighterState): void {
  if (f.pushV <= 0) return;
  const target = f.x + f.pushDir * f.pushV;
  const clamped = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, target));
  const overflow = Math.abs(target - clamped);
  f.x = clamped;
  if (overflow > 0 && typeof f.pushSource === 'number') {
    const attacker = f.pushSource === 0 ? state.p1 : state.p2;
    if (attacker && attacker !== f && isGrounded(attacker)) {
      attacker.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, attacker.x - f.pushDir * overflow));
    }
  }
  f.pushV *= PUSHBACK_FRICTION;
  if (f.pushV < 0.1) {
    f.pushV = 0;
    f.pushSource = null;
  }
}

function interruptMove(f: FighterState): void {
  f.currentMoveId = null;
  f.moveFrame = 0;
  f.invisible = false;
  f.armorHits = 0;
  f.projectileInvuln = false;
  f.dialSeq = [];
  f.dialWindow = 0;
}

export function damageFighter(state: MatchState, f: FighterState, amount: number): void {
  f.hp = Math.max(state.mode === 'practice' ? 1 : 0, f.hp - amount);
  f.lastHitFrame = state.frame;
}

/** Applies an attack to a fighter, handling parry, armor, block (with chip) and hit/knockdown. */
export function resolveFighterHit(state: MatchState, defender: FighterState, ctx: HitContext): HitOutcome {
  const { def, attacker } = ctx;
  const defMove = defender.currentMoveId ? getMoveSafe(defender.currentMoveId) : null;
  const stop = HITSTOP[def.weight];

  if (isParrying(defender, defMove) && !isUnblockable(def)) {
    state.events.push({ type: 'parry', x: defender.x, y: defender.y - 60 });
    defender.flash = 10;
    // Skip straight to the parry's recovery.
    if (defMove) defender.moveFrame = defMove.startup + defMove.active;
    defender.hitstop = HITSTOP.big;
    if (attacker && !ctx.isProjectile) {
      const counter = defMove?.effect?.type === 'parry' ? defMove.effect.counterDamage : 15;
      attacker.hitstop = HITSTOP.big;
      interruptMove(attacker);
      damageFighter(state, attacker, counter);
      knockDown(state, attacker, -4, defender.facing * 2.5);
      applyPush(attacker, 5, defender.facing, defender.slot);
      state.events.push({
        type: 'hit',
        x: (attacker.x + defender.x) / 2,
        y: defender.y - 60,
        weight: 'big',
        kind: 'special_punch',
        damage: counter,
        attacker: defender.slot,
        color: '#fde047',
      });
    }
    return 'parried';
  }

  if (defender.armorHits > 0 && !isUnblockable(def)) {
    defender.armorHits -= 1;
    damageFighter(state, defender, ctx.damage);
    defender.flash = 8;
    defender.hitstop = stop;
    if (attacker && !ctx.isProjectile) attacker.hitstop = stop;
    state.events.push({ type: 'armor', x: defender.x, y: defender.y - 60 });
    return 'armored';
  }

  if (!isUnblockable(def) && blocks(blockPosture(defender), def.height)) {
    const chip = isSpecialKind(def.kind) ? Math.max(1, Math.round(ctx.damage * SPECIAL_CHIP_RATE)) : 0;
    if (chip > 0) damageFighter(state, defender, chip);
    defender.lowPosture = blockPosture(defender) === 'crouch';
    defender.action = 'blockstun';
    defender.actionTimer = def.blockstun;
    defender.hitstop = HITSTOP.light;
    if (attacker && !ctx.isProjectile) attacker.hitstop = HITSTOP.light;
    applyPush(
      defender,
      (ctx.pushback ?? def.knockback) * 0.7 + 1,
      ctx.dir,
      ctx.source === 'boss' ? 'boss' : ctx.source,
    );
    state.events.push({ type: 'block', x: ctx.x, y: ctx.y });
    return 'blocked';
  }

  const wasComboable = isComboable(defender);
  const airborne = !isGrounded(defender);
  damageFighter(state, defender, ctx.damage);
  interruptMove(defender);
  defender.flash = 6;
  defender.hitstop = stop;
  if (attacker && !ctx.isProjectile) attacker.hitstop = stop;
  if (def.runDrain) defender.runMeter = Math.max(0, defender.runMeter - def.runDrain);
  if (def.lifesteal && attacker) attacker.hp = Math.min(attacker.maxHp, attacker.hp + def.lifesteal);

  if (def.knockdown || airborne || defender.hp <= 0) {
    knockDown(
      state,
      defender,
      def.knockdown ? def.launch : Math.min(def.launch, -3.5),
      ctx.dir * (1 + def.knockback * 0.35),
    );
  } else {
    defender.lowPosture = isCrouchingPosture(defender) || defender.action === 'crouch';
    defender.action = 'hitstun';
    defender.actionTimer = def.hitstun;
  }
  applyPush(defender, ctx.pushback ?? def.knockback, ctx.dir, ctx.source === 'boss' ? 'boss' : ctx.source);

  state.events.push({
    type: 'hit',
    x: ctx.x,
    y: ctx.y,
    weight: def.weight,
    kind: def.kind,
    damage: ctx.damage,
    attacker: ctx.source,
    color: ctx.color ?? def.vfxColor ?? '#fff7cc',
  });
  if (attacker) {
    attacker.comboCount = wasComboable ? attacker.comboCount + 1 : 1;
    if (attacker.comboCount >= 2)
      state.events.push({ type: 'combo', slot: attacker.slot, hits: attacker.comboCount });
  }
  if (def.knockdown) state.events.push({ type: 'knockdown', x: defender.x });
  return 'hit';
}

export function knockDown(_state: MatchState, f: FighterState, vy: number, vx: number): void {
  f.action = f.hp <= 0 ? 'ko' : 'knockdown';
  f.actionTimer = KNOCKDOWN_FRAMES;
  f.vy = Math.min(vy, -2);
  f.vx = vx;
  f.y = Math.min(f.y, FLOOR_Y - 1);
}

function getMoveSafe(id: string): MoveDefinition | null {
  return ALL_MOVES[id] ?? null;
}

/** Boss registry, the shared move-cycle state machine, and the HP/phase maths (spec §6, §8, §9). */

import { FINAL_BOSS_ID } from '../characters';
import {
  BOSS_FINAL_HITS_PER_PHASE,
  BOSS_SCALE,
  CELL_WORLD,
  FINAL_BOSS_SCALE,
  FINAL_MAX_HP,
  FINAL_PHASES,
  FINAL_RECOIL_TIME,
  FLOOR_Y,
  HITS_PER_PHASE,
  PHASE_SHIFT_TIME,
  RECOIL_TIME,
  REGULAR_MAX_HP,
  REGULAR_PHASES,
  STOMP_LEAP_DISTANCE,
  STOMP_LEAP_PEAK,
  STOMP_LEAP_SETTLE,
  STOMP_LEAP_TIME,
  SUB_HP_PER_HIT,
} from '../constants';
import { rankScaling } from '../scaling';
import type { BattleState, BossState, CharacterId, Platform, Projectile } from '../types';
import { FINAL_BOSS } from './finalBoss';
import {
  type BossScript,
  type Ctx,
  clampX,
  floorTarget,
  type MoveDef,
  platformAt,
  startHop,
  stepHop,
  type Target,
  zone,
} from './kit';
import { REGULAR_BOSSES } from './regularBosses';

export function scriptFor(id: CharacterId): BossScript {
  return id === FINAL_BOSS_ID ? FINAL_BOSS : REGULAR_BOSSES[id];
}

export function createBoss(id: CharacterId, slot: number, floorY = FLOOR_Y): BossState {
  const isFinal = id === FINAL_BOSS_ID;
  const script = scriptFor(id);
  const scale = isFinal ? FINAL_BOSS_SCALE : BOSS_SCALE;
  const maxHp = isFinal ? FINAL_MAX_HP : REGULAR_MAX_HP;
  return {
    id,
    isFinal,
    x: script.home.x,
    y: Math.min(script.home.y, floorY),
    vx: 0,
    vy: 0,
    facing: -1,
    hp: maxHp,
    maxHp,
    phase: 1,
    maxPhases: isFinal ? FINAL_PHASES : REGULAR_PHASES,
    hitsPerPhase: isFinal ? BOSS_FINAL_HITS_PER_PHASE : HITS_PER_PHASE,
    subHpPerHit: SUB_HP_PER_HIT,
    state: 'idle',
    stateTimer: 0.8,
    invulnTimer: 0,
    inClownCar: false,
    scaling: rankScaling(isFinal ? 9 : slot),
    attackIndex: 0,
    attackTime: 0,
    moveId: '',
    hop: null,
    width: Math.round(CELL_WORLD * scale * 0.52),
    height: Math.round(CELL_WORLD * scale * 0.7),
    shell: false,
    memo: {},
    lastRoll: 0,
    hitFlash: 0,
  };
}

export function arenaPlatforms(s: BattleState, script: BossScript): Platform[] {
  return script.platforms.map((pl) => ({ ...pl, id: s.nextId++ }));
}

export type DamageResult = 'immune' | 'chip' | 'recoil' | 'phase' | 'defeated';

/** Sub-HP left when the given phase ends (e.g. 30 and 15 and 0 for a regular boss). */
export function phaseFloor(
  boss: Pick<BossState, 'maxPhases' | 'phase' | 'hitsPerPhase' | 'subHpPerHit'>,
): number {
  return (boss.maxPhases - boss.phase) * boss.hitsPerPhase * boss.subHpPerHit;
}

/** Whether the boss can take damage right now. */
export function bossVulnerable(boss: BossState): boolean {
  return (
    boss.invulnTimer <= 0 &&
    boss.state !== 'recoil' &&
    boss.state !== 'phase_shift' &&
    boss.state !== 'defeated'
  );
}

/**
 * Applies damage with overflow clamped at the current phase boundary so a boss never skips a phase.
 * Emptying a square (every 5 sub-HP) causes a recoil; reaching the boundary is a phase clear.
 * Mutates hp only; the caller runs the matching transition.
 */
export function applyBossDamage(boss: BossState, amount: number): DamageResult {
  if (!bossVulnerable(boss) || amount <= 0) return 'immune';
  const floor = phaseFloor(boss);
  const before = boss.hp;
  boss.hp = Math.max(floor, boss.hp - amount);
  boss.hitFlash = 0.15;
  if (boss.hp === floor) return floor === 0 ? 'defeated' : 'phase';
  if (Math.ceil(boss.hp / boss.subHpPerHit) < Math.ceil(before / boss.subHpPerHit)) return 'recoil';
  return 'chip';
}

const currentMoves = new WeakMap<BossState, MoveDef>();

export function currentMove(boss: BossState): MoveDef | undefined {
  return currentMoves.get(boss);
}

export function ctxOf(s: BattleState): Ctx {
  return { s, b: s.boss, p: s.player };
}

/**
 * Puts the boss into its hit recoil (0.9 s regular, 0.85 s final). A head stomp (`leap`) instead sends it
 * leaping away from the hero; it stays in `recoil` (immune, harmless to touch) until it lands, then resumes.
 */
export function startRecoil(s: BattleState, leap = false): void {
  const c = ctxOf(s);
  const b = s.boss;
  const time = b.isFinal ? FINAL_RECOIL_TIME : RECOIL_TIME;
  b.state = 'recoil';
  b.stateTimer = time;
  b.invulnTimer = time;
  b.shell = b.id === 'astephanie';
  b.hop = null;
  currentMoves.delete(b);
  if (leap) {
    startHop(c, leapTarget(s));
    const landed = STOMP_LEAP_TIME / b.scaling.speedMult + STOMP_LEAP_SETTLE;
    b.stateTimer = landed;
    b.invulnTimer = landed;
  } else if (!b.memo.fly && b.y >= s.floorY - 0.5) {
    const away = s.player.x >= b.x ? -1 : 1;
    startHop(c, { x: b.x + away * 26, y: s.floorY, peak: 16, time: 0.35 / b.scaling.speedMult });
  } else if (!b.memo.fly && !platformAt(s, b.x, b.y)) {
    b.memo.air = 1;
  }
  s.events.push({ type: 'recoil' });
}

/** Where a stomped boss leaps: away from the hero, or over them when a wall is in the way. Flyers keep their height. */
function leapTarget(s: BattleState): Target {
  const b = s.boss;
  const away = s.player.x >= b.x ? -1 : 1;
  const far = clampX(b.x + away * STOMP_LEAP_DISTANCE);
  const x = Math.abs(far - b.x) >= STOMP_LEAP_DISTANCE / 2 ? far : clampX(b.x - away * STOMP_LEAP_DISTANCE);
  return { x, y: b.memo.fly ? b.y : s.floorY, peak: STOMP_LEAP_PEAK, time: STOMP_LEAP_TIME };
}

/** Starts the 1.5 s invincible phase shift; the next phase begins in `finishPhaseShift`. */
export function startPhaseShift(s: BattleState): void {
  const b = s.boss;
  b.state = 'phase_shift';
  b.stateTimer = PHASE_SHIFT_TIME;
  b.invulnTimer = PHASE_SHIFT_TIME;
  b.hop = null;
  b.shell = false;
  currentMoves.delete(b);
  if (!b.memo.fly && b.y < s.floorY - 0.5 && !platformAt(s, b.x, b.y)) b.memo.air = 1;
  clearHazards(s);
}

export function finishPhaseShift(s: BattleState): void {
  const b = s.boss;
  b.phase = Math.min(b.maxPhases, b.phase + 1) as BossState['phase'];
  b.state = 'idle';
  b.stateTimer = 0.5;
  b.invulnTimer = 0;
  b.attackIndex = 0;
  scriptFor(b.id).enterPhase?.(ctxOf(s), b.phase);
}

export function clearHazards(s: BattleState): void {
  for (const p of s.projectiles) if (p.owner === 'boss') p.dead = true;
  s.zones = s.zones.filter((z) => z.kind === 'lava');
}

export function bossDefeated(s: BattleState): void {
  const b = s.boss;
  b.state = 'defeated';
  b.hop = null;
  b.shell = false;
  b.inClownCar = false;
  b.memo.fly = 0;
  currentMoves.delete(b);
  clearHazards(s);
}

function chooseMove(c: Ctx): MoveDef {
  const script = scriptFor(c.b.id);
  if (script.pick) return script.pick(c, c.b.phase);
  const list = script.phases[c.b.phase - 1] ?? script.phases[script.phases.length - 1];
  const move = list[c.b.attackIndex % list.length];
  c.b.attackIndex++;
  return move;
}

function facePlayer(c: Ctx): void {
  if (Math.abs(c.p.x - c.b.x) > 2) c.b.facing = c.p.x >= c.b.x ? 1 : -1;
}

/** After any landing: ride a moving platform, stand on a perch, or keep falling. */
function settleAfterHop(c: Ctx): void {
  const b = c.b;
  const plat = platformAt(c.s, b.x, b.y);
  b.memo.ride = plat && plat.vx !== 0 ? plat.id + 1 : 0;
  b.memo.air = !plat && b.y < c.s.floorY - 0.5 && !b.memo.fly ? 1 : 0;
}

function landIfAirborne(c: Ctx, next: 'idle' | 'opening' | 'telegraph'): boolean {
  if (!c.b.memo.air || c.b.memo.fly) return false;
  startHop(c, floorTarget(c));
  c.b.state = 'move';
  c.b.memo.next = next === 'idle' ? 0 : next === 'opening' ? 1 : 2;
  return true;
}

function enterOpening(c: Ctx, move: MoveDef | undefined): void {
  c.b.state = 'opening';
  c.b.stateTimer = (move?.opening ?? 0.8) * c.b.scaling.openingMult;
}

function enterTelegraph(c: Ctx, move: MoveDef): void {
  c.b.state = 'telegraph';
  c.b.stateTimer = move.telegraph * c.b.scaling.telegraphMult;
  facePlayer(c);
  c.s.events.push({ type: 'telegraph', move: move.id });
}

/** Rides moving platforms and runs the script's passive behaviour. */
export function bossPassive(s: BattleState, dt: number): void {
  const c = ctxOf(s);
  const b = s.boss;
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  b.invulnTimer = Math.max(0, b.invulnTimer - dt);
  if (b.memo.ride) {
    const plat = s.platforms.find((pl) => pl.id === b.memo.ride - 1);
    if (plat && !b.hop) {
      b.x += plat.vx * dt;
      b.y = plat.y;
    } else b.memo.ride = 0;
  }
  if (b.state !== 'defeated') scriptFor(b.id).passive?.(c, dt);
}

/** Advances the boss's move cycle by one fixed step (only while the battle is `fighting`). */
export function updateBoss(s: BattleState, dt: number): void {
  const c = ctxOf(s);
  const b = s.boss;
  const script = scriptFor(b.id);
  switch (b.state) {
    case 'recoil': {
      if (b.hop && stepHop(b, dt)) settleAfterHop(c);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.shell = false;
        b.hop = null;
        if (!landIfAirborne(c, 'idle')) {
          b.state = 'idle';
          b.stateTimer = 0.25;
        }
      }
      break;
    }
    case 'idle': {
      if (landIfAirborne(c, 'idle')) break;
      facePlayer(c);
      b.stateTimer -= dt;
      if (b.stateTimer > 0) break;
      const move = chooseMove(c);
      currentMoves.set(b, move);
      b.moveId = move.id;
      b.memo.next = 2;
      const to = move.to?.(c);
      if (to) {
        startHop(c, to);
        b.state = 'move';
      } else enterTelegraph(c, move);
      break;
    }
    case 'move': {
      if (!stepHop(b, dt)) break;
      settleAfterHop(c);
      const next = b.memo.next ?? 2;
      const move = currentMoves.get(b);
      if (next === 0 || !move) {
        b.state = 'idle';
        b.stateTimer = 0.3 * b.scaling.cooldownMult;
      } else if (next === 1) enterOpening(c, move);
      else enterTelegraph(c, move);
      break;
    }
    case 'telegraph': {
      facePlayer(c);
      b.stateTimer -= dt;
      if (b.stateTimer > 0) break;
      const move = currentMoves.get(b);
      b.state = 'attack';
      b.attackTime = 0;
      s.events.push({ type: 'attack', move: b.moveId });
      move?.start?.(c);
      break;
    }
    case 'attack': {
      const move = currentMoves.get(b);
      b.attackTime += dt;
      if (b.hop && stepHop(b, dt)) settleAfterHop(c);
      const done = move?.tick?.(c, b.attackTime, dt) ?? false;
      if (done || !move || b.attackTime >= move.duration) {
        b.hop = null;
        if (!landIfAirborne(c, 'opening')) enterOpening(c, move);
      }
      break;
    }
    case 'opening': {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = script.rest * b.scaling.cooldownMult;
      }
      break;
    }
    case 'phase_shift':
    case 'defeated':
      break;
  }
}

/** Floor-landing effects for boss hazards (mimics wake, boxes pop, espresso spills). */
export function onHazardLand(s: BattleState, p: Projectile): void {
  const c = ctxOf(s);
  if (p.kind === 'mimic' || p.kind === 'plushie_box') {
    s.projectiles.push({
      ...p,
      id: s.nextId++,
      kind: p.kind === 'mimic' ? 'mimic' : 'plushie',
      behavior: 'walker',
      y: s.floorY - p.radius,
      vy: 0,
      gravity: 0,
      vx: (s.player.x >= p.x ? 1 : -1) * 55 * s.boss.scaling.speedMult,
      age: 0,
      ttl: 4.5,
      dead: false,
      isSpinBounceable: true,
    });
  } else if (p.kind === 'coin_box') {
    s.items.push({
      id: s.nextId++,
      kind: 'coin',
      x: p.x,
      y: s.floorY - 4,
      vy: -120,
      grounded: false,
      age: 0,
    });
    s.events.push({ type: 'item_spawn', kind: 'coin' });
  } else if (p.kind === 'espresso') {
    zone(c, 'puddle', p.x - 17, 34, 5, 0.25, 3.5);
  }
}

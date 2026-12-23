import { circleOverlapsBox, hurtbox, resolveFighterHit } from './combat';
import {
  BOSS_DIZZY_FRAMES,
  BOSS_DIZZY_Y,
  BOSS_HEART_COOLDOWN,
  BOSS_HEART_HEAL,
  BOSS_HEART_PICKUP_RANGE,
  BOSS_HEART_TTL,
  BOSS_HURT_FRAMES,
  BOSS_JUMP_KICK_RATE,
  BOSS_KICK_HINTS,
  BOSS_MAX_HP,
  BOSS_MAX_X,
  BOSS_MAX_Y,
  BOSS_MIN_X,
  BOSS_MIN_Y,
  BOSS_PATROL_Y,
  BOSS_RADIUS,
  BOSS_SWOOP_Y,
  FLOOR_Y,
  HITSTOP,
} from './constants';
import { isPunchKind } from './moves';
import { random, weightedPick } from './prng';
import type {
  BossAttack,
  BossPhase,
  BossState,
  Box,
  FighterState,
  MatchState,
  MoveDefinition,
} from './types';

export const BOSS_NAME = 'Yvolanda';

const BOSS_CONTACT_SWOOP: MoveDefinition = {
  id: 'boss_swoop',
  name: 'Low Swoop',
  kind: 'special_punch',
  height: 'mid',
  startup: 0,
  active: 1,
  recovery: 0,
  damage: 12,
  hitstun: 20,
  blockstun: 14,
  knockback: 4,
  launch: -4.5,
  knockdown: true,
  hitbox: { x: 0, y: 0, w: 0, h: 0 },
  frameIndex: 0,
  weight: 'big',
  vfxColor: '#fde047',
};

const BOSS_CONTACT_SLAM: MoveDefinition = {
  ...BOSS_CONTACT_SWOOP,
  id: 'boss_slam',
  name: 'Head Slam',
  height: 'overhead',
  damage: 18,
  knockback: 5,
  launch: -5,
  vfxColor: '#ef4444',
};

export const BOSS_PROJECTILE_DEFS: Record<'eye_beam' | 'sneeze' | 'slam_wave', MoveDefinition> = {
  eye_beam: {
    ...BOSS_CONTACT_SWOOP,
    id: 'boss_eye_beam',
    name: 'Eye Beam',
    damage: 8,
    knockdown: false,
    knockback: 3,
  },
  sneeze: {
    ...BOSS_CONTACT_SWOOP,
    id: 'boss_sneeze',
    name: 'Sneeze Blast',
    height: 'low',
    damage: 7,
    knockdown: false,
    knockback: 3,
  },
  slam_wave: {
    ...BOSS_CONTACT_SWOOP,
    id: 'boss_slam_wave',
    name: 'Slam Wave',
    height: 'low',
    damage: 10,
    knockdown: false,
    knockback: 3,
  },
};

export function createBoss(): BossState {
  return {
    active: true,
    name: BOSS_NAME,
    x: 560,
    y: BOSS_PATROL_Y,
    vx: 0,
    vy: 0,
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    phase: 1,
    action: 'patrol',
    actionTimer: 0,
    hitstop: 0,
    flashTimer: 0,
    hurtTimer: 0,
    targetX: 560,
    targetY: BOSS_PATROL_Y,
    kickHintShownCount: 0,
    heart: null,
    heartCooldown: 0,
    patrolT: Math.PI / 4,
    cooldown: 150,
    pending: null,
    swoopsLeft: 0,
    contactDone: false,
    comboTimer: 0,
  };
}

export function bossBox(boss: BossState): Box {
  return { x: boss.x - 44, y: boss.y - 46, w: 88, h: 92 };
}

export function phaseForHp(hp: number, maxHp: number): BossPhase {
  const ratio = hp / maxHp;
  if (ratio <= 0.32) return 3;
  if (ratio <= 0.65) return 2;
  return 1;
}

export function clampBoss(boss: BossState): void {
  boss.x = Math.max(BOSS_MIN_X, Math.min(BOSS_MAX_X, boss.x));
  boss.y = Math.max(BOSS_MIN_Y, Math.min(BOSS_MAX_Y, boss.y));
}

/** Kicks deal full damage (jump kick ×1.35); punches deal none and just clink. Returns damage dealt. */
export function hitBoss(
  state: MatchState,
  boss: BossState,
  attacker: FighterState,
  def: MoveDefinition,
  baseDamage: number,
  isProjectile: boolean,
): number {
  if (boss.action === 'ko' || boss.hp <= 0) return 0;
  const x = (attacker.x + boss.x) / 2;
  const y = boss.y;
  if (isPunchKind(def.kind) || def.kind === 'throw') {
    boss.hitstop = HITSTOP.light;
    if (!isProjectile) attacker.hitstop = HITSTOP.light;
    state.events.push({ type: 'clink', x, y });
    if (boss.kickHintShownCount < BOSS_KICK_HINTS) {
      boss.kickHintShownCount += 1;
      state.events.push({ type: 'kick_hint', x: boss.x, y: boss.y - 60 });
    }
    return 0;
  }
  const damage = Math.max(1, Math.round(baseDamage * (def.id === 'jump_kick' ? BOSS_JUMP_KICK_RATE : 1)));
  boss.hp = Math.max(0, boss.hp - damage);
  boss.flashTimer = 8;
  boss.hurtTimer = BOSS_HURT_FRAMES;
  boss.hitstop = HITSTOP[def.weight];
  if (!isProjectile) attacker.hitstop = HITSTOP[def.weight];
  if (boss.action === 'patrol') boss.x += attacker.facing * def.knockback * 2;
  state.events.push({
    type: 'hit',
    x,
    y,
    weight: def.weight === 'light' ? 'heavy' : def.weight,
    kind: def.kind,
    damage,
    attacker: attacker.slot,
    color: def.vfxColor ?? '#fff7cc',
  });
  attacker.comboCount = boss.comboTimer > 0 ? attacker.comboCount + 1 : 1;
  boss.comboTimer = 40;
  if (attacker.comboCount >= 2)
    state.events.push({ type: 'combo', slot: attacker.slot, hits: attacker.comboCount });

  const nextPhase = phaseForHp(boss.hp, boss.maxHp);
  if (nextPhase > boss.phase) {
    boss.phase = nextPhase;
    state.events.push({ type: 'boss_phase', phase: nextPhase });
  }
  if (boss.hp <= 0) {
    boss.action = 'ko';
    boss.vy = 0;
  } else if (!boss.heart && boss.heartCooldown <= 0) {
    boss.heart = { x: boss.x, y: boss.y, vy: -3, ttl: BOSS_HEART_TTL };
    boss.heartCooldown = BOSS_HEART_COOLDOWN;
  }
  return damage;
}

/** Drops the heart to the floor, lets it expire, and heals `target` when they walk into it. */
function updateHeart(state: MatchState, boss: BossState, target: FighterState): void {
  if (boss.heartCooldown > 0) boss.heartCooldown -= 1;
  const heart = boss.heart;
  if (!heart) return;
  heart.vy = Math.min(heart.vy + 0.25, 6);
  heart.y = Math.min(FLOOR_Y, heart.y + heart.vy);
  heart.ttl -= 1;
  if (heart.ttl <= 0) {
    boss.heart = null;
    return;
  }
  const touching = Math.abs(target.x - heart.x) < BOSS_HEART_PICKUP_RANGE && heart.y > target.y - 80;
  if (state.phase !== 'fighting' || target.hp <= 0 || !touching) return;
  const amount = Math.min(BOSS_HEART_HEAL, target.maxHp - target.hp);
  target.hp += amount;
  boss.heart = null;
  state.events.push({ type: 'heal', x: target.x, y: target.y - 80, amount });
}

function chooseAttack(state: MatchState, boss: BossState): BossAttack {
  if (boss.phase === 1) return 'swoop';
  if (boss.phase === 2)
    return weightedPick(state, [
      ['swoop', 3],
      ['eye_beam', 3],
      ['sneeze', 2],
    ]);
  return weightedPick(state, [
    ['swoop', 3],
    ['eye_beam', 2],
    ['sneeze', 1],
    ['slam', 3],
  ]);
}

function telegraphFrames(boss: BossState, attack: BossAttack): number {
  if (attack === 'eye_beam') return boss.phase === 3 ? 24 : 36;
  if (attack === 'swoop') return boss.swoopsLeft > 0 && boss.pending === 'swoop' ? 18 : 30;
  return 30;
}

function startPatrol(boss: BossState): void {
  boss.action = 'patrol';
  boss.pending = null;
  boss.cooldown = boss.phase === 1 ? 140 : boss.phase === 2 ? 110 : 80;
}

function spawn(
  state: MatchState,
  kind: 'eye_beam' | 'sneeze' | 'slam_wave',
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  ttl: number,
) {
  const def = BOSS_PROJECTILE_DEFS[kind];
  state.projectiles.push({
    id: state.nextId++,
    ownerSlot: 'boss',
    moveId: def.id,
    kind: def.kind,
    style: kind === 'eye_beam' ? 'beam' : kind === 'sneeze' ? 'sneeze' : 'shockwave',
    x,
    y,
    vx,
    vy,
    radius,
    damage: def.damage,
    color: kind === 'eye_beam' ? '#ef4444' : kind === 'sneeze' ? '#a3e635' : '#c084fc',
    ttl,
    isLow: kind !== 'eye_beam',
  });
}

function contact(state: MatchState, boss: BossState, target: FighterState, def: MoveDefinition): void {
  if (boss.contactDone) return;
  const box = hurtbox(target);
  if (!box || target.invulnFrames > 0 || !circleOverlapsBox(boss.x, boss.y, BOSS_RADIUS - 4, box)) return;
  boss.contactDone = true;
  const dir = target.x >= boss.x ? 1 : -1;
  resolveFighterHit(state, target, {
    def,
    damage: def.damage,
    attacker: null,
    source: 'boss',
    dir,
    isProjectile: false,
    x: (target.x + boss.x) / 2,
    y: boss.y,
  });
  boss.hitstop = HITSTOP.heavy;
}

/** One fixed tick of the boss. */
export function updateBoss(state: MatchState, boss: BossState, target: FighterState): void {
  updateHeart(state, boss, target);
  if (boss.comboTimer > 0) boss.comboTimer -= 1;
  if (boss.flashTimer > 0) boss.flashTimer -= 1;
  if (boss.hurtTimer > 0) boss.hurtTimer -= 1;
  if (boss.hitstop > 0) {
    boss.hitstop -= 1;
    return;
  }
  if (boss.action === 'ko') {
    boss.vy = Math.min(boss.vy + 0.25, 4);
    boss.y = Math.min(BOSS_MAX_Y, boss.y + boss.vy);
    clampBoss(boss);
    return;
  }
  if (state.phase !== 'fighting') {
    boss.patrolT += 0.01;
    boss.y = BOSS_PATROL_Y + Math.sin(boss.patrolT * 2) * 6;
    clampBoss(boss);
    return;
  }

  const speedUp = boss.phase === 1 ? 1 : boss.phase === 2 ? 1.25 : 1.5;
  switch (boss.action) {
    case 'patrol': {
      boss.patrolT += 0.011 * speedUp;
      boss.targetX = 400 + 250 * Math.sin(boss.patrolT);
      boss.targetY = BOSS_PATROL_Y + 24 * Math.sin(boss.patrolT * 2);
      boss.x += (boss.targetX - boss.x) * 0.06;
      boss.y += (boss.targetY - boss.y) * 0.08;
      boss.cooldown -= 1;
      if (boss.cooldown <= 0) {
        const attack = chooseAttack(state, boss);
        boss.pending = attack;
        boss.swoopsLeft = attack === 'swoop' && boss.phase === 3 ? 1 : 0;
        if (attack === 'slam') {
          boss.action = 'slam_rise';
          boss.actionTimer = 60;
        } else {
          boss.action = 'telegraph';
          boss.actionTimer = telegraphFrames(boss, attack);
        }
        state.events.push({ type: 'boss_telegraph', attack });
      }
      break;
    }
    case 'telegraph': {
      if (boss.pending === 'sneeze') boss.x += (boss.x < target.x ? -1 : 1) * 0.6;
      if (boss.pending === 'swoop') boss.y += (BOSS_SWOOP_Y - 18 - boss.y) * 0.08;
      boss.actionTimer -= 1;
      if (boss.actionTimer > 0) break;
      if (boss.pending === 'swoop') {
        boss.action = 'swoop';
        boss.contactDone = false;
        const dir = target.x >= boss.x ? 1 : -1;
        boss.vx = dir * (boss.phase === 3 ? 5.2 : 4.2);
      } else if (boss.pending === 'eye_beam') {
        const eyeY = boss.y - 8;
        for (const offset of [-14, 14]) {
          const ex = boss.x + offset;
          const dx = target.x + offset * 0.5 - ex;
          const dy = target.y - 50 - eyeY;
          const len = Math.hypot(dx, dy) || 1;
          const speed = boss.phase === 3 ? 6 : 4.8;
          spawn(state, 'eye_beam', ex, eyeY, (dx / len) * speed, (dy / len) * speed, 6, 120);
        }
        state.events.push({ type: 'boss_fire', attack: 'eye_beam' });
        boss.action = 'eye_beam';
        boss.actionTimer = 30;
      } else if (boss.pending === 'sneeze') {
        const dir = target.x >= boss.x ? 1 : -1;
        [1.3, 1.9, 2.5].forEach((speed, i) => {
          spawn(state, 'sneeze', boss.x + dir * 30, FLOOR_Y - 18 - i * 2, dir * speed, 0, 9, 360);
        });
        state.events.push({ type: 'boss_fire', attack: 'sneeze' });
        boss.action = 'sneeze';
        boss.actionTimer = 36;
      }
      break;
    }
    case 'swoop': {
      boss.x += boss.vx;
      boss.y += (BOSS_SWOOP_Y - boss.y) * 0.2;
      contact(state, boss, target, BOSS_CONTACT_SWOOP);
      if ((boss.vx > 0 && boss.x >= BOSS_MAX_X) || (boss.vx < 0 && boss.x <= BOSS_MIN_X)) {
        boss.action = 'recover';
        boss.actionTimer = boss.phase === 3 ? 40 : 56;
        boss.vx = 0;
      }
      break;
    }
    case 'recover': {
      boss.y += (BOSS_SWOOP_Y - boss.y) * 0.1 + Math.sin(state.frame * 0.3) * 0.3;
      boss.actionTimer -= 1;
      if (boss.actionTimer <= 0) {
        if (boss.swoopsLeft > 0) {
          boss.swoopsLeft -= 1;
          boss.action = 'telegraph';
          boss.pending = 'swoop';
          boss.actionTimer = 18;
          state.events.push({ type: 'boss_telegraph', attack: 'swoop' });
        } else {
          startPatrol(boss);
        }
      }
      break;
    }
    case 'eye_beam':
    case 'sneeze': {
      boss.actionTimer -= 1;
      if (boss.actionTimer <= 0) startPatrol(boss);
      break;
    }
    case 'slam_rise': {
      boss.y += (BOSS_MIN_Y - boss.y) * 0.12;
      boss.x += (target.x - boss.x) * 0.08;
      boss.actionTimer -= 1;
      if (boss.actionTimer <= 0) {
        boss.action = 'slam_drop';
        boss.vy = 1;
        boss.contactDone = false;
      }
      break;
    }
    case 'slam_drop': {
      boss.vy = Math.min(boss.vy + 0.9, 9);
      boss.y += boss.vy;
      contact(state, boss, target, BOSS_CONTACT_SLAM);
      if (boss.y >= BOSS_MAX_Y - 4) {
        boss.y = BOSS_DIZZY_Y;
        boss.vy = 0;
        spawn(state, 'slam_wave', boss.x - 30, FLOOR_Y - 8, -4, 0, 10, 70);
        spawn(state, 'slam_wave', boss.x + 30, FLOOR_Y - 8, 4, 0, 10, 70);
        state.events.push({ type: 'boss_slam', x: boss.x });
        boss.action = 'dizzy';
        boss.actionTimer = BOSS_DIZZY_FRAMES;
      }
      break;
    }
    case 'dizzy': {
      boss.y = BOSS_DIZZY_Y + Math.sin(state.frame * 0.25) * 1.5;
      boss.actionTimer -= 1;
      if (boss.actionTimer <= 0) startPatrol(boss);
      break;
    }
  }
  // Tiny idle jitter keeps the head alive even while holding still.
  if (boss.action === 'patrol' && random(state) < 0.02) boss.y += random(state) - 0.5;
  clampBoss(boss);
}

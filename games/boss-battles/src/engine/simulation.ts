/**
 * The Boss Battles fight simulation: pure, seeded and stepped at a fixed 1/60 s. No React or DOM.
 * The UI feeds `InputState` each step and drains `GameEvent`s for sound, shake and banners.
 */

import { BOSS_DOWN_STAGGER, BOSS_DOWN_TIME, bossExitStyle } from './bossExit';
import {
  applyBossDamage,
  arenaPlatforms,
  bossDefeated,
  bossPassive,
  bossVulnerable,
  clearHazards,
  createBoss,
  ctxOf,
  finishPhaseShift,
  onHazardLand,
  scriptFor,
  startPhaseShift,
  startRecoil,
  updateBoss,
} from './bosses';
import { setupFinalPhase } from './bosses/finalBoss';
import {
  AIR_ACCEL,
  ARENA_CENTER,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  arenaFloorY,
  BONUS_POINTS,
  COLLAPSE_TIME,
  COYOTE_TIME,
  FIRE_COOLDOWN,
  FIXED_DT,
  FLOOR_Y,
  GRAVITY,
  GRAVITY_HOLD,
  GROUND_ACCEL,
  GROUND_FRICTION,
  HEIGHT_BIG,
  HEIGHT_DUCK,
  HEIGHT_SMALL,
  HITSTOP_TIME,
  INTRO_TIME,
  INVULN_TIME,
  JUMP_BUFFER,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  MAX_PLAYER_SHOTS,
  PHASE_POINTS,
  PHASE_SHIFT_TIME,
  PLAYER_WIDTH,
  RUN_ACCEL,
  RUN_JUMP_BONUS,
  RUN_SPEED,
  SHOT_POINTS,
  SPIN_BOUNCE,
  SPIN_JUMP_MULT,
  STAR_TIME,
  STOMP_BOUNCE_HIGH,
  STOMP_BOUNCE_MEDIUM,
  STOMP_DAMAGE,
  STOMP_MARGIN,
  STOMP_MIN_VY,
  STOMP_POINTS,
  STOMP_PROTECT_TIME,
  STUN_TIME,
  WALK_SPEED,
} from './constants';
import { randomInt } from './prng';
import { activePlayerShots, canHitBoss, markBossHit, spawnPlayerShot, stepProjectile } from './projectiles';
import type {
  BattleConfig,
  BattleState,
  BossState,
  GameEvent,
  HudSnapshot,
  InputState,
  Item,
  PlayerState,
  PowerTier,
  Projectile,
} from './types';

export const NO_INPUT: InputState = {
  moveX: 0,
  duck: false,
  jumpHeld: false,
  jumpPressed: false,
  spinHeld: false,
  spinPressed: false,
  runHeld: false,
  firePressed: false,
  pausePressed: false,
};

export const PLAYER_START_X = ARENA_LEFT + 60;
const BLOCK_SIZE = 16;
const BLOCK_HOVER_Y = 150;
const ITEM_SIZE = 12;
/** Items pop up out of the block before they can be collected. */
const ITEM_PICKUP_DELAY = 0.3;

export function createPlayer(
  heroId: BattleConfig['heroId'],
  tier: PowerTier = 'big',
  floorY = FLOOR_Y,
): PlayerState {
  return {
    heroId,
    x: PLAYER_START_X,
    y: floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    tier,
    grounded: true,
    spinning: false,
    ducking: false,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    spinBufferTimer: 0,
    invulnTimer: 0,
    starTimer: 0,
    stompProtectTimer: 0,
    fireCooldown: 0,
    tookDamageThisFight: false,
    stunTimer: 0,
    throwTimer: 0,
    ko: false,
    koTimer: 0,
    platformId: null,
    jumpCut: false,
    animTime: 0,
  };
}

export function createBattle(config: BattleConfig): BattleState {
  const arena = scriptFor(config.bossId).arena;
  const floorY = arenaFloorY(arena);
  const boss = createBoss(config.bossId, config.slot, floorY);
  const s: BattleState = {
    config,
    rngState: config.seed | 0,
    tick: 0,
    time: 0,
    phase: 'intro',
    phaseTimer: 0,
    hitstop: 0,
    arena,
    floorY,
    player: createPlayer(config.heroId, 'big', floorY),
    boss,
    projectiles: [],
    zones: [],
    platforms: [],
    block: null,
    items: [],
    tide: { level: floorY + 12, target: floorY + 12, speed: 16 },
    barrierX: null,
    axe: null,
    lavaRight: ARENA_LEFT,
    score: 0,
    paused: false,
    lastInput: { jumpOrSpinHeld: false },
    nextId: 1,
    events: [],
  };
  s.platforms = arenaPlatforms(s, scriptFor(config.bossId));
  if (boss.isFinal && config.startPhase === 4) {
    boss.hp = 2 * boss.hitsPerPhase * boss.subHpPerHit;
    boss.phase = 4;
    setupFinalPhase(ctxOf(s), 4);
    boss.y = 118;
    // The checkpoint retry never counts as a No-Hit clear (spec §2).
    s.player.tookDamageThisFight = true;
    s.events = [];
  }
  s.events.push({ type: 'intro' });
  if (s.player.tier !== 'powered') spawnBlock(s);
  return s;
}

export function drainEvents(s: BattleState): GameEvent[] {
  const events = s.events;
  s.events = [];
  return events;
}

export function playerHeight(p: PlayerState): number {
  if (p.tier === 'small') return HEIGHT_SMALL;
  return p.ducking ? HEIGHT_DUCK : HEIGHT_BIG;
}

type Box = { left: number; right: number; top: number; bottom: number };

export function playerBox(p: PlayerState): Box {
  const half = PLAYER_WIDTH / 2;
  return { left: p.x - half, right: p.x + half, top: p.y - playerHeight(p), bottom: p.y };
}

export function bossBox(b: BossState): Box {
  return { left: b.x - b.width / 2, right: b.x + b.width / 2, top: b.y - b.height, bottom: b.y };
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

function circleHits(p: Projectile, box: Box): boolean {
  const cx = Math.max(box.left, Math.min(box.right, p.x));
  const cy = Math.max(box.top, Math.min(box.bottom, p.y));
  return (p.x - cx) ** 2 + (p.y - cy) ** 2 < p.radius * p.radius;
}

function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

// --- Player --------------------------------------------------------------------------------------

/** Drops one tier (Powered → Big → Small → KO). Returns false when the hit was ignored. */
export function hurtPlayer(s: BattleState): boolean {
  const p = s.player;
  if (p.ko || p.invulnTimer > 0 || p.starTimer > 0 || (s.phase !== 'fighting' && s.phase !== 'phase_shift'))
    return false;
  p.tookDamageThisFight = true;
  if (p.tier === 'small') {
    p.ko = true;
    p.koTimer = 0;
    p.vx = 0;
    p.vy = -320;
    p.spinning = false;
    s.phase = 'lost';
    s.phaseTimer = 0;
    s.events.push({ type: 'player_hurt', tier: 'ko' }, { type: 'ko' }, { type: 'defeat' });
    return true;
  }
  p.tier = p.tier === 'powered' ? 'big' : 'small';
  p.invulnTimer = INVULN_TIME;
  s.events.push({ type: 'player_hurt', tier: p.tier });
  return true;
}

function inZone(s: BattleState, kind: string, box: Box): boolean {
  return s.zones.some(
    (z) =>
      z.kind === kind &&
      z.age >= z.warn &&
      overlaps(box, { left: z.x, right: z.x + z.w, top: z.y, bottom: z.y + z.h }),
  );
}

function rightWall(s: BattleState): number {
  return (s.barrierX ?? ARENA_RIGHT) - PLAYER_WIDTH / 2;
}

function stepPlayer(s: BattleState, input: InputState, dt: number): void {
  const p = s.player;
  p.animTime += dt;
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.stompProtectTimer = Math.max(0, p.stompProtectTimer - dt);
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.throwTimer = Math.max(0, p.throwTimer - dt);
  p.stunTimer = Math.max(0, p.stunTimer - dt);
  if (p.ko) {
    p.koTimer += dt;
    if (p.koTimer > 0.4) {
      p.vy = Math.min(MAX_FALL_SPEED * 1.5, p.vy + GRAVITY * 0.6 * dt);
      p.y += p.vy * dt;
    }
    return;
  }
  if (s.phase === 'axe_collapse') {
    p.vx = 0;
    return;
  }
  const stunned = p.stunTimer > 0;

  if (input.jumpPressed && !stunned) {
    p.jumpBufferTimer = JUMP_BUFFER;
    p.spinBufferTimer = 0;
  } else p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  if (input.spinPressed && !stunned) {
    p.spinBufferTimer = JUMP_BUFFER;
    p.jumpBufferTimer = 0;
  } else p.spinBufferTimer = Math.max(0, p.spinBufferTimer - dt);

  p.ducking = p.grounded && input.duck && !stunned && p.tier !== 'small';
  const slowed = inZone(s, 'spotlight', playerBox(p)) ? 0.5 : 1;
  const move = stunned ? 0 : input.moveX;
  const top = (input.runHeld ? RUN_SPEED : WALK_SPEED) * slowed;
  const target = p.ducking || (p.grounded && input.duck) ? 0 : move * top;
  if (move !== 0 && !p.ducking) {
    const accel = p.grounded ? (input.runHeld ? RUN_ACCEL : GROUND_ACCEL) : AIR_ACCEL;
    const reversing = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== Math.sign(move);
    p.vx = approach(p.vx, target, (reversing && p.grounded ? accel + GROUND_FRICTION : accel) * dt);
    if (!stunned) p.facing = move > 0 ? 1 : -1;
  } else if (p.grounded) {
    p.vx = approach(p.vx, 0, GROUND_FRICTION * dt);
  }
  if (Math.abs(p.vx) > top && p.grounded) p.vx = approach(p.vx, Math.sign(p.vx) * top, GROUND_FRICTION * dt);

  if (p.grounded) p.coyoteTimer = COYOTE_TIME;
  else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

  if (p.coyoteTimer > 0 && (p.jumpBufferTimer > 0 || p.spinBufferTimer > 0)) {
    const spin = p.spinBufferTimer > 0;
    const v = JUMP_VELOCITY + RUN_JUMP_BONUS * Math.min(1, Math.abs(p.vx) / RUN_SPEED);
    p.vy = -v * (spin ? SPIN_JUMP_MULT : 1);
    p.spinning = spin;
    p.grounded = false;
    p.ducking = false;
    p.platformId = null;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.spinBufferTimer = 0;
    p.jumpCut = false;
    s.events.push({ type: 'jump', spin });
  }

  if (p.grounded && p.platformId !== null) {
    const plat = s.platforms.find((pl) => pl.id === p.platformId);
    if (plat) p.x += plat.vx * dt;
  }
  p.x += p.vx * dt;
  const left = ARENA_LEFT + PLAYER_WIDTH / 2;
  const right = rightWall(s);
  if (p.x < left || p.x > right) {
    p.x = Math.max(left, Math.min(right, p.x));
    p.vx = 0;
  }

  if (p.grounded) {
    if (p.platformId !== null) {
      const plat = s.platforms.find((pl) => pl.id === p.platformId);
      if (plat && Math.abs(p.x - plat.x) <= plat.w / 2 + 3) p.y = plat.y;
      else {
        p.grounded = false;
        p.platformId = null;
      }
    } else p.y = s.floorY;
  } else {
    const held = input.jumpHeld || input.spinHeld;
    if (p.vy < 0 && !held) p.jumpCut = true;
    const g = p.vy < 0 && !p.jumpCut ? GRAVITY_HOLD : GRAVITY;
    p.vy = Math.min(MAX_FALL_SPEED, p.vy + g * dt);
    const prevY = p.y;
    p.y += p.vy * dt;
    if (p.y < ARENA_TOP + playerHeight(p)) {
      p.y = ARENA_TOP + playerHeight(p);
      p.vy = Math.max(0, p.vy);
    }
    if (p.vy >= 0) {
      for (const plat of s.platforms) {
        if (prevY <= plat.y + 0.5 && p.y >= plat.y && Math.abs(p.x - plat.x) <= plat.w / 2 + 3) {
          land(s, plat.y, plat.id);
          break;
        }
      }
      if (!p.grounded && p.y >= s.floorY) land(s, s.floorY, null);
    }
  }

  if (
    !stunned &&
    input.firePressed &&
    p.tier === 'powered' &&
    p.fireCooldown <= 0 &&
    activePlayerShots(s) < MAX_PLAYER_SHOTS
  ) {
    const kind = spawnPlayerShot(
      s,
      p.heroId,
      p.x + p.facing * 8,
      p.y - playerHeight(p) * 0.6,
      p.facing,
      p.grounded,
    );
    p.fireCooldown = FIRE_COOLDOWN;
    p.throwTimer = 0.18;
    s.events.push({ type: 'shot', kind });
  }
}

function land(s: BattleState, y: number, platformId: number | null): void {
  const p = s.player;
  if (p.vy > 200) s.events.push({ type: 'land' });
  p.y = y;
  p.vy = 0;
  p.grounded = true;
  p.spinning = false;
  p.jumpCut = false;
  p.platformId = platformId;
}

// --- Boss damage ------------------------------------------------------------------------------------

/**
 * Applies boss damage and runs recoil / phase shift / defeat. Returns false when it clinked off. A head stomp's
 * recoil is a leap away (`leap`); shots and the Star touch keep the short recoil hop.
 */
export function damageBoss(
  s: BattleState,
  amount: number,
  source: 'stomp' | 'shot',
  leap = source === 'stomp',
): boolean {
  const b = s.boss;
  const result = applyBossDamage(b, amount);
  const hitY = b.y - b.height;
  if (result === 'immune') {
    s.events.push({ type: 'clink', x: b.x, y: hitY });
    return false;
  }
  s.score += source === 'stomp' ? STOMP_POINTS : SHOT_POINTS * amount;
  s.events.push({ type: 'boss_hit', damage: amount, x: b.x, y: hitY, source });
  if (result === 'recoil') startRecoil(s, leap);
  else if (result === 'phase') {
    s.score += PHASE_POINTS;
    startPhaseShift(s);
    s.phase = 'phase_shift';
    s.phaseTimer = 0;
    s.hitstop = HITSTOP_TIME;
    s.events.push({ type: 'phase_shift', phase: b.phase + 1, x: b.x, y: hitY }, { type: 'roar' });
    spawnBlock(s);
  } else if (result === 'defeated') {
    s.score += PHASE_POINTS;
    s.hitstop = HITSTOP_TIME;
    bossDefeated(s);
    s.events.push({ type: 'boss_defeated', x: b.x, y: hitY });
    if (b.isFinal) {
      s.phase = 'axe';
      s.phaseTimer = 0;
      s.barrierX = null;
      s.events.push({ type: 'barrier_drop' });
    } else startBossDown(s);
  }
  return true;
}

function startBossDown(s: BattleState): void {
  s.phase = 'boss_down';
  s.phaseTimer = 0;
  s.tide.target = s.floorY + 8;
}

function winBattle(s: BattleState): void {
  s.phase = 'won';
  s.phaseTimer = 0;
  s.player.invulnTimer = 0;
  s.events.push({ type: 'victory', noHit: !s.player.tookDamageThisFight });
}

/** Debug SKIP cheat: wins the current fight (regular bosses still play their knockout; the final boss goes straight to the Axe collapse). */
export function cheatWin(s: BattleState): boolean {
  if (s.phase === 'won' || s.phase === 'lost' || s.phase === 'axe_collapse' || s.phase === 'boss_down')
    return false;
  const b = s.boss;
  b.hp = 0;
  bossDefeated(s);
  clearHazards(s);
  if (b.isFinal) {
    s.barrierX = null;
    startCollapse(s);
  } else {
    s.events.push({ type: 'boss_defeated', x: b.x, y: b.y - b.height });
    startBossDown(s);
  }
  return true;
}

function startCollapse(s: BattleState): void {
  s.phase = 'axe_collapse';
  s.phaseTimer = 0;
  s.boss.vy = -120;
  s.events.push({ type: 'axe' }, { type: 'collapse' });
}

// --- Dog parachute ? blocks and items -------------------------------------------------------------

export function spawnBlock(s: BattleState): void {
  if (s.block) return;
  const dog = randomInt(s, 4);
  s.block = { x: ARENA_CENTER, y: ARENA_TOP - 50, targetY: BLOCK_HOVER_Y, dog, state: 'drop', age: 0 };
  s.events.push({ type: 'block_drop', dog });
}

function blockBox(s: BattleState): Box | null {
  const q = s.block;
  if (!q) return null;
  const h = BLOCK_SIZE / 2;
  return { left: q.x - h, right: q.x + h, top: q.y - h, bottom: q.y + h };
}

function popBlock(s: BattleState): void {
  const q = s.block;
  if (!q) return;
  s.block = null;
  s.events.push({ type: 'block_pop', x: q.x, y: q.y });
  const tier = s.player.tier;
  if (tier === 'powered' && s.player.starTimer > 0) {
    s.score += BONUS_POINTS;
    s.events.push({ type: 'bonus', points: BONUS_POINTS, x: q.x, y: q.y });
    return;
  }
  const kind = tier === 'small' ? 'yakult' : tier === 'big' ? 'pacoquinha' : 'brigadeiro';
  s.items.push({ id: s.nextId++, kind, x: q.x, y: q.y - 10, vy: -160, grounded: false, age: 0 });
  s.events.push({ type: 'item_spawn', kind });
}

function collectItem(s: BattleState, item: Item): void {
  const p = s.player;
  const bonus = () => {
    s.score += BONUS_POINTS;
    s.events.push({ type: 'bonus', points: BONUS_POINTS, x: item.x, y: item.y });
  };
  if (item.kind === 'coin') bonus();
  else if (item.kind === 'brigadeiro') {
    p.starTimer = STAR_TIME;
    s.events.push({ type: 'power_up', kind: 'brigadeiro', tier: p.tier });
  } else if (item.kind === 'yakult') {
    if (p.tier === 'small') {
      p.tier = 'big';
      s.events.push({ type: 'power_up', kind: 'yakult', tier: 'big' });
    } else bonus();
  } else if (p.tier === 'powered') bonus();
  else {
    p.tier = 'powered';
    s.events.push({ type: 'power_up', kind: 'pacoquinha', tier: 'powered' });
  }
}

function stepBlockAndItems(s: BattleState, dt: number): void {
  const q = s.block;
  if (q) {
    q.age += dt;
    if (q.state === 'drop') {
      q.y = Math.min(q.targetY, q.y + 55 * dt);
      if (q.y >= q.targetY) q.state = 'hover';
    }
  }
  for (const item of s.items) {
    item.age += dt;
    if (item.grounded) continue;
    const prev = item.y;
    item.vy = Math.min(300, item.vy + 500 * dt);
    item.y += item.vy * dt;
    if (item.vy < 0) continue;
    for (const plat of s.platforms) {
      if (prev <= plat.y && item.y >= plat.y && Math.abs(item.x - plat.x) <= plat.w / 2) {
        item.y = plat.y;
        item.grounded = true;
      }
    }
    if (item.y >= s.floorY) {
      item.y = s.floorY;
      item.grounded = true;
    }
  }
}

// --- Main step ----------------------------------------------------------------------------------------

function stepPlatforms(s: BattleState, dt: number): void {
  for (const plat of s.platforms) {
    if (plat.vx === 0) continue;
    plat.x += plat.vx * dt;
    if (plat.x < plat.minX || plat.x > plat.maxX) {
      plat.x = Math.max(plat.minX, Math.min(plat.maxX, plat.x));
      plat.vx = -plat.vx;
    }
  }
}

function stepZones(s: BattleState, dt: number): void {
  for (const z of s.zones) {
    z.age += dt;
    z.x += z.vx * dt;
  }
  s.zones = s.zones.filter(
    (z) => z.age < z.warn + z.ttl && z.x + z.w > ARENA_LEFT - 60 && z.x < ARENA_RIGHT + 60,
  );
}

function stepDefeatedBoss(s: BattleState, dt: number): void {
  const b = s.boss;
  if (s.phase === 'axe_collapse') {
    b.vy += 500 * dt;
    b.y += b.vy * dt;
    return;
  }
  if (b.y < s.floorY) {
    b.vy = Math.min(400, b.vy + 900 * dt);
    b.y = Math.min(s.floorY, b.y + b.vy * dt);
  }
}

/**
 * A Star-powered hero touching the boss: it always counts as a head stomp (breaking through a recoil
 * shield or i-frames) and uses up the Star.
 */
function starTouch(s: BattleState, bossTop: number): void {
  const p = s.player;
  const b = s.boss;
  p.vy = -STOMP_BOUNCE_MEDIUM;
  p.vx = (p.x < b.x ? -1 : 1) * 140;
  p.grounded = false;
  p.platformId = null;
  p.jumpCut = false;
  p.stompProtectTimer = STOMP_PROTECT_TIME;
  p.starTimer = 0;
  // Keep the hero safe for a beat while they bounce clear of the boss.
  p.invulnTimer = INVULN_TIME * 0.5;
  b.invulnTimer = 0;
  if (b.state === 'recoil') b.state = 'idle';
  s.events.push({ type: 'stomp', x: b.x, y: bossTop, spin: false }, { type: 'star_end', touched: true });
  damageBoss(s, STOMP_DAMAGE, 'stomp', false);
}

function interactions(s: BattleState): void {
  const p = s.player;
  const b = s.boss;
  if (p.ko) return;
  const pb = playerBox(p);

  // Player vs boss body: generous head stomp, otherwise contact damage.
  if (b.state !== 'defeated' && (s.phase === 'fighting' || s.phase === 'phase_shift')) {
    const bb = bossBox(b);
    if (overlaps(pb, bb) && p.starTimer > 0) {
      // During a phase change the boss can't take hits; the touch lands once the fight resumes.
      if (s.phase === 'fighting' && p.stompProtectTimer <= 0) starTouch(s, bb.top);
    } else if (overlaps(pb, bb)) {
      const stomp = !p.grounded && p.vy >= STOMP_MIN_VY && p.y <= bb.top + STOMP_MARGIN;
      if (stomp) {
        const vulnerable = bossVulnerable(b);
        p.y = bb.top - 0.5;
        p.vy = -(s.lastInput.jumpOrSpinHeld ? STOMP_BOUNCE_HIGH : STOMP_BOUNCE_MEDIUM);
        p.jumpCut = false;
        p.stompProtectTimer = STOMP_PROTECT_TIME;
        if (vulnerable) {
          s.events.push({ type: 'stomp', x: b.x, y: bb.top, spin: p.spinning });
          damageBoss(s, STOMP_DAMAGE, 'stomp');
        } else s.events.push({ type: 'bonk', x: b.x, y: bb.top });
      } else if (p.stompProtectTimer <= 0 && s.phase === 'fighting' && bossVulnerable(b)) {
        hurtPlayer(s);
      }
    }
  }

  // Player vs boss hazards: a Star smashes them, spin-bounce off solid ones, otherwise take a hit.
  for (const proj of s.projectiles) {
    if (proj.dead || proj.owner !== 'boss' || !circleHits(proj, pb)) continue;
    if (p.starTimer > 0) {
      proj.dead = true;
      s.events.push({ type: 'star_smash', x: proj.x, y: proj.y });
    } else if (p.spinning && p.vy > -40 && proj.isSpinBounceable && p.y <= proj.y + proj.radius * 0.5 + 4) {
      proj.dead = true;
      p.vy = -SPIN_BOUNCE;
      p.jumpCut = false;
      p.stompProtectTimer = STOMP_PROTECT_TIME;
      s.events.push({ type: 'spin_bounce', x: proj.x, y: proj.y });
    } else if (p.stompProtectTimer <= 0 && hurtPlayer(s) && proj.radius < 10 && proj.behavior !== 'walker') {
      proj.dead = true;
    }
  }

  // Zones.
  for (const z of s.zones) {
    if (z.age < z.warn) continue;
    const zb = { left: z.x, right: z.x + z.w, top: z.y, bottom: z.y + z.h };
    if (!overlaps(pb, zb)) continue;
    if (z.kind === 'tremor') {
      if (p.grounded && p.stunTimer <= 0 && p.starTimer <= 0) {
        p.stunTimer = STUN_TIME;
        p.vx = 0;
        s.events.push({ type: 'stunned' });
      }
    } else if (z.kind === 'lava') {
      hurtPlayer(s);
      p.vy = -340;
      p.grounded = false;
      p.platformId = null;
      p.x = Math.max(p.x, z.x + z.w + 2);
    } else if (z.kind !== 'spotlight') {
      hurtPlayer(s);
    }
  }

  // High tide: standing in the water hurts (and pops you up toward the boards).
  if (s.tide.level < s.floorY - 4 && p.grounded && p.platformId === null && p.y > s.tide.level + 2) {
    if (hurtPlayer(s)) {
      p.vy = -260;
      p.grounded = false;
    }
  }

  // Player shots vs boss and ? block.
  const bb = bossBox(b);
  for (const proj of s.projectiles) {
    if (proj.dead || proj.owner !== 'player') continue;
    const qb = blockBox(s);
    if (qb && circleHits(proj, qb)) {
      proj.dead = true;
      popBlock(s);
      continue;
    }
    if (b.state === 'defeated' || !canHitBoss(proj) || !circleHits(proj, bb)) continue;
    if (!bossVulnerable(b)) {
      markBossHit(proj);
      proj.dead = true;
      s.events.push({ type: 'clink', x: proj.x, y: proj.y });
      continue;
    }
    markBossHit(proj);
    if (proj.crit) s.events.push({ type: 'crit', x: proj.x, y: proj.y });
    damageBoss(s, proj.damage, 'shot');
  }

  // Bump or touch the ? block.
  const qb = blockBox(s);
  if (qb && overlaps(pb, qb)) {
    if (p.vy < 0 && pb.top > qb.top) p.vy = 40;
    popBlock(s);
  }

  // Items.
  for (const item of s.items) {
    const h = ITEM_SIZE / 2;
    if (
      item.age >= ITEM_PICKUP_DELAY &&
      overlaps(pb, { left: item.x - h, right: item.x + h, top: item.y - ITEM_SIZE, bottom: item.y })
    ) {
      item.age = -1;
      collectItem(s, item);
    }
  }
  s.items = s.items.filter((item) => item.age >= 0);

  // The Axe.
  if (s.phase === 'axe' && s.axe && Math.abs(p.x - s.axe.x) < 16 && p.y > s.axe.y - 44) startCollapse(s);
}

/** Advances the battle by one fixed step. */
export function stepBattle(s: BattleState, input: InputState, dt: number = FIXED_DT): void {
  if (s.paused) return;
  if (s.hitstop > 0) {
    s.hitstop = Math.max(0, s.hitstop - dt);
    return;
  }
  s.tick++;
  s.phaseTimer += dt;
  s.lastInput.jumpOrSpinHeld = input.jumpHeld || input.spinHeld;
  if (s.phase === 'intro' && s.phaseTimer >= INTRO_TIME) {
    s.phase = 'fighting';
    s.phaseTimer = 0;
    s.events.push({ type: 'fight' });
  } else if (s.phase === 'fighting') s.time += dt;
  else if (s.phase === 'phase_shift' && s.phaseTimer >= PHASE_SHIFT_TIME) {
    finishPhaseShift(s);
    s.phase = 'fighting';
    s.phaseTimer = 0;
  } else if (s.phase === 'axe_collapse' && s.phaseTimer >= COLLAPSE_TIME) winBattle(s);
  else if (s.phase === 'boss_down') {
    if (s.phaseTimer - dt < BOSS_DOWN_STAGGER && s.phaseTimer >= BOSS_DOWN_STAGGER) {
      const b = s.boss;
      s.events.push({ type: 'boss_exit', style: bossExitStyle(b.id), x: b.x, y: b.y - b.height / 2 });
    }
    if (s.phaseTimer >= BOSS_DOWN_TIME) winBattle(s);
  }

  stepPlatforms(s, dt);
  stepPlayer(s, s.phase === 'intro' ? NO_INPUT : input, dt);
  if (s.player.starTimer > 0 && !s.player.ko) {
    s.player.starTimer = Math.max(0, s.player.starTimer - dt);
    if (s.player.starTimer === 0) s.events.push({ type: 'star_end', touched: false });
  }
  bossPassive(s, dt);
  if (s.phase === 'fighting') updateBoss(s, dt);
  else if (s.boss.state === 'defeated') stepDefeatedBoss(s, dt);

  const p = s.player;
  const b = s.boss;
  for (const proj of s.projectiles) {
    if (proj.dead) continue;
    const steer =
      proj.owner === 'player'
        ? { targetX: b.x, targetY: b.y - b.height / 2, ownerX: p.x, ownerY: p.y - playerHeight(p) / 2 }
        : { targetX: p.x, targetY: p.y - playerHeight(p) / 2, ownerX: b.x, ownerY: b.y - b.height * 0.6 };
    stepProjectile(s, proj, dt, steer, (landed) => {
      if (landed.owner === 'boss') onHazardLand(s, landed);
    });
  }
  stepZones(s, dt);
  stepBlockAndItems(s, dt);
  s.tide.level = approach(s.tide.level, s.tide.target, s.tide.speed * dt);
  interactions(s);
  s.projectiles = s.projectiles.filter((proj) => !proj.dead);
}

export function hudSnapshot(s: BattleState): HudSnapshot {
  return {
    phase: s.phase,
    bossId: s.boss.id,
    heroId: s.player.heroId,
    bossHp: s.boss.hp,
    bossMaxHp: s.boss.maxHp,
    bossPhase: s.boss.phase,
    maxPhases: s.boss.maxPhases,
    tier: s.player.tier,
    starTime: Math.ceil(s.player.starTimer),
    time: Math.floor(s.time),
    score: s.score,
    tookDamage: s.player.tookDamageThisFight,
    isFinal: s.boss.isFinal,
  };
}

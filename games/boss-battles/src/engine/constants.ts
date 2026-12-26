/** Tunables for the Boss Battles engine (spec §3, §4, §6). Units: logical pixels and seconds. */
import type { ArenaId } from './types';

export const FIXED_DT = 1 / 60;
/** Raw frame deltas are clamped to this before feeding the accumulator. */
export const MAX_FRAME_DT = 0.05;

export const VIEW_WIDTH = 480;
/** The 480x270 playfield every coordinate below lives in. */
export const WORLD_HEIGHT = 270;
/** Extra sky above the playfield so the battle view is 4:3; world y = 0 sits this far down the screen. */
export const HEADROOM = 90;
/** The 4:3 battle view (480x360). */
export const VIEW_HEIGHT = WORLD_HEIGHT + HEADROOM;
export const ARENA_LEFT = 16;
export const ARENA_RIGHT = 464;
export const ARENA_TOP = 36;
export const FLOOR_Y = 240;
/** Arenas whose walkable floor sits above FLOOR_Y to match their backdrop art (the castle's painted walkway). */
const ARENA_FLOOR_Y: Partial<Record<ArenaId, number>> = { chaos_castle: 222 };
export const arenaFloorY = (arena: ArenaId): number => ARENA_FLOOR_Y[arena] ?? FLOOR_Y;
export const ARENA_CENTER = (ARENA_LEFT + ARENA_RIGHT) / 2;

// --- Player movement ---------------------------------------------------------------------------
export const WALK_SPEED = 92;
export const RUN_SPEED = 152;
export const GROUND_ACCEL = 620;
export const RUN_ACCEL = 820;
export const AIR_ACCEL = 470;
export const GROUND_FRICTION = 760;
/** Gravity while rising with Jump (or Spin) held: the long, floaty part of a full jump. */
export const GRAVITY_HOLD = 720;
/** Gravity when falling or after releasing Jump early (short hop). */
export const GRAVITY = 1500;
export const MAX_FALL_SPEED = 430;
export const JUMP_VELOCITY = 340;
/** Extra take-off speed at a full run. */
export const RUN_JUMP_BONUS = 26;
/** Spin Jump take-off multiplier: 0.92² ≈ 85% of the height. */
export const SPIN_JUMP_MULT = 0.92;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER = 0.12;
export const PLAYER_WIDTH = 14;
export const HEIGHT_SMALL = 16;
export const HEIGHT_BIG = 28;
export const HEIGHT_DUCK = 16;

// --- Stomps --------------------------------------------------------------------------------------
/** A stomp counts while the player falls or is near the apex (vy >= -20, y grows downward). */
export const STOMP_MIN_VY = -20;
/** Generous head zone: the player's feet may be up to this far below the boss's top. */
export const STOMP_MARGIN = 14;
export const STOMP_BOUNCE_HIGH = 370;
export const STOMP_BOUNCE_MEDIUM = 250;
export const STOMP_PROTECT_TIME = 0.25;
export const SPIN_BOUNCE = 270;

// --- Health and damage ---------------------------------------------------------------------------
export const INVULN_TIME = 1.8;
/** Star invincibility, or until the first boss touch (which counts as a head stomp). */
export const STAR_TIME = 10;
export const STOMP_DAMAGE = 5;
export const SHOT_DAMAGE = 1;
export const SUB_HP_PER_HIT = 5;
export const HITS_PER_PHASE = 3;
export const BOSS_FINAL_HITS_PER_PHASE = 3;
export const REGULAR_PHASES = 3;
export const FINAL_PHASES = 5;
export const REGULAR_MAX_HP = REGULAR_PHASES * HITS_PER_PHASE * SUB_HP_PER_HIT; // 45
export const FINAL_MAX_HP = FINAL_PHASES * BOSS_FINAL_HITS_PER_PHASE * SUB_HP_PER_HIT; // 75
export const RECOIL_TIME = 0.9;
export const FINAL_RECOIL_TIME = 0.85;
/** A head stomp sends the boss leaping this far from the hero (immune and harmless until it lands). */
export const STOMP_LEAP_DISTANCE = 120;
export const STOMP_LEAP_PEAK = 56;
export const STOMP_LEAP_TIME = 0.6;
/** Beat after the stomp leap lands before the boss picks its next move. */
export const STOMP_LEAP_SETTLE = 0.15;
export const PHASE_SHIFT_TIME = 1.5;
export const HITSTOP_TIME = 0.12;
export const STUN_TIME = 0.6;

// --- Projectiles -----------------------------------------------------------------------------------
export const MAX_PLAYER_SHOTS = 2;
export const FIRE_COOLDOWN = 0.22;
export const D20_CRIT_CHANCE = 0.05;
export const PROJECTILE_GRAVITY = 900;

// --- Flow ------------------------------------------------------------------------------------------
export const INTRO_TIME = 1.2;
export const KO_TIME = 1.6;
export const COLLAPSE_TIME = 2.6;
export const BONUS_POINTS = 500;
export const STOMP_POINTS = 200;
export const SHOT_POINTS = 20;
export const PHASE_POINTS = 1000;

// --- Sprite scale (spec §10): a 128 px cell spans CELL_WORLD logical px at 1.0x. ---------------------
export const CELL_WORLD = 40;
export const SMALL_SCALE = 0.68;
export const BOSS_SCALE = 1.45;
export const FINAL_BOSS_SCALE = 1.85;

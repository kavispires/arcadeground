import type { EngineClass, ItemType } from './types';

/** Simulation tick and the longest frame the accumulator accepts. */
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

/** World and grids. */
export const WORLD_SIZE = 1024;
export const GRID_SIZE = 128;
export const CELL_SIZE = WORLD_SIZE / GRID_SIZE;
export const CHECKPOINTS = 16;
/** Spacing of the dense centre-line samples the rasterizer and physics use. */
export const SAMPLE_SPACING = 4;
export const DEFAULT_LAPS = 3;

/**
 * Mode 7 camera, shared by the floor projector and the billboards so sprites never slide.
 * A floor row `r` pixels below the horizon is `CAM_HEIGHT * FOCAL_LEN / (r + 0.5)` world px ahead.
 */
// A 4:3 view: the horizon sits a little lower and the camera a little higher than the old 16:9 one, so the
// kart stays near the bottom with more road ahead of it.
export const VIEW_WIDTH = 384;
export const VIEW_HEIGHT = 288;
export const HORIZON_Y = 112;
export const FLOOR_HEIGHT = VIEW_HEIGHT - HORIZON_Y;
export const CAM_HEIGHT = 40;
export const FOCAL_LEN = 200;
export const CAM_DIST = 60;
/** Floor rows farther than this fade into the horizon haze. */
export const MAX_DRAW_DEPTH = 1400;

/** Kart physics. Speeds are world px per second. */
export const BASE_TOP_SPEED = 150;
export const REVERSE_SPEED = 38;
export const ACCEL_BASE = 62;
export const BRAKE_DECEL = 240;
export const COAST_DECEL = 55;
export const OVERSPEED_DECEL = 260;
export const TURN_BASE = 1.85;
export const TURN_PER_HANDLING = 0.17;
export const GRIP_BASE = 7;
export const ICE_GRIP = 1.6;
export const DRIFT_GRIP = 4.2;
export const KART_RADIUS = 6;
export const SHRUNK_SCALE = 0.6;

export const HOP_DURATION = 0.18;
export const HOP_PEAK = 10;
export const FEATHER_MULT = 2.2;
export const JUMP_DURATION = 0.65;
export const JUMP_PEAK = 22;
export const MIN_DRIFT_SPEED = 45;

/** Drift mini-turbo (QOL): hold a drift this long, release for the burst. */
export const MINI_TURBO_ENABLED = true;
export const MINI_TURBO_CHARGE = 1.2;
export const MINI_TURBO_TIME = 0.45;
export const MINI_TURBO_MULT = 1.22;

export const COIN_MAX = 10;
export const COIN_SPEED_BONUS = 0.012;
export const COINS_LOST_ON_HIT = 2;

export const SURFACE_SPEED: Record<'offroad_light' | 'offroad_heavy', number> = {
  offroad_light: 0.68,
  offroad_heavy: 0.45,
};
export const BOOST_PAD_TIME = 0.55;
export const BOOST_MULT = 1.35;

export const SPIN_TIME = 0.9;
export const BUMP_SPIN_TIME = 0.55;
export const INVULN_TIME = 1.5;
export const RESCUE_TIME = 1.3;
export const WRONG_WAY_DELAY = 0.75;

/** Items. */
export const ITEM_BOX_RESPAWN = 4;
export const ROULETTE_TIME = 1.2;
export const MUSHROOM_TIME = 1.1;
export const STAR_TIME = 6.5;
export const STAR_SPEED_MULT = 1.2;
export const LIGHTNING_SHRINK_TIME = 4.5;
export const SHRINK_SPEED_MULT = 0.65;
export const GREEN_SHELL_SPEED = 270;
export const GREEN_SHELL_BOUNCES = 5;
export const RED_SHELL_SPEED = 255;
export const RED_SHELL_LOCK_DIST = 96;
export const SHELL_LIFE = 8;
export const PICKUP_RADIUS = 11;

/** Pão de Queijo Voador (the blue shell): flies over the track to whoever is 1st. */
export const PAO_SPEED = 360;
/** Its closing speed once it dives onto the leader. */
export const PAO_DIVE_SPEED = 300;
/** It overtakes the leader by this much and hovers there in plain view before diving back onto them. */
export const PAO_OVERSHOOT = 56;
export const PAO_HOVER_TIME = 0.6;
/** It climbs this long before it may dive (so a leader who fires it gets a moment). */
export const PAO_MIN_FLIGHT = 0.8;
/** No Pão de Queijo before this much race time, and none for this long after one lands. */
export const PAO_MIN_RACE_TIME = 20;
export const PAO_COOLDOWN = 12;
/** The leader's HUD warning and alarm start this long before impact. */
export const PAO_WARNING_TIME = 2;
export const PAO_BLAST_RADIUS = 26;
export const PAO_SPIN_TIME = 1.5;
export const PAO_COINS_LOST = 3;
/** Cruising height of the flying Pão de Queijo, in world px. */
export const PAO_FLIGHT_Z = 26;

/** Rojão (the bullet bill): an autopilot rocket ride along the racing line. */
export const ROJAO_TIME = 5;
/** Its speed as a multiple of the engine class's base top speed. */
export const ROJAO_SPEED_MULT = 1.8;
/** Seconds to reach full rocket speed. */
export const ROJAO_RAMP = 0.4;
/** Extra seconds it may keep flying to land back on solid road. */
export const ROJAO_MAX_EXTRA = 2;
/** On the final lap it lets go this far (world px) before the line: no winning on a rocket. */
export const ROJAO_FINISH_MARGIN = 140;
export const ROJAO_RELEASE_BOOST = 0.8;
export const ROJAO_RELEASE_INVULN = 1;

/** CPU rubber-banding bounds and the final stretch where it switches off. */
/** CPU racers' pace on top of their per-kart skill (tuned up ~15% after launch: they were too easy). */
export const CPU_PACE_BONUS = 1.15;
/** Kafladidristemarmaris's pace in the Rainbow Showdown (raised 20% from 1.0: he was easy to beat). */
export const BOSS_PACE = 1.2;
export const RUBBER_BAND_MIN = 0.92;
export const RUBBER_BAND_MAX = 1.06;
export const RUBBER_BAND_OFF_FRACTION = 0.85;

/** Boss chaos items. */
export const BOSS_TELEGRAPH = 1.0;
export const BOSS_ATTACK_MIN = 4.2;
export const BOSS_ATTACK_MAX = 6.5;
export const LANE_WAVE_COVER = 0.8;
export const LANE_WAVE_LIFE = 2.2;
export const D20_SHELL_SPEED = 175;

export const COUNTDOWN_TIME = 3;
/** The Rainbow Showdown opens with the friends fusing into the boss before the countdown. */
export const FUSION_TIME = 4;
/** The fusion can be skipped once it has played this long (instantly on a retry). */
export const FUSION_SKIP_AFTER = 1;
/** Seconds the field keeps racing after the player crosses the line. */
export const FINISH_OUTRO = 3;
export const MAX_RACE_TIME = 600;

export const CC_MULTIPLIER: Record<EngineClass, number> = {
  '50cc': 0.85,
  '100cc': 1,
  '150cc': 1.15,
  '200cc': 1.3,
};
export const ENGINE_CLASSES: readonly EngineClass[] = ['50cc', '100cc', '150cc', '200cc'];

/** Classic Grand Prix points for 1st..8th. */
export const GP_POINTS: readonly number[] = [9, 6, 3, 1, 0, 0, 0, 0];
export const ADVANCE_RANK = 4;
export const RECRUIT_RANK = 3;

export const ITEM_TYPES: readonly ItemType[] = [
  'coin',
  'banana',
  'green_shell',
  'red_shell',
  'feather',
  'mushroom',
  'star',
  'lightning',
  'pao_de_queijo',
  'rojao',
];

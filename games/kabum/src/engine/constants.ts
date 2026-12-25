/**
 * Tunable arcade numbers. Single source of truth for grid sizes, speeds, fuses, timers, drop rates and AI
 * tuning. Engine units are tiles and seconds: positions are tile-space floats where `1.5` is the center of
 * column 1, speeds are tiles per second.
 */

// --- Board ---------------------------------------------------------------------------------------------

/** Logical pixels per tile; the renderer multiplies tile-space positions by this. */
export const TILE_SIZE = 32;
/** The full board, outer border wall included. */
export const COLS = 15;
export const ROWS = 13;
/** Playable interior inside the 1-tile border: x ∈ [1, 13], y ∈ [1, 11]. */
export const INTERIOR_MIN = 1;
export const INTERIOR_MAX_X = COLS - 2;
export const INTERIOR_MAX_Y = ROWS - 2;
export const INTERIOR_COLS = COLS - 2;
export const INTERIOR_ROWS = ROWS - 2;
/** The board in logical pixels: 480 × 416. */
export const BOARD_WIDTH = COLS * TILE_SIZE;
export const BOARD_HEIGHT = ROWS * TILE_SIZE;
/** A 4:3 stage (576 × 432) that centers the board, with the board's offset inside it. */
export const STAGE_WIDTH = 576;
export const STAGE_HEIGHT = 432;
export const BOARD_OFFSET_X = (STAGE_WIDTH - BOARD_WIDTH) / 2;
export const BOARD_OFFSET_Y = (STAGE_HEIGHT - BOARD_HEIGHT) / 2;

// --- Time ----------------------------------------------------------------------------------------------

export const FIXED_DT = 1 / 60;
/** The UI clamps a raw frame delta to this so a background tab never causes tunneling. */
export const MAX_FRAME_DT = 0.05;
/** Timers within this of zero count as expired, absorbing floating-point drift from repeated `-= dt`. */
export const TIMER_EPSILON = 1e-6;

// --- Bombers -------------------------------------------------------------------------------------------

/** Half-size of a bomber's square hitbox, used for bomb pass-through and bumping. */
export const BOMBER_HALF = 0.4;
/**
 * Pressing toward a gap while up to this far off its lane slides the bomber into it (even from the tile next
 * door), so turns forgive slightly early or late presses.
 */
export const CORNER_ASSIST = 0.6;
/** Perpendicular offsets below this count as aligned to a lane. */
export const ALIGN_EPSILON = 0.001;
/** Two bombers whose centers are closer than this touch (Skull curses jump between them). */
export const BUMP_DISTANCE = 0.7;

export const BASE_SPEED = 3.6;
export const BASE_MAX_SPEED = 5.4;
export const MIN_SPEED = 2.4;
export const SPEED_STEP = 0.35;
export const BASE_FUSE = 2.0;
export const BASE_BOMBS = 1;
export const BASE_MAX_BOMBS = 8;
export const BASE_RANGE = 2;
export const BASE_MAX_RANGE = 8;

/** Seconds a bomber shows the `action` frame after dropping, lifting, throwing or punching a bomb. */
export const ACTION_POSE_SEC = 0.2;

// --- Bombs and flames ----------------------------------------------------------------------------------

/** A flame touching another bomb detonates it this much later, keeping the first bomb's owner for credit. */
export const CHAIN_DELAY = 0.06;
/** How long flames burn on a tile (multiplied by the owner's `flameLingerMult`). */
export const FLAME_SEC = 0.55;
/** Soft blocks crumble for this long before turning into floor (and revealing drops). */
export const CRUMBLE_SEC = 0.4;
/** Kicked bombs slide at this speed. */
export const KICK_SPEED = 8;
/** Thrown and punched bombs travel this many tiles. */
export const THROW_DISTANCE = 3;
export const THROW_FLIGHT_SEC = 0.4;
/** A blocked landing hops the bomb one more tile forward in this time. */
export const BOUNCE_FLIGHT_SEC = 0.16;
/** Peak height of a throw arc, in tiles (cosmetic, for the renderer). */
export const THROW_ARC_HEIGHT = 1.2;
export const BOUNCE_ARC_HEIGHT = 0.4;
/** Safety cap on consecutive bounces; a bomb that can't land anywhere explodes where it is. */
export const MAX_BOUNCES = 40;
/** A bomber struck by a bouncing bomb is stunned for this long. */
export const STUN_SEC = 0.9;
/** Fuse given to a dead bomber's remote bombs so they don't sit on the board forever. */
export const ORPHAN_REMOTE_FUSE = 1.0;

// --- Power-ups -----------------------------------------------------------------------------------------

/** Chance that a broken soft block drops a power-up (Drica adds her `dropRateBonus`). */
export const POWERUP_DROP_CHANCE = 0.3;
export const HEART_INVULN_SEC = 1.5;
export const VEST_SEC = 6;
export const CURSE_SEC = 8;
/** A freshly passed curse can't jump back for this long, so two bombers don't ping-pong it every tick. */
export const CURSE_TRANSFER_LOCK_SEC = 0.6;
export const HYPER_SPEED = 6;
export const SNAIL_SPEED = 1.8;
export const SHORT_FUSE = 0.85;
/** When a bomber is KO'd, up to this many collected upgrades scatter onto open tiles. */
export const KO_SCATTER_MAX = 3;

// --- Arenas --------------------------------------------------------------------------------------------

/** Share of eligible tiles that start with a soft block. */
export const SOFT_BLOCK_DENSITY = 0.72;
export const CONVEYOR_SPEED = 1.6;
/** Ice keeps a bomber coasting after the d-pad is released, losing this much speed per second. */
export const ICE_DECEL = 4.5;
/** Kicked bombs slide this much faster across ice. */
export const ICE_KICK_MULT = 1.3;
export const WARP_COOLDOWN_SEC = 0.8;
/** Boss arena: a sealed temple with fewer boxes. */
export const BOSS_SOFT_BLOCK_DENSITY = 0.4;

// --- Boss ----------------------------------------------------------------------------------------------

export const BOSS_HP = 3;
/** Invulnerable flash after the boss loses a heart. */
export const BOSS_HIT_INVULN_SEC = 2;
/** Seconds between warps (random within the range). */
export const BOSS_WARP_MIN_SEC = 4.5;
export const BOSS_WARP_MAX_SEC = 7;
/** The shimmer that telegraphs a warp; he can't move or bomb while it plays. */
export const BOSS_WARP_TELEGRAPH_SEC = 0.8;
/** He never lands within this Manhattan distance of the human. */
export const BOSS_WARP_MIN_DIST = 3;
/** Chance he drops a cross of bombs around himself when he lands. */
export const BOSS_WARP_BOMB_CHANCE = 0.45;
/** Arrival bombs sit 2 tiles out with range 1, so they box him in without touching his own tile. */
export const BOSS_WARP_BOMB_RANGE = 1;
export const BOSS_WARP_BOMB_FUSE = 2.4;

// --- Rounds --------------------------------------------------------------------------------------------

export const ROUND_INTRO_SEC = 2;
/** The boss match opens with the eight friends fusing into Kafladidristemarmaris before Round 1's intro. */
export const FUSION_INTRO_SEC = 3.8;
export const ROUND_END_SEC = 3;
/** After the second-to-last KO the round keeps running this long, so a near-simultaneous KO is a draw. */
export const ROUND_SETTLE_SEC = 0.5;
export const DEFAULT_ROUND_SECONDS = 120;
export const DEFAULT_TROPHIES_TO_WIN = 3;

// --- Battle --------------------------------------------------------------------------------------------

/** HURRY UP! starts with this many seconds left on the round clock. */
export const SUDDEN_DEATH_AT = 45;
/** One pressure block drops every this many seconds, spiralling clockwise inward from the top-left. */
export const SUDDEN_DEATH_INTERVAL = 0.35;

// --- Coin Rush -----------------------------------------------------------------------------------------

export const COIN_VALUES = { bronze: 1, silver: 5, gold: 10, bag: 25 } as const;
/** Chance that a broken soft block drops a coin (alongside any power-up). */
export const COIN_BLOCK_DROP_CHANCE = 0.55;
export const PARACHUTE_INTERVAL = 5;
export const PARACHUTE_TELEGRAPH_SEC = 1.5;
/** Fever Time covers the last this-many seconds: parachutes drop twice as often and can carry bags. */
export const FEVER_SECONDS = 30;
export const FEVER_BAG_CHANCE = 0.35;
/** A KO drops this share of the victim's coins, bundled into 10s, 5s and 1s. */
export const COIN_DROP_SHARE = 0.4;
/** Scattered coins can't be collected for this long so the burst reads on screen. */
export const COIN_SCATTER_GRACE_SEC = 0.4;
export const RESPAWN_SEC = 2;
export const RESPAWN_INVULN_SEC = 2.5;
export const TIEBREAK_SECONDS = 15;

// --- CPU AI --------------------------------------------------------------------------------------------

/** Every tier was made about 15% weaker (slower thinking and reactions, less aggression, more wandering). */
export const AI_TUNING = {
  easy: {
    thinkInterval: 0.52,
    /** How many links of a chain reaction the danger grid follows (Infinity = full chains). */
    chainDepth: 0,
    suddenDeathLookahead: false,
    /** Chance to drop a bomb when a good opportunity shows up on a think. */
    aggression: 0.3,
    /** Chance to use Kick/Throw/Punch/Line/Remote tricks when available. */
    trickChance: 0,
    /** Chance to wander to a random tile instead of picking the best goal. */
    wanderChance: 0.4,
    avoidBadPickups: false,
    /** Hunting weight: how strongly the CPU walks toward rivals once blocks run out. */
    huntWeight: 0,
    /** Seconds a rival's fresh bomb goes unnoticed, so a player can still trap this CPU. */
    reactionSec: 1.15,
    /** Most of its own bombs this CPU keeps on the board at once, whatever its Bomb Up count. */
    bombsOut: 1,
  },
  normal: {
    thinkInterval: 0.21,
    chainDepth: 1,
    suddenDeathLookahead: false,
    aggression: 0.6,
    trickChance: 0.21,
    wanderChance: 0.15,
    avoidBadPickups: true,
    huntWeight: 0.51,
    reactionSec: 0.15,
    bombsOut: Number.POSITIVE_INFINITY,
  },
  hard: {
    thinkInterval: 0.1,
    chainDepth: Number.POSITIVE_INFINITY,
    suddenDeathLookahead: true,
    aggression: 0.85,
    trickChance: 0.77,
    wanderChance: 0.05,
    avoidBadPickups: true,
    huntWeight: 0.85,
    reactionSec: 0.18,
    bombsOut: Number.POSITIVE_INFINITY,
  },
} as const;
/** Extra seconds of margin the AI keeps between itself and a flame. */
export const AI_SAFETY_MARGIN = 0.12;
/** A rival's remote bomb is assumed to go off no later than this (fresh ones get up to `AI_OWN_REMOTE_FUSE`). */
export const AI_REMOTE_ASSUMED_FUSE = 0.5;
/** A CPU with remote bombs detonates them once they're this old even without a target. */
export const AI_REMOTE_MAX_AGE = 2.2;
/** A CPU's own remote bombs are treated as going off this soon, so it leaves their cross before detonating. */
export const AI_OWN_REMOTE_FUSE = 1.5;
/** Hard CPUs dodge sudden-death pressure blocks landing within this many seconds. */
export const AI_PRESSURE_LOOKAHEAD_SEC = 6;
/** A CPU that hasn't moved along its path for this long drops it and rethinks. */
export const AI_STUCK_SEC = 0.6;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

/** Logical viewport and stage geometry (pixels). */
/** 4:3 view: fighters fill phone screens; the camera scrolls the 800-wide stage. */
export const VIEW_WIDTH = 360;
export const VIEW_HEIGHT = 270;
export const STAGE_WIDTH = 800;
export const WALL_LEFT = 40;
export const WALL_RIGHT = 760;
export const FLOOR_Y = 236;
/** Keeps both fighters on screen: the view minus a 40 px margin each side. */
export const MAX_FIGHTER_DIST = VIEW_WIDTH - 80;
export const CAMERA_LERP = 0.18;

/** Movement, in pixels per frame. */
export const WALK_SPEED = 1.7;
export const WALK_BACK_SPEED = 1.35;
export const RUN_SPEED = 3.4;
export const JUMP_VELOCITY = -8.6;
export const JUMP_FORWARD_SPEED = 2.6;
export const GRAVITY = 0.42;

/** Bodies. */
export const PUSH_HALF_WIDTH = 18;
export const STAND_HEIGHT = 92;
export const CROUCH_HEIGHT = 62;
/** An airborne fighter whose feet are this far above the other's feet clears them (no push). */
export const JUMP_CLEAR_HEIGHT = 60;

/** Run meter (0..100). */
export const RUN_METER_MAX = 100;
export const RUN_DRAIN = 1.1;
export const RUN_REGEN = 0.45;
export const COMBO_RUN_COST = 12;

/** Inputs. */
export const INPUT_BUFFER_FRAMES = 18;
export const LONG_MOTION_BUFFER_FRAMES = 30;
export const QUEUED_BUTTON_FRAMES = 6;
/** Easy specials: taps of one button in a row, each within this many frames of the last. */
export const EASY_TAPS = 3;
export const EASY_TAP_GAP = 22;

/** Combat feel. */
export const HITSTOP = { light: 3, heavy: 5, big: 8 } as const;
export const PUSHBACK_FRICTION = 0.82;
export const BLOCK_PUSHBACK = 2.4;
export const SPECIAL_CHIP_RATE = 0.15;
export const DIAL_CANCEL_WINDOW = 10;
export const CHAIN_DAMAGE_SCALE = 0.7;
export const KNOCKDOWN_FRAMES = 34;
export const WAKEUP_FRAMES = 14;
export const THROW_RANGE = 52;
export const THROW_DISTANCE = 44;
/** Gravity for bouncing and arcing projectiles. */
export const PROJECTILE_GRAVITY = 0.18;
/** A reflected projectile comes back this much faster. */
export const REFLECT_SPEEDUP = 1.15;

/** Rounds. */
export const ROUND_SECONDS = 99;
export const BOSS_ROUND_SECONDS = 120;
export const ROUNDS_TO_WIN = 2;
export const ROUND_INTRO_FRAMES = 108;
export const FUSION_INTRO_FRAMES = 230;
export const FIGHT_BANNER_FRAMES = 42;
export const ROUND_END_FRAMES = 144;
export const KO_SLOWMO_FRAMES = 48;
export const VICTORY_POSE_AT = 74;
export const COMBO_DISPLAY_FRAMES = 70;

/** Practice mode. */
export const PRACTICE_REGEN_DELAY = 90;
export const PRACTICE_REGEN_RATE = 1.5;

/** Final boss. */
export const BOSS_MAX_HP = 260;
export const BOSS_DRAW_SIZE = 112;
export const BOSS_RADIUS = 46;
export const BOSS_MIN_X = 100;
export const BOSS_MAX_X = 700;
export const BOSS_MIN_Y = 110;
export const BOSS_MAX_Y = 200;
export const BOSS_PATROL_Y = 140;
export const BOSS_SWOOP_Y = 186;
export const BOSS_DIZZY_Y = 188;
export const BOSS_DIZZY_FRAMES = 108;
export const BOSS_JUMP_KICK_RATE = 1.35;
export const BOSS_KICK_HINTS = 3;
/** How long Yvolanda wears his hurt face after a kick lands. */
export const BOSS_HURT_FRAMES = 24;
/** A kick that lands on Yvolanda knocks a heart loose (one at a time, then a cooldown); grabbing it heals. */
export const BOSS_HEART_HEAL = 6;
export const BOSS_HEART_COOLDOWN = 240;
export const BOSS_HEART_TTL = 480;
export const BOSS_HEART_PICKUP_RANGE = 26;

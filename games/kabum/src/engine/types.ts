/** Strict type aliases and discriminated unions for the headless Kabum! engine. */

export type GameMode = 'battle' | 'coin_rush';
export type CpuDifficulty = 'easy' | 'normal' | 'hard';
export type Direction = 'up' | 'down' | 'left' | 'right';
export type BombKind = 'standard' | 'pierce' | 'remote';
export type ArenaTheme = 'courtyard' | 'factory' | 'frost' | 'temple';

export type FriendId =
  'kavis' | 'flaviane' | 'marcelo' | 'mariana' | 'didigo' | 'drica' | 'astephanie' | 'maris' | 'bia';
/** The 9 playable friends plus the campaign boss, Kafladidristemarmaris (a fusion of all of them). */
export type CharacterId = FriendId | 'kafladidristemarmaris';

/** `classic`: pillars on even coordinates plus random boxes. `boxes`: no pillars, every interior tile is a box. */
export type ArenaLayoutKind = 'classic' | 'boxes';

export type PowerUpType =
  | 'bomb_up'
  | 'fire_up'
  | 'full_fire'
  | 'speed_up'
  | 'slow_down'
  | 'bomb_kick'
  | 'power_glove'
  | 'boxing_glove'
  | 'remote_control'
  | 'pierce_bomb'
  | 'line_bomb'
  | 'bomb_pass'
  | 'wall_pass'
  | 'heart_armor'
  | 'invincible_vest'
  | 'skull_curse';

export type CurseType =
  'no_bomb' | 'auto_bomb' | 'hyper_speed' | 'snail' | 'mini_blast' | 'reverse' | 'short_fuse' | 'swap';

export type CoinKind = 'bronze' | 'silver' | 'gold' | 'bag';

export type BomberId = 'p1' | 'cpu1' | 'cpu2' | 'cpu3';

/**
 * - `round_intro`: board is shown, nobody moves (ROUND n / READY).
 * - `playing`: the simulation runs.
 * - `round_end`: the round's result is on screen; the next round starts automatically.
 * - `match_end`: terminal.
 * - `paused`: frozen; `resumePhase` remembers where to go back.
 */
export type MatchPhase = 'round_intro' | 'playing' | 'round_end' | 'match_end' | 'paused';

export type CharacterSpec = {
  id: CharacterId;
  name: string;
  color: string;
  perkName: string;
  perkSummary: string;
  tradeOff: string;
  /** Tiles per second. */
  baseSpeed: number;
  maxSpeed: number;
  fuseSec: number;
  flameLingerMult: number;
  curseDurationMult: number;
  dropRateBonus: number;
  coinMagnetRadius: number;
  startBombs: number;
  maxBombs: number;
  startRange: number;
  maxRange: number;
  startingPowers: readonly PowerUpType[];
};

export interface MatchConfig {
  mode: GameMode;
  arena: ArenaTheme;
  /** One character per bomber: `[0]` is the human (`p1`), the rest are 1–3 CPUs (`cpu1`…`cpu3`). */
  characters: readonly CharacterId[];
  cpuDifficulty: CpuDifficulty;
  /** Battle only. */
  trophiesToWin: 1 | 3 | 5;
  roundSeconds: 90 | 120 | 180;
  /** Classic skin-only play: every bomber uses the baseline stats and no perks. */
  equalStats: boolean;
  seed: string | number;
  /** Bombers that use the baseline stats and no perk even when `equalStats` is off (Campaign: the human). */
  normalizedIds?: readonly BomberId[];
  /** Power-ups that can drop from boxes; every type when omitted. */
  powerUpPool?: readonly PowerUpType[];
  /** Curses a Skull can inflict; every curse when omitted. */
  cursePool?: readonly CurseType[];
  /** Board layout; `classic` when omitted. */
  layout?: ArenaLayoutKind;
  /** Campaign boss fight: `cpu1` is the boss and the arena is sealed (no gimmick floors, fewer boxes). */
  boss?: boolean;
  /** The Campaign stage this match is (single-round), shown instead of a round number. */
  campaignStage?: number;
}

/** One bomber's controls for a tick. Directions are held; `*Pressed` flags are edge-triggered. */
export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Drop a bomb (or throw the carried one). */
  bombPressed: boolean;
  /** Lift/throw the bomb underfoot, punch the adjacent bomb, or stop your kicked bomb. */
  actionPressed: boolean;
  /** Detonate the oldest remote bomb, or lay a Line Bomb (Line wins when you have both). */
  specialPressed: boolean;
  /** Dedicated remote detonator (R / L-Shift), for when you hold both Remote and Line Bomb. */
  detonatePressed: boolean;
}

export type CurseState = {
  type: CurseType;
  /** Seconds left. */
  timer: number;
  /** Seconds before this curse can jump to another bomber. */
  lockTimer: number;
};

export type Bomber = {
  id: BomberId;
  isHuman: boolean;
  characterId: CharacterId;
  /** Difficulty the AI plays this bomber at (also used if the human is put on autopilot). */
  difficulty: CpuDifficulty;
  /** Tile-space center (1.5, 1.5 is the middle of the top-left interior tile). */
  x: number;
  y: number;
  /** Position at the start of the last tick, for render interpolation. */
  prevX: number;
  prevY: number;
  facing: Direction;
  /** True while the bomber actually moved this tick (walk cycle). */
  moving: boolean;
  alive: boolean;
  /** Seconds since the KO (for the faint animation); 0 while alive. */
  koTimer: number;
  /** Coin Rush only: seconds until the bomber reappears. */
  respawnTimer: number;
  invulnTimer: number;
  vestTimer: number;
  stunTimer: number;
  warpCooldown: number;
  /** Must step off a warp pad before it can warp again. */
  warpArmed: boolean;
  /** Ice coasting. */
  iceDir: Direction | null;
  iceSpeed: number;
  /** Seconds left on the action pose (drop/throw/punch). */
  actionTimer: number;
  carryingBombId: number | null;
  speed: number;
  maxSpeed: number;
  fuseSec: number;
  maxBombs: number;
  capBombs: number;
  activeBombs: number;
  range: number;
  capRange: number;
  bombKind: BombKind;
  powers: Record<PowerUpType, boolean>;
  /** Pickups collected this round, in order (scattered on KO). */
  collected: PowerUpType[];
  curse: CurseState | null;
  trophies: number;
  coins: number;
  kills: number;
  /** Hits left (1 for everyone but the boss). */
  hp: number;
  maxHp: number;
  /** Boss only: seconds until the next warp shimmer starts. */
  bossWarpTimer: number;
  /** Boss only: seconds left on the warp shimmer (he vanishes when it runs out); 0 when not warping. */
  bossTelegraph: number;
};

export type BombMotion =
  | { type: 'slide'; dir: Direction; speed: number; source: 'kick' | 'conveyor'; kickerId: BomberId | null }
  | { type: 'carried'; carrierId: BomberId }
  | {
      type: 'flight';
      dir: Direction;
      /** Unwrapped tile-space start (center of the launch tile). */
      fromX: number;
      fromY: number;
      distance: number;
      elapsed: number;
      duration: number;
      arcHeight: number;
      bounces: number;
      throwerId: BomberId;
      kind: 'throw' | 'punch' | 'bounce';
    };

export type Bomb = {
  id: number;
  ownerId: BomberId;
  /** Who gets KO credit (a chained bomb inherits the first bomb's credit). */
  creditId: BomberId;
  kind: BombKind;
  range: number;
  /** Seconds until detonation. Remote bombs don't count down. */
  fuse: number;
  /** The fuse this bomb started with (for flashing speed). */
  fuseTotal: number;
  /** Tile the bomb's center is in. */
  tx: number;
  ty: number;
  /** Tile-space center (follows the carrier or the flight path; wraps around the interior edges). */
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** Height above the floor while flying, in tiles (cosmetic). */
  z: number;
  /** Bombers overlapping the tile when it appeared; they can walk off it until their hitbox leaves. */
  passingIds: BomberId[];
  motion: BombMotion | null;
  /** Seconds until a chained detonation, or null. */
  chainTimer: number | null;
  warpCooldown: number;
  /** Tick the bomb was placed (remote bombs detonate oldest first). */
  placedTick: number;
  age: number;
};

export type FlamePart = 'center' | 'mid' | 'tip';

export type Flame = {
  x: number;
  y: number;
  part: FlamePart;
  /** Direction the flame travelled from the bomb (null for the center). */
  dir: Direction | null;
  timer: number;
  duration: number;
  creditId: BomberId;
  bombId: number;
  /** Owner's character, for tinted flames. */
  characterId: CharacterId;
};

export type Crumble = { x: number; y: number; timer: number; creditId: BomberId };

export type Pickup = { id: number; type: PowerUpType; x: number; y: number; age: number };

export type Coin = {
  id: number;
  kind: CoinKind;
  value: number;
  /** Current tile. */
  tx: number;
  ty: number;
  /** Tile-space center (glides on conveyors and scatters from a KO). */
  x: number;
  y: number;
  /** Seconds before it can be picked up. */
  grace: number;
};

export type Parachute = { id: number; x: number; y: number; timer: number; kind: CoinKind };

export type TileKind = 'floor' | 'hard' | 'soft' | 'border' | 'pressure';
export type FloorKind =
  | 'plain'
  | 'conveyor_up'
  | 'conveyor_down'
  | 'conveyor_left'
  | 'conveyor_right'
  | 'ice'
  | 'warp_a'
  | 'warp_b';

export interface SuddenDeathState {
  active: boolean;
  /** Interior tile indices in clockwise-inward spiral order (pillars excluded). */
  order: number[];
  /** Next entry of `order` to drop. */
  index: number;
  /** Seconds until the next pressure block lands. */
  timer: number;
}

export type RoundResult = {
  winnerId: BomberId | null;
  draw: boolean;
  /** Finishing order, best first. */
  ranking: BomberId[];
  /** Battle: the human was knocked out with 2+ CPUs left, so their finishing order was drawn at random. */
  guessed: boolean;
};

/** Per-CPU brain kept inside the state so AI decisions are deterministic and serializable. */
export interface CpuBrain {
  thinkTimer: number;
  /** Tile indices to walk through, next first. */
  path: number[];
  /** What the current path is for (debug / tests). */
  goal: 'idle' | 'escape' | 'block' | 'enemy' | 'pickup' | 'coin' | 'wander' | 'kick';
  goalTile: number | null;
  /** Drop a bomb as soon as the bomber stands centered on this tile. */
  bombAt: number | null;
  /** Seconds the bomber has failed to make progress along `path`. */
  stuckTimer: number;
  /** Walk in this direction (kicking a bomb). */
  pushDir: Direction | null;
  /** A bomb spot whose escape check failed; skipped until `avoidTimer` runs out. */
  avoidTile: number | null;
  avoidTimer: number;
}

export type GameEvent =
  | { type: 'round_intro'; round: number }
  | { type: 'fusion_intro' }
  | { type: 'round_start'; round: number }
  | { type: 'hurry_up' }
  | { type: 'pressure_block'; x: number; y: number }
  | { type: 'round_end'; round: number; winnerId: BomberId | null; draw: boolean }
  | { type: 'match_end'; winnerId: BomberId | null; draw: boolean }
  | { type: 'bomb_placed'; bombId: number; ownerId: BomberId; x: number; y: number; kind: BombKind }
  | {
      type: 'bomb_exploded';
      bombId: number;
      ownerId: BomberId;
      creditId: BomberId;
      x: number;
      y: number;
      chained: boolean;
      flameTiles: number;
    }
  | { type: 'block_destroyed'; x: number; y: number }
  | {
      type: 'bomber_ko';
      bomberId: BomberId;
      byId: BomberId | null;
      cause: 'flame' | 'crush';
      x: number;
      y: number;
    }
  | { type: 'heart_lost'; bomberId: BomberId }
  | { type: 'powerup_spawned'; pickupId: number; powerUp: PowerUpType; x: number; y: number }
  | { type: 'powerup_collected'; bomberId: BomberId; powerUp: PowerUpType; x: number; y: number }
  | { type: 'powerup_destroyed'; powerUp: PowerUpType; x: number; y: number }
  | { type: 'skull_bounced'; fromX: number; fromY: number; x: number; y: number }
  | { type: 'curse_applied'; bomberId: BomberId; curse: CurseType }
  | { type: 'curse_transferred'; fromId: BomberId; toId: BomberId; curse: CurseType }
  | { type: 'curse_ended'; bomberId: BomberId }
  | { type: 'swap'; aId: BomberId; bId: BomberId }
  | { type: 'bomb_kicked'; bomberId: BomberId; bombId: number; dir: Direction }
  | { type: 'bomb_stopped'; bombId: number; x: number; y: number }
  | { type: 'bomb_lifted'; bomberId: BomberId; bombId: number }
  | { type: 'bomb_thrown'; bomberId: BomberId; bombId: number; dir: Direction }
  | { type: 'bomb_punched'; bomberId: BomberId; bombId: number; dir: Direction }
  | { type: 'bomb_bounced'; bombId: number; x: number; y: number }
  | { type: 'bomb_landed'; bombId: number; x: number; y: number }
  | { type: 'bomber_stunned'; bomberId: BomberId }
  | { type: 'line_bomb'; bomberId: BomberId; count: number }
  | { type: 'remote_detonate'; bomberId: BomberId; bombId: number }
  | {
      type: 'warp';
      entity: 'bomber' | 'bomb';
      id: BomberId | number;
      fromX: number;
      fromY: number;
      x: number;
      y: number;
    }
  | { type: 'coin_spawned'; coinId: number; kind: CoinKind; value: number; x: number; y: number }
  | { type: 'coin_collected'; bomberId: BomberId; kind: CoinKind; value: number; x: number; y: number }
  | { type: 'coins_dropped'; bomberId: BomberId; amount: number; x: number; y: number }
  | { type: 'parachute_incoming'; parachuteId: number; kind: CoinKind; x: number; y: number }
  | { type: 'parachute_landed'; parachuteId: number; coinId: number; x: number; y: number }
  | { type: 'fever_start' }
  | { type: 'tiebreak_start'; bomberIds: BomberId[] }
  | { type: 'respawn'; bomberId: BomberId; x: number; y: number }
  | { type: 'boss_shimmer'; bomberId: BomberId; x: number; y: number }
  | {
      type: 'boss_warp';
      bomberId: BomberId;
      fromX: number;
      fromY: number;
      x: number;
      y: number;
      bombs: number;
    }
  | { type: 'boss_hit'; bomberId: BomberId; hp: number };

export interface GameState {
  config: MatchConfig;
  mode: GameMode;
  arena: ArenaTheme;
  phase: MatchPhase;
  /** Seconds left in `round_intro` / `round_end`. */
  phaseTimer: number;
  /** Phase to return to when unpausing. */
  resumePhase: MatchPhase | null;
  /** The boss match's opening fusion reveal is still playing (it runs before Round 1's intro). */
  fusionIntro: boolean;
  tick: number;
  rngState: number;
  round: number;
  /** Round clock in seconds. */
  timeRemaining: number;
  /** Seconds the current round has been playing. */
  roundElapsed: number;
  hurryUp: boolean;
  fever: boolean;
  tiebreak: boolean;
  /** Battle: counts down once one bomber (or none) is left standing; null while 2+ are alive. */
  settleTimer: number | null;
  /** `COLS × ROWS`, row-major (`index = y * COLS + x`). */
  tiles: TileKind[];
  floors: FloorKind[];
  crumbles: Crumble[];
  bombers: Bomber[];
  bombs: Bomb[];
  flames: Flame[];
  pickups: Pickup[];
  coins: Coin[];
  parachutes: Parachute[];
  parachuteTimer: number;
  suddenDeath: SuddenDeathState;
  lastRound: RoundResult | null;
  /** Bombers knocked out this round, in order (Battle ranking). */
  koOrder: BomberId[];
  matchWinnerId: BomberId | null;
  matchDraw: boolean;
  nextId: number;
  brains: Partial<Record<BomberId, CpuBrain>>;
  events: GameEvent[];
}

export interface HudBomber {
  id: BomberId;
  characterId: CharacterId;
  isHuman: boolean;
  alive: boolean;
  trophies: number;
  coins: number;
  /** Whole seconds until a Coin Rush respawn (0 when alive). */
  respawnIn: number;
  hp: number;
  maxHp: number;
  bombs: number;
  activeBombs: number;
  range: number;
  /** Rounded to 0.1 tiles/s. */
  speed: number;
  bombKind: BombKind;
  /** Abilities currently held (Kick, Gloves, Line, Pass, Heart…), in catalog order. */
  powers: PowerUpType[];
  curse: CurseType | null;
  curseSeconds: number;
  vestSeconds: number;
}

export interface HudSnapshot {
  mode: GameMode;
  arena: ArenaTheme;
  phase: MatchPhase;
  round: number;
  /** Whole seconds left on the round clock. */
  timeRemaining: number;
  hurryUp: boolean;
  fever: boolean;
  tiebreak: boolean;
  trophiesToWin: number;
  bombers: HudBomber[];
  p1Alive: boolean;
  p1Coins: number;
  lastRoundWinnerId: BomberId | null;
  lastRoundDraw: boolean;
  /** Finishing order of the last round, best first (comma-joined so snapshots compare cheaply). */
  lastRoundRanking: string;
  lastRoundGuessed: boolean;
  matchWinnerId: BomberId | null;
  matchDraw: boolean;
  /** The friends are fusing into the boss (the opening of the boss match). */
  fusionReveal: boolean;
  /** Campaign stage number, or null in free play. */
  campaignStage: number | null;
  boss: boolean;
}

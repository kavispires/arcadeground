/** Strict engine types for Boss Battles (spec §11, extended for the full fight simulation). */

export type CharacterId =
  | 'didigo'
  | 'bia'
  | 'marcelo'
  | 'kavis'
  | 'drica'
  | 'mariana'
  | 'astephanie'
  | 'maris'
  | 'flaviane'
  | 'kafladidristemarmaris';

export type RegularId = Exclude<CharacterId, 'kafladidristemarmaris'>;

export type PowerTier = 'small' | 'big' | 'powered';
export type PowerUpKind = 'yakult' | 'pacoquinha';
export type Facing = 1 | -1;

/** App-level screens (spec §11); the battle itself runs on `BattlePhase`. */
export type GamePhase =
  | 'choose_hero'
  | 'title'
  | 'overworld'
  | 'battle_intro'
  | 'fighting'
  | 'phase_shift'
  | 'paused'
  | 'axe_collapse'
  | 'victory_recruit'
  | 'defeat'
  | 'game_complete'
  | 'sprite_inspector';

export type InputState = {
  moveX: number;
  duck: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  spinHeld: boolean;
  spinPressed: boolean;
  runHeld: boolean;
  firePressed: boolean;
  pausePressed: boolean;
};

export type PlayerState = {
  heroId: CharacterId;
  x: number;
  /** Feet centre. */
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  tier: PowerTier;
  grounded: boolean;
  spinning: boolean;
  ducking: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  spinBufferTimer: number;
  invulnTimer: number;
  /** Seconds of Star invincibility left (0 = none). Ends early on the first boss touch. */
  starTimer: number;
  stompProtectTimer: number;
  fireCooldown: number;
  tookDamageThisFight: boolean;
  /** Seconds left frozen by a floor tremor. */
  stunTimer: number;
  /** Seconds left of the throw pose. */
  throwTimer: number;
  ko: boolean;
  koTimer: number;
  /** The platform the player stands on (carried by moving ones). */
  platformId: number | null;
  /** True once Jump/Spin was released during the current rise (variable jump height). */
  jumpCut: boolean;
  animTime: number;
};

export type RankScaling = {
  slot: number;
  speedMult: number;
  cooldownMult: number;
  openingMult: number;
  telegraphMult: number;
  extraBurstP2: number;
  extraBurstP3: number;
};

export type BossMode =
  'idle' | 'move' | 'telegraph' | 'attack' | 'opening' | 'recoil' | 'phase_shift' | 'defeated';

export type Hop = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  time: number;
  duration: number;
  peak: number;
};

export type BossState = {
  id: CharacterId;
  isFinal: boolean;
  x: number;
  /** Feet centre. */
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3 | 4 | 5;
  maxPhases: 3 | 5;
  hitsPerPhase: number;
  subHpPerHit: number;
  state: BossMode;
  stateTimer: number;
  invulnTimer: number;
  inClownCar: boolean;
  scaling: RankScaling;
  attackIndex: number;
  /** Seconds since the current attack began. */
  attackTime: number;
  /** The move chosen for this cycle (index into the phase's move list). */
  moveId: string;
  hop: Hop | null;
  /** Hitbox size in logical px. */
  width: number;
  height: number;
  /** Visual-only: tucked in an invulnerable shell (AStephanie's Snuggie) during recoil. */
  shell: boolean;
  /** Scratch values for the current move (dash targets, swing origin…). */
  memo: Record<string, number>;
  /** Visual-only: the last DM roll (Marcelo). */
  lastRoll: number;
  hitFlash: number;
};

export type ProjectileBehavior =
  | 'linear'
  | 'ricochet'
  | 'bounce'
  | 'arc'
  | 'wave'
  | 'homing'
  | 'split'
  | 'boomerang'
  | 'skim'
  | 'flutter'
  | 'roll'
  | 'walker'
  | 'shockwave'
  | 'grow';

export type Projectile = {
  id: number;
  owner: 'player' | 'boss';
  kind: string;
  behavior: ProjectileBehavior;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  bouncesLeft: number;
  /** Fixed take-off speed after a floor bounce (otherwise 70% restitution). */
  bounceVy?: number;
  age: number;
  ttl: number;
  gravity: number;
  isSpinBounceable: boolean;
  returnPhase?: boolean;
  hasHitOut?: boolean;
  hasHitBack?: boolean;
  crit?: boolean;
  /** Sine-wave centre line and amplitude (notes, chorus beams). */
  baseY?: number;
  amp?: number;
  /** Visual spin angle. */
  angle: number;
  dead: boolean;
};

export type ZoneKind = 'electric' | 'tremor' | 'puddle' | 'spotlight' | 'band' | 'wave' | 'lava';

export type Zone = {
  id: number;
  kind: ZoneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Seconds of harmless warning flash before it turns on. */
  warn: number;
  /** Seconds it stays on after the warning. */
  ttl: number;
  vx: number;
  age: number;
};

export type Platform = {
  id: number;
  kind: string;
  x: number;
  y: number;
  w: number;
  vx: number;
  minX: number;
  maxX: number;
};

export type QBlock = {
  x: number;
  y: number;
  targetY: number;
  dog: number;
  state: 'drop' | 'hover';
  age: number;
};

export type ItemKind = 'yakult' | 'pacoquinha' | 'brigadeiro' | 'coin';

export type Item = {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  age: number;
};

export type ArenaId =
  | 'power_plant'
  | 'stadium'
  | 'dungeon'
  | 'concert'
  | 'conservatory'
  | 'beach'
  | 'vault'
  | 'studio'
  | 'cafe'
  | 'chaos_castle';

/** `boss_down` is a regular boss's knockout animation, played before `won`. */
export type BattlePhase =
  'intro' | 'fighting' | 'phase_shift' | 'boss_down' | 'axe' | 'axe_collapse' | 'won' | 'lost';

export type BattleConfig = {
  heroId: CharacterId;
  bossId: CharacterId;
  /** Overworld slot 1..8 (9 = final boss baseline). */
  slot: number;
  seed: number;
  /** Final boss Phase 4 checkpoint retry. */
  startPhase?: 1 | 4;
};

export type GameEvent =
  | { type: 'intro' }
  | { type: 'fight' }
  | { type: 'jump'; spin: boolean }
  | { type: 'land' }
  | { type: 'stomp'; x: number; y: number; spin: boolean }
  | { type: 'bonk'; x: number; y: number }
  | { type: 'spin_bounce'; x: number; y: number }
  | { type: 'shot'; kind: string }
  | { type: 'crit'; x: number; y: number }
  | { type: 'boss_hit'; damage: number; x: number; y: number; source: 'stomp' | 'shot' }
  | { type: 'clink'; x: number; y: number }
  | { type: 'recoil' }
  | { type: 'phase_shift'; phase: number; x: number; y: number }
  | { type: 'roar' }
  | { type: 'telegraph'; move: string }
  | { type: 'attack'; move: string }
  | { type: 'dm_roll'; roll: number; move: string }
  | { type: 'slam'; x: number; y: number }
  | { type: 'teleport'; fromX: number; fromY: number; x: number; y: number }
  | { type: 'player_hurt'; tier: PowerTier | 'ko' }
  | { type: 'stunned' }
  | { type: 'ko' }
  | { type: 'block_drop'; dog: number }
  | { type: 'block_pop'; x: number; y: number }
  | { type: 'item_spawn'; kind: ItemKind }
  | { type: 'power_up'; kind: ItemKind; tier: PowerTier }
  | { type: 'bonus'; points: number; x: number; y: number }
  | { type: 'star_end'; touched: boolean }
  | { type: 'star_smash'; x: number; y: number }
  | { type: 'checkpoint' }
  | { type: 'boss_defeated'; x: number; y: number }
  | { type: 'boss_exit'; style: 'blast_off' | 'poof' | 'topple'; x: number; y: number }
  | { type: 'barrier_drop' }
  | { type: 'axe' }
  | { type: 'collapse' }
  | { type: 'victory'; noHit: boolean }
  | { type: 'defeat' };

export type BattleState = {
  config: BattleConfig;
  rngState: number;
  tick: number;
  /** Fight clock (seconds of `fighting`). */
  time: number;
  phase: BattlePhase;
  phaseTimer: number;
  hitstop: number;
  arena: ArenaId;
  /** The arena's floor (`arenaFloorY`): FLOOR_Y everywhere except the Chaos Castle. */
  floorY: number;
  player: PlayerState;
  boss: BossState;
  projectiles: Projectile[];
  zones: Zone[];
  platforms: Platform[];
  block: QBlock | null;
  items: Item[];
  /** Water surface y (floorY + 8 = dry) and where it is heading. */
  tide: { level: number; target: number; speed: number };
  /** Final boss Phase 5: x where the barrier blocks the axe alcove (null when down or absent). */
  barrierX: number | null;
  axe: { x: number; y: number } | null;
  /** Final boss Phase 5: lava strip on the narrowed rainbow highway. */
  lavaRight: number;
  score: number;
  paused: boolean;
  /** Whether Jump or Spin was held this step (stomp bounce height). */
  lastInput: { jumpOrSpinHeld: boolean };
  nextId: number;
  events: GameEvent[];
};

export type HudSnapshot = {
  phase: BattlePhase;
  bossId: CharacterId;
  heroId: CharacterId;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  maxPhases: number;
  tier: PowerTier;
  /** Whole seconds of Star invincibility left (0 = none). */
  starTime: number;
  time: number;
  score: number;
  tookDamage: boolean;
  isFinal: boolean;
};

export type SaveData = {
  starterId: CharacterId | null;
  bossOrder: CharacterId[];
  unlockedIds: CharacterId[];
  activeHeroId: CharacterId | null;
  clearedBossIds: CharacterId[];
  noHitBossIds: CharacterId[];
  finalBossCheckpointPhase4: boolean;
  bossDefeated: boolean;
  unlockAllPartyMode: boolean;
  muted: boolean;
};

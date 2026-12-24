export type GameMode = 'arcade' | 'versus_ai' | 'practice';
export type MatchPhase = 'round_intro' | 'fighting' | 'round_end' | 'match_end';

export type Slot = 0 | 1;
export type SkeletonType = 'humanoid' | 'child' | 'quadruped';
export type Facing = 1 | -1;
/** `overhead` (jump attacks) must be blocked standing; `low` must be blocked crouching. */
export type HitHeight = 'high' | 'mid' | 'low' | 'overhead';
export type AttackKind = 'punch' | 'kick' | 'throw' | 'special_punch' | 'special_kick';
export type HitWeight = 'light' | 'heavy' | 'big';
export type Button = 'lp' | 'hp' | 'lk' | 'hk';
export type MotionDir = 'F' | 'B' | 'D';
export type Motion = readonly [MotionDir, MotionDir] | readonly [MotionDir, MotionDir, MotionDir];
export type Dir = MotionDir | 'U';

export type FighterId =
  'kavis' | 'flaviane' | 'marcelo' | 'mariana' | 'didigo' | 'drica' | 'astephanie' | 'maris' | 'bia';

export type CombatantId = FighterId | 'fusion';
export type OpponentId = CombatantId | 'boss';

export type GenericStageId = 'backyard' | 'rooftop' | 'boardwalk' | 'downtown';
/** Bonus arenas: the first drafts of Kavis's, Marcelo's, Mariana's and AStephanie's homes. */
export type ExtraStageId = 'canopy' | 'harbor' | 'ruins' | 'sanctum';
export type StageId = FighterId | GenericStageId | ExtraStageId | 'cosmic';

export type FighterAction =
  | 'idle'
  | 'walk_f'
  | 'walk_b'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'block_stand'
  | 'block_crouch'
  | 'attack'
  | 'special'
  | 'hitstun'
  | 'blockstun'
  | 'knockdown'
  | 'wakeup'
  | 'ko'
  | 'victory';

export interface InputFrame {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lp: boolean;
  hp: boolean;
  lk: boolean;
  hk: boolean;
  block: boolean;
  run: boolean;
}

/** Offsets from the fighter's feet: `x` forward (mirrored when facing left), `y` upward (negative). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A world-space axis-aligned box. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ProjectileStyle =
  | 'note'
  | 'd20'
  | 'dice'
  | 'volt'
  | 'mug'
  | 'heart'
  | 'skull'
  | 'pumpkin'
  | 'card'
  | 'ring'
  | 'cable'
  | 'shockwave'
  | 'beam'
  | 'sneeze'
  | 'ball';

export type SpecialEffect =
  | {
      type: 'projectile';
      style: ProjectileStyle;
      speed: number;
      radius: number;
      ttl: number;
      yOffset: number;
      isLow?: boolean;
      pushback?: number;
      bounce?: boolean;
      /** Initial vertical speed (negative is up). */
      vy?: number;
      /** Falls under gravity and pops when it reaches the floor. */
      arc?: boolean;
      /** Spawns under the target instead of in front of the user. */
      atTarget?: boolean;
      /** Frames it sits harmlessly (telegraphed) before it moves or hits. */
      armDelay?: number;
      /** Turns around halfway through its life and flies back. */
      boomerang?: boolean;
    }
  | {
      type: 'dash';
      vx: number;
      hopVy?: number;
      armor?: boolean;
      projectileInvuln?: boolean;
      lowProfile?: boolean;
      invulnFrames?: number;
    }
  | { type: 'rising'; vx: number; vy: number; invulnFrames: number }
  | { type: 'blink'; stunFrames: number; range: number }
  | { type: 'parry'; counterDamage: number }
  | { type: 'whip'; pullTo: number }
  | { type: 'vanish'; teleportAt: number }
  /** Unblockable grab that only connects within `range` of a grounded opponent. */
  | { type: 'grab'; range: number }
  /** Restores HP at the active frame; needs and spends `meterCost` run meter. */
  | { type: 'heal'; amount: number; meterCost: number }
  /** Sends fighter projectiles back (and absorbs the boss's) during the active frames. */
  | { type: 'reflect' }
  /** Can connect up to `hits` times, `interval` frames apart. */
  | { type: 'multihit'; hits: number; interval: number };

/** Renderer-only flourishes for melee specials. */
export type MeleeVisual = 'beam' | 'whip' | 'pillar' | 'burst' | 'flurry' | 'notes';

export interface MoveDefinition {
  id: string;
  name: string;
  kind: AttackKind;
  height: HitHeight;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitstun: number;
  blockstun: number;
  knockback: number;
  /** Upward velocity given to the defender (negative is up) on a knockdown. */
  launch: number;
  knockdown: boolean;
  hitbox: Rect;
  /** Sprite cell 0..15. */
  frameIndex: number;
  weight: HitWeight;
  effect?: SpecialEffect;
  /** HP the attacker regains when this connects. */
  lifesteal?: number;
  /** Run meter drained from the defender on hit. */
  runDrain?: number;
  visual?: MeleeVisual;
  vfxColor?: string;
}

export interface SpecialInput {
  moveId: string;
  motion: Motion;
  button: Button;
}

export type HairStyle =
  'afro' | 'long_straight' | 'med_curly' | 'long_wavy' | 'short' | 'shoulder' | 'strands' | 'tight_curly';

export interface FighterAppearance {
  skin: string;
  hair: string;
  hairAccent?: string;
  hairStyle: HairStyle;
  outfitPrimary: string;
  outfitSecondary: string;
  expression: 'neutral' | 'mad' | 'smile';
  hasGlasses?: boolean;
  build?: 'normal' | 'broad' | 'slim';
}

export interface FighterDefinition<Id extends CombatantId = CombatantId> {
  id: Id;
  name: string;
  skeletonType: SkeletonType;
  archetype: string;
  powerName: string;
  maxHp: number;
  speedMult: number;
  appearance: FighterAppearance;
  specials: readonly SpecialInput[];
  signatureCombo: { inputs: Button[]; totalDamage: number };
  victoryQuip: string;
}

export interface DirPress {
  dir: Dir;
  frame: number;
}

export interface FighterState {
  slot: Slot;
  defId: CombatantId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  runMeter: number;
  action: FighterAction;
  actionFrame: number;
  /** Frames left in hitstun, blockstun, knockdown or wakeup. */
  actionTimer: number;
  currentMoveId: string | null;
  moveFrame: number;
  moveHasHit: boolean;
  /** Connections of the current move (multi-hit specials) and the move frame of the next allowed hit. */
  moveHits: number;
  rehitAt: number;
  hitstop: number;
  /** Hits landed in the current combo (as the attacker). */
  comboCount: number;
  /** Buttons used in the current dial-a-combo chain. */
  dialSeq: Button[];
  dialWindow: number;
  dialAllHit: boolean;
  chainDamage: number;
  invulnFrames: number;
  armorHits: number;
  projectileInvuln: boolean;
  invisible: boolean;
  /** Blockstun and hitstun keep the crouching posture. */
  lowPosture: boolean;
  pushV: number;
  pushDir: Facing;
  pushSource: Slot | 'boss' | null;
  airAttackUsed: boolean;
  roundsWon: number;
  prevInput: InputFrame;
  buffer: DirPress[];
  /** `easy`: this press completed an easy-specials triple tap. */
  queued: { button: Button; frames: number; easy?: boolean } | null;
  /** The run of same-button taps counted by easy specials. */
  taps: { button: Button; count: number; frame: number } | null;
  lastHitFrame: number;
  flash: number;
}

export type BossPhase = 1 | 2 | 3;
export type BossAttack = 'swoop' | 'eye_beam' | 'sneeze' | 'slam';
export type BossAction =
  | 'patrol'
  | 'telegraph'
  | 'swoop'
  | 'recover'
  | 'eye_beam'
  | 'sneeze'
  | 'slam_rise'
  | 'slam_drop'
  | 'dizzy'
  | 'ko';

export interface BossState {
  active: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  action: BossAction;
  actionTimer: number;
  hitstop: number;
  flashTimer: number;
  /** Frames left showing the hurt face after a kick lands. */
  hurtTimer: number;
  targetX: number;
  targetY: number;
  kickHintShownCount: number;
  patrolT: number;
  cooldown: number;
  pending: BossAttack | null;
  swoopsLeft: number;
  contactDone: boolean;
  /** Frames left in which another hit keeps the attacker's combo going. */
  comboTimer: number;
  /** A healing heart knocked loose by a kick, falling to (or lying on) the floor. */
  heart: { x: number; y: number; vy: number; ttl: number } | null;
  /** Frames until a kick can knock another heart loose. */
  heartCooldown: number;
}

export interface Projectile {
  id: number;
  ownerSlot: Slot | 'boss';
  moveId: string;
  kind: AttackKind;
  style: ProjectileStyle;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  ttl: number;
  isLow?: boolean;
  pushback?: number;
  bounce?: boolean;
  arc?: boolean;
  armDelay?: number;
  /** Remaining `ttl` at which a boomerang turns around. */
  returnAt?: number;
}

export type RoundResult = Slot | 'boss' | 'draw';

export type GameEvent =
  | { type: 'round_start'; round: number; label: string }
  | { type: 'fusion_intro' }
  | { type: 'fight' }
  | { type: 'whoosh'; slot: Slot; weight: HitWeight }
  | { type: 'jump'; slot: Slot }
  | {
      type: 'hit';
      x: number;
      y: number;
      weight: HitWeight;
      kind: AttackKind;
      damage: number;
      attacker: Slot | 'boss';
      color: string;
    }
  | { type: 'block'; x: number; y: number }
  | { type: 'clink'; x: number; y: number }
  | { type: 'kick_hint'; x: number; y: number }
  | { type: 'special'; slot: Slot; moveId: string; style?: ProjectileStyle }
  | { type: 'projectile_clash'; x: number; y: number }
  | { type: 'parry'; x: number; y: number }
  | { type: 'armor'; x: number; y: number }
  | { type: 'throw'; x: number; y: number }
  | { type: 'glare'; x: number; y: number }
  | { type: 'teleport'; x: number; y: number }
  | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'reflect'; x: number; y: number }
  | { type: 'knockdown'; x: number }
  | { type: 'combo'; slot: Slot; hits: number }
  | { type: 'combo_finish'; slot: Slot; name: string; damage: number }
  | { type: 'ko'; x: number; y: number; loser: Slot | 'boss' }
  | { type: 'time_over' }
  | { type: 'round_end'; winner: RoundResult; reason: 'ko' | 'time'; perfect: boolean }
  | { type: 'match_end'; winner: Slot | 'boss' }
  | { type: 'boss_telegraph'; attack: BossAttack }
  | { type: 'boss_phase'; phase: BossPhase }
  | { type: 'boss_slam'; x: number }
  | { type: 'boss_fire'; attack: 'eye_beam' | 'sneeze' };

export interface PracticeOptions {
  regen: boolean;
}

export interface MatchSetup {
  mode: GameMode;
  p1: FighterId;
  p2: OpponentId;
  stageId: StageId;
  seed: number;
  /** Easy specials for player 1: three quick taps of a button fire that button's special. */
  easySpecials?: boolean;
}

export interface MatchState {
  mode: GameMode;
  stageId: StageId;
  frame: number;
  rngState: number;
  phase: MatchPhase;
  phaseTimer: number;
  paused: boolean;
  /** Easy specials for player 1 (see `MatchSetup`); the app can flip it mid-match. */
  easySpecials: boolean;
  round: number;
  suddenDeath: boolean;
  timerFrames: number;
  infiniteTimer: boolean;
  roundsToWin: number;
  p1: FighterState;
  /** The second fighter, or null in the boss fight. */
  p2: FighterState | null;
  boss: BossState | null;
  projectiles: Projectile[];
  nextId: number;
  cameraX: number;
  slowmo: number;
  roundWinner: RoundResult | null;
  roundReason: 'ko' | 'time' | null;
  matchWinner: Slot | 'boss' | null;
  comboDisplay: { slot: Slot; hits: number; label: string | null; timer: number } | null;
  events: GameEvent[];
}

export interface HudFighter {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  run: number;
  rounds: number;
}

export interface HudSnapshot {
  mode: GameMode;
  phase: MatchPhase;
  paused: boolean;
  roundNumber: number;
  roundsToWin: number;
  timerSec: number | null;
  p1: HudFighter;
  p2: HudFighter & { isBoss: boolean; bossPhase: BossPhase | null };
  bannerText: string | null;
  bannerSub: string | null;
  fusionReveal: boolean;
  combo: { slot: Slot; text: string } | null;
}

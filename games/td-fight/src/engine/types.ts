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
export type Motion = 'BF' | 'DF' | 'DD';
export type Dir = 'F' | 'B' | 'D' | 'U';

export type FighterId =
  'kavis' | 'flaviane' | 'marcelo' | 'mariana' | 'didigo' | 'drica' | 'astephanie' | 'maris';

export type StageId = 'backyard' | 'rooftop' | 'boardwalk' | 'downtown' | 'cosmic';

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

export type ProjectileStyle = 'orb' | 'wind' | 'fire' | 'star' | 'ice' | 'shockwave' | 'beam' | 'sneeze';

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
      chillsRun?: number;
      bounce?: boolean;
    }
  | {
      type: 'dash';
      vx: number;
      hopVy?: number;
      armor?: boolean;
      projectileInvuln?: boolean;
      lowProfile?: boolean;
    }
  | { type: 'rising'; vx: number; vy: number; invulnFrames: number }
  | { type: 'blink'; stunFrames: number; range: number }
  | { type: 'parry'; counterDamage: number }
  | { type: 'whip'; pullTo: number }
  | { type: 'vanish'; teleportAt: number };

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

export interface FighterDefinition {
  id: FighterId;
  name: string;
  skeletonType: SkeletonType;
  archetype: string;
  powerName: string;
  maxHp: number;
  speedMult: number;
  appearance: FighterAppearance;
  specials: [SpecialInput, SpecialInput];
  signatureCombo: { inputs: Button[]; totalDamage: number };
  victoryQuip: string;
}

export interface DirPress {
  dir: Dir;
  frame: number;
}

export interface FighterState {
  slot: Slot;
  defId: FighterId;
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
  queued: { button: Button; frames: number } | null;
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
  chillsRun?: number;
  bounce?: boolean;
}

export type RoundResult = Slot | 'boss' | 'draw';

export type GameEvent =
  | { type: 'round_start'; round: number; label: string }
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
  p2: FighterId | 'boss';
  stageId: StageId;
  seed: number;
}

export interface MatchState {
  mode: GameMode;
  stageId: StageId;
  frame: number;
  rngState: number;
  phase: MatchPhase;
  phaseTimer: number;
  paused: boolean;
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
  combo: { slot: Slot; text: string } | null;
}

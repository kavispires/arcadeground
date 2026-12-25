/** Strict data model for TD Kart's headless engine (no DOM, React or audio imports). */

export type GameMode = 'grand_prix' | 'boss_showdown' | 'single_race' | 'time_trial';
export type EngineClass = '50cc' | '100cc' | '150cc' | '200cc';
export type CupId = 'cup_1' | 'cup_2' | 'cup_3' | 'rainbow';

export type RacerId =
  | 'bia'
  | 'drica'
  | 'flaviane'
  | 'didigo'
  | 'kavis'
  | 'marcelo'
  | 'maris'
  | 'astephanie'
  | 'mariana'
  | 'kafladidristemarmaris';

export type TrackId =
  | 'bias_pitch'
  | 'marigold_hollow'
  | 'espresso_boulevard'
  | 'circuit_plaza'
  | 'thunderboard_speedway'
  | 'critical_roll_keep'
  | 'frost_ring_arena'
  | 'amethyst_rift'
  | 'cinder_grudge_circuit'
  | 'fliperama_prism';

export type SurfaceType =
  'road' | 'offroad_light' | 'offroad_heavy' | 'wall' | 'boost' | 'oil' | 'ice' | 'jump' | 'void' | 'finish';

export type ItemType =
  | 'coin'
  | 'banana'
  | 'green_shell'
  | 'red_shell'
  | 'feather'
  | 'mushroom'
  | 'star'
  | 'lightning'
  | 'pao_de_queijo'
  | 'rojao';

/** What lies beyond a road's edge: grass/dirt, a wall, a drop, or deep snow. */
export type EdgeKind = 'offroad' | 'wall' | 'void' | 'snow';

/** Visual family of a course (sky, floor patterns, scenery). */
export type TrackTheme =
  'pitch' | 'garden' | 'cafe' | 'circuit' | 'storm' | 'keep' | 'frost' | 'rift' | 'cinder' | 'prism';

export type InputState = {
  /** -1 (left) to +1 (right). */
  steer: number;
  accel: boolean;
  brake: boolean;
  drift: boolean;
  driftPressed: boolean;
  itemPressed: boolean;
  /** -1 back, 0 neutral, +1 forward. */
  aimDir: -1 | 0 | 1;
  pausePressed: boolean;
};

export type Stats = { speed: number; accel: number; handling: number; weight: number };

export type RacerSpec = {
  id: RacerId;
  name: string;
  homeTrack: TrackId;
  cup: CupId;
  isSecretBoss?: boolean;
  stats: Stats;
  bossStats?: Stats;
  kartTheme: string;
  primaryColor: string;
  secondaryColor: string;
  trailColor: string;
  /** Used by procedural mocks and as the prompt helper for AI-generated sheets. */
  description: string;
};

export type SplineWaypoint = {
  x: number;
  y: number;
  width: number;
  /** Surface of the road from this waypoint to the next (default `road`). */
  surfaceTag?: SurfaceType;
  /** What lies beyond the road from this waypoint to the next (default: the track's `edge`). */
  edge?: EdgeKind;
};

/** A patch painted onto the road (boost pad, oil, jump strip, lava pit...). */
export type TrackFeature = {
  /** Lap fraction 0..1 of its centre. */
  at: number;
  /** Lateral centre, -1 (left edge) .. +1 (right edge) of the road. */
  lateral: number;
  /** Size along the road and across it, in world px. */
  length: number;
  width: number;
  surface: SurfaceType;
};

/** An alternative route (e.g. a narrow bridge) leaving the main loop and rejoining it. */
export type BranchDef = {
  from: number;
  to: number;
  width: number;
  edge: EdgeKind;
  points: readonly (readonly [number, number])[];
};

export type HazardDef = {
  kind: 'soccer_ball' | 'prism';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** World px per second. */
  speed: number;
  radius: number;
};

export type PropKind =
  | 'soccer_ball'
  | 'd20_pillar'
  | 'coffee_cup'
  | 'lantern_post'
  | 'traffic_cone'
  | 'pine_tree'
  | 'lava_rock'
  | 'void_crystal';

export type TrackPalette = {
  skyTop: string;
  skyBottom: string;
  horizonFar: string;
  horizonNear: string;
  road: string;
  roadAlt: string;
  curbA: string;
  curbB: string;
  offroadA: string;
  offroadB: string;
  heavy: string;
  wall: string;
  voidA: string;
  voidB: string;
  isRainbow?: boolean;
};

export type TrackDefinition = {
  id: TrackId;
  name: string;
  ownerId: RacerId;
  cup: CupId;
  laps: number;
  theme: TrackTheme;
  edge: EdgeKind;
  waypoints: readonly SplineWaypoint[];
  branches?: readonly BranchDef[];
  features: readonly TrackFeature[];
  hazards?: readonly HazardDef[];
  /** Lap fractions where a row of item boxes spans the road. */
  itemRows: readonly number[];
  /** Lap fractions where a short line of coins sits on the road. */
  coinRows: readonly number[];
  /** Roadside scenery placed automatically along the track. */
  scenery: { kinds: readonly PropKind[]; spacing: number };
  /** Solid obstacles on the road (lap fraction + lateral). */
  obstacles?: readonly { at: number; lateral: number; kind: PropKind }[];
  palette: TrackPalette;
};

export type BossAttack = 'slick' | 'd20_shell' | 'lane_wave';

export type KartState = {
  /** 'p1' | 'cpu1'..'cpu7' | 'boss'. */
  id: string;
  racerId: RacerId;
  isHuman: boolean;
  isRival: boolean;
  isBoss: boolean;
  stats: Stats;
  x: number;
  y: number;
  z: number;
  vz: number;
  prevX: number;
  prevY: number;
  prevAngle: number;
  angle: number;
  speed: number;
  vx: number;
  vy: number;
  steerVisual: number;
  airTimer: number;
  airDuration: number;
  airPeak: number;
  driftDir: -1 | 0 | 1;
  driftTimer: number;
  driftSparked: boolean;
  boostTimer: number;
  boostMult: number;
  starTimer: number;
  spinTimer: number;
  shrinkTimer: number;
  invulnTimer: number;
  rescueTimer: number;
  lastSafe: { x: number; y: number; angle: number };
  coins: number;
  heldItem: ItemType | null;
  /** Extra uses of the held item (Time Trial's 3 Mushrooms). */
  itemCount: number;
  rouletteTimer: number;
  rouletteItem: ItemType | null;
  /** Seconds left of a Rojão rocket ride (autopilot, invincible); 0 when not riding. */
  rojaoTimer: number;
  /** The ride's position along the main loop (arc length, unwrapped) and its lateral offset (-1..1). */
  rojaoS: number;
  rojaoLat: number;
  /** Seconds spent riding (speed ramp, landing grace). */
  rojaoAge: number;
  /** 0 before the first crossing of the line; the race is won when it passes `laps`. */
  lap: number;
  checkpointIndex: number;
  checkpointsPassed: number;
  /** Arc-length position along the lap, 0..length. */
  trackS: number;
  raceProgress: number;
  finished: boolean;
  finishTimeMs: number | null;
  lapStartMs: number;
  lapTimesMs: number[];
  rank: number;
  points: number;
  wrongWayTimer: number;
  aiLaneOffset: number;
  aiLaneTimer: number;
  aiItemTimer: number;
  aiSkill: number;
  aiStuckTimer: number;
  onBoostPad: boolean;
  bossAttackTimer: number;
  bossTelegraph: { type: BossAttack; timer: number } | null;
};

export type ProjectileKind = 'banana' | 'green_shell' | 'red_shell' | 'd20_shell' | 'slick' | 'pao_de_queijo';

export type Projectile = {
  id: number;
  kind: ProjectileKind;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Track arc-length the homing shells follow, and their lateral offset (-1..1). */
  s: number;
  lat: number;
  targetId: string | null;
  /** Homing shells: locked onto the target. The Pão de Queijo: diving onto the leader. */
  locked: boolean;
  /** The Pão de Queijo: the kart already warned (alarm) of its arrival. */
  warnedId: string | null;
  /** The Pão de Queijo: hovering ahead of the leader for this long before it dives. */
  hoverTimer: number;
  bounces: number;
  life: number;
  age: number;
};

export type ItemBox = { x: number; y: number; respawn: number };
export type TrackCoin = { x: number; y: number; taken: boolean };

/** A boss lane sweep: telegraphed for `telegraph` seconds, then deadly for `life`. */
export type LaneWave = {
  id: number;
  element: 'lightning' | 'fire' | 'ice';
  s0: number;
  s1: number;
  /** Covered lateral band, -1..1 across the road. */
  latMin: number;
  latMax: number;
  telegraph: number;
  life: number;
};

export type RaceConfig = {
  mode: GameMode;
  trackId: TrackId;
  cc: EngineClass;
  playerRacer: RacerId;
  /** CPU racers in grid order (front to back). */
  cpuRacers: readonly RacerId[];
  equalStats: boolean;
  seed: string | number;
  laps?: number;
  /** Time Trial: start holding this many Mushrooms. */
  mushrooms?: number;
  /** The items boxes may hand out (Settings); missing means every item. */
  items?: readonly ItemType[];
  /** Tests/demo: the engine drives the player kart too. */
  autopilot?: boolean;
};

/** `fusion`: the Rainbow Showdown's opening, where the friends fuse into the boss (before the countdown). */
export type RacePhase = 'fusion' | 'countdown' | 'racing' | 'finishing' | 'finished';

export type GameEvent =
  | { type: 'fusion' }
  | { type: 'fusion_end'; skipped: boolean }
  | { type: 'countdown'; count: number }
  | { type: 'go' }
  | { type: 'lap'; kartId: string; lap: number; final: boolean; lapMs: number }
  | { type: 'finish'; kartId: string; rank: number; timeMs: number }
  | { type: 'race_end' }
  | { type: 'hop'; kartId: string }
  | { type: 'drift_spark'; kartId: string }
  | { type: 'mini_turbo'; kartId: string }
  | { type: 'boost'; kartId: string }
  | { type: 'jump'; kartId: string }
  | { type: 'land'; kartId: string }
  | { type: 'item_box'; kartId: string }
  | { type: 'item_got'; kartId: string; item: ItemType }
  | { type: 'item_use'; kartId: string; item: ItemType }
  | { type: 'shell_bounce'; x: number; y: number }
  | { type: 'shell_break'; x: number; y: number }
  | { type: 'hit'; kartId: string; cause: string }
  | { type: 'spin'; kartId: string }
  | { type: 'bump'; kartId: string; otherId: string }
  | { type: 'wall'; kartId: string }
  | { type: 'coin'; kartId: string }
  | { type: 'coins_lost'; kartId: string; count: number }
  | { type: 'star'; kartId: string }
  | { type: 'lightning'; kartId: string }
  /** The flying Pão de Queijo is about 2 s from `kartId` (the leader). */
  | { type: 'pao_warning'; kartId: string }
  /** It landed on `kartId` at (x, y); `hits` are every kart it spun (blast radius included). */
  | { type: 'pao_blast'; kartId: string; x: number; y: number; hits: string[] }
  | { type: 'rojao_start'; kartId: string }
  | { type: 'rojao_end'; kartId: string }
  | { type: 'rescue'; kartId: string }
  | { type: 'rescue_done'; kartId: string }
  | { type: 'wrong_way'; kartId: string }
  | { type: 'boss_telegraph'; attack: BossAttack }
  | { type: 'boss_attack'; attack: BossAttack };

export type RaceState = {
  config: RaceConfig;
  laps: number;
  phase: RacePhase;
  paused: boolean;
  /** Seconds left in the boss fusion reveal (0 outside the Rainbow Showdown). */
  fusionTimer: number;
  /** Seconds left before GO. */
  countdown: number;
  /** Seconds since GO. */
  time: number;
  tick: number;
  rngState: number;
  karts: KartState[];
  projectiles: Projectile[];
  nextId: number;
  boxes: ItemBox[];
  coins: TrackCoin[];
  waves: LaneWave[];
  /** Race time before which no Pão de Queijo can be rolled (its cooldown after landing). */
  paoReadyAt: number;
  /** Kart ids in the order they crossed the line. */
  finishOrder: string[];
  /** Seconds after the player finished (the field gets a moment to come home). */
  endTimer: number;
  events: GameEvent[];
};

/** What the React HUD needs, refreshed a few times a second. */
export type HudSnapshot = {
  phase: RacePhase;
  countdown: number;
  rank: number;
  kartCount: number;
  lap: number;
  laps: number;
  coins: number;
  item: ItemType | null;
  itemCount: number;
  rolling: boolean;
  timeMs: number;
  wrongWay: boolean;
  rescuing: boolean;
  /** The player is in a Super Brigadeiro (star) run. */
  star: boolean;
  finished: boolean;
  bossTelegraph: BossAttack | null;
  /** A flying Pão de Queijo is about to land on the player (they lead). */
  paoWarning: boolean;
  /** The player is riding a Rojão. */
  rojao: boolean;
};

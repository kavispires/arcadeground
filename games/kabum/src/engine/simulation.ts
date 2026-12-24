import { buildArena, CORNER_TILES, SPAWN_TILES, spiralOrder } from './arenas';
import { effectiveSpec } from './characters';
import {
  ACTION_POSE_SEC,
  ALIGN_EPSILON,
  BOMBER_HALF,
  BOSS_HIT_INVULN_SEC,
  BOSS_HP,
  BOSS_WARP_BOMB_CHANCE,
  BOSS_WARP_BOMB_FUSE,
  BOSS_WARP_BOMB_RANGE,
  BOSS_WARP_MAX_SEC,
  BOSS_WARP_MIN_DIST,
  BOSS_WARP_MIN_SEC,
  BOSS_WARP_TELEGRAPH_SEC,
  BOUNCE_ARC_HEIGHT,
  BOUNCE_FLIGHT_SEC,
  BUMP_DISTANCE,
  CHAIN_DELAY,
  COIN_BLOCK_DROP_CHANCE,
  COIN_DROP_SHARE,
  COIN_SCATTER_GRACE_SEC,
  COIN_VALUES,
  CONVEYOR_SPEED,
  CORNER_ASSIST,
  CRUMBLE_SEC,
  CURSE_SEC,
  CURSE_TRANSFER_LOCK_SEC,
  FEVER_BAG_CHANCE,
  FEVER_SECONDS,
  FIXED_DT,
  FLAME_SEC,
  FUSION_INTRO_SEC,
  HEART_INVULN_SEC,
  ICE_DECEL,
  ICE_KICK_MULT,
  KICK_SPEED,
  KO_SCATTER_MAX,
  MAX_BOUNCES,
  ORPHAN_REMOTE_FUSE,
  PARACHUTE_INTERVAL,
  PARACHUTE_TELEGRAPH_SEC,
  POWERUP_DROP_CHANCE,
  RESPAWN_INVULN_SEC,
  RESPAWN_SEC,
  ROUND_END_SEC,
  ROUND_INTRO_SEC,
  ROUND_SETTLE_SEC,
  STUN_SEC,
  SUDDEN_DEATH_AT,
  SUDDEN_DEATH_INTERVAL,
  THROW_ARC_HEIGHT,
  THROW_DISTANCE,
  THROW_FLIGHT_SEC,
  TIEBREAK_SECONDS,
  TIMER_EPSILON,
  WARP_COOLDOWN_SEC,
} from './constants';
import {
  bombAt,
  bomberAtTile,
  bomberTileX,
  bomberTileY,
  conveyorDir,
  DIR_VEC,
  DIRECTIONS,
  flameAt,
  floorAt,
  hasFlame,
  idx,
  idxX,
  idxY,
  inInterior,
  isEmptyFloor,
  isGrounded,
  isSolidKind,
  overlapsTile,
  tileAt,
  tilesByDistance,
  warpPartner,
  wrapX,
  wrapY,
} from './grid';
import {
  ABILITY_POWERUPS,
  applyPowerUp,
  canDropBombs,
  effectiveFuse,
  effectiveRange,
  effectiveSpeed,
  emptyPowers,
  recomputeStats,
  revokePowerUp,
  rollPowerUp,
} from './powerups';
import { random, randomInt, seedFrom, shuffle, weightedPick } from './prng';
import type {
  Bomb,
  Bomber,
  BomberId,
  CharacterSpec,
  Coin,
  CoinKind,
  Direction,
  FlamePart,
  GameEvent,
  GameState,
  HudSnapshot,
  InputState,
  MatchConfig,
  PowerUpType,
} from './types';

export const EMPTY_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  bombPressed: false,
  actionPressed: false,
  specialPressed: false,
  detonatePressed: false,
};

export const BOMBER_IDS: readonly BomberId[] = ['p1', 'cpu1', 'cpu2', 'cpu3'];

export type BomberInputs = Partial<Record<BomberId, InputState>>;

function newId(state: GameState): number {
  state.nextId += 1;
  return state.nextId;
}

/** Whether this bomber plays with the baseline stats and no perk (global Equal Stats, or per-bomber). */
export function isNormalized(config: MatchConfig, id: BomberId): boolean {
  return config.equalStats || (config.normalizedIds?.includes(id) ?? false);
}

export function specOf(state: GameState, b: Bomber): CharacterSpec {
  return effectiveSpec(b.characterId, isNormalized(state.config, b.id));
}

export const isBoss = (b: Bomber) => b.characterId === 'kafladidristemarmaris';

export function bomberById(state: GameState, id: BomberId): Bomber | undefined {
  return state.bombers.find((b) => b.id === id);
}

// --- Match setup ---------------------------------------------------------------------------------------

function createBomber(state: GameState, id: BomberId, index: number): Bomber {
  const config = state.config;
  const spec = effectiveSpec(config.characters[index], isNormalized(config, id));
  const spawn = SPAWN_TILES[id];
  const boss = spec.id === 'kafladidristemarmaris';
  const b: Bomber = {
    id,
    isHuman: id === 'p1',
    characterId: spec.id,
    difficulty: boss ? 'hard' : config.cpuDifficulty,
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    prevX: spawn.x + 0.5,
    prevY: spawn.y + 0.5,
    facing: 'down',
    moving: false,
    alive: true,
    koTimer: 0,
    respawnTimer: 0,
    invulnTimer: 0,
    vestTimer: 0,
    stunTimer: 0,
    warpCooldown: 0,
    warpArmed: true,
    iceDir: null,
    iceSpeed: 0,
    actionTimer: 0,
    carryingBombId: null,
    speed: spec.baseSpeed,
    maxSpeed: spec.maxSpeed,
    fuseSec: spec.fuseSec,
    maxBombs: spec.startBombs,
    capBombs: spec.maxBombs,
    activeBombs: 0,
    range: spec.startRange,
    capRange: spec.maxRange,
    bombKind: 'standard',
    powers: emptyPowers(),
    collected: [],
    curse: null,
    trophies: 0,
    coins: 0,
    kills: 0,
    hp: boss ? BOSS_HP : 1,
    maxHp: boss ? BOSS_HP : 1,
    bossWarpTimer: boss ? nextWarpDelay(state) : 0,
    bossTelegraph: 0,
  };
  recomputeStats(b, spec);
  return b;
}

/** Creates a match and its first round (in `round_intro`). */
export function createMatch(config: MatchConfig): GameState {
  if (config.characters.length < 2 || config.characters.length > 4) {
    throw new Error('Kabum! needs the human plus 1 to 3 CPUs.');
  }
  const state: GameState = {
    config: { ...config, characters: [...config.characters] },
    mode: config.mode,
    arena: config.arena,
    phase: 'round_intro',
    phaseTimer: ROUND_INTRO_SEC,
    resumePhase: null,
    fusionIntro: false,
    tick: 0,
    rngState: seedFrom(config.seed),
    round: 0,
    timeRemaining: config.roundSeconds,
    roundElapsed: 0,
    hurryUp: false,
    fever: false,
    tiebreak: false,
    settleTimer: null,
    tiles: [],
    floors: [],
    crumbles: [],
    bombers: [],
    bombs: [],
    flames: [],
    pickups: [],
    coins: [],
    parachutes: [],
    parachuteTimer: PARACHUTE_INTERVAL,
    suddenDeath: { active: false, order: spiralOrder(config.layout !== 'boxes'), index: 0, timer: 0 },
    lastRound: null,
    koOrder: [],
    matchWinnerId: null,
    matchDraw: false,
    nextId: 0,
    brains: {},
    events: [],
  };
  state.bombers = config.characters.map((_, i) => createBomber(state, BOMBER_IDS[i], i));
  startRound(state);
  return state;
}

/** Resets the board and bombers for the next round (trophies and coins persist) and enters `round_intro`. */
function startRound(state: GameState): void {
  state.round += 1;
  const layout = buildArena(state.arena, state, { layout: state.config.layout, sealed: state.config.boss });
  state.tiles = layout.tiles;
  state.floors = layout.floors;
  state.crumbles = [];
  state.bombs = [];
  state.flames = [];
  state.pickups = [];
  state.coins = [];
  state.parachutes = [];
  state.parachuteTimer = PARACHUTE_INTERVAL;
  state.timeRemaining = state.config.roundSeconds;
  state.roundElapsed = 0;
  state.hurryUp = false;
  state.fever = false;
  state.tiebreak = false;
  state.settleTimer = null;
  state.suddenDeath.active = false;
  state.suddenDeath.index = 0;
  state.suddenDeath.timer = 0;
  state.brains = {};
  state.koOrder = [];
  state.bombers = state.bombers.map((old, i) => {
    const b = createBomber(state, old.id, i);
    b.trophies = old.trophies;
    b.coins = old.coins;
    b.kills = old.kills;
    b.difficulty = old.difficulty;
    return b;
  });
  state.phase = 'round_intro';
  state.fusionIntro = state.config.boss === true && state.round === 1;
  state.phaseTimer = ROUND_INTRO_SEC + (state.fusionIntro ? FUSION_INTRO_SEC : 0);
  state.events.push(
    state.fusionIntro ? { type: 'fusion_intro' } : { type: 'round_intro', round: state.round },
  );
}

export function setPaused(state: GameState, paused: boolean): void {
  if (paused && state.phase !== 'paused' && state.phase !== 'match_end') {
    state.resumePhase = state.phase;
    state.phase = 'paused';
  } else if (!paused && state.phase === 'paused') {
    state.phase = state.resumePhase ?? 'playing';
    state.resumePhase = null;
  }
}

/** Returns and clears the events since the last call. */
export function drainEvents(state: GameState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

/** Skips the rest of the `round_end` pause and starts the next round (or ends the match). */
export function nextRound(state: GameState): void {
  if (state.phase === 'round_end') afterRoundEnd(state);
}

// --- Movement ------------------------------------------------------------------------------------------

/** Whether tile (x, y) stops this bomber. Its own current tile never does. */
export function blocksBomber(state: GameState, b: Bomber, x: number, y: number): boolean {
  const kind = tileAt(state, x, y);
  if (isSolidKind(kind)) return true;
  if (kind === 'soft' && !b.powers.wall_pass) return true;
  const bomb = bombAt(state, x, y);
  if (bomb && !b.powers.bomb_pass && !bomb.passingIds.includes(b.id)) return true;
  return false;
}

/** Whether a sliding or landing bomb can enter tile (x, y). */
function bombCanEnter(state: GameState, bomb: Bomb, x: number, y: number): boolean {
  if (!inInterior(x, y) || tileAt(state, x, y) !== 'floor') return false;
  const other = bombAt(state, x, y);
  if (other && other !== bomb) return false;
  if (bomberAtTile(state, x, y)) return false;
  return true;
}

/**
 * Moves a bomber up to `dist` tiles in `dir` on the grid. Bombers travel along lane centers; when they
 * press across a lane while misaligned by up to `CORNER_ASSIST`, they are nudged perpendicular into the
 * open lane first (corner-sliding assist), including the next lane over when they've just overshot a gap.
 * `heldPerp` is the other direction held on a diagonal: the nudge never pulls against it, so a diagonal
 * in open space walks a staircase instead of undoing its last step. Returns the distance actually moved.
 */
export function moveBomber(
  state: GameState,
  b: Bomber,
  dir: Direction,
  dist: number,
  canKick: boolean,
  heldPerp: Direction | null = null,
): number {
  const [dx, dy] = DIR_VEC[dir];
  const horizontal = dx !== 0;
  const sign = horizontal ? dx : dy;
  let along = horizontal ? b.x : b.y;
  let perp = horizontal ? b.y : b.x;
  const cell = Math.floor(along);
  const cellCenter = cell + 0.5;
  const tile = (laneIndex: number, alongIndex: number): [number, number] =>
    horizontal ? [alongIndex, laneIndex] : [laneIndex, alongIndex];
  const laneOpen = (laneIndex: number) => !blocksBomber(state, b, ...tile(laneIndex, cell + sign));
  // Forgiving turns: take the lane we're in if it's open, else the neighbouring lane we lean toward when it
  // is open, within CORNER_ASSIST, and the tile we'd slide through is walkable.
  const ownLane = Math.floor(perp);
  const leanLane = ownLane + (perp >= ownLane + 0.5 ? 1 : -1);
  const lane =
    !laneOpen(ownLane) &&
    laneOpen(leanLane) &&
    Math.abs(perp - (leanLane + 0.5)) <= CORNER_ASSIST &&
    !blocksBomber(state, b, ...tile(leanLane, cell))
      ? leanLane
      : ownLane;
  const laneCenter = lane + 0.5;
  const [aheadX, aheadY] = tile(lane, cell + sign);
  const aheadBlocked = blocksBomber(state, b, aheadX, aheadY);
  const offset = perp - laneCenter;
  if (heldPerp && Math.abs(offset) > 1e-9 && Math.sign(offset) === perpSign(heldPerp)) return 0;
  const centerAhead = (cellCenter - along) * sign;
  let remaining = dist;
  let moved = 0;

  const commit = () => {
    if (horizontal) {
      b.x = along;
      b.y = perp;
    } else {
      b.y = along;
      b.x = perp;
    }
  };

  if (Math.abs(offset) > ALIGN_EPSILON) {
    if (!aheadBlocked && Math.abs(offset) <= CORNER_ASSIST) {
      const nudge = Math.min(remaining, Math.abs(offset));
      perp -= Math.sign(offset) * nudge;
      remaining -= nudge;
      moved += nudge;
      if (Math.abs(perp - laneCenter) > ALIGN_EPSILON) {
        commit();
        return moved;
      }
    } else {
      // Too far off the lane (or the lane is blocked): only allow settling toward this cell's center.
      if (centerAhead > 0) {
        const step = Math.min(remaining, centerAhead);
        along += sign * step;
        moved += step;
      }
      commit();
      return moved;
    }
  }

  perp = laneCenter;
  const maxAlong = aheadBlocked ? Math.max(0, centerAhead) : remaining;
  const step = Math.min(remaining, maxAlong);
  along += sign * step;
  moved += step;
  commit();

  if (aheadBlocked && canKick && b.powers.bomb_kick && step < remaining - 1e-9) {
    const bomb = bombAt(state, aheadX, aheadY);
    if (bomb && bomb.motion === null && !bomb.passingIds.includes(b.id)) kickBomb(state, b, bomb, dir);
  }
  return moved;
}

/** +1 for down/right, -1 for up/left: the sign a direction moves its axis by. */
const perpSign = (dir: Direction) => (dir === 'down' || dir === 'right' ? 1 : -1);

function directionOrder(b: Bomber, input: InputState): Direction[] {
  let { up, down, left, right } = input;
  if (b.curse?.type === 'reverse') {
    [up, down] = [down, up];
    [left, right] = [right, left];
  }
  const vertical: Direction | null = up !== down ? (up ? 'up' : 'down') : null;
  const horizontal: Direction | null = left !== right ? (left ? 'left' : 'right') : null;
  if (vertical && horizontal) {
    // Turning wins: holding a new direction while moving tries the turn first, then keeps going.
    const facingVertical = b.facing === 'up' || b.facing === 'down';
    return facingVertical ? [horizontal, vertical] : [vertical, horizontal];
  }
  if (vertical) return [vertical];
  if (horizontal) return [horizontal];
  return [];
}

function stepBomberMovement(state: GameState, b: Bomber, input: InputState, dt: number): void {
  const dirs = b.stunTimer > 0 ? [] : directionOrder(b, input);
  const dist = effectiveSpeed(b) * dt;
  let movedDir: Direction | null = null;
  // On a diagonal, first try without pulling against the other held direction; if neither can move that
  // way (a corridor gap just overshot), fall back to the plain corner assist.
  const passes = dirs.length === 2 ? [true, false] : [false];
  const fromX = b.x;
  const fromY = b.y;
  for (const staircase of passes) {
    for (const dir of dirs) {
      const other = staircase ? (dirs.find((d) => d !== dir) ?? null) : null;
      const moved = moveBomber(state, b, dir, dist, true, other);
      if (moved > 1e-9) {
        movedDir = dir;
        break;
      }
    }
    if (movedDir) break;
  }
  if (movedDir && dirs.length === 2) {
    // A diagonal's turn may only have nudged us along the other axis: face the way we really travelled,
    // so the next tile center offers the turn again and the staircase keeps alternating.
    const travelledVertical = Math.abs(b.y - fromY) > Math.abs(b.x - fromX);
    b.facing = dirs.find((d) => (d === 'up' || d === 'down') === travelledVertical) ?? movedDir;
  } else if (movedDir) b.facing = movedDir;
  else if (dirs.length > 0) b.facing = dirs[0];
  b.moving = movedDir !== null;

  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  const floor = floorAt(state, tx, ty);
  if (floor === 'ice') {
    if (movedDir) {
      b.iceDir = movedDir;
      b.iceSpeed = effectiveSpeed(b);
    } else if (dirs.length === 0 && b.iceDir && b.iceSpeed > 0) {
      const moved = moveBomber(state, b, b.iceDir, b.iceSpeed * dt, false);
      b.iceSpeed = moved > 1e-9 ? Math.max(0, b.iceSpeed - ICE_DECEL * dt) : 0;
    }
  } else {
    b.iceSpeed = 0;
  }

  const belt = conveyorDir(floorAt(state, bomberTileX(b), bomberTileY(b)));
  if (belt) moveBomber(state, b, belt, CONVEYOR_SPEED * dt, false);

  stepWarp(state, b);
}

function stepWarp(state: GameState, b: Bomber): void {
  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  const partner = warpPartner(state, tx, ty);
  if (!partner) {
    b.warpArmed = true;
    return;
  }
  const centered = Math.abs(b.x - (tx + 0.5)) < 0.2 && Math.abs(b.y - (ty + 0.5)) < 0.2;
  if (!centered || !b.warpArmed || b.warpCooldown > 0) return;
  state.events.push({
    type: 'warp',
    entity: 'bomber',
    id: b.id,
    fromX: b.x,
    fromY: b.y,
    x: partner.x + 0.5,
    y: partner.y + 0.5,
  });
  b.x = partner.x + 0.5;
  b.y = partner.y + 0.5;
  b.prevX = b.x;
  b.prevY = b.y;
  b.iceSpeed = 0;
  b.warpCooldown = WARP_COOLDOWN_SEC;
  b.warpArmed = false;
}

// --- Bombs ---------------------------------------------------------------------------------------------

/** Places a bomb for `b` at tile (x, y). Returns null if the bomber can't drop one there. */
export function placeBomb(state: GameState, b: Bomber, x: number, y: number): Bomb | null {
  if (!b.alive || b.carryingBombId !== null || !canDropBombs(b)) return null;
  if (b.activeBombs >= b.maxBombs) return null;
  if (!inInterior(x, y) || tileAt(state, x, y) !== 'floor' || bombAt(state, x, y)) return null;
  const shortFuse = b.curse?.type === 'short_fuse';
  const kind = b.bombKind === 'remote' && shortFuse ? 'standard' : b.bombKind;
  const fuse = kind === 'remote' ? Number.POSITIVE_INFINITY : effectiveFuse(b);
  const bomb = addBomb(state, b, x, y, kind, effectiveRange(b), fuse);
  b.actionTimer = ACTION_POSE_SEC;
  return bomb;
}

function addBomb(
  state: GameState,
  b: Bomber,
  x: number,
  y: number,
  kind: Bomb['kind'],
  range: number,
  fuse: number,
) {
  const bomb: Bomb = {
    id: newId(state),
    ownerId: b.id,
    creditId: b.id,
    kind,
    range,
    fuse,
    fuseTotal: fuse,
    tx: x,
    ty: y,
    x: x + 0.5,
    y: y + 0.5,
    prevX: x + 0.5,
    prevY: y + 0.5,
    z: 0,
    passingIds: state.bombers.filter((o) => o.alive && overlapsTile(o, x, y, BOMBER_HALF)).map((o) => o.id),
    motion: null,
    chainTimer: null,
    warpCooldown: 0,
    placedTick: state.tick,
    age: 0,
  };
  state.bombs.push(bomb);
  b.activeBombs += 1;
  state.events.push({ type: 'bomb_placed', bombId: bomb.id, ownerId: b.id, x, y, kind });
  return bomb;
}

function kickBomb(state: GameState, b: Bomber, bomb: Bomb, dir: Direction): void {
  const [dx, dy] = DIR_VEC[dir];
  if (!bombCanEnter(state, bomb, bomb.tx + dx, bomb.ty + dy)) return;
  bomb.motion = { type: 'slide', dir, speed: KICK_SPEED, source: 'kick', kickerId: b.id };
  state.events.push({ type: 'bomb_kicked', bomberId: b.id, bombId: bomb.id, dir });
}

function stopBomb(state: GameState, bomb: Bomb): void {
  bomb.motion = null;
  bomb.x = bomb.tx + 0.5;
  bomb.y = bomb.ty + 0.5;
  state.events.push({ type: 'bomb_stopped', bombId: bomb.id, x: bomb.tx, y: bomb.ty });
}

function launchBomb(
  bomb: Bomb,
  fromX: number,
  fromY: number,
  dir: Direction,
  thrower: BomberId,
  kind: 'throw' | 'punch' | 'bounce',
  bounces: number,
): void {
  const bounce = kind === 'bounce';
  bomb.motion = {
    type: 'flight',
    dir,
    fromX,
    fromY,
    distance: bounce ? 1 : THROW_DISTANCE,
    elapsed: 0,
    duration: bounce ? BOUNCE_FLIGHT_SEC : THROW_FLIGHT_SEC,
    arcHeight: bounce ? BOUNCE_ARC_HEIGHT : THROW_ARC_HEIGHT,
    bounces,
    throwerId: thrower,
    kind,
  };
  bomb.passingIds = [];
  bomb.chainTimer = null;
}

function throwCarried(state: GameState, b: Bomber): void {
  const bomb = state.bombs.find((o) => o.id === b.carryingBombId);
  b.carryingBombId = null;
  if (!bomb) return;
  launchBomb(bomb, bomberTileX(b) + 0.5, bomberTileY(b) + 0.5, b.facing, b.id, 'throw', 0);
  b.actionTimer = ACTION_POSE_SEC;
  state.events.push({ type: 'bomb_thrown', bomberId: b.id, bombId: bomb.id, dir: b.facing });
}

function doAction(state: GameState, b: Bomber): void {
  if (b.carryingBombId !== null) {
    throwCarried(state, b);
    return;
  }
  const sliding = state.bombs.find(
    (o) => o.motion?.type === 'slide' && o.motion.source === 'kick' && o.motion.kickerId === b.id,
  );
  if (sliding) {
    stopBomb(state, sliding);
    return;
  }
  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  const under = bombAt(state, tx, ty);
  if (under && under.motion === null && b.powers.power_glove) {
    under.motion = { type: 'carried', carrierId: b.id };
    under.passingIds = [];
    under.chainTimer = null;
    b.carryingBombId = under.id;
    b.actionTimer = ACTION_POSE_SEC;
    state.events.push({ type: 'bomb_lifted', bomberId: b.id, bombId: under.id });
    return;
  }
  const [dx, dy] = DIR_VEC[b.facing];
  const ahead = bombAt(state, tx + dx, ty + dy);
  if (ahead && ahead.motion === null && b.powers.boxing_glove) {
    launchBomb(ahead, ahead.tx + 0.5, ahead.ty + 0.5, b.facing, b.id, 'punch', 0);
    b.actionTimer = ACTION_POSE_SEC;
    state.events.push({ type: 'bomb_punched', bomberId: b.id, bombId: ahead.id, dir: b.facing });
  }
}

function detonateOldestRemote(state: GameState, b: Bomber): void {
  let oldest: Bomb | null = null;
  for (const bomb of state.bombs) {
    if (bomb.ownerId !== b.id || bomb.kind !== 'remote' || !isGrounded(bomb)) continue;
    if (Number.isFinite(bomb.fuse)) continue;
    if (
      !oldest ||
      bomb.placedTick < oldest.placedTick ||
      (bomb.placedTick === oldest.placedTick && bomb.id < oldest.id)
    )
      oldest = bomb;
  }
  if (!oldest) return;
  oldest.fuse = 0;
  state.events.push({ type: 'remote_detonate', bomberId: b.id, bombId: oldest.id });
}

function layLineBomb(state: GameState, b: Bomber): void {
  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  const [dx, dy] = DIR_VEC[b.facing];
  let count = 0;
  for (let k = 1; b.activeBombs < b.maxBombs; k++) {
    const x = tx + dx * k;
    const y = ty + dy * k;
    if (tileAt(state, x, y) !== 'floor' || bombAt(state, x, y) || bomberAtTile(state, x, y)) break;
    if (!placeBomb(state, b, x, y)) break;
    count++;
  }
  if (count > 0) state.events.push({ type: 'line_bomb', bomberId: b.id, count });
}

function doSpecial(state: GameState, b: Bomber): void {
  const hasLine = b.powers.line_bomb;
  const hasRemote = b.powers.remote_control;
  const under = bombAt(state, bomberTileX(b), bomberTileY(b));
  if (hasLine && under && under.motion === null) layLineBomb(state, b);
  else if (hasRemote && !hasLine) detonateOldestRemote(state, b);
}

function stepBomberActions(state: GameState, b: Bomber, input: InputState): void {
  if (b.stunTimer > 0) return;
  if (input.bombPressed) {
    if (b.carryingBombId !== null) throwCarried(state, b);
    else placeBomb(state, b, bomberTileX(b), bomberTileY(b));
  }
  if (input.actionPressed) doAction(state, b);
  if (input.specialPressed) doSpecial(state, b);
  if (input.detonatePressed && b.powers.remote_control) detonateOldestRemote(state, b);
}

function stepFlight(state: GameState, bomb: Bomb, dt: number): void {
  const m = bomb.motion;
  if (m?.type !== 'flight') return;
  m.elapsed += dt;
  const p = Math.min(1, m.elapsed / m.duration);
  const [dx, dy] = DIR_VEC[m.dir];
  bomb.x = wrapX(m.fromX + dx * m.distance * p);
  bomb.y = wrapY(m.fromY + dy * m.distance * p);
  bomb.z = m.arcHeight * 4 * p * (1 - p);
  bomb.tx = Math.floor(bomb.x);
  bomb.ty = Math.floor(bomb.y);
  if (p < 1) return;

  const lx = bomb.tx;
  const ly = bomb.ty;
  bomb.x = lx + 0.5;
  bomb.y = ly + 0.5;
  bomb.z = 0;
  const struck = bomberAtTile(state, lx, ly);
  const blocked =
    tileAt(state, lx, ly) !== 'floor' || bombAt(state, lx, ly) !== undefined || struck !== undefined;
  if (!blocked) {
    bomb.motion = null;
    bomb.passingIds = state.bombers
      .filter((o) => o.alive && overlapsTile(o, lx, ly, BOMBER_HALF))
      .map((o) => o.id);
    state.events.push({ type: 'bomb_landed', bombId: bomb.id, x: lx, y: ly });
    return;
  }
  if (struck && struck.vestTimer <= 0) {
    struck.stunTimer = STUN_SEC;
    state.events.push({ type: 'bomber_stunned', bomberId: struck.id });
  }
  if (m.bounces >= MAX_BOUNCES) {
    bomb.motion = null;
    bomb.fuse = 0;
    return;
  }
  state.events.push({ type: 'bomb_bounced', bombId: bomb.id, x: lx, y: ly });
  launchBomb(bomb, bomb.x, bomb.y, m.dir, m.throwerId, 'bounce', m.bounces + 1);
}

/** A sliding bomb reached the center of a new tile: warp pads, conveyors and kicks decide what's next. */
function arriveSlide(state: GameState, bomb: Bomb): void {
  const m = bomb.motion;
  if (m?.type !== 'slide') return;
  const partner = bomb.warpCooldown <= 0 ? warpPartner(state, bomb.tx, bomb.ty) : null;
  if (partner && !bombAt(state, partner.x, partner.y) && !bomberAtTile(state, partner.x, partner.y)) {
    state.events.push({
      type: 'warp',
      entity: 'bomb',
      id: bomb.id,
      fromX: bomb.x,
      fromY: bomb.y,
      x: partner.x + 0.5,
      y: partner.y + 0.5,
    });
    bomb.tx = partner.x;
    bomb.ty = partner.y;
    bomb.x = partner.x + 0.5;
    bomb.y = partner.y + 0.5;
    bomb.prevX = bomb.x;
    bomb.prevY = bomb.y;
    bomb.warpCooldown = WARP_COOLDOWN_SEC;
  }
  if (m.source === 'conveyor') {
    const belt = conveyorDir(floorAt(state, bomb.tx, bomb.ty));
    if (belt) m.dir = belt;
    else bomb.motion = null;
  }
  bomb.passingIds = state.bombers
    .filter(
      (o) => o.alive && (bomb.passingIds.includes(o.id) || overlapsTile(o, bomb.tx, bomb.ty, BOMBER_HALF)),
    )
    .map((o) => o.id);
}

function stepSlide(state: GameState, bomb: Bomb, dt: number): void {
  let guard = 0;
  let m = bomb.motion;
  if (m?.type !== 'slide') return;
  const iceBoost = m.source === 'kick' && floorAt(state, bomb.tx, bomb.ty) === 'ice' ? ICE_KICK_MULT : 1;
  let remaining = m.speed * iceBoost * dt;
  while (remaining > 1e-9 && guard++ < 8) {
    m = bomb.motion;
    if (m?.type !== 'slide') return;
    const [dx, dy] = DIR_VEC[m.dir];
    const horizontal = dx !== 0;
    const sign = horizontal ? dx : dy;
    const along = horizontal ? bomb.x : bomb.y;
    const center = Math.floor(along) + 0.5;
    let toTarget = (center - along) * sign;
    if (Math.abs(toTarget) <= 1e-9) {
      if (!bombCanEnter(state, bomb, bomb.tx + dx, bomb.ty + dy)) {
        if (m.source === 'kick') stopBomb(state, bomb);
        else bomb.motion = null;
        return;
      }
      toTarget = 1;
    } else if (toTarget < 0) {
      toTarget += 1;
    }
    const step = Math.min(remaining, toTarget);
    remaining -= step;
    const next = along + sign * step;
    const arrived = Math.abs(step - toTarget) <= 1e-9;
    const snapped = arrived ? Math.floor(next) + 0.5 : next;
    if (horizontal) bomb.x = snapped;
    else bomb.y = snapped;
    bomb.tx = Math.floor(bomb.x);
    bomb.ty = Math.floor(bomb.y);
    if (arrived) arriveSlide(state, bomb);
  }
}

function stepBombs(state: GameState, dt: number): void {
  for (const bomb of state.bombs) {
    bomb.age += dt;
    if (bomb.warpCooldown > 0) bomb.warpCooldown = Math.max(0, bomb.warpCooldown - dt);
    const m = bomb.motion;
    if (m?.type === 'carried') {
      const carrier = bomberById(state, m.carrierId);
      if (carrier) {
        bomb.x = carrier.x;
        bomb.y = carrier.y;
        bomb.tx = bomberTileX(carrier);
        bomb.ty = bomberTileY(carrier);
        bomb.z = 0.8;
      }
      continue;
    }
    if (m?.type === 'flight') {
      stepFlight(state, bomb, dt);
      continue;
    }
    if (m === null) {
      const belt = conveyorDir(floorAt(state, bomb.tx, bomb.ty));
      if (belt) {
        const [dx, dy] = DIR_VEC[belt];
        if (bombCanEnter(state, bomb, bomb.tx + dx, bomb.ty + dy)) {
          bomb.motion = {
            type: 'slide',
            dir: belt,
            speed: CONVEYOR_SPEED,
            source: 'conveyor',
            kickerId: null,
          };
        }
      }
    }
    if (bomb.motion?.type === 'slide') stepSlide(state, bomb, dt);
    if (Number.isFinite(bomb.fuse) && bomb.fuse > 0) bomb.fuse -= dt;
    if (bomb.chainTimer !== null) bomb.chainTimer -= dt;
  }
  // Bombers who walked off a bomb's tile lose their pass-through: the bomb turns solid behind them.
  for (const bomb of state.bombs) {
    if (bomb.passingIds.length === 0) continue;
    bomb.passingIds = bomb.passingIds.filter((id) => {
      const o = bomberById(state, id);
      return o?.alive === true && overlapsTile(o, bomb.tx, bomb.ty, BOMBER_HALF);
    });
  }
}

const isDue = (bomb: Bomb) =>
  !(bomb.motion && bomb.motion.type !== 'slide') &&
  (bomb.fuse <= TIMER_EPSILON || (bomb.chainTimer !== null && bomb.chainTimer <= TIMER_EPSILON));

function explodeDueBombs(state: GameState): void {
  for (let guard = 0; guard < 64; guard++) {
    const due = state.bombs.find(isDue);
    if (!due) return;
    explode(state, due);
  }
}

function explode(state: GameState, bomb: Bomb): void {
  state.bombs = state.bombs.filter((o) => o !== bomb);
  const owner = bomberById(state, bomb.ownerId);
  if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
  const chained = bomb.chainTimer !== null && !(bomb.fuse <= TIMER_EPSILON);
  const characterId = owner?.characterId ?? 'kavis';
  const linger = FLAME_SEC * (owner ? specOf(state, owner).flameLingerMult : 1);
  let flameTiles = 0;
  const addFlame = (x: number, y: number, part: FlamePart, dir: Direction | null) => {
    flameTiles++;
    state.flames.push({
      x,
      y,
      part,
      dir,
      timer: linger,
      duration: linger,
      creditId: bomb.creditId,
      bombId: bomb.id,
      characterId,
    });
  };
  addFlame(bomb.tx, bomb.ty, 'center', null);
  for (const dir of DIRECTIONS) {
    const [dx, dy] = DIR_VEC[dir];
    for (let k = 1; k <= bomb.range; k++) {
      const x = bomb.tx + dx * k;
      const y = bomb.ty + dy * k;
      const kind = tileAt(state, x, y);
      if (isSolidKind(kind)) break;
      const last = k === bomb.range;
      if (kind === 'soft') {
        addFlame(x, y, last || bomb.kind !== 'pierce' ? 'tip' : 'mid', dir);
        if (!state.crumbles.some((c) => c.x === x && c.y === y)) {
          state.crumbles.push({ x, y, timer: CRUMBLE_SEC, creditId: bomb.creditId });
          state.events.push({ type: 'block_destroyed', x, y });
        }
        if (bomb.kind !== 'pierce') break;
        continue;
      }
      const pickup = state.pickups.find((p) => p.x === x && p.y === y);
      const other = bombAt(state, x, y);
      addFlame(x, y, last || pickup || other ? 'tip' : 'mid', dir);
      if (pickup) {
        hitPickup(state, pickup.id);
        break;
      }
      if (other) break;
    }
  }
  state.events.push({
    type: 'bomb_exploded',
    bombId: bomb.id,
    ownerId: bomb.ownerId,
    creditId: bomb.creditId,
    x: bomb.tx,
    y: bomb.ty,
    chained,
    flameTiles,
  });
}

/** Flames destroy uncollected pickups, except Skulls, which bounce to a random open tile. */
function hitPickup(state: GameState, pickupId: number): void {
  const pickup = state.pickups.find((p) => p.id === pickupId);
  if (!pickup) return;
  if (pickup.type === 'skull_curse') {
    const spot = randomOpenTile(state, (x, y) => !(x === pickup.x && y === pickup.y));
    if (spot) {
      state.events.push({ type: 'skull_bounced', fromX: pickup.x, fromY: pickup.y, x: spot.x, y: spot.y });
      pickup.x = spot.x;
      pickup.y = spot.y;
      pickup.age = 0;
      return;
    }
  }
  state.pickups = state.pickups.filter((p) => p !== pickup);
  state.events.push({ type: 'powerup_destroyed', powerUp: pickup.type, x: pickup.x, y: pickup.y });
}

/** An empty floor tile with no flame on it, chosen with the state PRNG. */
export function randomOpenTile(
  state: GameState,
  extra: (x: number, y: number) => boolean = () => true,
): { x: number; y: number } | null {
  const options: number[] = [];
  for (let i = 0; i < state.tiles.length; i++) {
    const x = idxX(i);
    const y = idxY(i);
    if (isEmptyFloor(state, x, y) && !hasFlame(state, x, y) && extra(x, y)) options.push(i);
  }
  if (options.length === 0) return null;
  const i = options[randomInt(state, options.length)];
  return { x: idxX(i), y: idxY(i) };
}

function spawnPickup(state: GameState, type: PowerUpType, x: number, y: number): void {
  const id = newId(state);
  state.pickups.push({ id, type, x, y, age: 0 });
  state.events.push({ type: 'powerup_spawned', pickupId: id, powerUp: type, x, y });
}

function spawnCoin(state: GameState, kind: CoinKind, x: number, y: number, fromX = x + 0.5, fromY = y + 0.5) {
  const coin: Coin = {
    id: newId(state),
    kind,
    value: COIN_VALUES[kind],
    tx: x,
    ty: y,
    x: fromX,
    y: fromY,
    grace: fromX === x + 0.5 && fromY === y + 0.5 ? 0 : COIN_SCATTER_GRACE_SEC,
  };
  state.coins.push(coin);
  state.events.push({ type: 'coin_spawned', coinId: coin.id, kind, value: coin.value, x, y });
  return coin;
}

const BLOCK_COIN_TABLE: readonly (readonly [CoinKind, number])[] = [
  ['bronze', 60],
  ['silver', 30],
  ['gold', 10],
];
const PARACHUTE_COIN_TABLE: readonly (readonly [CoinKind, number])[] = [
  ['bronze', 45],
  ['silver', 35],
  ['gold', 20],
];

function stepCrumbles(state: GameState, dt: number): void {
  for (const c of state.crumbles) c.timer -= dt;
  const done = state.crumbles.filter((c) => c.timer <= TIMER_EPSILON);
  if (done.length === 0) return;
  state.crumbles = state.crumbles.filter((c) => c.timer > TIMER_EPSILON);
  for (const c of done) {
    const i = idx(c.x, c.y);
    if (state.tiles[i] !== 'soft') continue;
    state.tiles[i] = 'floor';
    const breaker = bomberById(state, c.creditId);
    const bonus = breaker ? specOf(state, breaker).dropRateBonus : 0;
    if (random(state) < POWERUP_DROP_CHANCE + bonus)
      spawnPickup(state, rollPowerUp(state, state.config.powerUpPool), c.x, c.y);
    if (state.mode === 'coin_rush' && random(state) < COIN_BLOCK_DROP_CHANCE + bonus) {
      spawnCoin(state, weightedPick(state, BLOCK_COIN_TABLE), c.x, c.y);
    }
  }
}

// --- Flames, damage and KOs ----------------------------------------------------------------------------

function stepFlames(state: GameState, dt: number): void {
  for (const f of state.flames) f.timer -= dt;
  state.flames = state.flames.filter((f) => f.timer > TIMER_EPSILON);
}

function applyFlames(state: GameState): void {
  if (state.flames.length === 0) return;
  for (const bomb of state.bombs) {
    if (!isGrounded(bomb) || bomb.chainTimer !== null) continue;
    const flame = flameAt(state, bomb.tx, bomb.ty);
    if (flame) {
      bomb.chainTimer = CHAIN_DELAY;
      bomb.creditId = flame.creditId;
    }
  }
  for (const b of state.bombers) {
    if (!b.alive) continue;
    const flame = flameAt(state, bomberTileX(b), bomberTileY(b));
    if (flame) hurtBomber(state, b, flame.creditId);
  }
}

function hurtBomber(state: GameState, b: Bomber, byId: BomberId): void {
  if (b.vestTimer > 0 || b.invulnTimer > 0) return;
  if (b.powers.heart_armor) {
    revokePowerUp(b, 'heart_armor', specOf(state, b));
    b.invulnTimer = HEART_INVULN_SEC;
    state.events.push({ type: 'heart_lost', bomberId: b.id });
    return;
  }
  if (b.hp > 1) {
    b.hp -= 1;
    b.invulnTimer = BOSS_HIT_INVULN_SEC;
    state.events.push({ type: 'boss_hit', bomberId: b.id, hp: b.hp });
    if (isBoss(b) && b.bossTelegraph <= 0) startBossShimmer(state, b);
    return;
  }
  knockOut(state, b, byId, 'flame');
}

function knockOut(state: GameState, b: Bomber, byId: BomberId | null, cause: 'flame' | 'crush'): void {
  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  b.alive = false;
  b.hp = 0;
  b.bossTelegraph = 0;
  b.koTimer = 0;
  b.moving = false;
  state.koOrder.push(b.id);
  b.curse = null;
  b.iceSpeed = 0;
  b.stunTimer = 0;
  b.vestTimer = 0;
  b.powers.invincible_vest = false;
  state.events.push({ type: 'bomber_ko', bomberId: b.id, byId, cause, x: tx, y: ty });
  if (byId && byId !== b.id) {
    const killer = bomberById(state, byId);
    if (killer) killer.kills += 1;
  }

  releaseCarried(state, b, tx, ty);
  // Remote bombs can't wait for a detonator that's gone.
  for (const bomb of state.bombs) {
    if (bomb.ownerId === b.id && !Number.isFinite(bomb.fuse)) {
      bomb.fuse = ORPHAN_REMOTE_FUSE;
      bomb.fuseTotal = ORPHAN_REMOTE_FUSE;
    }
  }

  if (state.mode === 'battle') {
    const pool = shuffle(state, [...b.collected]);
    for (const type of pool.slice(0, KO_SCATTER_MAX)) {
      const spot = randomOpenTile(state);
      if (spot) spawnPickup(state, type, spot.x, spot.y);
    }
    return;
  }

  dropCoins(state, b, tx, ty);
  if (b.collected.length > 0) {
    const type = b.collected[randomInt(state, b.collected.length)];
    revokePowerUp(b, type, specOf(state, b));
    const spot = randomOpenTile(state);
    if (spot) spawnPickup(state, type, spot.x, spot.y);
  }
  b.respawnTimer = RESPAWN_SEC;
}

/** Drops a carried bomb on (tx, ty); it goes off at once if that tile can't hold it. */
function releaseCarried(state: GameState, b: Bomber, tx: number, ty: number): void {
  if (b.carryingBombId === null) return;
  const carried = state.bombs.find((o) => o.id === b.carryingBombId);
  b.carryingBombId = null;
  if (!carried) return;
  carried.motion = null;
  carried.x = tx + 0.5;
  carried.y = ty + 0.5;
  carried.z = 0;
  carried.tx = tx;
  carried.ty = ty;
  if (
    tileAt(state, tx, ty) !== 'floor' ||
    state.bombs.some((o) => o !== carried && o.tx === tx && o.ty === ty)
  )
    carried.fuse = 0;
}

// --- Boss ----------------------------------------------------------------------------------------------

function nextWarpDelay(state: GameState): number {
  return BOSS_WARP_MIN_SEC + random(state) * (BOSS_WARP_MAX_SEC - BOSS_WARP_MIN_SEC);
}

function startBossShimmer(state: GameState, b: Bomber): void {
  b.bossTelegraph = BOSS_WARP_TELEGRAPH_SEC;
  b.moving = false;
  state.events.push({ type: 'boss_shimmer', bomberId: b.id, x: bomberTileX(b), y: bomberTileY(b) });
}

/** Floor tiles reachable on foot from (x, y), ignoring bombs (they burn away). */
function reachableFrom(state: GameState, x: number, y: number): Set<number> {
  const seen = new Set<number>([idx(x, y)]);
  const queue = [idx(x, y)];
  while (queue.length > 0) {
    const i = queue.shift() as number;
    for (const dir of DIRECTIONS) {
      const [dx, dy] = DIR_VEC[dir];
      const nx = idxX(i) + dx;
      const ny = idxY(i) + dy;
      const n = idx(nx, ny);
      if (!inInterior(nx, ny) || seen.has(n) || tileAt(state, nx, ny) !== 'floor') continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return seen;
}

/**
 * Where the boss lands: a random empty, flame-free tile outside every blast line, at least
 * `BOSS_WARP_MIN_DIST` from the human, that the human can walk to (or, while the human is still boxed in,
 * that the boss could walk to). Null when nothing qualifies (he stays put).
 */
export function bossWarpTarget(state: GameState, boss: Bomber): { x: number; y: number } | null {
  const human = state.bombers.find((o) => o.isHuman && o.alive);
  const hx = human ? bomberTileX(human) : -99;
  const hy = human ? bomberTileY(human) : -99;
  const bx = bomberTileX(boss);
  const by = bomberTileY(boss);
  const ok = (x: number, y: number) =>
    !(x === bx && y === by) &&
    Math.abs(x - hx) + Math.abs(y - hy) >= BOSS_WARP_MIN_DIST &&
    !inBlastLine(state, x, y);
  const origins = human
    ? [
        [hx, hy],
        [bx, by],
      ]
    : [[bx, by]];
  for (const [ox, oy] of origins) {
    const reach = reachableFrom(state, ox, oy);
    const spot = randomOpenTile(state, (x, y) => reach.has(idx(x, y)) && ok(x, y));
    if (spot) return spot;
  }
  return null;
}

function bossWarp(state: GameState, b: Bomber): void {
  b.bossWarpTimer = nextWarpDelay(state);
  const target = bossWarpTarget(state, b);
  if (!target) return;
  const fromX = bomberTileX(b);
  const fromY = bomberTileY(b);
  releaseCarried(state, b, fromX, fromY);
  b.x = target.x + 0.5;
  b.y = target.y + 0.5;
  b.prevX = b.x;
  b.prevY = b.y;
  b.iceDir = null;
  b.iceSpeed = 0;
  b.moving = false;
  b.warpArmed = false;
  delete state.brains[b.id];
  let bombs = 0;
  if (random(state) < BOSS_WARP_BOMB_CHANCE) {
    for (const dir of DIRECTIONS) {
      const [dx, dy] = DIR_VEC[dir];
      const x = target.x + dx * 2;
      const y = target.y + dy * 2;
      if (!inInterior(x, y) || tileAt(state, x, y) !== 'floor' || bombAt(state, x, y)) continue;
      if (state.bombers.some((o) => o.alive && overlapsTile(o, x, y, BOMBER_HALF))) continue;
      addBomb(state, b, x, y, 'standard', BOSS_WARP_BOMB_RANGE, BOSS_WARP_BOMB_FUSE);
      bombs++;
    }
  }
  state.events.push({ type: 'boss_warp', bomberId: b.id, fromX, fromY, x: target.x, y: target.y, bombs });
}

/** Boss clock: counts down to a shimmer, then warps once the shimmer ends. Returns true while frozen. */
function stepBoss(state: GameState, b: Bomber, dt: number): boolean {
  if (b.bossTelegraph > 0) {
    b.bossTelegraph -= dt;
    if (b.bossTelegraph <= TIMER_EPSILON) {
      b.bossTelegraph = 0;
      bossWarp(state, b);
    }
    return true;
  }
  b.bossWarpTimer -= dt;
  if (b.bossWarpTimer <= 0) {
    startBossShimmer(state, b);
    return true;
  }
  return false;
}

/** Coin Rush KO: 40% of the victim's coins burst outward, bundled into 10s, 5s and 1s. */
function dropCoins(state: GameState, b: Bomber, tx: number, ty: number): void {
  const amount = Math.floor(b.coins * COIN_DROP_SHARE);
  if (amount <= 0) return;
  b.coins -= amount;
  const kinds: CoinKind[] = [];
  let rest = amount;
  for (const kind of ['gold', 'silver', 'bronze'] as const) {
    while (rest >= COIN_VALUES[kind]) {
      kinds.push(kind);
      rest -= COIN_VALUES[kind];
    }
  }
  const spots = tilesByDistance(tx, ty, 6, (x, y) => tileAt(state, x, y) === 'floor');
  // Shuffle within each distance ring so the burst looks random but stays close.
  const rings = new Map<number, { x: number; y: number }[]>();
  for (const s of spots) rings.set(s.d, [...(rings.get(s.d) ?? []), s]);
  const ordered = [...rings.keys()].sort((a, c) => a - c).flatMap((d) => shuffle(state, rings.get(d) ?? []));
  kinds.forEach((kind, i) => {
    const spot = ordered.length > 0 ? ordered[i % ordered.length] : { x: tx, y: ty };
    spawnCoin(state, kind, spot.x, spot.y, tx + 0.5, ty + 0.5);
  });
  state.events.push({ type: 'coins_dropped', bomberId: b.id, amount, x: tx, y: ty });
}

/** Coin Rush: the farthest corner from every rival that isn't on fire or in a bomb's line. */
function respawnBomber(state: GameState, b: Bomber): void {
  const rivals = state.bombers.filter((o) => o.alive && o.id !== b.id);
  let best: { x: number; y: number } | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const c of CORNER_TILES) {
    const safe =
      tileAt(state, c.x, c.y) === 'floor' && !bombAt(state, c.x, c.y) && !inBlastLine(state, c.x, c.y);
    const distance = rivals.length
      ? Math.min(...rivals.map((o) => Math.hypot(o.x - (c.x + 0.5), o.y - (c.y + 0.5))))
      : 0;
    const score = (safe ? 1000 : 0) + distance;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  const spot = best ?? CORNER_TILES[0];
  b.alive = true;
  b.respawnTimer = 0;
  b.koTimer = 0;
  b.x = spot.x + 0.5;
  b.y = spot.y + 0.5;
  b.prevX = b.x;
  b.prevY = b.y;
  b.facing = 'down';
  b.invulnTimer = RESPAWN_INVULN_SEC;
  b.warpArmed = true;
  state.events.push({ type: 'respawn', bomberId: b.id, x: spot.x, y: spot.y });
}

/** Whether (x, y) is burning or lies in the cross of a grounded bomb. */
export function inBlastLine(state: GameState, x: number, y: number): boolean {
  if (hasFlame(state, x, y)) return true;
  for (const bomb of state.bombs) {
    if (!isGrounded(bomb)) continue;
    if (bomb.tx === x && bomb.ty === y) return true;
    if (bomb.tx !== x && bomb.ty !== y) continue;
    const dist = Math.abs(bomb.tx - x) + Math.abs(bomb.ty - y);
    if (dist > bomb.range) continue;
    const sx = Math.sign(x - bomb.tx);
    const sy = Math.sign(y - bomb.ty);
    let clear = true;
    for (let k = 1; k < dist; k++) {
      const kind = tileAt(state, bomb.tx + sx * k, bomb.ty + sy * k);
      if (isSolidKind(kind) || (kind === 'soft' && bomb.kind !== 'pierce')) {
        clear = false;
        break;
      }
    }
    if (clear) return true;
  }
  return false;
}

// --- Bomber upkeep -------------------------------------------------------------------------------------

function stepBomberTimers(state: GameState, b: Bomber, dt: number): void {
  const dec = (v: number) => (v > 0 ? Math.max(0, v - dt) : 0);
  b.invulnTimer = dec(b.invulnTimer);
  b.stunTimer = dec(b.stunTimer);
  b.warpCooldown = dec(b.warpCooldown);
  b.actionTimer = dec(b.actionTimer);
  if (b.vestTimer > 0) {
    b.vestTimer = dec(b.vestTimer);
    if (b.vestTimer <= 0) b.powers.invincible_vest = false;
  }
  if (b.curse) {
    b.curse.timer -= dt;
    b.curse.lockTimer = dec(b.curse.lockTimer);
    if (b.curse.timer <= TIMER_EPSILON) {
      b.curse = null;
      state.events.push({ type: 'curse_ended', bomberId: b.id });
    }
  }
}

function stepPickupsAndCoins(state: GameState, b: Bomber): void {
  const tx = bomberTileX(b);
  const ty = bomberTileY(b);
  const pickup = state.pickups.find((p) => p.x === tx && p.y === ty);
  if (pickup) {
    state.pickups = state.pickups.filter((p) => p !== pickup);
    state.events.push({ type: 'powerup_collected', bomberId: b.id, powerUp: pickup.type, x: tx, y: ty });
    applyPowerUp(state, b, pickup.type, specOf(state, b));
  }
  if (state.coins.length === 0) return;
  const magnet = specOf(state, b).coinMagnetRadius;
  const kept: Coin[] = [];
  for (const coin of state.coins) {
    const touching =
      coin.grace <= 0 &&
      ((coin.tx === tx && coin.ty === ty) ||
        (magnet > 0 && Math.hypot(coin.x - b.x, coin.y - b.y) <= magnet));
    if (touching) {
      b.coins += coin.value;
      state.events.push({
        type: 'coin_collected',
        bomberId: b.id,
        kind: coin.kind,
        value: coin.value,
        x: coin.tx,
        y: coin.ty,
      });
    } else {
      kept.push(coin);
    }
  }
  state.coins = kept;
}

/** Skull curses jump to whoever the carrier touches (the carrier is cured). */
function stepCurseTransfers(state: GameState): void {
  for (const a of state.bombers) {
    if (!a.alive || !a.curse || a.curse.lockTimer > 0) continue;
    for (const other of state.bombers) {
      if (other === a || !other.alive || other.curse || other.vestTimer > 0) continue;
      if (Math.hypot(a.x - other.x, a.y - other.y) >= BUMP_DISTANCE) continue;
      const type = a.curse.type;
      a.curse = null;
      other.curse = {
        type,
        timer: CURSE_SEC * specOf(state, other).curseDurationMult,
        lockTimer: CURSE_TRANSFER_LOCK_SEC,
      };
      state.events.push({ type: 'curse_transferred', fromId: a.id, toId: other.id, curse: type });
      break;
    }
  }
}

function stepCoins(state: GameState, dt: number): void {
  for (const coin of state.coins) {
    if (coin.grace > 0) coin.grace = Math.max(0, coin.grace - dt);
    const cx = coin.tx + 0.5;
    const cy = coin.ty + 0.5;
    const atCenter = Math.abs(coin.x - cx) < 1e-6 && Math.abs(coin.y - cy) < 1e-6;
    if (atCenter) {
      const belt = conveyorDir(floorAt(state, coin.tx, coin.ty));
      if (!belt) continue;
      const [dx, dy] = DIR_VEC[belt];
      const nx = coin.tx + dx;
      const ny = coin.ty + dy;
      if (tileAt(state, nx, ny) !== 'floor' || bombAt(state, nx, ny)) continue;
      coin.tx = nx;
      coin.ty = ny;
    }
    const speed = coin.grace > 0 ? 8 : CONVEYOR_SPEED;
    const tx = coin.tx + 0.5;
    const ty = coin.ty + 0.5;
    const dist = Math.hypot(tx - coin.x, ty - coin.y);
    const step = speed * dt;
    if (dist <= step) {
      coin.x = tx;
      coin.y = ty;
    } else {
      coin.x += ((tx - coin.x) / dist) * step;
      coin.y += ((ty - coin.y) / dist) * step;
    }
  }
}

// --- Modes ---------------------------------------------------------------------------------------------

/** The next `count` tiles the sudden-death spiral will fill, with seconds until each lands. */
export function upcomingPressureTiles(
  state: GameState,
  count: number,
): { x: number; y: number; eta: number }[] {
  const sd = state.suddenDeath;
  const out: { x: number; y: number; eta: number }[] = [];
  if (state.mode !== 'battle') return out;
  const startEta = sd.active ? sd.timer : state.timeRemaining - SUDDEN_DEATH_AT + SUDDEN_DEATH_INTERVAL;
  for (let k = 0; k < count && sd.index + k < sd.order.length; k++) {
    const i = sd.order[sd.index + k];
    out.push({ x: idxX(i), y: idxY(i), eta: startEta + k * SUDDEN_DEATH_INTERVAL });
  }
  return out;
}

function dropPressureBlock(state: GameState, i: number): void {
  const x = idxX(i);
  const y = idxY(i);
  state.tiles[i] = 'pressure';
  state.crumbles = state.crumbles.filter((c) => !(c.x === x && c.y === y));
  for (const bomb of state.bombs.filter((o) => isGrounded(o) && o.tx === x && o.ty === y)) {
    state.bombs = state.bombs.filter((o) => o !== bomb);
    const owner = bomberById(state, bomb.ownerId);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
  }
  state.pickups = state.pickups.filter((p) => !(p.x === x && p.y === y));
  state.coins = state.coins.filter((c) => !(c.tx === x && c.ty === y));
  state.events.push({ type: 'pressure_block', x, y });
  for (const b of state.bombers) {
    if (b.alive && bomberTileX(b) === x && bomberTileY(b) === y) knockOut(state, b, null, 'crush');
  }
}

function stepBattleClock(state: GameState, dt: number): void {
  if (!state.hurryUp && state.timeRemaining <= SUDDEN_DEATH_AT + TIMER_EPSILON) {
    state.hurryUp = true;
    state.suddenDeath.active = true;
    state.suddenDeath.timer = SUDDEN_DEATH_INTERVAL;
    state.events.push({ type: 'hurry_up' });
  }
  const sd = state.suddenDeath;
  if (!sd.active) return;
  sd.timer -= dt;
  while (sd.timer <= TIMER_EPSILON && sd.index < sd.order.length) {
    dropPressureBlock(state, sd.order[sd.index]);
    sd.index += 1;
    sd.timer += SUDDEN_DEATH_INTERVAL;
  }
}

function stepCoinRushClock(state: GameState, dt: number): void {
  if (!state.fever && state.timeRemaining <= FEVER_SECONDS + TIMER_EPSILON) {
    state.fever = true;
    state.events.push({ type: 'fever_start' });
  }
  state.parachuteTimer -= dt;
  if (state.parachuteTimer <= TIMER_EPSILON) {
    state.parachuteTimer += state.fever ? PARACHUTE_INTERVAL / 2 : PARACHUTE_INTERVAL;
    const spot = randomOpenTile(
      state,
      (x, y) => !state.parachutes.some((p) => p.x === x && p.y === y) && tileAt(state, x, y) === 'floor',
    );
    if (spot) {
      const kind: CoinKind =
        state.fever && random(state) < FEVER_BAG_CHANCE ? 'bag' : weightedPick(state, PARACHUTE_COIN_TABLE);
      const id = newId(state);
      state.parachutes.push({ id, x: spot.x, y: spot.y, timer: PARACHUTE_TELEGRAPH_SEC, kind });
      state.events.push({ type: 'parachute_incoming', parachuteId: id, kind, x: spot.x, y: spot.y });
    }
  }
  for (const p of state.parachutes) p.timer -= dt;
  const landed = state.parachutes.filter((p) => p.timer <= TIMER_EPSILON);
  if (landed.length > 0) {
    state.parachutes = state.parachutes.filter((p) => p.timer > TIMER_EPSILON);
    for (const p of landed) {
      if (tileAt(state, p.x, p.y) !== 'floor') continue;
      const coin = spawnCoin(state, p.kind, p.x, p.y);
      state.events.push({ type: 'parachute_landed', parachuteId: p.id, coinId: coin.id, x: p.x, y: p.y });
    }
  }
}

/** Finishing order, best first: Coin Rush by coins; Battle winner/survivors, then the latest KO first. */
function roundRanking(state: GameState, winnerId: BomberId | null): BomberId[] {
  if (state.mode === 'coin_rush') {
    return [...state.bombers]
      .sort((a, c) => (a.id === winnerId ? -1 : c.id === winnerId ? 1 : c.coins - a.coins))
      .map((b) => b.id);
  }
  const top = state.bombers.filter((b) => b.alive).map((b) => b.id);
  top.sort((a, c) => (a === winnerId ? -1 : c === winnerId ? 1 : 0));
  const rest = [...state.koOrder].reverse().filter((id) => !top.includes(id));
  return [...top, ...rest.filter((id, i) => rest.indexOf(id) === i)];
}

/** `top` (best first) followed by everyone else, latest KO first. */
function rankingFrom(state: GameState, top: BomberId[]): BomberId[] {
  const rest = state.bombers.map((b) => b.id).filter((id) => !top.includes(id));
  const ko = [...state.koOrder].reverse().filter((id) => rest.includes(id));
  return [...new Set([...top, ...rest.filter((id) => !ko.includes(id)), ...ko])];
}

function finishRound(
  state: GameState,
  winnerId: BomberId | null,
  ranking = roundRanking(state, winnerId),
  guessed = false,
): void {
  const draw = winnerId === null;
  state.lastRound = { winnerId, draw, ranking, guessed };
  const winner = winnerId ? bomberById(state, winnerId) : undefined;
  if (winner) winner.trophies += 1;
  if (state.mode === 'coin_rush') {
    state.matchWinnerId = winnerId;
    state.matchDraw = draw;
  } else if (winner && winner.trophies >= state.config.trophiesToWin) {
    state.matchWinnerId = winner.id;
  }
  state.phase = 'round_end';
  state.phaseTimer = ROUND_END_SEC;
  state.events.push({ type: 'round_end', round: state.round, winnerId, draw });
}

function afterRoundEnd(state: GameState): void {
  if (state.matchWinnerId !== null || state.matchDraw) {
    state.phase = 'match_end';
    state.phaseTimer = 0;
    state.events.push({ type: 'match_end', winnerId: state.matchWinnerId, draw: state.matchDraw });
    return;
  }
  startRound(state);
}

/**
 * The human is out while 2+ CPUs still fight: rather than make them watch, end the round now. One random
 * survivor wins and the rest are ranked randomly above the human (seeded, so replays match).
 */
function guessRound(state: GameState): void {
  const order = shuffle(
    state,
    state.bombers.filter((b) => b.alive).map((b) => b.id),
  );
  finishRound(state, order[0], rankingFrom(state, order), true);
}

/**
 * Test cheat (SKIP / L R L R in debug mode): the human wins the round on the spot, and with it the match.
 * Returns false outside a round in progress.
 */
export function cheatWin(state: GameState): boolean {
  const human = state.bombers.find((b) => b.isHuman);
  if (!human || (state.phase !== 'playing' && state.phase !== 'round_intro')) return false;
  state.fusionIntro = false;
  if (state.mode === 'battle') human.trophies = Math.max(human.trophies, state.config.trophiesToWin - 1);
  else
    human.coins = Math.max(human.coins, ...state.bombers.filter((b) => b !== human).map((b) => b.coins + 1));
  finishRound(state, human.id, rankingFrom(state, [human.id]));
  return true;
}

function resolveBattle(state: GameState, dt: number): void {
  const alive = state.bombers.filter((b) => b.alive);
  const human = state.bombers.find((b) => b.isHuman);
  if (state.settleTimer === null && human && !human.alive && alive.length >= 2) {
    guessRound(state);
    return;
  }
  if (state.settleTimer === null && alive.length <= 1) state.settleTimer = ROUND_SETTLE_SEC;
  if (state.settleTimer !== null) {
    state.settleTimer -= dt;
    if (state.settleTimer <= TIMER_EPSILON) {
      const survivors = state.bombers.filter((b) => b.alive);
      finishRound(state, survivors.length === 1 ? survivors[0].id : null);
    }
    return;
  }
  if (state.timeRemaining <= TIMER_EPSILON) finishRound(state, null);
}

function resolveCoinRush(state: GameState): void {
  if (state.timeRemaining > TIMER_EPSILON) return;
  const best = Math.max(...state.bombers.map((b) => b.coins));
  const leaders = state.bombers.filter((b) => b.coins === best);
  if (leaders.length === 1) {
    finishRound(state, leaders[0].id);
  } else if (!state.tiebreak) {
    state.tiebreak = true;
    state.timeRemaining = TIEBREAK_SECONDS;
    state.events.push({ type: 'tiebreak_start', bomberIds: leaders.map((b) => b.id) });
  } else {
    finishRound(state, null);
  }
}

// --- Tick ----------------------------------------------------------------------------------------------

function stepPlaying(state: GameState, inputs: BomberInputs, dt: number): void {
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  state.roundElapsed += dt;
  if (state.mode === 'battle') stepBattleClock(state, dt);
  else stepCoinRushClock(state, dt);

  for (const b of state.bombers) {
    if (!b.alive) {
      b.koTimer += dt;
      if (state.mode === 'coin_rush' && b.respawnTimer > 0) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= TIMER_EPSILON) respawnBomber(state, b);
      }
      continue;
    }
    stepBomberTimers(state, b, dt);
    const frozen = isBoss(b) && stepBoss(state, b, dt);
    const input = frozen ? EMPTY_INPUT : (inputs[b.id] ?? EMPTY_INPUT);
    stepBomberActions(state, b, input);
    stepBomberMovement(state, b, input, dt);
    if (b.curse?.type === 'auto_bomb' && b.moving) placeBomb(state, b, bomberTileX(b), bomberTileY(b));
    stepPickupsAndCoins(state, b);
  }
  stepCurseTransfers(state);
  stepBombs(state, dt);
  stepFlames(state, dt);
  explodeDueBombs(state);
  applyFlames(state);
  stepCrumbles(state, dt);
  stepCoins(state, dt);
  for (const p of state.pickups) p.age += dt;

  if (state.mode === 'battle') resolveBattle(state, dt);
  else resolveCoinRush(state);
}

/**
 * Advances the match by one fixed tick (`FIXED_DT`). `inputs` maps bomber ids to this tick's controls;
 * missing bombers get `EMPTY_INPUT`. Mutates and returns `state`.
 */
export function stepSimulation(state: GameState, inputs: BomberInputs = {}): GameState {
  const dt = FIXED_DT;
  state.tick += 1;
  for (const b of state.bombers) {
    b.prevX = b.x;
    b.prevY = b.y;
  }
  for (const bomb of state.bombs) {
    bomb.prevX = bomb.x;
    bomb.prevY = bomb.y;
  }
  switch (state.phase) {
    case 'round_intro':
      state.phaseTimer -= dt;
      if (state.fusionIntro && state.phaseTimer <= ROUND_INTRO_SEC + TIMER_EPSILON) {
        state.fusionIntro = false;
        state.events.push({ type: 'round_intro', round: state.round });
      }
      if (state.phaseTimer <= TIMER_EPSILON) {
        state.phase = 'playing';
        state.phaseTimer = 0;
        state.events.push({ type: 'round_start', round: state.round });
      }
      break;
    case 'playing':
      stepPlaying(state, inputs, dt);
      break;
    case 'round_end':
      state.phaseTimer -= dt;
      if (state.phaseTimer <= TIMER_EPSILON) afterRoundEnd(state);
      break;
    default:
      break;
  }
  return state;
}

export function toHudSnapshot(state: GameState): HudSnapshot {
  const p1 = state.bombers[0];
  return {
    mode: state.mode,
    arena: state.arena,
    phase: state.phase,
    round: state.round,
    timeRemaining: Math.ceil(state.timeRemaining - TIMER_EPSILON),
    hurryUp: state.hurryUp,
    fever: state.fever,
    tiebreak: state.tiebreak,
    trophiesToWin: state.config.trophiesToWin,
    bombers: state.bombers.map((b) => ({
      id: b.id,
      characterId: b.characterId,
      isHuman: b.isHuman,
      alive: b.alive,
      trophies: b.trophies,
      coins: b.coins,
      respawnIn: b.alive ? 0 : Math.ceil(b.respawnTimer),
      hp: b.hp,
      maxHp: b.maxHp,
      bombs: b.maxBombs,
      activeBombs: b.activeBombs,
      range: b.range,
      speed: Math.round(effectiveSpeed(b) * 10) / 10,
      bombKind: b.bombKind,
      powers: ABILITY_POWERUPS.filter((t) => b.powers[t]),
      curse: b.curse?.type ?? null,
      curseSeconds: b.curse ? Math.ceil(b.curse.timer) : 0,
      vestSeconds: Math.ceil(b.vestTimer),
    })),
    p1Alive: p1.alive,
    p1Coins: p1.coins,
    lastRoundWinnerId: state.lastRound?.winnerId ?? null,
    lastRoundDraw: state.lastRound?.draw ?? false,
    lastRoundRanking: state.lastRound?.ranking.join(',') ?? '',
    lastRoundGuessed: state.lastRound?.guessed ?? false,
    matchWinnerId: state.matchWinnerId,
    matchDraw: state.matchDraw,
    campaignStage: state.config.campaignStage ?? null,
    boss: state.config.boss === true,
    fusionReveal:
      state.fusionIntro &&
      (state.phase === 'round_intro' || (state.phase === 'paused' && state.resumePhase === 'round_intro')),
  };
}

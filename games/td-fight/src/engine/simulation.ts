import { BOSS_NAME, BOSS_PROJECTILE_DEFS, bossBox, createBoss, hitBoss, updateBoss } from './boss';
import {
  activeHitbox,
  circleOverlapsBox,
  hurtbox,
  isGrounded,
  isReflecting,
  overlaps,
  resolveFighterHit,
  stepPush,
} from './combat';
import {
  BOSS_ROUND_SECONDS,
  CAMERA_LERP,
  CHAIN_DAMAGE_SCALE,
  COMBO_DISPLAY_FRAMES,
  COMBO_RUN_COST,
  DIAL_CANCEL_WINDOW,
  EASY_TAP_GAP,
  EASY_TAPS,
  FIGHT_BANNER_FRAMES,
  FLOOR_Y,
  FUSION_INTRO_FRAMES,
  GRAVITY,
  JUMP_CLEAR_HEIGHT,
  JUMP_FORWARD_SPEED,
  JUMP_VELOCITY,
  KO_SLOWMO_FRAMES,
  MAX_FIGHTER_DIST,
  PRACTICE_REGEN_DELAY,
  PRACTICE_REGEN_RATE,
  PROJECTILE_GRAVITY,
  PUSH_HALF_WIDTH,
  QUEUED_BUTTON_FRAMES,
  REFLECT_SPEEDUP,
  ROUND_END_FRAMES,
  ROUND_INTRO_FRAMES,
  ROUND_SECONDS,
  ROUNDS_TO_WIN,
  RUN_DRAIN,
  RUN_METER_MAX,
  RUN_REGEN,
  RUN_SPEED,
  STAGE_WIDTH,
  THROW_DISTANCE,
  THROW_RANGE,
  VICTORY_POSE_AT,
  VIEW_WIDTH,
  WAKEUP_FRAMES,
  WALK_BACK_SPEED,
  WALK_SPEED,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import { getFighter } from './fighters';
import {
  backHeld,
  EMPTY_INPUT,
  forwardHeld,
  matchesMotion,
  newDirPresses,
  pressedButton,
  recordDirections,
} from './inputBuffer';
import { CORE_MOVES, DIAL_MOVES, getMove, totalFrames, UNIVERSAL_COMBO } from './moves';
import type {
  Button,
  CombatantId,
  Facing,
  FighterAction,
  FighterState,
  GameEvent,
  HudSnapshot,
  InputFrame,
  MatchSetup,
  MatchState,
  MoveDefinition,
  Projectile,
  RoundResult,
  Slot,
} from './types';

export function createFighter(defId: CombatantId, slot: Slot): FighterState {
  const def = getFighter(defId);
  return {
    slot,
    defId,
    x: slot === 0 ? 300 : 500,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    runMeter: RUN_METER_MAX,
    action: 'idle',
    actionFrame: 0,
    actionTimer: 0,
    currentMoveId: null,
    moveFrame: 0,
    moveHasHit: false,
    moveHits: 0,
    rehitAt: 0,
    hitstop: 0,
    comboCount: 0,
    dialSeq: [],
    dialWindow: 0,
    dialAllHit: true,
    chainDamage: 0,
    invulnFrames: 0,
    armorHits: 0,
    projectileInvuln: false,
    invisible: false,
    lowPosture: false,
    pushV: 0,
    pushDir: 1,
    pushSource: null,
    airAttackUsed: false,
    roundsWon: 0,
    prevInput: EMPTY_INPUT,
    buffer: [],
    queued: null,
    taps: null,
    lastHitFrame: -9999,
    flash: 0,
  };
}

export function createMatch(setup: MatchSetup): MatchState {
  const bossFight = setup.p2 === 'boss';
  const state: MatchState = {
    mode: setup.mode,
    stageId: setup.stageId,
    frame: 0,
    rngState: setup.seed >>> 0,
    phase: 'round_intro',
    phaseTimer: setup.p2 === 'fusion' ? FUSION_INTRO_FRAMES : ROUND_INTRO_FRAMES,
    paused: false,
    easySpecials: setup.easySpecials ?? false,
    round: 1,
    suddenDeath: false,
    timerFrames: (bossFight ? BOSS_ROUND_SECONDS : ROUND_SECONDS) * 60,
    infiniteTimer: setup.mode === 'practice',
    roundsToWin: bossFight ? 1 : ROUNDS_TO_WIN,
    p1: createFighter(setup.p1, 0),
    p2: setup.p2 === 'boss' ? null : createFighter(setup.p2, 1),
    boss: bossFight ? createBoss() : null,
    projectiles: [],
    nextId: 1,
    cameraX: (STAGE_WIDTH - VIEW_WIDTH) / 2,
    slowmo: 0,
    roundWinner: null,
    roundReason: null,
    matchWinner: null,
    comboDisplay: null,
    events: [],
  };
  if (bossFight) state.p1.x = 260;
  state.events.push(
    setup.p2 === 'fusion'
      ? { type: 'fusion_intro' }
      : { type: 'round_start', round: 1, label: roundLabel(state) },
  );
  return state;
}

function roundLabel(state: MatchState): string {
  if (state.boss) return 'FINAL BATTLE';
  if (state.suddenDeath) return 'SUDDEN DEATH';
  if (
    state.round > 1 &&
    state.p1.roundsWon === state.roundsToWin - 1 &&
    state.p2?.roundsWon === state.roundsToWin - 1
  )
    return 'FINAL ROUND';
  return `ROUND ${state.round}`;
}

export function setPaused(state: MatchState, paused: boolean): void {
  if (state.phase === 'match_end') return;
  state.paused = paused;
}

export function drainEvents(state: MatchState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

export function fighters(state: MatchState): FighterState[] {
  return state.p2 ? [state.p1, state.p2] : [state.p1];
}

export function opponentOf(state: MatchState, f: FighterState): FighterState | null {
  return f.slot === 0 ? state.p2 : state.p1;
}

function targetX(state: MatchState, f: FighterState): number {
  const opp = opponentOf(state, f);
  if (opp) return opp.x;
  return state.boss ? state.boss.x : f.x + f.facing;
}

const FACING_STATES = new Set<FighterAction>([
  'idle',
  'walk_f',
  'walk_b',
  'run',
  'crouch',
  'block_stand',
  'block_crouch',
]);
const ACTIONABLE = FACING_STATES;

function setAction(f: FighterState, action: FighterAction): void {
  if (f.action !== action) {
    f.action = action;
    f.actionFrame = 0;
  }
}

function endMove(f: FighterState): void {
  f.currentMoveId = null;
  f.moveFrame = 0;
  f.moveHasHit = false;
  f.invisible = false;
  f.armorHits = 0;
  f.projectileInvuln = false;
  f.dialSeq = [];
  f.dialWindow = 0;
  f.chainDamage = 0;
  setAction(f, isGrounded(f) ? 'idle' : 'jump');
}

function startMove(state: MatchState, f: FighterState, moveId: string, action: 'attack' | 'special'): void {
  const def = getMove(moveId);
  f.currentMoveId = moveId;
  f.moveFrame = 0;
  f.moveHasHit = false;
  f.moveHits = 0;
  f.rehitAt = 0;
  f.action = action;
  f.actionFrame = 0;
  f.queued = null;
  if (isGrounded(f)) f.vx = 0;
  if (def.effect?.type === 'dash') {
    f.armorHits = def.effect.armor ? 1 : 0;
    f.projectileInvuln = def.effect.projectileInvuln ?? false;
    if (def.effect.invulnFrames) f.invulnFrames = def.effect.invulnFrames + def.startup;
  }
  if (def.effect?.type === 'heal') f.runMeter = Math.max(0, f.runMeter - def.effect.meterCost);
  if (def.effect?.type === 'rising') f.invulnFrames = def.effect.invulnFrames + def.startup;
  if (action === 'special') state.events.push({ type: 'special', slot: f.slot, moveId });
  else state.events.push({ type: 'whoosh', slot: f.slot, weight: def.weight });
}

function hasLiveProjectile(state: MatchState, f: FighterState): boolean {
  return state.projectiles.some((p) => p.ownerSlot === f.slot);
}

function canThrow(state: MatchState, f: FighterState): boolean {
  const opp = opponentOf(state, f);
  if (!opp || !isGrounded(opp) || opp.invulnFrames > 0) return false;
  if (
    !['idle', 'walk_f', 'walk_b', 'run', 'crouch', 'block_stand', 'block_crouch', 'attack'].includes(
      opp.action,
    )
  )
    return false;
  return Math.abs(opp.x - f.x) <= THROW_RANGE;
}

/**
 * Picks the grounded move for a button press, honoring specials, throw and directional normals. `easy`
 * (a completed easy-specials triple tap) fires the button's special without its motion.
 */
function groundedMoveFor(
  state: MatchState,
  f: FighterState,
  button: Button,
  input: InputFrame,
  easy = false,
): { id: string; action: 'attack' | 'special' } {
  const def = getFighter(f.defId);
  for (const special of def.specials) {
    if (special.button !== button) continue;
    if (!easy && !matchesMotion(f.buffer, special.motion, state.frame)) continue;
    const move = getMove(special.moveId);
    if (move.effect?.type === 'projectile' && hasLiveProjectile(state, f)) continue;
    if (move.effect?.type === 'heal' && (f.runMeter < move.effect.meterCost || f.hp >= f.maxHp)) continue;
    f.buffer = [];
    return { id: special.moveId, action: 'special' };
  }
  if (button === 'lp' && forwardHeld(input, f.facing) && canThrow(state, f))
    return { id: 'throw', action: 'attack' };
  if (button === 'hp' && input.down) return { id: 'uppercut', action: 'attack' };
  if (button === 'hk' && input.down) return { id: 'sweep', action: 'attack' };
  if (button === 'lk' && backHeld(input, f.facing) && !input.down) return { id: 'sweep', action: 'attack' };
  return { id: button, action: 'attack' };
}

function combosFor(f: FighterState): { name: string; inputs: Button[]; totalDamage: number }[] {
  const def = getFighter(f.defId);
  return [UNIVERSAL_COMBO, { name: `${def.name} Rush`, ...def.signatureCombo }];
}

function dialContinues(f: FighterState, button: Button): boolean {
  const next = [...f.dialSeq, button];
  return combosFor(f).some((combo) => next.every((b, i) => combo.inputs[i] === b));
}

/** True while the current dial sequence is a strict prefix of some combo (more links can follow). */
function dialCanContinue(f: FighterState): boolean {
  if (f.dialSeq.length === 0) return false;
  return combosFor(f).some(
    (combo) => combo.inputs.length > f.dialSeq.length && f.dialSeq.every((b, i) => combo.inputs[i] === b),
  );
}

function moveDamage(f: FighterState, def: MoveDefinition): number {
  return f.dialSeq.length > 1 ? Math.round(def.damage * CHAIN_DAMAGE_SCALE) : def.damage;
}

/** Counts same-button taps for easy specials; true on the tap that completes a run of `EASY_TAPS`. */
function countTap(state: MatchState, f: FighterState, button: Button): boolean {
  const run = f.taps;
  const count = run && run.button === button && state.frame - run.frame <= EASY_TAP_GAP ? run.count + 1 : 1;
  f.taps = count >= EASY_TAPS ? null : { button, count, frame: state.frame };
  return count >= EASY_TAPS;
}

/** One fixed tick of a fighter's controls, state machine and physics. */
function updateFighter(state: MatchState, f: FighterState, rawInput: InputFrame): void {
  const canControl = state.phase === 'fighting' && f.hp > 0;
  const input = canControl ? rawInput : EMPTY_INPUT;
  const dirs = newDirPresses(input, f.prevInput, f.facing);
  f.buffer = recordDirections(f.buffer, dirs, state.frame);
  const pressed = pressedButton(input, f.prevInput);
  f.prevInput = input;
  if (pressed) {
    const easy = state.easySpecials && f.slot === 0 && countTap(state, f, pressed);
    f.queued = { button: pressed, frames: QUEUED_BUTTON_FRAMES, easy };
  }
  if (f.flash > 0) f.flash -= 1;

  if (f.hitstop > 0) {
    f.hitstop -= 1;
    return;
  }
  if (f.invulnFrames > 0) f.invulnFrames -= 1;
  if (f.dialWindow > 0) f.dialWindow -= 1;
  f.actionFrame += 1;
  stepPush(state, f);

  const speed = getFighter(f.defId).speedMult;
  const grounded = isGrounded(f);

  switch (f.action) {
    case 'hitstun':
    case 'blockstun': {
      f.actionTimer -= 1;
      if (f.actionTimer <= 0) recover(state, f, input);
      break;
    }
    case 'knockdown':
    case 'ko': {
      if (!grounded) break;
      f.vx *= 0.7;
      if (f.action === 'ko') break;
      f.actionTimer -= 1;
      if (f.actionTimer <= 0) {
        setAction(f, 'wakeup');
        f.actionTimer = WAKEUP_FRAMES;
        f.invulnFrames = WAKEUP_FRAMES + 4;
      }
      break;
    }
    case 'wakeup': {
      f.actionTimer -= 1;
      if (f.actionTimer <= 0) recover(state, f, input);
      break;
    }
    case 'victory':
      f.vx = 0;
      break;
    case 'attack':
    case 'special':
      updateMove(state, f, input);
      break;
    case 'jump': {
      if (f.queued && !f.airAttackUsed) {
        const button = f.queued.button;
        f.airAttackUsed = true;
        startMove(state, f, button === 'lp' || button === 'hp' ? 'jump_punch' : 'jump_kick', 'attack');
      }
      break;
    }
    default:
      if (ACTIONABLE.has(f.action)) neutral(state, f, input, speed);
  }

  if (f.queued) {
    f.queued.frames -= 1;
    if (f.queued.frames <= 0) f.queued = null;
  }

  // Physics.
  if (!isGrounded(f) || f.vy < 0) {
    f.vy += GRAVITY;
    f.y += f.vy;
  }
  f.x += f.vx;
  if (f.y >= FLOOR_Y) {
    const wasAirborne = f.vy > 0;
    f.y = FLOOR_Y;
    f.vy = 0;
    if (wasAirborne) land(state, f);
  }
  f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, f.x));

  // Run meter.
  if (f.action === 'run') {
    f.runMeter = Math.max(0, f.runMeter - RUN_DRAIN);
  } else if (f.dialSeq.length <= 1) {
    f.runMeter = Math.min(RUN_METER_MAX, f.runMeter + RUN_REGEN);
  }
}

function land(state: MatchState, f: FighterState): void {
  f.airAttackUsed = false;
  if (f.action === 'jump') {
    f.vx = 0;
    setAction(f, 'idle');
  } else if (f.action === 'attack' && (f.currentMoveId === 'jump_kick' || f.currentMoveId === 'jump_punch')) {
    f.vx = 0;
    endMove(f);
  } else if (f.action === 'knockdown' || f.action === 'ko') {
    f.vx *= 0.5;
    state.events.push({ type: 'knockdown', x: f.x });
  } else if (f.action === 'special') {
    f.vx = 0;
  }
}

function recover(state: MatchState, f: FighterState, input: InputFrame): void {
  f.lowPosture = false;
  const opp = opponentOf(state, f);
  if (opp) opp.comboCount = 0;
  if (input.block) setAction(f, input.down ? 'block_crouch' : 'block_stand');
  else setAction(f, input.down ? 'crouch' : 'idle');
}

function neutral(state: MatchState, f: FighterState, input: InputFrame, speed: number): void {
  if (f.queued) {
    const choice = groundedMoveFor(state, f, f.queued.button, input, f.queued.easy);
    f.dialSeq = choice.action === 'attack' && DIAL_MOVES.includes(choice.id) ? [choice.id as Button] : [];
    f.dialAllHit = true;
    f.chainDamage = 0;
    startMove(state, f, choice.id, choice.action);
    return;
  }
  if (input.up) {
    const dir = forwardHeld(input, f.facing) ? f.facing : backHeld(input, f.facing) ? -f.facing : 0;
    f.vy = JUMP_VELOCITY;
    f.vx = dir * JUMP_FORWARD_SPEED * speed;
    f.y = FLOOR_Y - 0.01;
    setAction(f, 'jump');
    state.events.push({ type: 'jump', slot: f.slot });
    return;
  }
  f.vx = 0;
  if (input.block) {
    setAction(f, input.down ? 'block_crouch' : 'block_stand');
  } else if (input.down) {
    setAction(f, 'crouch');
  } else if (input.run && forwardHeld(input, f.facing) && f.runMeter > 0) {
    setAction(f, 'run');
    f.vx = f.facing * RUN_SPEED * speed;
  } else if (forwardHeld(input, f.facing)) {
    setAction(f, 'walk_f');
    f.vx = f.facing * WALK_SPEED * speed;
  } else if (backHeld(input, f.facing)) {
    setAction(f, 'walk_b');
    f.vx = -f.facing * WALK_BACK_SPEED * speed;
  } else {
    setAction(f, 'idle');
  }
}

function updateMove(state: MatchState, f: FighterState, input: InputFrame): void {
  const id = f.currentMoveId;
  if (!id) {
    endMove(f);
    return;
  }
  const def = getMove(id);

  // Easy specials: the tap that completes a triple tap cancels a grounded normal into the special.
  if (f.queued?.easy && f.action === 'attack' && id !== 'throw' && isGrounded(f)) {
    const choice = groundedMoveFor(state, f, f.queued.button, input, true);
    if (choice.action === 'special') {
      f.dialSeq = [];
      f.dialAllHit = true;
      f.chainDamage = 0;
      startMove(state, f, choice.id, 'special');
      return;
    }
  }

  // Dial-a-combo cancel: a continuing button within the window after contact.
  if (f.queued && f.dialWindow > 0 && f.dialSeq.length > 0 && f.runMeter >= COMBO_RUN_COST) {
    const button = f.queued.button;
    if (dialContinues(f, button)) {
      f.runMeter -= COMBO_RUN_COST;
      f.dialSeq.push(button);
      f.dialWindow = 0;
      const seq = f.dialSeq;
      const allHit = f.dialAllHit;
      const chainDamage = f.chainDamage;
      startMove(state, f, button, 'attack');
      f.dialSeq = seq;
      f.dialAllHit = allHit;
      f.chainDamage = chainDamage;
      return;
    }
  }

  const effect = def.effect;
  const activeStart = def.startup;
  const activeEnd = def.startup + def.active;
  const opp = opponentOf(state, f);

  if (effect?.type === 'multihit' && f.moveHasHit && f.moveHits < effect.hits && f.moveFrame >= f.rehitAt)
    f.moveHasHit = false;

  if (effect?.type === 'dash') {
    if (f.moveFrame === activeStart && effect.hopVy) {
      f.vy = effect.hopVy;
      f.y = Math.min(f.y, FLOOR_Y - 0.01);
    }
    if (f.moveFrame >= activeStart && f.moveFrame < activeEnd && !f.moveHasHit) f.vx = f.facing * effect.vx;
    else if (isGrounded(f)) f.vx *= 0.6;
  } else if (effect?.type === 'rising') {
    if (f.moveFrame === activeStart) {
      f.vy = effect.vy;
      f.vx = f.facing * effect.vx;
      f.y = Math.min(f.y, FLOOR_Y - 0.01);
    }
  } else if (effect?.type === 'projectile' && f.moveFrame === activeStart) {
    spawnProjectile(state, f, def);
  } else if (effect?.type === 'blink' && f.moveFrame === activeStart) {
    doBlink(state, f, effect.range, effect.stunFrames);
  } else if (effect?.type === 'grab' && f.moveFrame === activeStart) {
    if (opp) doGrab(state, f, opp, def, effect.range);
  } else if (effect?.type === 'heal' && f.moveFrame === activeStart) {
    const healed = Math.min(effect.amount, f.maxHp - f.hp);
    f.hp += healed;
    state.events.push({ type: 'heal', x: f.x, y: f.y - 100, amount: healed });
  } else if (effect?.type === 'vanish') {
    if (f.moveFrame === 4) {
      f.invisible = true;
      state.events.push({ type: 'teleport', x: f.x, y: f.y - 50 });
    }
    if (f.moveFrame === effect.teleportAt) {
      const tx = targetX(state, f);
      const side: Facing = tx >= f.x ? 1 : -1;
      f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, tx + side * 40));
      if (Math.abs(f.x - tx) < 20) f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, tx - side * 40));
      f.facing = tx >= f.x ? 1 : -1;
      f.invisible = false;
      state.events.push({ type: 'teleport', x: f.x, y: f.y - 50 });
    }
  } else if (id === 'throw' && f.moveFrame === activeStart) {
    if (opp && canThrow(state, f)) doThrow(state, f, opp);
  }

  f.moveFrame += 1;
  if (f.moveFrame >= totalFrames(def)) {
    finishDial(state, f);
    // Rising or hopping specials keep falling until they land.
    if (!isGrounded(f)) {
      f.currentMoveId = null;
      f.dialSeq = [];
      setAction(f, 'jump');
      f.airAttackUsed = true;
    } else {
      endMove(f);
    }
    if (input.block) setAction(f, input.down ? 'block_crouch' : 'block_stand');
  }
}

function finishDial(state: MatchState, f: FighterState): void {
  if (f.dialSeq.length < 3 || !f.dialAllHit || !f.moveHasHit) return;
  const combo = combosFor(f).find(
    (c) => c.inputs.length === f.dialSeq.length && c.inputs.every((b, i) => f.dialSeq[i] === b),
  );
  const opp = opponentOf(state, f);
  if (!combo) return;
  const bonus = combo.totalDamage - f.chainDamage;
  // The finisher bonus tops chained damage up to the listed total (the boss ignores it: kicks-only rule).
  if (bonus > 0 && opp && opp.hp > 0) opp.hp = Math.max(state.mode === 'practice' ? 1 : 0, opp.hp - bonus);
  state.events.push({ type: 'combo_finish', slot: f.slot, name: combo.name, damage: combo.totalDamage });
  state.comboDisplay = {
    slot: f.slot,
    hits: f.dialSeq.length,
    label: combo.name,
    timer: COMBO_DISPLAY_FRAMES,
  };
  f.dialSeq = [];
}

function spawnProjectile(state: MatchState, f: FighterState, def: MoveDefinition): void {
  if (def.effect?.type !== 'projectile') return;
  const e = def.effect;
  const x = e.atTarget ? Math.max(WALL_LEFT, Math.min(WALL_RIGHT, targetX(state, f))) : f.x + f.facing * 30;
  const projectile: Projectile = {
    id: state.nextId++,
    ownerSlot: f.slot,
    moveId: def.id,
    kind: def.kind,
    style: e.style,
    x,
    y: (e.atTarget ? FLOOR_Y : f.y) + e.yOffset,
    vx: f.facing * e.speed,
    vy: e.vy ?? (e.bounce ? -2.4 : 0),
    radius: e.radius,
    damage: def.damage,
    color: def.vfxColor ?? '#ffffff',
    ttl: e.ttl,
    isLow: e.isLow,
    pushback: e.pushback,
    bounce: e.bounce,
    arc: e.arc,
    armDelay: e.armDelay,
    returnAt: e.boomerang ? Math.floor(e.ttl / 2) : undefined,
  };
  state.projectiles.push(projectile);
  state.events.push({ type: 'special', slot: f.slot, moveId: def.id, style: e.style });
}

function doBlink(state: MatchState, f: FighterState, range: number, stunFrames: number): void {
  state.events.push({ type: 'glare', x: f.x + f.facing * 10, y: f.y - 80 });
  const opp = opponentOf(state, f);
  const tx = targetX(state, f);
  if (Math.abs(tx - f.x) > range) return;
  const side: Facing = tx >= f.x ? 1 : -1;
  state.events.push({ type: 'teleport', x: f.x, y: f.y - 50 });
  f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, tx + side * 36));
  if (Math.abs(f.x - tx) < 20) f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, tx - side * 36));
  f.facing = tx >= f.x ? 1 : -1;
  state.events.push({ type: 'teleport', x: f.x, y: f.y - 50 });
  if (opp && isGrounded(opp) && opp.invulnFrames <= 0 && opp.action !== 'knockdown' && opp.action !== 'ko') {
    opp.currentMoveId = null;
    opp.moveFrame = 0;
    opp.action = 'hitstun';
    opp.actionTimer = stunFrames;
    opp.flash = 8;
  }
}

/** Command grab: connects only on a grounded, hittable opponent within range. */
function doGrab(
  state: MatchState,
  f: FighterState,
  opp: FighterState,
  def: MoveDefinition,
  range: number,
): void {
  if (!isGrounded(opp) || opp.invulnFrames > 0 || !hurtbox(opp) || Math.abs(opp.x - f.x) > range) return;
  f.moveHasHit = true;
  resolveFighterHit(state, opp, {
    def,
    damage: def.damage,
    attacker: f,
    source: f.slot,
    dir: f.facing,
    isProjectile: false,
    x: (f.x + opp.x) / 2,
    y: f.y - 60,
  });
  state.events.push({ type: 'throw', x: f.x, y: f.y - 60 });
}

function doThrow(state: MatchState, f: FighterState, opp: FighterState): void {
  f.moveHasHit = true;
  opp.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, f.x - f.facing * THROW_DISTANCE));
  resolveFighterHit(state, opp, {
    def: CORE_MOVES.throw,
    damage: CORE_MOVES.throw.damage,
    attacker: f,
    source: f.slot,
    dir: -f.facing as Facing,
    isProjectile: false,
    x: (f.x + opp.x) / 2,
    y: f.y - 60,
  });
  state.events.push({ type: 'throw', x: f.x, y: f.y - 60 });
}

function markConnected(f: FighterState, def: MoveDefinition): void {
  f.moveHasHit = true;
  f.moveHits += 1;
  // The hit belongs to the frame that just played (`moveFrame` was already advanced).
  if (def.effect?.type === 'multihit') f.rehitAt = f.moveFrame - 1 + def.effect.interval;
}

/** Melee hitboxes against the opponent fighter or the boss. */
function checkMelee(state: MatchState, f: FighterState): void {
  if ((f.action !== 'attack' && f.action !== 'special') || !f.currentMoveId || f.moveHasHit || f.hitstop > 0)
    return;
  const def = getMove(f.currentMoveId);
  if (def.kind === 'throw' || def.effect?.type === 'parry') return;
  // `moveFrame` was advanced after the move logic ran, so test against the frame that just played.
  const box = activeHitbox({ ...f, moveFrame: f.moveFrame - 1 }, def);
  if (!box) return;
  const opp = opponentOf(state, f);
  const damage = moveDamage(f, def);
  if (opp) {
    const hurt = hurtbox(opp);
    if (!hurt || opp.invulnFrames > 0 || !overlaps(box, hurt)) return;
    markConnected(f, def);
    const outcome = resolveFighterHit(state, opp, {
      def,
      damage,
      attacker: f,
      source: f.slot,
      dir: f.facing,
      isProjectile: false,
      // Links that can still continue push lightly so dial-a-combos stay in range.
      pushback: DIAL_MOVES.includes(def.id) && dialCanContinue(f) ? def.knockback * 0.3 : undefined,
      x: (Math.max(box.x, hurt.x) + Math.min(box.x + box.w, hurt.x + hurt.w)) / 2,
      y: (Math.max(box.y, hurt.y) + Math.min(box.y + box.h, hurt.y + hurt.h)) / 2,
    });
    if (outcome === 'parried') {
      f.dialSeq = [];
      return;
    }
    if (outcome === 'hit' || outcome === 'armored') f.chainDamage += damage;
    if (outcome === 'blocked') f.dialAllHit = false;
    if (def.effect?.type === 'whip' && outcome === 'hit') {
      opp.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, f.x + f.facing * def.effect.pullTo));
      opp.pushV = 0;
    }
    if (DIAL_MOVES.includes(def.id) && f.dialSeq.length > 0) f.dialWindow = DIAL_CANCEL_WINDOW;
  } else if (state.boss) {
    if (!overlaps(box, bossBox(state.boss)) || state.boss.action === 'ko') return;
    markConnected(f, def);
    const dealt = hitBoss(state, state.boss, f, def, damage, false);
    f.chainDamage += dealt;
    if (DIAL_MOVES.includes(def.id) && f.dialSeq.length > 0) f.dialWindow = DIAL_CANCEL_WINDOW;
  }
}

function updateProjectiles(state: MatchState): void {
  const live: Projectile[] = [];
  for (const p of state.projectiles) {
    if (p.armDelay && p.armDelay > 0) {
      p.armDelay -= 1;
      live.push(p);
      continue;
    }
    p.ttl -= 1;
    if (p.returnAt !== undefined && p.ttl === p.returnAt) p.vx = -p.vx;
    p.x += p.vx;
    p.y += p.vy;
    if (p.bounce || p.arc) {
      p.vy += PROJECTILE_GRAVITY;
      if (p.y >= FLOOR_Y - p.radius) {
        p.y = FLOOR_Y - p.radius;
        p.vy = -4.2;
        // Arcing projectiles shatter on landing.
        if (p.arc) p.ttl = 0;
      }
    }
    if (p.ownerSlot === 'boss' && p.style === 'beam' && p.y >= FLOOR_Y - 4) p.ttl = 0;
    if (p.ttl <= 0 || p.x < WALL_LEFT - 30 || p.x > WALL_RIGHT + 30) continue;
    if (hitWithProjectile(state, p)) continue;
    live.push(p);
  }
  // Opposing projectiles cancel each other out.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      if (a.ttl <= 0 || b.ttl <= 0 || a.ownerSlot === b.ownerSlot || a.armDelay || b.armDelay) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + b.radius) {
        a.ttl = 0;
        b.ttl = 0;
        state.events.push({ type: 'projectile_clash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  state.projectiles = live.filter((p) => p.ttl > 0);
}

/** Returns true when the projectile is consumed. */
function hitWithProjectile(state: MatchState, p: Projectile): boolean {
  const def = p.ownerSlot === 'boss' ? null : getMove(p.moveId);
  if (p.ownerSlot === 'boss' || (state.p2 && p.ownerSlot === 0) || (state.p2 && p.ownerSlot === 1)) {
    const target = p.ownerSlot === 'boss' ? state.p1 : p.ownerSlot === 0 ? state.p2 : state.p1;
    if (!target) return false;
    const hurt = hurtbox(target);
    if (!hurt || target.invulnFrames > 0 || target.projectileInvuln) return false;
    if (!circleOverlapsBox(p.x, p.y, p.radius, hurt)) return false;
    if (isReflecting(target)) return reflectProjectile(state, p, target);
    const owner = p.ownerSlot === 'boss' ? null : p.ownerSlot === 0 ? state.p1 : state.p2;
    const moveDef = def ?? bossProjectileDef(p);
    resolveFighterHit(state, target, {
      def: moveDef,
      damage: p.damage,
      attacker: owner,
      source: p.ownerSlot,
      dir: p.vx >= 0 ? 1 : -1,
      isProjectile: true,
      x: p.x,
      y: p.y,
      color: p.color,
      pushback: p.pushback,
    });
    return true;
  }
  if (state.boss && p.ownerSlot === 0 && def) {
    if (state.boss.action === 'ko' || !circleOverlapsBox(p.x, p.y, p.radius, bossBox(state.boss)))
      return false;
    hitBoss(state, state.boss, state.p1, def, p.damage, true);
    return true;
  }
  return false;
}

/** Sends a fighter projectile back at its thrower; boss shots and stationary ones are just absorbed. */
function reflectProjectile(state: MatchState, p: Projectile, reflector: FighterState): boolean {
  state.events.push({ type: 'reflect', x: p.x, y: p.y });
  if (p.ownerSlot === 'boss' || p.vx === 0) return true;
  p.ownerSlot = reflector.slot;
  p.vx = reflector.facing * Math.abs(p.vx) * REFLECT_SPEEDUP;
  p.ttl = Math.max(p.ttl, 90);
  p.returnAt = undefined;
  return false;
}

function bossProjectileDef(p: Projectile): MoveDefinition {
  if (p.style === 'beam') return BOSS_PROJECTILE_DEFS.eye_beam;
  if (p.style === 'sneeze') return BOSS_PROJECTILE_DEFS.sneeze;
  return BOSS_PROJECTILE_DEFS.slam_wave;
}

function separate(state: MatchState): void {
  const a = state.p1;
  const b = state.p2;
  if (!b) return;
  if (!a.invisible && !b.invisible) {
    const aboveA = a.y < b.y - JUMP_CLEAR_HEIGHT;
    const aboveB = b.y < a.y - JUMP_CLEAR_HEIGHT;
    const dx = b.x - a.x;
    const overlap = PUSH_HALF_WIDTH * 2 - Math.abs(dx);
    if (overlap > 0 && !aboveA && !aboveB) {
      const dir = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
      a.x -= (dir * overlap) / 2;
      b.x += (dir * overlap) / 2;
      clampWalls(a);
      clampWalls(b);
      // If a wall ate part of the push, shove the other fighter the rest of the way.
      const rest = PUSH_HALF_WIDTH * 2 - Math.abs(b.x - a.x);
      if (rest > 0) {
        if (a.x <= WALL_LEFT || a.x >= WALL_RIGHT) b.x += dir * rest;
        else a.x -= dir * rest;
        clampWalls(a);
        clampWalls(b);
      }
    }
  }
  const dist = Math.abs(b.x - a.x);
  if (dist > MAX_FIGHTER_DIST) {
    const excess = dist - MAX_FIGHTER_DIST;
    const dir = Math.sign(b.x - a.x);
    a.x += (dir * excess) / 2;
    b.x -= (dir * excess) / 2;
  }
}

function clampWalls(f: FighterState): void {
  f.x = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, f.x));
}

function updateFacing(state: MatchState): void {
  for (const f of fighters(state)) {
    if (!isGrounded(f) || !FACING_STATES.has(f.action)) continue;
    const tx = targetX(state, f);
    if (Math.abs(tx - f.x) < 2) continue;
    const want: Facing = tx > f.x ? 1 : -1;
    if (want !== f.facing) {
      f.facing = want;
      f.buffer = [];
      if (f.action === 'walk_f') setAction(f, 'walk_b');
      else if (f.action === 'walk_b') setAction(f, 'walk_f');
    }
  }
}

function updateCamera(state: MatchState): void {
  let center: number;
  if (state.p2) center = (state.p1.x + state.p2.x) / 2;
  else if (state.boss) center = state.p1.x * 0.65 + state.boss.x * 0.35;
  else center = state.p1.x;
  const target = Math.max(0, Math.min(STAGE_WIDTH - VIEW_WIDTH, center - VIEW_WIDTH / 2));
  state.cameraX += (target - state.cameraX) * CAMERA_LERP;
}

function practiceRegen(state: MatchState): void {
  for (const f of fighters(state)) {
    if (state.frame - f.lastHitFrame > PRACTICE_REGEN_DELAY && f.hp < f.maxHp)
      f.hp = Math.min(f.maxHp, f.hp + PRACTICE_REGEN_RATE);
  }
}

function endRound(state: MatchState, winner: RoundResult, reason: 'ko' | 'time'): void {
  state.phase = 'round_end';
  state.phaseTimer = ROUND_END_FRAMES;
  state.roundWinner = winner;
  state.roundReason = reason;
  state.slowmo = reason === 'ko' ? KO_SLOWMO_FRAMES : 0;
  state.projectiles = [];
  const p1 = state.p1;
  const p2 = state.p2;
  if (winner === 0) p1.roundsWon += 1;
  else if (winner === 1 && p2) p2.roundsWon += 1;
  else if (winner === 'draw' && p2) {
    // Double KO / draw: both score, unless that would make both reach the target (then sudden death).
    if (p1.roundsWon + 1 >= state.roundsToWin && p2.roundsWon + 1 >= state.roundsToWin) {
      state.suddenDeath = true;
    } else {
      p1.roundsWon += 1;
      p2.roundsWon += 1;
    }
  }
  const winnerFighter = winner === 0 ? p1 : winner === 1 ? p2 : null;
  const perfect = !!winnerFighter && winnerFighter.hp >= winnerFighter.maxHp;
  if (reason === 'time') state.events.push({ type: 'time_over' });
  state.events.push({ type: 'round_end', winner, reason, perfect });
}

function checkRoundOver(state: MatchState): void {
  if (state.phase !== 'fighting' || state.mode === 'practice') return;
  const p1 = state.p1;
  if (state.boss) {
    const boss = state.boss;
    if (boss.hp <= 0) {
      state.events.push({ type: 'ko', x: boss.x, y: boss.y, loser: 'boss' });
      endRound(state, 0, 'ko');
    } else if (p1.hp <= 0) {
      state.events.push({ type: 'ko', x: p1.x, y: p1.y - 60, loser: 0 });
      endRound(state, 'boss', 'ko');
    } else if (state.timerFrames <= 0) {
      endRound(state, p1.hp / p1.maxHp > boss.hp / boss.maxHp ? 0 : 'boss', 'time');
    }
    return;
  }
  const p2 = state.p2;
  if (!p2) return;
  const ko1 = p1.hp <= 0;
  const ko2 = p2.hp <= 0;
  if (ko1 || ko2) {
    for (const f of [p1, p2]) {
      if (f.hp <= 0) {
        if (f.action !== 'ko' && f.action !== 'knockdown') {
          f.action = 'ko';
          f.vy = -3;
          f.y = Math.min(f.y, FLOOR_Y - 1);
        } else f.action = 'ko';
        state.events.push({ type: 'ko', x: f.x, y: f.y - 60, loser: f.slot });
      }
    }
    endRound(state, ko1 && ko2 ? 'draw' : ko1 ? 1 : 0, 'ko');
  } else if (state.timerFrames <= 0) {
    const r1 = p1.hp / p1.maxHp;
    const r2 = p2.hp / p2.maxHp;
    endRound(state, r1 === r2 ? 'draw' : r1 > r2 ? 0 : 1, 'time');
  }
}

function resetForRound(state: MatchState): void {
  const p1 = state.p1;
  const p2 = state.p2;
  for (const f of fighters(state)) {
    const fresh = createFighter(f.defId, f.slot);
    Object.assign(f, fresh, { roundsWon: f.roundsWon });
  }
  if (!p2) p1.x = 260;
  state.projectiles = [];
  state.timerFrames = (state.boss ? BOSS_ROUND_SECONDS : ROUND_SECONDS) * 60;
  state.cameraX = (STAGE_WIDTH - VIEW_WIDTH) / 2;
  state.comboDisplay = null;
  state.roundWinner = null;
  state.roundReason = null;
  state.phase = 'round_intro';
  state.phaseTimer = ROUND_INTRO_FRAMES;
  state.events.push({ type: 'round_start', round: state.round, label: roundLabel(state) });
}

function advancePhase(state: MatchState): void {
  if (state.phase === 'round_intro') {
    state.phaseTimer -= 1;
    if (state.phaseTimer === FIGHT_BANNER_FRAMES) state.events.push({ type: 'fight' });
    if (state.phaseTimer <= 0) state.phase = 'fighting';
  } else if (state.phase === 'fighting') {
    if (!state.infiniteTimer && state.timerFrames > 0) state.timerFrames -= 1;
  } else if (state.phase === 'round_end') {
    state.phaseTimer -= 1;
    if (state.phaseTimer === VICTORY_POSE_AT) {
      const winner = state.roundWinner === 0 ? state.p1 : state.roundWinner === 1 ? state.p2 : null;
      if (winner && winner.hp > 0) {
        winner.currentMoveId = null;
        winner.vx = 0;
        if (isGrounded(winner)) setAction(winner, 'victory');
      }
    }
    if (state.phaseTimer <= 0) {
      const p1Won = state.p1.roundsWon >= state.roundsToWin;
      const p2Won = state.p2 ? state.p2.roundsWon >= state.roundsToWin : state.roundWinner === 'boss';
      if (p1Won || p2Won) {
        state.phase = 'match_end';
        state.matchWinner = p1Won && !p2Won ? 0 : state.boss ? 'boss' : p2Won && !p1Won ? 1 : 0;
        state.events.push({ type: 'match_end', winner: state.matchWinner });
      } else {
        state.round += 1;
        resetForRound(state);
      }
    }
  }
}

/** Advances the match by one fixed 1/60 s tick. */
/**
 * Debug auto-win (SKIP / L R L R): player 1 is one round from the match and the opponent drops to 0 HP, so the
 * usual K.O. ends it. Returns false in practice or outside a round.
 */
export function cheatWin(state: MatchState): boolean {
  const opponent = state.p2 ?? state.boss;
  if (state.mode === 'practice' || !opponent || state.paused) return false;
  if (state.phase !== 'fighting' && state.phase !== 'round_intro') return false;
  state.p1.roundsWon = Math.max(state.p1.roundsWon, state.roundsToWin - 1);
  state.suddenDeath = false;
  opponent.hp = 0;
  state.phase = 'fighting';
  state.phaseTimer = 0;
  return true;
}

export function stepMatch(state: MatchState, inputs: [InputFrame, InputFrame]): void {
  if (state.paused || state.phase === 'match_end') return;
  state.frame += 1;
  advancePhase(state);

  // KO slow motion: the world only moves every other frame for a beat.
  if (state.phase === 'round_end' && state.slowmo > 0) {
    state.slowmo -= 1;
    if (state.slowmo % 2 === 1) return;
  }

  updateFighter(state, state.p1, inputs[0]);
  if (state.p2) updateFighter(state, state.p2, inputs[1]);
  if (state.boss) updateBoss(state, state.boss, state.p1);
  for (const f of fighters(state)) checkMelee(state, f);
  updateProjectiles(state);
  separate(state);
  updateFacing(state);
  updateCamera(state);
  if (state.comboDisplay) {
    state.comboDisplay.timer -= 1;
    if (state.comboDisplay.timer <= 0) state.comboDisplay = null;
  }
  for (const event of state.events) {
    if (event.type === 'combo' && !state.comboDisplay?.label)
      state.comboDisplay = { slot: event.slot, hits: event.hits, label: null, timer: COMBO_DISPLAY_FRAMES };
    else if (event.type === 'combo' && state.comboDisplay) state.comboDisplay.hits = event.hits;
  }
  if (state.mode === 'practice') practiceRegen(state);
  checkRoundOver(state);
}

function bannerFor(state: MatchState): { text: string | null; sub: string | null } {
  if (state.phase === 'round_intro') {
    return state.phaseTimer <= FIGHT_BANNER_FRAMES
      ? { text: 'FIGHT!', sub: null }
      : { text: roundLabel(state), sub: null };
  }
  if (state.phase === 'round_end') {
    const elapsed = ROUND_END_FRAMES - state.phaseTimer;
    const headline =
      state.roundReason === 'time' ? 'TIME!' : state.roundWinner === 'draw' ? 'DOUBLE K.O.!' : 'K.O.!';
    if (elapsed < 60) return { text: headline, sub: null };
    if (state.roundWinner === 'draw')
      return { text: 'DRAW', sub: state.suddenDeath ? 'Sudden death next!' : null };
    const winner = state.roundWinner === 0 ? state.p1 : state.roundWinner === 1 ? state.p2 : null;
    const name = (winner ? getFighter(winner.defId).name : BOSS_NAME).toUpperCase();
    const perfect = winner && winner.hp >= winner.maxHp ? 'PERFECT!' : null;
    return { text: `${name} WINS`, sub: perfect };
  }
  return { text: null, sub: null };
}

export function toHudSnapshot(state: MatchState): HudSnapshot {
  const p1def = getFighter(state.p1.defId);
  const banner = bannerFor(state);
  const p2 = state.p2;
  const boss = state.boss;
  const combo = state.comboDisplay;
  return {
    mode: state.mode,
    phase: state.phase,
    paused: state.paused,
    roundNumber: state.round,
    roundsToWin: state.roundsToWin,
    timerSec: state.infiniteTimer ? null : Math.ceil(state.timerFrames / 60),
    p1: {
      id: state.p1.defId,
      name: p1def.name,
      hp: state.p1.hp,
      maxHp: state.p1.maxHp,
      run: state.p1.runMeter,
      rounds: state.p1.roundsWon,
    },
    p2: p2
      ? {
          id: p2.defId,
          name: getFighter(p2.defId).name,
          hp: p2.hp,
          maxHp: p2.maxHp,
          run: p2.runMeter,
          rounds: p2.roundsWon,
          isBoss: false,
          bossPhase: null,
        }
      : {
          id: 'boss',
          name: boss?.name ?? BOSS_NAME,
          hp: boss?.hp ?? 0,
          maxHp: boss?.maxHp ?? 1,
          run: 0,
          rounds: 0,
          isBoss: true,
          bossPhase: boss?.phase ?? null,
        },
    bannerText: banner.text,
    bannerSub: banner.sub,
    fusionReveal:
      p2?.defId === 'fusion' &&
      state.round === 1 &&
      state.phase === 'round_intro' &&
      state.phaseTimer > FIGHT_BANNER_FRAMES,
    combo: combo
      ? {
          slot: combo.slot,
          text: combo.label ? `${combo.hits} HIT ${combo.label.toUpperCase()}!` : `${combo.hits} HIT COMBO!`,
        }
      : null,
  };
}

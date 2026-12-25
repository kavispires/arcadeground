/**
 * Demo autopilot for Bia: each tick it predicts every balloon a moment ahead (with the engine's own physics),
 * picks the safest of standing still or walking either way, drifts under a balloon when that's safe, and
 * fires when a balloon is about to cross her rope. It only reads what a player can see on screen.
 */
import { ARENA_LEFT, ARENA_RIGHT, HURTBOX_HEIGHT, HURTBOX_WIDTH, PLAYER_SPEED } from './constants';
import { stepBalloon } from './physics';
import { EMPTY_INPUT } from './simulation';
import type { GameEvent, GameState, InputState } from './types';

const STEP = 1 / 30;
const HORIZON = 0.9;
/** Clearance (px) a plan keeps from every balloon to count as safe. */
const SAFE = 6;
/** Later threats weigh less: each second of warning is worth this many px of clearance. */
const URGENCY = 24;
const FIRE_LOOKAHEAD = 0.45;

type Ghost = { x: number; y: number; r: number; harmless: boolean };

/** Balloon positions every STEP seconds up to HORIZON (frozen balloons stay put and can't hurt). */
export function predictBalloons(state: GameState): Ghost[][] {
  const balloons = state.balloons.map((b) => ({ ...b }));
  const blocks = state.blocks.map((b) => ({ ...b }));
  const events: GameEvent[] = [];
  const frames: Ghost[][] = [];
  for (let t = STEP; t <= HORIZON + 1e-9; t += STEP) {
    const frozen = state.freezeTimer > t;
    if (!frozen) for (const b of balloons) stepBalloon(b, blocks, STEP, events);
    frames.push(balloons.map((b) => ({ x: b.x, y: b.y, r: b.radius, harmless: frozen })));
  }
  return frames;
}

/** Gap between a balloon and Bia's hurtbox with her feet at (x, y); negative when they overlap. */
function clearance(ghost: Ghost, x: number, y: number): number {
  const left = x - HURTBOX_WIDTH / 2;
  const top = y - HURTBOX_HEIGHT;
  const dx = Math.max(left - ghost.x, 0, ghost.x - (left + HURTBOX_WIDTH));
  const dy = Math.max(top - ghost.y, 0, ghost.y - y);
  return Math.hypot(dx, dy) - ghost.r;
}

const clampX = (x: number) => Math.max(ARENA_LEFT + HURTBOX_WIDTH, Math.min(ARENA_RIGHT - HURTBOX_WIDTH, x));

/** Worst urgency-weighted clearance while walking in `dir` (-1, 0, 1) for the whole horizon. */
function planScore(frames: Ghost[][], x: number, y: number, dir: number): number {
  let worst = Number.POSITIVE_INFINITY;
  frames.forEach((ghosts, i) => {
    const t = (i + 1) * STEP;
    const px = clampX(x + dir * PLAYER_SPEED * t);
    for (const g of ghosts) {
      if (!g.harmless) worst = Math.min(worst, clearance(g, px, y) + t * URGENCY);
    }
  });
  return worst;
}

/** The CPU's controls for Bia this tick. */
export function autopilotInput(state: GameState): InputState {
  const p = state.player;
  if (state.phase !== 'playing') return { ...EMPTY_INPUT };
  // Off a ladder first: the dodging plan assumes she walks.
  if (p.ladder !== -1) return { ...EMPTY_INPUT, down: true };
  const frames = predictBalloons(state);
  const scores = ([-1, 0, 1] as const).map((dir) => ({ dir, score: planScore(frames, p.x, p.y, dir) }));
  const safe = scores.filter((s) => s.score >= SAFE);

  // Head for the lowest balloon's spot a moment from now, so the rope meets it.
  let target = p.x;
  const soon = frames[Math.min(frames.length - 1, 8)] ?? [];
  const live = soon.filter((g) => !g.harmless);
  if (live.length) target = live.reduce((a, b) => (b.y > a.y ? b : a)).x;
  const want = Math.abs(target - p.x) < 6 ? 0 : Math.sign(target - p.x);

  let dir: number;
  if (safe.length) dir = (safe.find((s) => s.dir === want) ?? safe.find((s) => s.dir === 0) ?? safe[0]).dir;
  else dir = scores.reduce((a, b) => (b.score > a.score ? b : a)).dir;

  // Fire when a balloon above is about to cross her x.
  const fireFrames = Math.round(FIRE_LOOKAHEAD / STEP);
  const fire = frames
    .slice(0, fireFrames)
    .some((ghosts) => ghosts.some((g) => Math.abs(g.x - p.x) < g.r + 3 && g.y < p.y - HURTBOX_HEIGHT));

  return {
    ...EMPTY_INPUT,
    left: dir < 0,
    right: dir > 0,
    firePressed: fire && state.tick % 2 === 0,
    fireHeld: fire,
  };
}

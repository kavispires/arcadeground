/** Helpers for the engine's unit tests: an empty board with bombers placed by hand. */
import { idx } from './grid';
import { bomberById, createMatch, EMPTY_INPUT, stepSimulation } from './simulation';
import type { Bomber, BomberId, GameState, InputState, MatchConfig } from './types';

export function testConfig(overrides: Partial<MatchConfig> = {}): MatchConfig {
  return {
    mode: 'battle',
    arena: 'courtyard',
    characters: ['kavis', 'kavis', 'kavis', 'kavis'],
    cpuDifficulty: 'normal',
    trophiesToWin: 3,
    roundSeconds: 180,
    equalStats: true,
    seed: 'test',
    ...overrides,
  };
}

/**
 * A match already `playing` with every soft block cleared. `at` moves bombers to tile centers; bombers
 * not listed stay in their spawn corners.
 */
export function playingMatch(
  overrides: Partial<MatchConfig> = {},
  at: Partial<Record<BomberId, [number, number]>> = {},
): GameState {
  const state = createMatch(testConfig(overrides));
  state.tiles = state.tiles.map((t) => (t === 'soft' ? 'floor' : t));
  state.phase = 'playing';
  state.phaseTimer = 0;
  state.events = [];
  for (const [id, [x, y]] of Object.entries(at) as [BomberId, [number, number]][]) place(state, id, x, y);
  return state;
}

export function place(state: GameState, id: BomberId, x: number, y: number): Bomber {
  const b = bomber(state, id);
  b.x = x + 0.5;
  b.y = y + 0.5;
  b.prevX = b.x;
  b.prevY = b.y;
  return b;
}

export function bomber(state: GameState, id: BomberId): Bomber {
  const b = bomberById(state, id);
  if (!b) throw new Error(`no bomber ${id}`);
  return b;
}

export function setTile(state: GameState, x: number, y: number, kind: GameState['tiles'][number]): void {
  state.tiles[idx(x, y)] = kind;
}

export const press = (partial: Partial<InputState>): InputState => ({ ...EMPTY_INPUT, ...partial });

/** Steps `ticks` times with `p1`'s input (held each tick); everyone else stands still. */
export function run(
  state: GameState,
  ticks: number,
  p1: Partial<InputState> = {},
  id: BomberId = 'p1',
): void {
  for (let i = 0; i < ticks; i++) stepSimulation(state, { [id]: press(p1) });
}

export const eventsOf = <T extends GameState['events'][number]['type']>(state: GameState, type: T) =>
  state.events.filter((e): e is Extract<GameState['events'][number], { type: T }> => e.type === type);

/** Puts a lingering flame on (x, y) credited to `creditId`. */
export function burn(state: GameState, x: number, y: number, creditId: BomberId = 'cpu1'): void {
  state.flames.push({
    x,
    y,
    part: 'center',
    dir: null,
    timer: 0.5,
    duration: 0.5,
    creditId,
    bombId: 0,
    characterId: 'kavis',
  });
}

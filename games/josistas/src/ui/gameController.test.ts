import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEAD_IN_SEC } from '../audio/soundEngine';
import { stageDef } from '../engine/stages';
import { TUTORIAL_LEAD_BEATS, TUTORIAL_STAGE } from '../engine/tutorial';
import type { BeatAction } from '../engine/types';
import { GameController, keyInput } from './gameController';

const session = (stage = 3) => ({
  id: 1,
  stage: stageDef(stage),
  seats: ['kavis', 'rookie', 'rookie', 'rookie'] as const,
  seed: 'controller',
});

/** A controller on the wall clock, with `at(sec)` moving the song to `sec`. */
function setup(stage = 3, cheats = false) {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const controller = new GameController({ ...session(stage), seats: [...session(stage).seats] }, { cheats });
  controller.start(null, now - LEAD_IN_SEC * 1000);
  const at = (sec: number) => {
    now = 1000 + sec * 1000;
  };
  const find = (action: BeatAction) => {
    const event = controller.match.chart.events.find((e) => e.action === action);
    if (!event) throw new Error(`missing ${action}`);
    return event;
  };
  return { controller, at, find };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('keyboard', () => {
  it('keeps directions on arrows / WASD and puts the face buttons on the I J K L diamond', () => {
    expect(['ArrowUp', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].map(keyInput)).toEqual([
      'up',
      'up',
      'left',
      'down',
      'right',
    ]);
    expect(['KeyI', 'KeyJ', 'KeyK', 'KeyL'].map(keyInput)).toEqual(['Y', 'X', 'A', 'B']);
    expect(['KeyP', 'KeyM'].map(keyInput)).toEqual([undefined, undefined]);
  });

  it('sips on J: judged on the press and again when J is let go', () => {
    const { controller, at, find } = setup();
    const sip = find('sip');
    const release = controller.match.chart.events.find((e) => e.pairId === sip.id);
    at(sip.timeSec);
    controller.keyDown('KeyJ', false);
    expect(sip.judged).toBe('perfect');
    at((release?.timeSec ?? 0) + 0.01);
    controller.keyUp('KeyJ');
    expect(release?.judged).toBe('perfect');
  });

  it('still wins with the debug SKIP cheat (K and I are moves now)', () => {
    const { controller, at } = setup(3, true);
    at(1);
    for (const code of ['KeyS', 'KeyK', 'KeyI', 'KeyP']) controller.keyDown(code, false);
    expect(controller.paused).toBe(false);
    expect(controller.match.result).toMatchObject({ cleared: true, cheated: true });
  });
});

describe('gamepad', () => {
  const pad = (pressed: number[]) => ({
    connected: true,
    axes: [0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
  });

  it('sips on X and ends the Sip when X is released (seen on the poll)', () => {
    const { controller, at, find } = setup();
    let buttons: number[] = [];
    vi.stubGlobal('navigator', { getGamepads: () => [pad(buttons)] });
    const sip = find('sip');
    const release = controller.match.chart.events.find((e) => e.pairId === sip.id);
    controller.pollGamepad();
    at(sip.timeSec);
    buttons = [2];
    controller.pollGamepad();
    expect(sip.judged).toBe('perfect');
    at(release?.timeSec ?? 0);
    buttons = [];
    controller.pollGamepad();
    expect(release?.judged).toBe('perfect');
  });
});

describe('before the song starts (pre-stage briefing)', () => {
  const pad = (pressed: number[]) => ({
    connected: true,
    axes: [0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
  });

  it("ignores the briefing's A confirm: no collect, no bonk, until A is pressed again", () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const controller = new GameController({ ...session(1), seats: [...session(1).seats] });
    let buttons: number[] = [];
    vi.stubGlobal('navigator', { getGamepads: () => [pad(buttons)] });
    controller.tick();
    expect(controller.keyDown('KeyK', false)).toBe(false);
    // The menu sees A first and starts the match before the controller's next poll.
    buttons = [0];
    controller.start(null, now - LEAD_IN_SEC * 1000);
    now += 1000;
    controller.tick();
    const fumbles = () => controller.drainEvents().filter((e) => e.type === 'collect_fumble');
    expect(fumbles()).toEqual([]);
    buttons = [];
    controller.tick();
    buttons = [0];
    controller.tick();
    expect(fumbles()).toHaveLength(1);
  });
});

describe('tutorial', () => {
  it('stops itself just before the first Ti-ra and waits until resumed', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const controller = new GameController({
      ...session(),
      stage: TUTORIAL_STAGE,
      seats: [...session().seats],
    });
    const stops: string[] = [];
    controller.onTutorialStop = (step) => stops.push(step);
    controller.start(null, now - LEAD_IN_SEC * 1000);
    const { tempo, events } = controller.match.chart;
    const lift = events.find((e) => e.action === 'lift');
    if (!lift) throw new Error('missing lift');
    now = 1000 + tempo.beatToSec(lift.beat - TUTORIAL_LEAD_BEATS - 0.25) * 1000;
    controller.tick(now);
    expect(stops).toEqual([]);
    now = 1000 + tempo.beatToSec(lift.beat - TUTORIAL_LEAD_BEATS + 0.05) * 1000;
    controller.tick(now);
    expect(stops).toEqual(['tira_bota']);
    expect(controller.paused).toBe(true);
    controller.setPaused(false, now);
    controller.tick(now);
    expect(stops).toEqual(['tira_bota']);
  });
});

import { describe, expect, it } from 'vitest';
import { BASICS, stageBriefing } from './briefing';
import { STAGES } from './stages';

const ids = (stageId: number) => stageBriefing(stageId).items.map((item) => `${item.kind}:${item.id}`);

describe('stage briefings', () => {
  it('teaches the basics and the colour goal on stage 1', () => {
    const briefing = stageBriefing(1);
    expect(briefing.basics).toBe(true);
    expect(briefing.items.map((item) => item.id)).toEqual([...BASICS]);
  });

  it('lists only what a later stage brings for the first time', () => {
    expect(ids(2)).toEqual(['variant:tira_bota_twice', 'twist:slow_down', 'twist:dim']);
    expect(ids(4)).toEqual(['move:glitch', 'variant:double_zigue', 'twist:tempo_drop']);
    // Double time and the brake-check drop came earlier; only Slam is new.
    expect(ids(9)).toEqual(['move:slam']);
    expect(ids(10)).toEqual(['twist:boss', 'twist:composure']);
  });

  it('never repeats an item, and every later stage has something new', () => {
    const all = STAGES.slice(1).flatMap((stage) => ids(stage.id));
    expect(new Set(all).size).toBe(all.length);
    for (const stage of STAGES.slice(1)) {
      expect(stageBriefing(stage.id).basics).toBe(false);
      expect(ids(stage.id).length).toBeGreaterThan(0);
      expect(ids(stage.id).length).toBeLessThanOrEqual(5);
    }
  });
});

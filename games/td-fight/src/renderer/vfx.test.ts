import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../engine/types';
import { Vfx } from './vfx';

const hit: GameEvent = {
  type: 'hit',
  x: 240,
  y: 145,
  weight: 'big',
  kind: 'special_punch',
  attacker: 0,
  damage: 30,
  color: '#ffffff',
};

function testEffects() {
  const canvas = createCanvas(480, 270);
  const context = canvas.getContext('2d');
  const ellipses = vi.spyOn(context, 'ellipse');
  const vfx = new Vfx();
  const draw = () => {
    ellipses.mockClear();
    vfx.drawBloodStains(context as unknown as CanvasRenderingContext2D);
    vfx.draw(context as unknown as CanvasRenderingContext2D);
    return ellipses.mock.calls.length;
  };
  return { vfx, draw };
}

describe('blood effects', () => {
  it('only adds blood to damaging hits when enabled and clears it when disabled', () => {
    const { vfx, draw } = testEffects();
    vfx.handle([hit]);
    expect(draw()).toBe(0);
    vfx.setBloodEnabled(true);
    vfx.handle([
      { type: 'block', x: hit.x, y: hit.y },
      { ...hit, damage: 0 },
    ]);
    expect(draw()).toBe(0);
    vfx.handle([hit]);
    expect(draw()).toBeGreaterThan(20);
    vfx.setBloodEnabled(false);
    expect(draw()).toBe(0);
  });

  it('leaves floor stains that clear at the next round', () => {
    const { vfx, draw } = testEffects();
    vfx.setBloodEnabled(true);
    vfx.handle([hit]);
    for (let frame = 0; frame < 80; frame++) vfx.tick();
    expect(draw()).toBeGreaterThan(0);
    vfx.handle([{ type: 'round_start', round: 2, label: 'Round 2' }]);
    expect(draw()).toBe(0);
  });
});

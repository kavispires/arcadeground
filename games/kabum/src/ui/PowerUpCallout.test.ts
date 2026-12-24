import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../engine/types';
import { splashFor } from './PowerUpCallout';

const pickup = (powerUp: 'bomb_kick' | 'skull_curse', bomberId: 'p1' | 'cpu1' = 'p1'): GameEvent => ({
  type: 'powerup_collected',
  bomberId,
  powerUp,
  x: 2.5,
  y: 2.5,
});

describe('power-up splash', () => {
  it("names the player's power-up", () => {
    expect(splashFor([pickup('bomb_kick')], 'en')).toMatchObject({ icon: 'bomb_kick', text: 'Bomb Kick' });
    expect(splashFor([pickup('bomb_kick')], 'pt')?.text).toBe('Chute');
  });

  it('names the curse a Skull gives, including one passed on by a rival', () => {
    const skull = [
      pickup('skull_curse'),
      { type: 'curse_applied', bomberId: 'p1', curse: 'reverse' } as const,
    ];
    expect(splashFor(skull, 'en')).toMatchObject({ icon: 'skull_curse', text: 'Reverse' });
    const passed: GameEvent = { type: 'curse_transferred', fromId: 'cpu1', toId: 'p1', curse: 'snail' };
    expect(splashFor([passed], 'pt')?.text).toBe('Caracol');
  });

  it("stays quiet for rivals' pickups", () => {
    expect(splashFor([pickup('bomb_kick', 'cpu1')], 'en')).toBeNull();
  });
});

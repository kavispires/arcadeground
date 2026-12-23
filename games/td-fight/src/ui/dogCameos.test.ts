import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../engine/types';
import { CAMEO_COOLDOWN_MS, DOGS, DogCameos } from './dogCameos';

const combo = (hits: number): GameEvent => ({ type: 'combo', slot: 0, hits });

describe('DogCameos', () => {
  it('summons one dog when a combo reaches its third hit, not on other hits', () => {
    const dogs = new DogCameos(() => 0);
    expect(dogs.handle([combo(2)], 0)).toBeNull();
    expect(dogs.handle([{ type: 'fight' }], 0)).toBeNull();
    const cameo = dogs.handle([combo(3)], 0);
    expect(cameo).toMatchObject({ dog: DOGS[0], side: 'left' });
    expect(dogs.handle([combo(4)], 10)).toBeNull();
  });

  it('waits for the cooldown and never repeats the previous dog', () => {
    const rolls = [0, 0.9, 0, 0.1, 0.99, 0.9];
    const dogs = new DogCameos(() => rolls.shift() ?? 0);
    const first = dogs.handle([combo(3)], 0);
    expect(dogs.handle([combo(3)], CAMEO_COOLDOWN_MS - 1)).toBeNull();
    const second = dogs.handle([combo(3)], CAMEO_COOLDOWN_MS);
    const third = dogs.handle([combo(3)], CAMEO_COOLDOWN_MS * 2);
    expect(first?.dog).toBe(DOGS[0]);
    expect(first?.side).toBe('right');
    expect(second?.dog).toBe(DOGS[1]);
    expect(third?.dog).toBe(DOGS[3]);
    expect(third?.side).toBe('right');
    expect(new Set([first?.key, second?.key, third?.key]).size).toBe(3);
  });

  it('can pick any of the four dogs first', () => {
    const picked = [0, 0.3, 0.6, 0.99].map((roll) => new DogCameos(() => roll).handle([combo(3)], 0)?.dog);
    expect(picked).toEqual([...DOGS]);
  });
});

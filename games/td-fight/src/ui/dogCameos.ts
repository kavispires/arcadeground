import { DOGS, type DogDef } from '@shared/dogs';
import type { GameEvent } from '../engine/types';

export { DOGS };

export interface Cameo {
  key: number;
  dog: DogDef;
  side: 'left' | 'right';
}

/** Hit count within a combo that summons a dog; each combo reaches it at most once. */
export const CAMEO_COMBO_HITS = 3;
export const CAMEO_COOLDOWN_MS = 3000;

/** Picks a random dog (never the same one twice in a row) when a combo reaches its third hit. */
export class DogCameos {
  private lastDog = -1;
  private lastAt = -Infinity;
  private count = 0;

  constructor(private random: () => number = Math.random) {}

  handle(events: readonly GameEvent[], now: number): Cameo | null {
    const combo = events.some((e) => e.type === 'combo' && e.hits === CAMEO_COMBO_HITS);
    if (!combo || now - this.lastAt < CAMEO_COOLDOWN_MS) return null;
    this.lastAt = now;
    let index: number;
    if (this.lastDog < 0) index = Math.floor(this.random() * DOGS.length);
    else {
      index = Math.floor(this.random() * (DOGS.length - 1));
      if (index >= this.lastDog) index += 1;
    }
    this.lastDog = index;
    this.count += 1;
    return { key: this.count, dog: DOGS[index], side: this.random() < 0.5 ? 'left' : 'right' };
  }
}

import { DOGS, type DogDef } from '@shared/dogs';
import type { GameEvent } from '../engine/types';

export interface Cameo {
  key: number;
  dog: DogDef;
  side: 'left' | 'right';
}

/** Coin grabs worth at least this much (gold coins and bags) summon a dog. */
export const CAMEO_COIN_VALUE = 10;
export const CAMEO_COOLDOWN_MS = 4000;

/** A dog cheers when you blow up a rival or grab a big coin. */
export function isCameoMoment(event: GameEvent): boolean {
  if (event.type === 'bomber_ko') return event.byId === 'p1' && event.bomberId !== 'p1';
  if (event.type === 'coin_collected') {
    return event.bomberId === 'p1' && (event.kind === 'bag' || event.value >= CAMEO_COIN_VALUE);
  }
  return false;
}

/** Picks a random dog (never the same one twice in a row), at most once per cooldown. */
export class DogCameos {
  private lastDog = -1;
  private lastAt = -Infinity;
  private count = 0;

  constructor(private random: () => number = Math.random) {}

  handle(events: readonly GameEvent[], now: number): Cameo | null {
    if (!events.some(isCameoMoment) || now - this.lastAt < CAMEO_COOLDOWN_MS) return null;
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

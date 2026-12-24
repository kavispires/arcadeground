import { describe, expect, it } from 'vitest';
import { RACERS } from '../engine/racers';
import type { RacerId } from '../engine/types';
import { pickerOrder } from './ChooseRacer';

describe('pickerOrder', () => {
  it('lists unlocked racers first, then locked ones, each alphabetical by name', () => {
    const ids = ['bia', 'drica', 'flaviane', 'didigo', 'maris', 'astephanie', 'mariana'] as RacerId[];
    const unlocked = new Set<RacerId>(['bia', 'drica', 'maris', 'astephanie', 'mariana'] as RacerId[]);
    const names = pickerOrder(ids, (id) => unlocked.has(id)).map((id) => RACERS[id].name);
    expect(names).toEqual(['AStephanie', 'Bia', 'Drica', 'Mariana', 'Maris', 'Didigo', 'Flaviane']);
  });
});

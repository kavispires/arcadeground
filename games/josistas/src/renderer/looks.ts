import { JOSISTAS, ROOKIE } from '../engine/josistas';
import type { SeatOccupant } from '../engine/types';

type Hair = 'bob' | 'long' | 'short' | 'mane' | 'curls' | 'ringlets' | 'asym' | 'layered' | 'none';

/** Procedural stand-in looks, from the spec's visual references. Replaced by drop-in sheets. */
export interface Look {
  skin: string;
  hair: Hair;
  hairColor: string;
  /** Highlight streaks (AStephanie's purple, Kafla's blonde). */
  streak?: string;
  shirt: string;
  beard?: boolean;
  glasses?: boolean;
  hat?: boolean;
  mug?: boolean;
  scowl?: boolean;
  blush?: boolean;
  bangs?: boolean;
  /** The Rookie mannequin: smooth head, no face. */
  mannequin?: boolean;
  number: number;
}

export const LOOKS: Record<SeatOccupant, Look> = {
  bia: { skin: '#e9b48a', hair: 'bob', hairColor: '#111827', shirt: '#2563eb', bangs: true, number: 1 },
  drica: { skin: '#f6d2b8', hair: 'long', hairColor: '#4a2c17', shirt: '#f97316', hat: true, number: 2 },
  flaviane: { skin: '#c68b5e', hair: 'long', hairColor: '#1c1410', shirt: '#eab308', mug: true, number: 3 },
  didigo: {
    skin: '#f2cfb2',
    hair: 'short',
    hairColor: '#2b1d14',
    shirt: '#1d4ed8',
    beard: true,
    glasses: true,
    number: 4,
  },
  kavis: { skin: '#d9a07a', hair: 'mane', hairColor: '#2a1a10', shirt: '#10b981', beard: true, number: 5 },
  marcelo: { skin: '#f0c9a8', hair: 'curls', hairColor: '#3b3028', shirt: '#0d9488', beard: true, number: 6 },
  maris: {
    skin: '#f6d5bd',
    hair: 'ringlets',
    hairColor: '#3a2416',
    shirt: '#ef4444',
    glasses: true,
    blush: true,
    number: 7,
  },
  astephanie: {
    skin: '#eec3a0',
    hair: 'asym',
    hairColor: '#3a2416',
    streak: '#a855f7',
    shirt: '#a855f7',
    number: 8,
  },
  mariana: {
    skin: '#f3d0b5',
    hair: 'layered',
    hairColor: '#1f1a17',
    shirt: '#1f2937',
    scowl: true,
    number: 9,
  },
  kafladidristemarmaris: {
    skin: '#dcaa82',
    hair: 'mane',
    hairColor: '#2a1a10',
    streak: '#fde047',
    shirt: '#2563eb',
    beard: true,
    glasses: true,
    hat: true,
    mug: true,
    scowl: true,
    number: 10,
  },
  rookie: {
    skin: '#cbd5e1',
    hair: 'none',
    hairColor: '#94a3b8',
    shirt: '#e2e8f0',
    mannequin: true,
    number: 0,
  },
};

/** Signature ball colour per seat occupant. */
export function ballColor(id: SeatOccupant): string {
  return id === 'rookie' ? ROOKIE.color : JOSISTAS[id].color;
}

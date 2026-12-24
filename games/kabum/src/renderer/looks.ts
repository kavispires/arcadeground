/** Chibi looks for the procedural bombers: TD Fight's skin and hair, Kabum!'s signature outfit colours. */
import { CHARACTERS } from '../engine/characters';
import type { CharacterId } from '../engine/types';

export type HairStyle =
  'afro' | 'long_straight' | 'side_swept' | 'med_curly' | 'short' | 'shoulder' | 'strands' | 'tight_curly';

export interface ChibiLook {
  skin: string;
  hair: string;
  /** Coloured streaks (AStephanie's purple strands). */
  hairAccent?: string;
  hairStyle: HairStyle;
  /** Suit colour: the character's signature colour. */
  outfit: string;
  /** Belt, boots and trim. */
  trim: string;
  glasses?: boolean;
  expression?: 'mad' | 'smile';
  /** Patchwork suit bands (the boss is stitched together from every friend's colour). */
  fusion?: readonly string[];
}

export const CHIBI_LOOKS: Record<CharacterId, ChibiLook> = {
  kavis: {
    skin: '#b07a52',
    hair: '#141014',
    hairStyle: 'afro',
    outfit: CHARACTERS.kavis.color,
    trim: '#16a34a',
  },
  flaviane: {
    skin: '#c08a62',
    hair: '#2a1a12',
    hairStyle: 'side_swept',
    outfit: CHARACTERS.flaviane.color,
    trim: '#facc15',
  },
  marcelo: {
    skin: '#f1c9a5',
    hair: '#4a3020',
    hairStyle: 'med_curly',
    outfit: CHARACTERS.marcelo.color,
    trim: '#115e59',
  },
  mariana: {
    skin: '#f3d0b0',
    hair: '#0f0f12',
    hairStyle: 'long_straight',
    outfit: CHARACTERS.mariana.color,
    trim: '#27272a',
    expression: 'mad',
  },
  didigo: {
    skin: '#f0c8a4',
    hair: '#111014',
    hairStyle: 'short',
    outfit: CHARACTERS.didigo.color,
    trim: '#e2e8f0',
    glasses: true,
  },
  drica: {
    skin: '#f3d2b3',
    hair: '#4a2c1a',
    hairStyle: 'shoulder',
    outfit: CHARACTERS.drica.color,
    trim: '#c2410c',
    expression: 'smile',
  },
  astephanie: {
    skin: '#f2cfae',
    hair: '#b08a4e',
    hairAccent: '#a855f7',
    hairStyle: 'strands',
    outfit: CHARACTERS.astephanie.color,
    trim: '#18181b',
  },
  maris: {
    skin: '#f4d6bb',
    hair: '#0f0e12',
    hairStyle: 'tight_curly',
    outfit: CHARACTERS.maris.color,
    trim: '#ef4444',
  },
  // Bia from Bia Pop!: brown bob, blue star T-shirt, pink sneakers.
  bia: {
    skin: '#f2c9a6',
    hair: '#4a2e1c',
    hairStyle: 'shoulder',
    outfit: '#2f55d4',
    trim: '#f472b6',
    expression: 'smile',
  },
  // Kafladidristemarmaris: Kavis's afro, AStephanie's purple streak, Didigo's glasses, Mariana's frown and
  // a suit patched from all eight friends.
  kafladidristemarmaris: {
    skin: '#d6a47c',
    hair: '#141014',
    hairAccent: '#a855f7',
    hairStyle: 'afro',
    outfit: CHARACTERS.kafladidristemarmaris.color,
    trim: '#18181b',
    glasses: true,
    expression: 'mad',
    fusion: [
      CHARACTERS.kavis.color,
      CHARACTERS.flaviane.color,
      CHARACTERS.didigo.color,
      CHARACTERS.drica.color,
      CHARACTERS.astephanie.color,
      CHARACTERS.marcelo.color,
      CHARACTERS.mariana.color,
      CHARACTERS.maris.color,
    ],
  },
};

/** A neutral grey look for template guides. */
export const GUIDE_LOOK: ChibiLook = {
  skin: '#d4d4d8',
  hair: '#a1a1aa',
  hairStyle: 'short',
  outfit: '#e4e4e7',
  trim: '#a1a1aa',
};

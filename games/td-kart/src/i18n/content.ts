import type { Language } from '@shared/i18n';
import { RACERS } from '../engine/racers';
import { TRACKS } from '../engine/tracks';
import type { CupId, ItemType, RacerId, TrackId } from '../engine/types';

/**
 * Translated course, cup and item names. English course names live in the engine data (`tracks.ts`);
 * these tables are keyed by ID so a new course or item without a Portuguese entry fails typecheck.
 * Racer names are proper names and never translate.
 */
const TRACK_NAMES_PT: Record<TrackId, string> = {
  bias_pitch: 'Campinho da Bia',
  marigold_hollow: 'Vale das Calêndulas',
  espresso_boulevard: 'Avenida Espresso',
  circuit_plaza: 'Praça do Circuito',
  thunderboard_speedway: 'Autódromo Trovão',
  critical_roll_keep: 'Fortaleza do Acerto Crítico',
  frost_ring_arena: 'Arena Anel de Gelo',
  amethyst_rift: 'Fenda Ametista',
  cinder_grudge_circuit: 'Circuito da Brasa Rancorosa',
  fliperama_prism: 'Prisma Fliperama',
};

const CUP_NAMES: Record<Language, Record<CupId, string>> = {
  en: { cup_1: 'Cup 1', cup_2: 'Cup 2', cup_3: 'Cup 3', rainbow: 'Rainbow Showdown' },
  pt: { cup_1: 'Copa 1', cup_2: 'Copa 2', cup_3: 'Copa 3', rainbow: 'Duelo Arco-Íris' },
};

const ITEM_NAMES: Record<Language, Record<ItemType, string>> = {
  en: {
    coin: 'Coxinha',
    banana: 'Banana Peel',
    green_shell: 'Coconut',
    red_shell: 'Flip-Flop',
    feather: 'Kite',
    mushroom: 'Guaraná',
    star: 'Super Brigadeiro',
    lightning: 'Electric Shower',
  },
  pt: {
    coin: 'Coxinha',
    banana: 'Casca de Banana',
    green_shell: 'Coco',
    red_shell: 'Chinelo',
    feather: 'Pipa',
    mushroom: 'Guaraná',
    star: 'Super Brigadeiro',
    lightning: 'Chuveiro Elétrico',
  },
};

export function trackName(id: TrackId, language: Language): string {
  return language === 'pt' ? TRACK_NAMES_PT[id] : TRACKS[id].name;
}

export function cupName(id: CupId, language: Language): string {
  return CUP_NAMES[language][id];
}

export function itemName(id: ItemType, language: Language): string {
  return ITEM_NAMES[language][id];
}

export function racerName(id: RacerId): string {
  return RACERS[id].name;
}

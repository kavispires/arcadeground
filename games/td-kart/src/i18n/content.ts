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
    pao_de_queijo: 'Flying Cheese Bread',
    rojao: 'Rojão Rocket',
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
    pao_de_queijo: 'Pão de Queijo Voador',
    rojao: 'Rojão',
  },
};

const ITEM_DESCRIPTIONS: Record<Language, Record<ItemType, string>> = {
  en: {
    coin: '+2 coxinhas (up to 10).',
    banana: 'Drop it behind you (or toss it ahead) to spin whoever drives over it.',
    green_shell: 'Rolls straight and bounces off walls.',
    red_shell: 'Follows the road and hits the racer just ahead.',
    feather: 'A big hop over items and gaps.',
    mushroom: 'A quick burst of speed that cuts through off-road.',
    star: 'Invincible and faster for a while, with its own song.',
    lightning: 'Shrinks and spins every rival.',
    pao_de_queijo:
      'Only for the last three places. It flies over the track to whoever is 1st and bursts on them, hitting anyone close by. The leader gets a warning first; a Super Brigadeiro blocks it.',
    rojao:
      'Only for last place. Ride a rocket for 5 s: it steers itself, can’t be hit and shoves karts aside, then lets go with a boost. It lets go before the finish line.',
  },
  pt: {
    coin: '+2 coxinhas (até 10).',
    banana: 'Solte atrás (ou jogue para a frente) para fazer rodar quem passar por cima.',
    green_shell: 'Rola reto e quica nas paredes.',
    red_shell: 'Segue a pista e acerta quem está logo à frente.',
    feather: 'Um pulão por cima de itens e buracos.',
    mushroom: 'Uma arrancada rápida que passa até pela grama.',
    star: 'Invencível e mais rápido por um tempo, com música própria.',
    lightning: 'Encolhe e faz rodar todos os rivais.',
    pao_de_queijo:
      'Só para os três últimos. Voa por cima da pista até quem está em 1º e estoura nele, acertando quem estiver perto. O líder recebe um aviso antes; o Super Brigadeiro bloqueia.',
    rojao:
      'Só para o último lugar. Monte num foguete por 5 s: ele pilota sozinho, nada te acerta e você tira os karts do caminho, depois solta com um turbo. Ele solta antes da linha de chegada.',
  },
};

/** Items added after launch, flagged "New item!" wherever items are listed. */
export const NEW_ITEMS: ReadonlySet<ItemType> = new Set(['pao_de_queijo', 'rojao']);

export function trackName(id: TrackId, language: Language): string {
  return language === 'pt' ? TRACK_NAMES_PT[id] : TRACKS[id].name;
}

export function cupName(id: CupId, language: Language): string {
  return CUP_NAMES[language][id];
}

export function itemName(id: ItemType, language: Language): string {
  return ITEM_NAMES[language][id];
}

export function itemDescription(id: ItemType, language: Language): string {
  return ITEM_DESCRIPTIONS[language][id];
}

export function racerName(id: RacerId): string {
  return RACERS[id].name;
}

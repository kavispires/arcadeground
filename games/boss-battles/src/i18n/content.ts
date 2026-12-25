import type { Language } from '@shared/i18n';
import { CHARACTERS } from '../engine/characters';
import type { ArenaId, CharacterId } from '../engine/types';

/**
 * Translated themes, arena names and projectile names. English themes and projectile names live in the
 * engine data (`characters.ts`); these tables are keyed by ID so a new entry without Portuguese fails
 * typecheck. Character names are proper names and never translate.
 */
const THEMES_PT: Record<CharacterId, string> = {
  didigo: 'Eletricidade / Cabos',
  bia: 'Bolas de futebol',
  marcelo: 'D&D / Fantasia',
  kavis: 'Voz & Canto',
  drica: 'Bruxa',
  mariana: 'Praia ensolarada & Água',
  astephanie: 'Cartas & Colecionáveis',
  maris: 'Pilates',
  flaviane: 'Glamour + Caneca',
  kafladidristemarmaris: 'Caos (todos os 9)',
};

const PROJECTILES_PT: Record<CharacterId, string> = {
  didigo: 'Faísca de Tomada',
  bia: 'Bola de Futebol',
  marcelo: 'd20 Rolante',
  kavis: 'Nota Crescendo',
  drica: 'Estrela Enfeitiçada',
  mariana: 'Bolha de Água',
  astephanie: 'Carta Holográfica',
  maris: 'Anel de Pilates',
  flaviane: 'Caneca Fumegante',
  kafladidristemarmaris: 'Tiro do Caos',
};

const ARENAS: Record<Language, Record<ArenaId, string>> = {
  en: {
    power_plant: 'Power Plant',
    stadium: 'Stadium Pitch',
    dungeon: 'D&D Dungeon',
    concert: 'Concert Stage',
    conservatory: 'Witch Conservatory',
    beach: 'Blazing Sunny Beach',
    vault: 'The Hoard Vault',
    studio: 'Pilates Studio',
    cafe: 'Velvet Glam Café',
    chaos_castle: 'The Chaos Castle',
  },
  pt: {
    power_plant: 'Usina Elétrica',
    stadium: 'Campo do Estádio',
    dungeon: 'Masmorra de D&D',
    concert: 'Palco do Show',
    conservatory: 'Estufa da Bruxa',
    beach: 'Praia Escaldante',
    vault: 'Cofre do Acervo',
    studio: 'Estúdio de Pilates',
    cafe: 'Café Glamour de Veludo',
    chaos_castle: 'O Castelo do Caos',
  },
};

export function themeName(id: CharacterId, language: Language): string {
  return language === 'pt' ? THEMES_PT[id] : CHARACTERS[id].theme;
}

export function projectileName(id: CharacterId, language: Language): string {
  return language === 'pt' ? PROJECTILES_PT[id] : CHARACTERS[id].projectileName;
}

export function arenaName(arena: ArenaId, language: Language): string {
  return ARENAS[language][arena];
}

/**
 * The nine playable friends plus the secret tenth (spec §7, §8, §9). Names, colours, themes and visual
 * descriptions come straight from the spec; the descriptions drive the procedural art.
 */
import type { ArenaId, CharacterId, RegularId } from './types';

export type ProjectileKind =
  'bolt' | 'soccer' | 'd20' | 'note' | 'star' | 'splash' | 'card' | 'ring' | 'mug' | 'chaos';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  /** Signature colour (projectile aura, HUD, overworld flag). */
  color: string;
  /** Theme line in English; Portuguese lives in `i18n/content.ts`. */
  theme: string;
  projectile: ProjectileKind;
  projectileName: string;
  arena: ArenaId;
  /** Visual reference from the spec, used by the procedural fallback art. */
  description: string;
}

export const REGULAR_IDS: readonly RegularId[] = [
  'didigo',
  'bia',
  'marcelo',
  'kavis',
  'drica',
  'mariana',
  'astephanie',
  'maris',
  'flaviane',
];

export const FINAL_BOSS_ID = 'kafladidristemarmaris' as const;

export const CHARACTER_IDS: readonly CharacterId[] = [...REGULAR_IDS, FINAL_BOSS_ID];

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  didigo: {
    id: 'didigo',
    name: 'Didigo',
    color: '#1E3A8A',
    theme: 'Electricity / Cables',
    projectile: 'bolt',
    projectileName: 'Spark Plug Bolt',
    arena: 'power_plant',
    description:
      'Light/white skin, short slightly wavy dark hair, trimmed dark beard/mustache, round dark tortoiseshell glasses, royal-blue polo, dark electric cables with plug tips coiled around forearms.',
  },
  bia: {
    id: 'bia',
    name: 'Bia',
    color: '#2563EB',
    theme: 'Soccer Balls',
    projectile: 'soccer',
    projectileName: 'Soccer Ball',
    arena: 'stadium',
    description:
      '10-year-old girl, shoulder-length black hair with bangs, shorts, royal blue t-shirt with tiny stars on it.',
  },
  marcelo: {
    id: 'marcelo',
    name: 'Marcelo',
    color: '#0D9488',
    theme: 'D&D / Fantasy',
    projectile: 'd20',
    projectileName: 'Tumbling d20',
    arena: 'dungeon',
    description:
      'Light/white skin, medium tousled curls (neater than Kavis, subtle salt-and-pepper), neatly trimmed beard, warm grin, teal d20 tee, charcoal cargo pants, leather belt w/ dice pouch, leather wrist bracers.',
  },
  kavis: {
    id: 'kavis',
    name: 'Kavis',
    color: '#10B981',
    theme: 'Voice & Singing',
    projectile: 'note',
    projectileName: 'Crescendo Note',
    arena: 'concert',
    description:
      'Warm light brown skin, massive wild untamed shoulder-length curly/frizzy mane (high broad forehead, no glasses), full dark beard & mustache, emerald graphic tee, dark forest track pants w/ lime stripes.',
  },
  drica: {
    id: 'drica',
    name: 'Drica',
    color: '#F97316',
    theme: 'Witch',
    projectile: 'star',
    projectileName: 'Bewitched Star',
    arena: 'conservatory',
    description:
      'Warm light/white skin, long straight dark brown hair, always smiling, compact tilted burnt-orange & espresso witch hat (gold buckle), busy floral/paisley orange & brown outfit.',
  },
  mariana: {
    id: 'mariana',
    name: 'Mariana',
    color: '#1E293B',
    theme: 'Sunny Beach & Water',
    projectile: 'splash',
    projectileName: 'Splash Glob',
    arena: 'beach',
    description:
      'Light/white skin, long layered dark straight-wavy hair w/ side-swept bangs, silver oval studs, permanent annoyed scowl—never smiles!, all-black goth beach gear & black parasol.',
  },
  astephanie: {
    id: 'astephanie',
    name: 'AStephanie',
    color: '#9333EA',
    theme: 'Cards & Collectibles',
    projectile: 'card',
    projectileName: 'Holo Card',
    arena: 'vault',
    description:
      'Light warm skin, short voluminous asymmetrical curls (dark brown w/ blonde & purple streaks), no glasses, gold double hoop nose ring & earrings, wearing a cozy purple Snuggie.',
  },
  maris: {
    id: 'maris',
    name: 'Maris',
    color: '#EF4444',
    theme: 'Pilates',
    projectile: 'ring',
    projectileName: 'Pilates Ring',
    arena: 'studio',
    description:
      'Light/white skin, shoulder-length voluminous bouncy curly ringlets, round dark tortoiseshell glasses, shy bashful smile & blush, bright red athletic tank, charcoal leggings, red wrist wraps.',
  },
  flaviane: {
    id: 'flaviane',
    name: 'Flaviane',
    color: '#EAB308',
    theme: 'Sexy / Glam + Mug',
    projectile: 'mug',
    projectileName: 'Steaming Mug',
    arena: 'cafe',
    description:
      'Light brown skin, long straight dark brown-black hair, cheerful confident smile, glamorous yellow outfit, always holding her white ceramic coffee mug (navy rim).',
  },
  kafladidristemarmaris: {
    id: 'kafladidristemarmaris',
    name: 'Kafladidristemarmaris',
    color: '#EC4899',
    theme: 'Chaos (all 9)',
    projectile: 'chaos',
    projectileName: 'Chaos Shot',
    arena: 'chaos_castle',
    description:
      "Bizarre 8-in-1 secret fusion—warm light-medium skin, massive wild curly mane w/ bright blonde front streaks, full dark beard, round dark glasses, witch hat, Mariana's furrowed brows + Drica's giant beaming grin, cropped blue jacket over layered green/teal/yellow/red shirts, orange paisley sash, dice pouch, split pants, mismatched shoes, mixed wraps/gloves/bracer/cables, gripping Flaviane's white coffee mug.",
  },
};

export function isRegularId(id: string): id is RegularId {
  return (REGULAR_IDS as readonly string[]).includes(id);
}

/** Case-insensitive alphabetical order by display name. */
export function byName(a: CharacterId, b: CharacterId): number {
  return CHARACTERS[a].name.localeCompare(CHARACTERS[b].name, undefined, { sensitivity: 'base' });
}

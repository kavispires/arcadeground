import type { RacerId, RacerSpec, Stats } from './types';

/**
 * The 10 racers: 9 playable friends (one signature course each) plus the secret boss. Stats are on a
 * 1..5 scale; descriptions are the owner's visual reference, used by the procedural mocks and as the
 * prompt helper for drop-in sprite sheets.
 */
export const RACERS: Record<RacerId, RacerSpec> = {
  bia: {
    id: 'bia',
    name: 'Bia',
    homeTrack: 'bias_pitch',
    cup: 'cup_1',
    stats: { speed: 3, accel: 4, handling: 4, weight: 1 },
    kartTheme: 'Soccer-panel mini kart with a cleat spoiler',
    primaryColor: '#f8fafc',
    secondaryColor: '#1d4ed8',
    trailColor: '#a3e635',
    description:
      '10-year-old girl with shoulder-length black hair and bangs. Wears shorts and a royal blue t-shirt with tiny stars on it.',
  },
  drica: {
    id: 'drica',
    name: 'Drica',
    homeTrack: 'marigold_hollow',
    cup: 'cup_1',
    stats: { speed: 3, accel: 3, handling: 4, weight: 2 },
    kartTheme: 'Copper-orange lantern kart',
    primaryColor: '#c2410c',
    secondaryColor: '#5b3a29',
    trailColor: '#f59e0b',
    description:
      'Warm light skin, long straight dark brown hair, always smiling brightly. Compact, tilted pointed burnt-orange and espresso-brown witch hat (patterned band, gold buckle). Busy floral/paisley orange and brown outfit, sash belt, orange-brown ankle boots.',
  },
  flaviane: {
    id: 'flaviane',
    name: 'Flaviane',
    homeTrack: 'espresso_boulevard',
    cup: 'cup_1',
    stats: { speed: 4, accel: 3, handling: 3, weight: 2 },
    kartTheme: 'Retro yellow and denim cafe racer',
    primaryColor: '#facc15',
    secondaryColor: '#1e3a8a',
    trailColor: '#fde047',
    description:
      'Light brown skin, long straight dark brown-black hair, cheerful confident smile. Casually holds a white ceramic coffee mug (dark navy rim) even while driving. Yellow sleeveless crop tank, dark denim shorts with a yellow belt, yellow ankle boots.',
  },
  didigo: {
    id: 'didigo',
    name: 'Didigo',
    homeTrack: 'circuit_plaza',
    cup: 'cup_2',
    stats: { speed: 3, accel: 4, handling: 3, weight: 3 },
    kartTheme: 'Royal-blue tech kart with a cable bumper',
    primaryColor: '#2563eb',
    secondaryColor: '#0f172a',
    trailColor: '#22d3ee',
    description:
      'Light skin, short slightly wavy dark hair, short trimmed dark beard and mustache, round dark tortoiseshell glasses. Bright royal-blue polo, dark pants. Dark electric cables with small plug tips coiled around his forearms.',
  },
  kavis: {
    id: 'kavis',
    name: 'Kavis',
    homeTrack: 'thunderboard_speedway',
    cup: 'cup_2',
    stats: { speed: 4, accel: 3, handling: 3, weight: 3 },
    kartTheme: 'Emerald and lime turbo kart with bolt pipes',
    primaryColor: '#059669',
    secondaryColor: '#84cc16',
    trailColor: '#a3e635',
    description:
      'Warm light brown skin, massive wild untamed shoulder-length curly mane, no glasses. Full dark beard and thick mustache. Emerald-green retro graphic tee, dark forest-green track pants with lime side stripes, green-and-white sneakers.',
  },
  marcelo: {
    id: 'marcelo',
    name: 'Marcelo',
    homeTrack: 'critical_roll_keep',
    cup: 'cup_2',
    stats: { speed: 4, accel: 2, handling: 2, weight: 5 },
    kartTheme: 'Teal and leather chariot kart with a d20 hood',
    primaryColor: '#0d9488',
    secondaryColor: '#92400e',
    trailColor: '#eab308',
    description:
      'Light skin, medium-length voluminous tousled curls (subtle salt-and-pepper), full trimmed dark beard, warm grin. Teal tee with a cream-and-gold d20 chest graphic, charcoal cargo pants, leather belt with a dice pouch, leather wrist bracers.',
  },
  maris: {
    id: 'maris',
    name: 'Maris',
    homeTrack: 'frost_ring_arena',
    cup: 'cup_3',
    stats: { speed: 2, accel: 5, handling: 5, weight: 1 },
    kartTheme: 'Agile red and charcoal sled-kart',
    primaryColor: '#dc2626',
    secondaryColor: '#374151',
    trailColor: '#bae6fd',
    description:
      'Light skin, shoulder-length bouncy curly ringlets (dark brown), round dark tortoiseshell glasses, shy soft smile and subtle blush. Bright red sleeveless athletic tank, charcoal leggings with thin red stripes, red boxing wrist wraps.',
  },
  astephanie: {
    id: 'astephanie',
    name: 'AStephanie',
    homeTrack: 'amethyst_rift',
    cup: 'cup_3',
    stats: { speed: 4, accel: 3, handling: 4, weight: 2 },
    kartTheme: 'Low-slung violet and blue roadster',
    primaryColor: '#7c3aed',
    secondaryColor: '#1d4ed8',
    trailColor: '#a855f7',
    description:
      'Light warm skin, short voluminous asymmetrical curls (cropped one side, swept over the other; dark brown with blonde and vibrant purple streaks), no glasses. Gold hoop nose ring and earrings. Open cropped royal-blue jacket over a violet crop tank, navy cargo pants.',
  },
  mariana: {
    id: 'mariana',
    name: 'Mariana',
    homeTrack: 'cinder_grudge_circuit',
    cup: 'cup_3',
    stats: { speed: 5, accel: 2, handling: 2, weight: 4 },
    kartTheme: 'Matte-black spiked muscle kart',
    primaryColor: '#1c1917',
    secondaryColor: '#57534e',
    trailColor: '#f97316',
    description:
      'Light skin, long layered dark black-brown hair with side-swept bangs, small silver stud earrings. Never smiles: permanent annoyed scowl, furrowed brows, grumpy frown in every frame. Matte-black sleeveless mock-neck top, fingerless gloves, combat boots.',
  },
  kafladidristemarmaris: {
    id: 'kafladidristemarmaris',
    name: 'Kafladidristemarmaris',
    homeTrack: 'fliperama_prism',
    cup: 'rainbow',
    isSecretBoss: true,
    stats: { speed: 4, accel: 3, handling: 3, weight: 3 },
    bossStats: { speed: 5, accel: 3, handling: 3, weight: 4 },
    kartTheme: 'Mismatched 8-in-1 rainbow Franken-Kart',
    primaryColor: '#ec4899',
    secondaryColor: '#22c55e',
    trailColor: '#f472b6',
    description:
      "Massive wild curly mane (dark with bright blonde front streaks), full dark beard, round dark glasses, witch hat, Mariana's furrowed brows with Drica's giant beaming grin. Cropped blue jacket over layered green/teal/yellow/red shirts, orange paisley sash, dice pouch, mismatched shoes, gripping Flaviane's white coffee mug.",
  },
};

export const RACER_IDS = Object.keys(RACERS) as RacerId[];
/** The 9 friends you can pick on first launch (the boss is secret). */
export const PLAYABLE_IDS: readonly RacerId[] = RACER_IDS.filter((id) => !RACERS[id].isSecretBoss);
export const BOSS_ID: RacerId = 'kafladidristemarmaris';
/** The boss is a fusion of every friend except Bia (shown converging before the Rainbow Showdown). */
export const FUSION_MEMBERS: readonly RacerId[] = PLAYABLE_IDS.filter((id) => id !== 'bia');

export const EQUAL_STATS: Stats = { speed: 3, accel: 3, handling: 3, weight: 3 };

export function racerStats(id: RacerId, { boss = false, equal = false } = {}): Stats {
  if (equal) return EQUAL_STATS;
  const spec = RACERS[id];
  return boss && spec.bossStats ? spec.bossStats : spec.stats;
}

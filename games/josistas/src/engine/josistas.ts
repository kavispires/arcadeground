import type { JosistaId, JosistaSpec } from './types';

/**
 * The Escravos Josistas: nine playable members of the National Team plus the secret boss. English
 * text lives here; Portuguese sits in `i18n/content.ts`. Names are proper names and never translate.
 */
export const JOSISTAS: Record<JosistaId, JosistaSpec> = {
  bia: {
    id: 'bia',
    name: 'Bia',
    jerseyNumber: 1,
    role: 'Tempo',
    color: '#2563EB',
    perkName: "Referee's Whistle",
    perkDescription:
      'Softens extreme tempo shifts (-10% on fast peaks, +10% on slow dips) with a clearer whistle count-in.',
    captainBoostDescription: 'Softens extremes by 15%.',
    description:
      '10-year-old girl, shoulder-length black hair with bangs, shorts, royal blue t-shirt with tiny stars on it.',
  },
  drica: {
    id: 'drica',
    name: 'Drica',
    jerseyNumber: 2,
    role: 'Readability',
    color: '#F97316',
    perkName: 'Lantern Guide',
    perkDescription:
      'Keeps a faint beat ring and ghost arrow visible during Boca Fechada and blackouts; lights the incoming colour ball and keeps collecting open 1 beat after it leaves your hands.',
    captainBoostDescription: 'Also highlights Deixa ficar rests in gold; collecting stays open 2 beats.',
    description:
      'Warm light skin, long straight dark brown hair, always smiling. Tilted burnt-orange and espresso witch hat with a gold buckle, busy floral/paisley orange and brown V-neck blouse.',
  },
  flaviane: {
    id: 'flaviane',
    name: 'Flaviane',
    jerseyNumber: 3,
    role: 'Timing',
    color: '#EAB308',
    perkName: 'Steady Caffeine',
    perkDescription: 'Widens the Perfect window by +15 ms.',
    captainBoostDescription: '+22 ms.',
    description:
      'Light brown skin, long straight dark brown-black hair, cheerful smile. Yellow sleeveless crop tank, casually keeps her white ceramic coffee mug (navy rim) on the table beside her.',
  },
  didigo: {
    id: 'didigo',
    name: 'Didigo',
    jerseyNumber: 4,
    role: 'Safety',
    color: '#1D4ED8',
    perkName: 'Surge Protector',
    perkDescription:
      'Keeps 50% of your combo after a miss; blocks 1 accidental tap on Deixa ficar or 1 collect fumble.',
    captainBoostDescription: '2 accidental-tap blocks (shared with collect fumbles).',
    description:
      'Light skin, short slightly wavy dark hair, trimmed dark beard and mustache, round dark tortoiseshell glasses. Bright royal-blue polo shirt, dark electric cables coiled on forearms.',
  },
  kavis: {
    id: 'kavis',
    name: 'Kavis',
    jerseyNumber: 5,
    role: 'Score / Hype',
    color: '#10B981',
    perkName: 'Overdrive Streak',
    perkDescription: 'Every 10-beat streak adds +15% score multiplier (up to +60%) with lightning arcs.',
    captainBoostDescription: 'Up to +90%.',
    description:
      'Warm light brown skin, massive wild untamed shoulder-length curly/frizzy mane (high broad forehead, no glasses), full dark beard and thick mustache. Emerald-green retro graphic tee.',
  },
  marcelo: {
    id: 'marcelo',
    name: 'Marcelo',
    jerseyNumber: 6,
    role: 'Safety / Luck',
    color: '#0D9488',
    perkName: 'Critical Save',
    perkDescription: 'Rolls a visible d20 on any Miss: 15–20 (30%) saves it as Good; a 20 adds a hype burst.',
    captainBoostDescription: 'Saves on 12–20 (45%).',
    description:
      'Light skin, medium tousled curls (shorter and neater than Kavis, subtle salt-and-pepper), neatly trimmed dark beard, warm grin. Teal d20 tee, brown leather wrist bracers.',
  },
  maris: {
    id: 'maris',
    name: 'Maris',
    jerseyNumber: 7,
    role: 'Safety',
    color: '#EF4444',
    perkName: 'Frost Cushion',
    perkDescription: 'Converts your first Miss per match into a Good (freezes the ball mid-bonk).',
    captainBoostDescription: '2 saves per match.',
    description:
      'Light skin, shoulder-length voluminous bouncy curly ringlets, round dark tortoiseshell glasses, shy bashful smile and blush. Bright red sleeveless athletic tank, red cloth boxing wrist wraps.',
  },
  astephanie: {
    id: 'astephanie',
    name: 'AStephanie',
    jerseyNumber: 8,
    role: 'Chaos',
    color: '#A855F7',
    perkName: 'Void Compass',
    perkDescription: 'Adds +2 beats of neon warning before every Reverse flip.',
    captainBoostDescription: '+3 beats and a subtle screen-edge tint.',
    description:
      'Light warm skin, short voluminous asymmetrical curls (dark brown with blonde and vibrant purple streaks), no glasses, small gold double hoop nose ring and earrings. Open cropped royal-blue utility jacket over a violet crop tank, dark fingerless wraps.',
  },
  mariana: {
    id: 'mariana',
    name: 'Mariana',
    jerseyNumber: 9,
    role: 'Score / Hype',
    color: '#334155',
    perkName: 'Aggressive Slam',
    perkDescription: 'Perfect hits on Bota! and Zá! award 2× points with a fiery ring.',
    captainBoostDescription: '2.5× points.',
    description:
      'Light skin, long layered dark straight-wavy hair with side-swept bangs, small silver oval studs. Permanent annoyed scowl: never smiles, even when cheering! Matte-black sleeveless mock-neck top, fingerless gloves.',
  },
  kafladidristemarmaris: {
    id: 'kafladidristemarmaris',
    name: 'Kafladidristemarmaris',
    jerseyNumber: 10,
    role: 'Boss / Secret',
    color: '#EC4899',
    isSecretBoss: true,
    perkName: 'Wildcard',
    perkDescription: "Copies a random teammate's perk every verse!",
    captainBoostDescription: 'Copies with the Captain Boost.',
    description:
      "Warm light-medium skin, massive wild curly mane with bright blonde front streaks, full beard, round glasses, witch hat, Mariana's furrowed brows and Drica's giant beaming grin. Cropped blue jacket over layered green/teal/yellow/red shirts, mixed wraps/gloves/bracer/cables, gripping Flaviane's coffee mug.",
  },
};

/** The nine playable Josistas in roster order (the boss joins as a secret 10th after the Grand Final). */
export const PLAYABLE_IDS: readonly JosistaId[] = [
  'bia',
  'drica',
  'flaviane',
  'didigo',
  'kavis',
  'marcelo',
  'maris',
  'astephanie',
  'mariana',
];

export const BOSS_ID: JosistaId = 'kafladidristemarmaris';
/** The eight friends who fuse into the boss (his name is built from theirs: Ka·fla·di·dri·ste·mar·ma·ris). */
export const FUSION_MEMBERS: readonly JosistaId[] = PLAYABLE_IDS.filter((id) => id !== 'bia');
export const ALL_JOSISTA_IDS: readonly JosistaId[] = [...PLAYABLE_IDS, BOSS_ID];

/** The LNEJ Rookie Stand-in: a numbered #00 training mannequin with a neutral ball and no perk. */
export const ROOKIE = { name: 'Rookie', jerseyNumber: 0, color: '#CBD5E1' } as const;

export function isJosistaId(value: unknown): value is JosistaId {
  return typeof value === 'string' && (ALL_JOSISTA_IDS as readonly string[]).includes(value);
}

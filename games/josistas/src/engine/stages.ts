import type { BossFoul, JosistaId, MoveId, MoveLevel, RemixStyle, VariantId, VerseModifier } from './types';

/** How a verse reaches its tempo: an instant step in the turnaround, or a smooth ramp before it. */
export type TempoChange = 'step' | 'ramp';

export interface VersePlan {
  bpm: number;
  change: TempoChange;
  modifier: VerseModifier;
  /** Overrides the stage's remix (the Grand Final medley). */
  style?: RemixStyle;
  transpose?: number;
  minor?: boolean;
  bossFoul?: BossFoul;
  /** Cosmetic: the stadium lights dim (Drica's lantern verse). */
  dim?: boolean;
  /**
   * Marcelo's Tavern: a visible d20 picks this verse's move. The 'opener' roll (during the count-in)
   * picks a move introduced so far; the 'chorus' roll picks a move or a variant and the tempo twist
   * (Slow, Fast or Reverse).
   */
  d20?: 'opener' | 'chorus';
  /** Signature moves laid into the verse ('intro' = a few occurrences, 'full' = more; default intro). */
  moves?: MoveId[];
  level?: MoveLevel;
  variants?: VariantId[];
}

export interface StageDef {
  id: number;
  name: string;
  /** Who joins the National Team when the stage is cleared (the boss on stage 10). */
  host: JosistaId;
  style: RemixStyle;
  keyLabel: string;
  /** Semitones above C. */
  transpose: number;
  minor: boolean;
  /** Swing feel for the backing groove (0 = straight). */
  swing: number;
  tempoLabel: string;
  twist: string;
  verses: VersePlan[];
  /** AStephanie's Semifinal: the table's direction flips after every zá!. */
  flipAfterZa?: boolean;
  /** Bia's Qualifier: the crowd cheers on every zá!. */
  cheerOnZa?: boolean;
  boss?: boolean;
  /** The Tutorial (stage 0): coach cards pause the song before each new part (see `tutorial.ts`). */
  tutorial?: boolean;
}

const v = (bpm: number, change: TempoChange = 'step', extra: Partial<VersePlan> = {}): VersePlan => ({
  bpm,
  change,
  modifier: 'normal',
  ...extra,
});

/** Marcelo's Tavern chorus rolls: 1–7 Slow (85), 8–14 Fast (135), 15–20 Reverse at the home 115. */
export const TAVERN_BPM = { home: 115, slow: 85, fast: 135 } as const;
export function tavernOutcome(roll: number): 'slow' | 'fast' | 'reverse' {
  return roll <= 7 ? 'slow' : roll <= 14 ? 'fast' : 'reverse';
}

/** The 10-stage National League of Escravos de Jó season. */
export const STAGES: readonly StageDef[] = [
  {
    id: 1,
    name: 'Bakery Corner Kickoff',
    host: 'bia',
    style: 'samba',
    keyLabel: 'C',
    transpose: 0,
    minor: false,
    swing: 0,
    tempoLabel: '92 → 112',
    twist: 'Clean intro; the crowd cheers on zá!',
    verses: [v(92), v(112, 'ramp')],
    cheerOnZa: true,
  },
  {
    id: 2,
    name: 'Festa Junina by Lanternlight',
    host: 'drica',
    style: 'folk_waltz',
    keyLabel: 'G',
    transpose: -5,
    minor: false,
    swing: 0,
    tempoLabel: '105 → 84 (slow)',
    twist: 'First ritardando slow-down and a soft lantern dim',
    verses: [v(105), v(84, 'ramp', { dim: true, variants: ['tira_bota_twice'] })],
  },
  {
    id: 3,
    name: 'Beach Kiosk Open',
    host: 'flaviane',
    style: 'bossa',
    keyLabel: 'F',
    transpose: 5,
    minor: false,
    swing: 0.6,
    tempoLabel: '98 → 78 (slow sip)',
    twist: 'Light swing feel and a Boca Fechada verse',
    verses: [
      v(98, 'step', { moves: ['sip'] }),
      v(78, 'ramp', { moves: ['sip'], level: 'full', variants: ['boca_fechada'] }),
    ],
  },
  {
    id: 4,
    name: 'LAN House Invitational',
    host: 'didigo',
    style: 'chip_pop',
    keyLabel: 'D',
    transpose: 2,
    minor: false,
    swing: 0,
    tempoLabel: '118 → 90 (drop)',
    twist: 'Crisp sudden step-drops ("buffer lag") and spikes',
    verses: [
      v(118, 'step', { moves: ['glitch'] }),
      v(90, 'step', { moves: ['glitch'], level: 'full', variants: ['double_zigue'] }),
    ],
  },
  {
    id: 5,
    name: 'Overpass Baile Funk',
    host: 'kavis',
    style: 'electro_funk',
    keyLabel: 'C',
    transpose: 0,
    minor: false,
    swing: 0,
    tempoLabel: '120 → 142',
    twist: 'A smooth climb from groove to sprint',
    verses: [
      v(120, 'step', { moves: ['across'] }),
      v(142, 'ramp', { moves: ['across'], level: 'full', variants: ['double_time'] }),
    ],
  },
  {
    id: 6,
    name: 'Tavern Dice Night',
    host: 'marcelo',
    style: 'harpsichord',
    keyLabel: 'Dm',
    transpose: 2,
    minor: true,
    swing: 0,
    tempoLabel: '115 (d20: 85 / 135)',
    twist: 'd20 rolls pick the moves; the second also picks Slow, Fast or Reverse',
    verses: [v(TAVERN_BPM.home, 'step', { d20: 'opener' }), v(TAVERN_BPM.home, 'step', { d20: 'chorus' })],
  },
  {
    id: 7,
    name: 'Mountain Winter Classic',
    host: 'maris',
    style: 'music_box',
    keyLabel: 'Eb',
    transpose: 3,
    minor: false,
    swing: 0,
    tempoLabel: '112 → 72 (deep freeze)',
    twist: 'An ultra-slow tension verse testing restraint',
    verses: [
      v(112, 'step', { moves: ['freeze'] }),
      v(72, 'ramp', { moves: ['freeze'], level: 'full', variants: ['trap'] }),
    ],
  },
  {
    id: 8,
    name: 'Neon Wrong-Way Semifinal',
    host: 'astephanie',
    style: 'synthwave',
    keyLabel: 'Am',
    transpose: -3,
    minor: true,
    swing: 0,
    tempoLabel: '124 → 134',
    twist: 'Reverse: the direction flips after every zá!',
    verses: [v(124), v(134, 'ramp', { variants: ['double_zigue'] })],
    flipAfterZa: true,
  },
  {
    id: 9,
    name: 'Handbrake Playoff',
    host: 'mariana',
    style: 'rock',
    keyLabel: 'Em',
    transpose: 4,
    minor: true,
    swing: 0,
    tempoLabel: '148 → 92 (brake check)',
    twist: 'Blistering speed with sudden brake-check drops',
    verses: [
      v(148, 'step', { moves: ['slam'] }),
      v(92, 'step', { moves: ['slam'], level: 'full', variants: ['double_time'] }),
    ],
  },
  {
    id: 10,
    name: 'LNEJ Grand Final',
    host: 'kafladidristemarmaris',
    style: 'medley',
    keyLabel: '♪',
    transpose: 0,
    minor: false,
    swing: 0,
    tempoLabel: '110 → 146',
    twist: 'Boss Match vs. a mystery rival',
    boss: true,
    verses: [
      v(110, 'step', {
        style: 'samba',
        transpose: 0,
        moves: ['sip', 'across', 'slam', 'glitch'],
        variants: ['double_time', 'double_zigue', 'boca_fechada'],
      }),
      v(146, 'ramp', {
        moves: ['freeze', 'across', 'glitch'],
        level: 'full',
        variants: ['tira_bota_twice', 'trap'],
        style: 'rock',
        transpose: 4,
        minor: true,
        bossFoul: 'reverse_horn',
        modifier: 'reverse',
      }),
    ],
  },
];

export const STAGE_COUNT = STAGES.length;
export const BOSS_STAGE = STAGE_COUNT;

export function stageDef(id: number): StageDef {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) throw new Error(`Unknown stage ${id}`);
  return stage;
}

/** The stage hosted by a Josista (their Home Exhibition), if any. */
export function homeStage(id: JosistaId): StageDef | undefined {
  return STAGES.find((stage) => stage.host === id);
}

/** Every move and variant a stage plays (the League map shows them once the stage is reachable). */
export function stageFeatures(stage: StageDef): { moves: MoveId[]; variants: VariantId[]; d20: boolean } {
  const moves = new Set<MoveId>();
  const variants = new Set<VariantId>();
  for (const verse of stage.verses) {
    for (const move of verse.moves ?? []) moves.add(move);
    for (const variant of verse.variants ?? []) variants.add(variant);
  }
  return { moves: [...moves], variants: [...variants], d20: stage.verses.some((verse) => verse.d20) };
}

/** Endless Circle draws its remix from the nine host styles. */
export const ENDLESS_STYLES: readonly RemixStyle[] = STAGES.filter((s) => !s.boss).map((s) => s.style);

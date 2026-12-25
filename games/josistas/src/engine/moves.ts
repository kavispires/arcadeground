import { lyricAt, VERSE_ACTIONS, type VerseAction } from './melody';
import type { D20Pick, FaceButton, MoveId, MoveLevel, VariantId } from './types';

/**
 * Per-stage signature moves and verse variants. English names and help live here (Portuguese in
 * `i18n/content.ts`); `verseActions` turns a verse plan into its beat chart by transforming the basic
 * `VERSE_ACTIONS`. Every move lands on a melody syllable, and every Josista does it together.
 */
export interface MoveSpec {
  name: string;
  help: string;
  /** The face button the move is played on (Glitch is visual only; Freeze rides the pass direction). */
  button: FaceButton | null;
}

/**
 * Each face-button move: Y = Across, X = Sip, B = Slam. Freeze is played on the pass direction, and A is
 * reserved for collecting colour balls (never part of the music).
 */
export const MOVE_BUTTONS = {
  sip: 'X',
  across: 'Y',
  slam: 'B',
} as const satisfies Record<Exclude<MoveId, 'glitch' | 'freeze'>, FaceButton>;

/** A: collect the colour ball in your hands (League stages). */
export const COLLECT_BUTTON = 'A' satisfies FaceButton;

export const MOVES: Record<MoveId, MoveSpec> = {
  sip: {
    name: 'Sip',
    help: 'Press the move\'s button at the start of a long note ("Jó", "gá") and keep holding it while the ball is raised for a sip; let go exactly on the note\'s end. Letting go early or late is a miss.',
    button: MOVE_BUTTONS.sip,
  },
  glitch: {
    name: 'Glitch',
    help: 'The cues stutter and flicker for whole phrases. Trust the song: the timing never changes.',
    button: null,
  },
  across: {
    name: 'Across',
    help: "When the move's button is cued, press it instead of passing: every ball flies straight across the table, two seats over.",
    button: MOVE_BUTTONS.across,
  },
  freeze: {
    name: 'Freeze',
    help: 'Pass on the ❄ beat and the ball freezes mid-air; pass again on the next quick syllable to land it. Like any pass, Reverse flips it.',
    button: null,
  },
  slam: {
    name: 'Slam',
    help: 'The move\'s button on "bo" and again on "ta!": a double slam, the second one heavier (it counts as the emphasis).',
    button: MOVE_BUTTONS.slam,
  },
};

export const VARIANTS: Record<VariantId, { name: string; help: string }> = {
  tira_bota_twice: {
    name: 'Tira-bota twice',
    help: 'Up, Down, Up, Down on "Ti-ra, bo-ta!".',
  },
  boca_fechada: {
    name: 'Boca Fechada',
    help: 'The song is only hummed and the cues fade: keep the beat by ear.',
  },
  double_zigue: {
    name: 'Double zigue',
    help: 'The "zi-gue zi-gue" feints come twice as fast, on every syllable.',
  },
  double_time: {
    name: 'Double time',
    help: 'Pass on every syllable of "jo-ga-vam ca-xan".',
  },
  trap: {
    name: 'Trap',
    help: 'On "dei-xa o Zé Pe-rei-ra fi-car" a teammate fakes a pass at you. Stay still!',
  },
};

export const MOVE_IDS: readonly MoveId[] = ['sip', 'glitch', 'across', 'freeze', 'slam'];
export const VARIANT_IDS: readonly VariantId[] = [
  'tira_bota_twice',
  'boca_fechada',
  'double_zigue',
  'double_time',
  'trap',
];

export function isMoveId(value: D20Pick): value is MoveId {
  return (MOVE_IDS as readonly string[]).includes(value);
}

/** Tavern d20: the opening roll picks a move introduced so far; the chorus roll a move or a variant. */
export const D20_OPENER_PICKS: readonly MoveId[] = ['sip', 'glitch', 'across'];
/** Boca Fechada sits last so rolls 15-20 (the Reverse twist) never land on it: 20 % 7 never reaches 6. */
export const D20_CHORUS_PICKS: readonly D20Pick[] = [
  'sip',
  'glitch',
  'across',
  'tira_bota_twice',
  'double_zigue',
  'double_time',
  'boca_fechada',
];

export function d20Pick<T extends D20Pick>(roll: number, table: readonly T[]): T {
  return table[(roll - 1) % table.length];
}

/** Where each move lands in a verse, by level ('intro' = a few occurrences, 'full' = more). */
const SIP_SPANS: Record<MoveLevel, [number, number][]> = {
  intro: [
    [2, 3.5],
    [10, 11.5],
  ],
  full: [
    [2, 3.5],
    [10, 11.5],
    [14, 15.5],
  ],
};
const FREEZE_SPANS: Record<MoveLevel, [number, number][]> = {
  intro: [
    [4, 5.5],
    [12, 13.5],
  ],
  full: [
    [4, 5.5],
    [12, 13.5],
    [26, 27.5],
    [34, 35.5],
  ],
};
const ACROSS_BEATS: Record<MoveLevel, number[]> = { intro: [6, 28], full: [0, 6, 8, 28, 36] };
const GLITCH_SPANS: Record<MoveLevel, [number, number][]> = {
  intro: [
    [0, 6],
    [26, 32],
  ],
  full: [
    [0, 14],
    [26, 40],
  ],
};
const ZIGUE_STARTS = [26, 34];
const DOUBLE_TIME_BEATS = [3.5, 4.5, 5.5, 11.5, 12.5, 13.5];
const TRAP_BEATS = [21, 23];

const byBeat = (a: VerseAction, b: VerseAction) => a.beat - b.beat;
const at = (actions: VerseAction[], beat: number) => actions.find((a) => a.beat === beat);

/** A move can only take over beats that are still plain passes (so moves and variants never collide). */
function onlyPasses(actions: VerseAction[], from: number, to: number): boolean {
  const inside = actions.filter((a) => a.beat >= from && a.beat <= to);
  return inside.length > 0 && inside.every((a) => a.action === 'pass' && !a.move && !a.emphasis);
}

function replace(actions: VerseAction[], from: number, to: number, added: VerseAction[]): VerseAction[] {
  return [...actions.filter((a) => a.beat < from || a.beat > to), ...added].sort(byBeat);
}

function applyVariant(actions: VerseAction[], variant: VariantId): VerseAction[] {
  switch (variant) {
    case 'tira_bota_twice':
      if (at(actions, 16)?.action !== 'lift' || at(actions, 18)?.action !== 'drop') return actions;
      return replace(actions, 16, 19, [
        { beat: 16, action: 'lift', lyric: 'Ti' },
        { beat: 17, action: 'drop', lyric: 'ra,' },
        { beat: 18, action: 'lift', lyric: 'bo' },
        { beat: 19, action: 'drop', lyric: 'ta!', emphasis: true },
      ]);
    case 'double_zigue':
      return ZIGUE_STARTS.reduce((list, start) => {
        if (at(list, start + 4)?.action !== 'feint_fwd') return list;
        return replace(list, start + 4, start + 5.5, [
          { beat: start + 4, action: 'feint_fwd', lyric: 'zi' },
          { beat: start + 4.5, action: 'feint_back', lyric: 'gue' },
          { beat: start + 5, action: 'feint_fwd', lyric: 'zi' },
          { beat: start + 5.5, action: 'feint_back', lyric: 'gue' },
        ]);
      }, actions);
    case 'double_time': {
      const list = [...actions];
      for (const beat of DOUBLE_TIME_BEATS) {
        const before = at(list, beat - 0.5);
        const after = at(list, beat + 0.5);
        if (at(list, beat) || before?.action !== 'pass' || after?.action !== 'pass') continue;
        list.push({ beat, action: 'pass', lyric: lyricAt(beat) });
      }
      return list.sort(byBeat);
    }
    case 'trap':
      return actions.map((a) =>
        TRAP_BEATS.includes(a.beat) && a.action === 'hold' ? { ...a, trap: true } : a,
      );
    case 'boca_fechada':
      // A verse modifier (the song is hummed); the chart itself is unchanged.
      return actions;
  }
}

function applyMove(actions: VerseAction[], move: MoveId, level: MoveLevel): VerseAction[] {
  switch (move) {
    case 'slam': {
      if (at(actions, 18)?.action !== 'drop' || at(actions, 19)) return actions;
      return replace(actions, 18, 18, [
        { beat: 18, action: 'slam', lyric: 'bo', move },
        { beat: 19, action: 'slam', lyric: 'ta!', emphasis: true, move },
      ]);
    }
    case 'sip':
    case 'freeze': {
      const spans = move === 'sip' ? SIP_SPANS[level] : FREEZE_SPANS[level];
      return spans.reduce((list, [from, to]) => {
        if (!onlyPasses(list, from, to)) return list;
        return replace(list, from, to, [
          { beat: from, action: move, lyric: lyricAt(from), move },
          { beat: to, action: move === 'sip' ? 'sip_release' : 'thaw', lyric: lyricAt(to), move },
        ]);
      }, actions);
    }
    case 'across':
      return actions.map((a) =>
        ACROSS_BEATS[level].includes(a.beat) && onlyPasses([a], a.beat, a.beat)
          ? { ...a, action: 'across', move }
          : a,
      );
    case 'glitch':
      return actions.map((a) =>
        GLITCH_SPANS[level].some(([from, to]) => a.beat >= from && a.beat <= to) ? { ...a, glitch: true } : a,
      );
  }
}

/** Moves go in after the variants and in this order; Glitch last so it also scrambles the new moves. */
const MOVE_ORDER: readonly MoveId[] = ['slam', 'sip', 'freeze', 'across', 'glitch'];

/** The verse's beat chart: the basic song with its variants, then its signature moves laid in. */
export function verseActions(
  moves: readonly MoveId[],
  level: MoveLevel,
  variants: readonly VariantId[],
): VerseAction[] {
  let actions = [...VERSE_ACTIONS];
  for (const variant of variants) actions = applyVariant(actions, variant);
  for (const move of MOVE_ORDER) if (moves.includes(move)) actions = applyMove(actions, move, level);
  return actions;
}

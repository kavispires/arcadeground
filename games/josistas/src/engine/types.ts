/** Strict data model for the Escravos de Jó National League rhythm engine (no DOM, audio or React). */

export type GameMode = 'league' | 'endless';

export type JosistaId =
  | 'bia'
  | 'drica'
  | 'flaviane'
  | 'didigo'
  | 'kavis'
  | 'marcelo'
  | 'maris'
  | 'astephanie'
  | 'mariana'
  | 'kafladidristemarmaris';

export type SeatOccupant = JosistaId | 'rookie';
/** 0 = South (the player's Captain), 1 = East, 2 = North, 3 = West. */
export type SeatIndex = 0 | 1 | 2 | 3;

export type BeatAction =
  | 'pass'
  | 'lift'
  | 'drop'
  | 'hold'
  | 'feint_fwd'
  | 'feint_back'
  /** Press X at the start of a long note and keep holding it... */
  | 'sip'
  /** ...then let go of X on the note's end beat (judged on key-up / pad release / finger lift). */
  | 'sip_release'
  /** Y on a passing beat: every ball flies straight across the table (2 seats). */
  | 'across'
  /** Pass on the ❄ beat: the ball freezes mid-arc... */
  | 'freeze'
  /** ...pass again on a later off-beat syllable to land it. */
  | 'thaw'
  /** B on "bo" and B again on "ta!" (the second one is the emphasis). */
  | 'slam';

/** Per-stage signature moves (see `moves.ts`). Glitch is visual only: the cue arrows stutter. */
export type MoveId = 'sip' | 'glitch' | 'across' | 'freeze' | 'slam';
/** Verse variants: rearrangements of the basic chart that reuse the existing actions. */
export type VariantId = 'tira_bota_twice' | 'boca_fechada' | 'double_zigue' | 'double_time' | 'trap';
/** What the Tavern's d20 can pick for the next round. */
export type D20Pick = MoveId | VariantId;
/** 1 = counter-clockwise (Right: South → East → North → West), -1 = clockwise (Left). */
export type PassDirection = 1 | -1;
export type InputDir = 'left' | 'right' | 'up' | 'down';
/**
 * Face buttons (Xbox layout): X / B / Y play signature moves (Reverse never flips them); A only collects
 * colour balls and is never part of the music.
 */
export type FaceButton = 'A' | 'B' | 'X' | 'Y';
/** Everything the player can press: the basic song on directions, signature moves on face buttons. */
export type PlayerInput = InputDir | FaceButton;
export type Judgment = 'perfect' | 'good' | 'miss';
export type StageGrade = 'try_again' | 'ok' | 'superb' | 'perfect';
/** League colour balls: each stage asks for 3 of these (every other ball is plain white). */
export type BallColour = 'yellow' | 'green' | 'blue' | 'red' | 'purple' | 'orange';

export type TempoSegment = {
  startBeat: number;
  endBeat: number;
  startBpm: number;
  /** Equal to startBpm for a constant tempo. */
  endBpm: number;
};

export type VerseModifier = 'normal' | 'boca_fechada' | 'reverse' | 'blackout' | 'rainbow_balls';

/** The ten remix styles (one per host, the Grand Final cycles through them). */
export type RemixStyle =
  | 'samba'
  | 'folk_waltz'
  | 'bossa'
  | 'chip_pop'
  | 'electro_funk'
  | 'harpsichord'
  | 'music_box'
  | 'synthwave'
  | 'rock'
  | 'medley';

export type BeatEvent = {
  id: number;
  beat: number;
  /** Precomputed with the tempo map's `beatToSec(beat)`. */
  timeSec: number;
  action: BeatAction;
  direction: PassDirection;
  /** Null for `hold` (Deixa ficar: no input). */
  expectedInput: PlayerInput | null;
  lyric: string;
  /** True for `drop` (Bota!) and the pass on zá!. */
  isEmphasis: boolean;
  verse: number;
  /** `excused`: a collect beat the player spent collecting the colour ball (never scored or counted). */
  judged: Judgment | 'excused' | null;
  /** The signature move this event belongs to (drives the NEW MOVE! callout and cue glyphs). */
  move?: MoveId;
  /** Glitch phrase: the cue arrow stutters on screen (judging is unchanged). */
  glitch?: boolean;
  /** Trap: during this rest a teammate fakes a pass toward the player (visual only). */
  trap?: boolean;
  /** For `sip_release` and `thaw`: the id of the press that opened the move. */
  pairId?: number;
  /** League collect beat: the colour ball is in your hands, so this beat is cued with A instead. */
  collect?: boolean;
};

export type JosistaSpec = {
  id: JosistaId;
  name: string;
  jerseyNumber: number;
  role: string;
  color: string;
  isSecretBoss?: boolean;
  perkName: string;
  perkDescription: string;
  captainBoostDescription: string;
  description: string;
};

export type ActivePerks = {
  perfectWindowBonusMs: number;
  lanternGuide: boolean;
  highlightRests: boolean;
  /** Lantern Guide: beats the collect window stays open after the colour ball leaves your hands. */
  collectGraceBeats: number;
  /** Frost Cushion saves per match (Maris). */
  missSaves: number;
  keepHalfComboOnMiss: boolean;
  /** Accidental-tap blocks on Deixa ficar (Didigo). */
  holdBlocks: number;
  /** d20 roll at or above this saves a miss (Marcelo): 15 passive, 12 Captain. */
  d20SaveThreshold: number | null;
  /** 0, 0.10 or 0.15 (Bia). */
  tempoSoftenFactor: number;
  clearCountIn: boolean;
  /** Beats of neon warning before a Reverse flip: 2 base, +2 (or +3 as Captain) with AStephanie. */
  reverseWarningBeats: number;
  reverseEdgeTint: boolean;
  /** Score multiplier added per 10-beat streak (Kavis). */
  streakBonusPer10: number;
  streakBonusCap: number;
  /** Perfect Bota!/Zá! multiplier (Mariana): 1, 2 or 2.5. */
  emphasisMultiplier: number;
  wildcardActive: boolean;
};

export type BallState = {
  id: number;
  skin: SeatOccupant;
  /** Current logical seat. */
  seat: SeatIndex;
  /** Logical canvas coordinates. */
  x: number;
  y: number;
  /** Height above the table. */
  z: number;
  /** Squash and stretch. */
  scaleX: number;
  scaleY: number;
  fumbled: boolean;
  /** Freeze: hanging mid-arc in frost. */
  frozen?: boolean;
  /** Sip: held up off the table. */
  sipping?: boolean;
};

/** Which pose a seated Josista shows this frame (the character sheet's eight seated poses). */
export type SeatPose =
  'bob_1' | 'bob_2' | 'pass_right' | 'pass_left' | 'lift' | 'hands_up' | 'oops' | 'cheer';

export type VerseInfo = {
  index: number;
  /** Beat of the verse's first downbeat (the pickup sits half a beat earlier). */
  startBeat: number;
  modifier: VerseModifier;
  style: RemixStyle;
  /** Semitones above C. */
  transpose: number;
  minor: boolean;
  /** Direction for the verse's first pass. */
  direction: PassDirection;
  /** Marcelo's Tavern: the visible roll that picks this verse's move or variant. */
  d20Roll?: number;
  d20Pick?: D20Pick;
  /** Signature moves laid into this verse and how many of each ('intro' = a few, 'full' = more). */
  moves: MoveId[];
  level: MoveLevel;
  variants: VariantId[];
  /** Grand Final: the foul telegraphed two beats before this verse. */
  bossFoul?: BossFoul;
  /** Kafladidristemarmaris as a squad member: whose perk the Wildcard copies this verse. */
  wildcardCopy?: JosistaId;
};

export type MoveLevel = 'intro' | 'full';

export type BossFoul = 'bpm_spike' | 'bpm_slowmo' | 'reverse_horn' | 'blackout' | 'rainbow';

export type Cue =
  | { type: 'count'; beat: number; count: number }
  | { type: 'verse_start'; beat: number; verse: number }
  | { type: 'tempo_warning'; beat: number; fromBpm: number; toBpm: number }
  | { type: 'reverse_warning'; beat: number; flipBeat: number }
  | { type: 'boss_foul'; beat: number; foul: BossFoul }
  | {
      type: 'd20_roll';
      beat: number;
      roll: number;
      /** The Tavern's tempo twist (the opening roll picks only a move). */
      outcome: 'slow' | 'fast' | 'reverse' | null;
      pick: D20Pick;
    }
  /** The first time a signature move shows up in the match. */
  | { type: 'new_move'; beat: number; move: MoveId };

export type LyricSyllable = {
  beat: number;
  duration: number;
  text: string;
  verse: number;
  /** Starts a new word (karaoke spacing). */
  wordStart: boolean;
};

export type GameEvent =
  | {
      type: 'judged';
      eventId: number;
      beat: number;
      action: BeatAction;
      judgment: Judgment;
      emphasis: boolean;
      /** A miss rescued by a perk. */
      saved?: 'frost' | 'd20';
      roll?: number;
      points: number;
    }
  | { type: 'hold_blocked'; beat: number; remaining: number }
  /** The charge meter filled (chime); the colour ball appears at North when the table is at rest. */
  | { type: 'colour_meter_full'; beat: number }
  | { type: 'colour_spawn'; beat: number; colour: BallColour; ballId: number }
  | {
      type: 'colour_collected';
      beat: number;
      colour: BallColour;
      collected: number;
      complete: boolean;
      /** The collect beat the press excused, if one was still open. */
      excusedEventId: number | null;
    }
  /** The colour ball got back to North uncollected and faded away. */
  | { type: 'colour_lost'; beat: number; colour: BallColour }
  /** X with no colour ball in your hands: a bonk and a 1-beat lock, unless Surge Protector absorbs it. */
  | { type: 'collect_fumble'; beat: number; absorbed: boolean; remaining: number }
  | { type: 'd20'; roll: number; saved: boolean; hype: boolean }
  | { type: 'fumble'; beat: number; recoverBeat: number }
  | { type: 'cue'; cue: Cue }
  | { type: 'match_end'; result: MatchResult };

export type MatchResult = {
  mode: GameMode;
  stageId: number | null;
  grade: StageGrade;
  goldRibbon: boolean;
  cleared: boolean;
  accuracy: number;
  perfects: number;
  goods: number;
  misses: number;
  score: number;
  bestStreak: number;
  /** Endless: highest BPM fully survived. */
  bestBpm: number;
  cheated: boolean;
  /** League: the stage's 3 target colours and those collected (empty in Endless). */
  targetColours: BallColour[];
  colours: BallColour[];
};

export type SaveData = {
  starterId: JosistaId | null;
  unlockedIds: JosistaId[];
  captainId: JosistaId | null;
  /** Length 1..4; padded with 'rookie' at the table. */
  activeSquadIds: JosistaId[];
  /** 1..10. */
  clearedStages: number[];
  stageGrades: Record<number, StageGrade>;
  endlessBestStreak: number;
  endlessBestBpm: number;
  /** -150..+150. */
  audioOffsetMs: number;
  pureEarMode: boolean;
  unlockAllPartyMode: boolean;
  muted: boolean;
};

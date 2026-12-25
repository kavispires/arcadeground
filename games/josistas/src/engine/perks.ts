import { BASE_REVERSE_WARNING_BEATS } from './constants';
import type { ActivePerks, JosistaId, SeatOccupant } from './types';

export const NO_PERKS: ActivePerks = {
  perfectWindowBonusMs: 0,
  lanternGuide: false,
  highlightRests: false,
  collectGraceBeats: 0,
  missSaves: 0,
  keepHalfComboOnMiss: false,
  holdBlocks: 0,
  d20SaveThreshold: null,
  tempoSoftenFactor: 0,
  clearCountIn: false,
  reverseWarningBeats: BASE_REVERSE_WARNING_BEATS,
  reverseEdgeTint: false,
  streakBonusPer10: 0,
  streakBonusCap: 0,
  emphasisMultiplier: 1,
  wildcardActive: false,
};

/** Adds one Josista's passive perk (with the Captain Boost when `captain`) onto `perks`. */
export function applyPerk(perks: ActivePerks, id: JosistaId, captain: boolean): ActivePerks {
  const p = { ...perks };
  switch (id) {
    case 'bia':
      p.tempoSoftenFactor = Math.max(p.tempoSoftenFactor, captain ? 0.15 : 0.1);
      p.clearCountIn = true;
      break;
    case 'drica':
      p.lanternGuide = true;
      p.collectGraceBeats = Math.max(p.collectGraceBeats, captain ? 2 : 1);
      if (captain) p.highlightRests = true;
      break;
    case 'flaviane':
      p.perfectWindowBonusMs = Math.max(p.perfectWindowBonusMs, captain ? 22 : 15);
      break;
    case 'didigo':
      p.keepHalfComboOnMiss = true;
      p.holdBlocks = Math.max(p.holdBlocks, captain ? 2 : 1);
      break;
    case 'kavis':
      p.streakBonusPer10 = 0.15;
      p.streakBonusCap = Math.max(p.streakBonusCap, captain ? 0.9 : 0.6);
      break;
    case 'marcelo': {
      const threshold = captain ? 12 : 15;
      p.d20SaveThreshold = p.d20SaveThreshold === null ? threshold : Math.min(p.d20SaveThreshold, threshold);
      break;
    }
    case 'maris':
      p.missSaves = Math.max(p.missSaves, captain ? 2 : 1);
      break;
    case 'astephanie':
      p.reverseWarningBeats = Math.max(p.reverseWarningBeats, BASE_REVERSE_WARNING_BEATS + (captain ? 3 : 2));
      if (captain) p.reverseEdgeTint = true;
      break;
    case 'mariana':
      p.emphasisMultiplier = Math.max(p.emphasisMultiplier, captain ? 2.5 : 2);
      break;
    case 'kafladidristemarmaris':
      p.wildcardActive = true;
      break;
  }
  return p;
}

/**
 * Combines the table's perks: seat 0 is the Captain (boosted), seats 1–3 are teammates. Rookie
 * Stand-ins grant nothing. The same Josista never sits twice, so perks combine by taking the stronger
 * value. `wildcardCopy` is the teammate Kafladidristemarmaris copies this verse (boosted if Kafla captains).
 */
export function resolvePerks(seats: readonly SeatOccupant[], wildcardCopy?: JosistaId): ActivePerks {
  let perks = NO_PERKS;
  seats.forEach((occupant, seat) => {
    if (occupant !== 'rookie') perks = applyPerk(perks, occupant, seat === 0);
  });
  if (perks.wildcardActive && wildcardCopy && wildcardCopy !== 'kafladidristemarmaris') {
    perks = applyPerk(perks, wildcardCopy, seats[0] === 'kafladidristemarmaris');
  }
  return perks;
}

/** Teammates the Wildcard can copy: everyone else at the table except Rookies. */
export function wildcardCandidates(seats: readonly SeatOccupant[]): JosistaId[] {
  return seats.filter(
    (occupant): occupant is JosistaId => occupant !== 'rookie' && occupant !== 'kafladidristemarmaris',
  );
}

/** Kavis's Overdrive: +15% per full 10-beat streak, capped. */
export function streakMultiplier(perks: ActivePerks, streak: number): number {
  return 1 + Math.min(perks.streakBonusCap, Math.floor(streak / 10) * perks.streakBonusPer10);
}

/**
 * Bia's Referee's Whistle: BPMs above the stage's opening tempo drop by the factor, BPMs below rise by
 * it, never crossing the opening tempo.
 */
export function softenBpm(bpm: number, baseBpm: number, factor: number): number {
  if (factor <= 0) return bpm;
  if (bpm > baseBpm) return Math.max(baseBpm, bpm * (1 - factor));
  if (bpm < baseBpm) return Math.min(baseBpm, bpm * (1 + factor));
  return bpm;
}

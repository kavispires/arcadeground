import { BOSS_ID, PLAYABLE_IDS } from './josistas';
import { BOSS_STAGE, stageDef } from './stages';
import type { JosistaId, SeatOccupant, StageGrade } from './types';

/** The roster half of the save: who is recruited, who captains and who sits at the table. */
export interface Roster {
  starterId: JosistaId | null;
  unlockedIds: JosistaId[];
  captainId: JosistaId | null;
  activeSquadIds: JosistaId[];
  clearedStages: number[];
  stageGrades: Record<number, StageGrade>;
  homeExhibitionDone: boolean;
}

export const SQUAD_SIZE = 4;

const GRADE_RANK: Record<StageGrade, number> = { try_again: 0, ok: 1, superb: 2, perfect: 3 };

export function isClearingGrade(grade: StageGrade): boolean {
  return grade !== 'try_again';
}

export function betterGrade(a: StageGrade | undefined, b: StageGrade): StageGrade {
  return a && GRADE_RANK[a] >= GRADE_RANK[b] ? a : b;
}

export function emptyRoster(): Roster {
  return {
    starterId: null,
    unlockedIds: [],
    captainId: null,
    activeSquadIds: [],
    clearedStages: [],
    stageGrades: {},
    homeExhibitionDone: false,
  };
}

/** First launch: "Who are you?" The chosen Josista starts alone as Captain. */
export function chooseStarter(roster: Roster, id: JosistaId): Roster {
  return { ...roster, starterId: id, unlockedIds: [id], captainId: id, activeSquadIds: [id] };
}

/** Adds a Josista to the National Team; they take an open seat while the roster is 4 or fewer. */
export function recruit(roster: Roster, id: JosistaId): Roster {
  if (roster.unlockedIds.includes(id)) return roster;
  const unlockedIds = [...roster.unlockedIds, id];
  const activeSquadIds =
    unlockedIds.length <= SQUAD_SIZE && roster.activeSquadIds.length < SQUAD_SIZE
      ? [...roster.activeSquadIds, id]
      : roster.activeSquadIds;
  return { ...roster, unlockedIds, activeSquadIds, captainId: roster.captainId ?? id };
}

export interface StageOutcome {
  roster: Roster;
  /** A newly recruited Josista (the stage host, or the boss after the Grand Final). */
  recruited: JosistaId | null;
  /** Cleared the starter's own stage for the first time: the Home Exhibition bonus stamp. */
  homeExhibition: boolean;
  /** First time the Grand Final was won. */
  leagueWon: boolean;
}

/** Records a League result: best grade kept, OK or better clears the stage and recruits its host. */
export function recordStage(roster: Roster, stageId: number, grade: StageGrade): StageOutcome {
  const stageGrades = { ...roster.stageGrades, [stageId]: betterGrade(roster.stageGrades[stageId], grade) };
  let next: Roster = { ...roster, stageGrades };
  if (!isClearingGrade(grade))
    return { roster: next, recruited: null, homeExhibition: false, leagueWon: false };
  const firstClear = !roster.clearedStages.includes(stageId);
  if (firstClear) next.clearedStages = [...roster.clearedStages, stageId].sort((a, b) => a - b);
  const host = stageDef(stageId).host;
  let recruited: JosistaId | null = null;
  let homeExhibition = false;
  if (!next.unlockedIds.includes(host)) {
    next = recruit(next, host);
    recruited = host;
  } else if (host === roster.starterId && !roster.homeExhibitionDone) {
    next.homeExhibitionDone = true;
    homeExhibition = true;
  }
  return { roster: next, recruited, homeExhibition, leagueWon: stageId === BOSS_STAGE && firstClear };
}

/** The next stage to play: the first uncleared one, in order (all cleared → the Final again). */
export function isStageUnlocked(roster: Roster, stageId: number): boolean {
  return (
    stageId === 1 || roster.clearedStages.includes(stageId - 1) || roster.clearedStages.includes(stageId)
  );
}

/** Toggles a Josista in or out of the active 4 (at least one must stay). */
export function toggleActive(roster: Roster, id: JosistaId): Roster {
  if (!roster.unlockedIds.includes(id)) return roster;
  if (roster.activeSquadIds.includes(id)) {
    if (roster.activeSquadIds.length <= 1) return roster;
    const activeSquadIds = roster.activeSquadIds.filter((member) => member !== id);
    const captainId = roster.captainId === id ? activeSquadIds[0] : roster.captainId;
    return { ...roster, activeSquadIds, captainId };
  }
  if (roster.activeSquadIds.length >= SQUAD_SIZE) return roster;
  return { ...roster, activeSquadIds: [...roster.activeSquadIds, id] };
}

/** Puts a Josista in the South seat; on a full table they take the old Captain's place. */
export function makeCaptain(roster: Roster, id: JosistaId): Roster {
  if (!roster.unlockedIds.includes(id)) return roster;
  let activeSquadIds = roster.activeSquadIds;
  if (!activeSquadIds.includes(id)) {
    if (activeSquadIds.length < SQUAD_SIZE) activeSquadIds = [...activeSquadIds, id];
    else activeSquadIds = activeSquadIds.map((member) => (member === roster.captainId ? id : member));
  }
  return { ...roster, activeSquadIds, captainId: id };
}

/** League rule: up to 4 recruits play with Rookie padding; from 5 on, exactly 4 must be drafted. */
export function canStartMatch(roster: Roster): boolean {
  const { activeSquadIds, captainId, unlockedIds } = roster;
  if (!captainId || !activeSquadIds.includes(captainId)) return false;
  if (unlockedIds.length >= SQUAD_SIZE + 1) return activeSquadIds.length === SQUAD_SIZE;
  return activeSquadIds.length >= 1;
}

/** The table, South first: the Captain, then the other actives, padded with Rookie Stand-ins. */
export function tableSeats(roster: Roster): SeatOccupant[] {
  const captain =
    roster.captainId && roster.activeSquadIds.includes(roster.captainId) ? roster.captainId : null;
  const ordered: SeatOccupant[] = captain
    ? [captain, ...roster.activeSquadIds.filter((id) => id !== captain)]
    : [...roster.activeSquadIds];
  while (ordered.length < SQUAD_SIZE) ordered.push('rookie');
  return ordered.slice(0, SQUAD_SIZE);
}

/** Party Mode: every Josista (the boss included) recruited at once. */
export function unlockEveryone(roster: Roster): Roster {
  let next = roster;
  for (const id of [...PLAYABLE_IDS, BOSS_ID]) next = recruit(next, id);
  return next;
}

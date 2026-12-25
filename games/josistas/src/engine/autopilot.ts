import { isReleaseAction } from './chartBuilder';
import { canCollect } from './colours';
import { currentPerks, type Match } from './match';
import { COLLECT_BUTTON } from './moves';
import type { PlayerInput } from './types';

/** How late after a beat the demo presses it (well inside the Perfect window). */
const PRESS_LAG_SEC = 0.012;

/**
 * Demo-mode player: grabs a colour ball as soon as it may, then plays every beat that is due with the
 * input the chart expects (Deixa ficar rests are left alone, a Sip lets go on its end beat).
 */
export function autopilotInputs(
  match: Match,
  songSec: number,
): { press: PlayerInput[]; release: PlayerInput[] } {
  const press: PlayerInput[] = [];
  const release: PlayerInput[] = [];
  if (match.finished) return { press, release };
  const { chart, colours } = match;
  if (colours?.ball) {
    const beat = chart.tempo.secToBeat(songSec);
    if (canCollect(colours, chart, beat, currentPerks(match))) return { press: [COLLECT_BUTTON], release };
  }
  for (let i = match.judge.cursor; i < chart.events.length; i++) {
    const event = chart.events[i];
    if (event.timeSec + PRESS_LAG_SEC > songSec) break;
    if (event.judged !== null || event.action === 'hold' || !event.expectedInput) continue;
    if (isReleaseAction(event.action)) release.push(event.expectedInput);
    else press.push(event.expectedInput);
    break;
  }
  return { press, release };
}

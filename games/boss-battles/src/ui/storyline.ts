import { FINAL_BOSS_ID, isRegularId } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import type { BossBattlesText } from '../i18n/text';

/** A portrait is drawn from the boss sheet while corrupted and from the hero sheet once freed. */
export type StoryPortrait = { id: CharacterId; corrupted: boolean };

export type StorySlide = { title: string; text: string; portraits: StoryPortrait[] };

/**
 * Slides to play plus the `storySeen` keys to record once they're done (or skipped). Keys only decide
 * whether the prologue has run and whether a friend was already freed once (the rematch wording).
 */
export type Story = { slides: StorySlide[]; keys: string[]; ending: 'fight' | 'continue' };

type StoryText = BossBattlesText['story'];

const asPortraits = (ids: readonly CharacterId[], corrupted: boolean) => ids.map((id) => ({ id, corrupted }));

/**
 * Before every fight (rematches and retries included): the prologue on the save's first battle, then the
 * corrupted boss's introduction (the final boss gets its own build-up).
 */
export function storyBeforeBattle(
  t: StoryText,
  seen: readonly string[],
  hero: { id: CharacterId; name: string },
  bossId: CharacterId,
  bossName: string,
  bossOrder: readonly CharacterId[],
): Story | null {
  const slides: StorySlide[] = [];
  const keys: string[] = [];
  const friends = bossOrder.filter((id) => id !== FINAL_BOSS_ID);
  if (!seen.includes('prologue')) {
    keys.push('prologue');
    const [tarders, chaos, onlyYou] = t.prologue;
    slides.push(
      {
        title: tarders.title,
        text: text(tarders.text, hero.name),
        portraits: asPortraits([hero.id, ...friends], false),
      },
      { title: chaos.title, text: text(chaos.text, hero.name), portraits: asPortraits(friends, true) },
      { title: onlyYou.title, text: text(onlyYou.text, hero.name), portraits: asPortraits([hero.id], false) },
    );
  }
  if (bossId === FINAL_BOSS_ID) {
    const [castle, reveal] = t.finalBefore;
    slides.push(
      { ...castle, portraits: asPortraits(friends, false) },
      { ...reveal, portraits: asPortraits([FINAL_BOSS_ID], true) },
    );
  } else if (isRegularId(bossId)) {
    slides.push({
      title: t.corruptedTitle(bossName),
      text: t.corrupted[bossId],
      portraits: asPortraits([bossId], true),
    });
  }
  return slides.length ? { slides, keys, ending: 'fight' } : null;
}

/**
 * After every win: the friend comes back to themselves (joining the team the first time, freed again on a
 * rematch), or the ending for the castle. `roster` is everyone for the closing group shot.
 */
export function storyAfterBattle(
  t: StoryText,
  seen: readonly string[],
  bossId: CharacterId,
  bossName: string,
  roster: readonly CharacterId[],
): Story {
  if (bossId === FINAL_BOSS_ID) {
    const [shatter, together] = t.ending;
    return {
      slides: [
        { ...shatter, portraits: asPortraits([FINAL_BOSS_ID], false) },
        { ...together, portraits: asPortraits(roster, false) },
      ],
      keys: ['ending'],
      ending: 'continue',
    };
  }
  const again = seen.includes(`after:${bossId}`);
  return {
    slides: [
      {
        title: t.freedTitle(bossName),
        text: again ? t.freedAgain(bossName) : t.freed(bossName),
        portraits: asPortraits([bossId], false),
      },
    ],
    keys: [`after:${bossId}`],
    ending: 'continue',
  };
}

function text(value: string | ((hero: string) => string), hero: string): string {
  return typeof value === 'function' ? value(hero) : value;
}

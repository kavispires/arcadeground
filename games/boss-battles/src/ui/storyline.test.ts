import { describe, expect, it } from 'vitest';
import { FINAL_BOSS_ID } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { storyAfterBattle, storyBeforeBattle } from './storyline';

const t = bossBattlesText.en.story;
const hero = { id: 'kavis' as const, name: 'Kavis' };
const order: CharacterId[] = ['bia', 'didigo', 'drica', FINAL_BOSS_ID];

describe('story slides', () => {
  it('opens a save with the prologue, then the first boss turns up corrupted', () => {
    const story = storyBeforeBattle(t, [], hero, 'bia', 'Bia', order);
    expect(story?.keys).toEqual(['prologue']);
    expect(story?.slides).toHaveLength(4);
    expect(story?.slides[2].text).toContain('Kavis');
    expect(story?.slides[3].portraits).toEqual([{ id: 'bia', corrupted: true }]);
    expect(story?.ending).toBe('fight');
  });

  it('introduces the corrupted boss before every battle, without repeating the prologue', () => {
    const seen = ['prologue', 'after:didigo'];
    for (let fight = 0; fight < 2; fight++) {
      const story = storyBeforeBattle(t, seen, hero, 'didigo', 'Didigo', order);
      expect(story?.slides.map((slide) => slide.title)).toEqual(['Corrupted Didigo']);
      expect(story?.slides[0].portraits).toEqual([{ id: 'didigo', corrupted: true }]);
    }
  });

  it('frees the friend after every win, with rematch wording once they have joined', () => {
    const first = storyAfterBattle(t, ['prologue'], 'bia', 'Bia', order);
    expect(first.keys).toEqual(['after:bia']);
    expect(first.slides[0].text).toContain('joins your team');
    expect(first.slides[0].portraits).toEqual([{ id: 'bia', corrupted: false }]);
    expect(first.ending).toBe('continue');
    const again = storyAfterBattle(t, ['prologue', 'after:bia'], 'bia', 'Bia', order);
    expect(again.slides[0].title).toBe('Bia is free!');
    expect(again.slides[0].text).toContain('again');
  });

  it('builds up to the castle and closes with the ending', () => {
    const before = storyBeforeBattle(t, ['prologue'], hero, FINAL_BOSS_ID, 'Kafladidristemarmaris', order);
    expect(before?.slides).toHaveLength(2);
    expect(before?.slides.at(-1)?.portraits).toEqual([{ id: FINAL_BOSS_ID, corrupted: true }]);
    const roster: CharacterId[] = ['kavis', ...order];
    for (const seen of [['prologue'], ['prologue', 'ending']]) {
      const after = storyAfterBattle(t, seen, FINAL_BOSS_ID, 'Kafladidristemarmaris', roster);
      expect(after.slides).toHaveLength(2);
      expect(after.slides.at(-1)?.portraits).toHaveLength(5);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  addRacePoints,
  applyBossWin,
  applyGpRace,
  awardTrophy,
  cupField,
  defaultProgress,
  isCcUnlocked,
  isCupOpen,
  isTrackUnlocked,
  playableCc,
  pointsForRank,
  recordTimeTrial,
} from './progression';
import { BOSS_ID, PLAYABLE_IDS } from './racers';
import { CUP_TRACKS, TRACK_IDS, TRACKS } from './tracks';

describe('Grand Prix scoring', () => {
  it('awards 9/6/3/1 then nothing', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(pointsForRank)).toEqual([9, 6, 3, 1, 0, 0, 0, 0]);
  });

  it('sums standings across races', () => {
    let table = addRacePoints(
      [],
      [
        { racerId: 'bia', rank: 1 },
        { racerId: 'kavis', rank: 2 },
      ],
    );
    table = addRacePoints(table, [
      { racerId: 'kavis', rank: 1 },
      { racerId: 'bia', rank: 3 },
    ]);
    expect(table.map((s) => [s.racerId, s.points])).toEqual([
      ['kavis', 15],
      ['bia', 12],
    ]);
  });

  it('cup grids always include the cup owners', () => {
    for (const cup of ['cup_1', 'cup_2', 'cup_3'] as const) {
      const field = cupField(cup, 'kavis');
      expect(field).toHaveLength(7);
      expect(field).not.toContain('kavis');
      expect(field).not.toContain(BOSS_ID);
      for (const t of CUP_TRACKS[cup])
        if (TRACKS[t].ownerId !== 'kavis') expect(field).toContain(TRACKS[t].ownerId);
    }
  });
});

describe('recruiting and unlocks', () => {
  it('starts with only the chosen racer', () => {
    const p = defaultProgress('maris');
    expect(p.unlockedRacers).toEqual(['maris']);
    expect(isTrackUnlocked(p, 'frost_ring_arena')).toBe(true);
    expect(isTrackUnlocked(p, 'bias_pitch')).toBe(false);
  });

  it('top 3 on a rival course recruits them; 4th advances without recruiting; 5th retries', () => {
    const p = defaultProgress('kavis');
    const fourth = applyGpRace(p, 'bias_pitch', 'kavis', 4);
    expect(fourth).toMatchObject({ advance: true, recruited: null });
    const fifth = applyGpRace(p, 'bias_pitch', 'kavis', 5);
    expect(fifth.advance).toBe(false);
    const third = applyGpRace(p, 'bias_pitch', 'kavis', 3);
    expect(third.recruited).toBe('bia');
    expect(p.unlockedRacers).toContain('bia');
    expect(isTrackUnlocked(p, 'bias_pitch')).toBe(true);
    expect(applyGpRace(p, 'bias_pitch', 'kavis', 1).recruited).toBeNull();
  });

  it('top 3 on your own course marks it cleared', () => {
    const p = defaultProgress('bia');
    expect(applyGpRace(p, 'bias_pitch', 'bia', 2)).toMatchObject({
      recruited: null,
      homeCleared: 'bias_pitch',
    });
    expect(p.clearedTracks).toContain('bias_pitch');
  });

  it('the full loop: recruit all 8 friends, open Rainbow Road, beat the boss', () => {
    const p = defaultProgress('kavis');
    expect(isCupOpen(p, 'cup_1')).toBe(true);
    expect(isCupOpen(p, 'rainbow')).toBe(false);
    for (const t of TRACK_IDS) if (t !== 'fliperama_prism') applyGpRace(p, t, 'kavis', 2);
    expect([...p.unlockedRacers].sort()).toEqual([...PLAYABLE_IDS].sort());
    expect(isCupOpen(p, 'rainbow')).toBe(true);
    expect(isTrackUnlocked(p, 'fliperama_prism')).toBe(false);
    applyBossWin(p);
    expect(p.unlockedRacers).toContain(BOSS_ID);
    expect(p.bossDefeated).toBe(true);
    expect(p.rainbow8KartUnlocked).toBe(true);
    expect(isTrackUnlocked(p, 'fliperama_prism')).toBe(true);
  });

  it('party mode opens everything', () => {
    const p = defaultProgress('kavis');
    p.unlockAllPartyMode = true;
    expect(isCupOpen(p, 'rainbow')).toBe(true);
    expect(TRACK_IDS.every((t) => isTrackUnlocked(p, t))).toBe(true);
  });
});

describe('records', () => {
  it('keeps the best trophy per cup and class', () => {
    const p = defaultProgress('kavis');
    expect(awardTrophy(p, 'cup_1', '100cc', 2)).toBe('silver');
    awardTrophy(p, 'cup_1', '100cc', 3);
    expect(p.cupTrophies.cup_1_100cc).toBe('silver');
    awardTrophy(p, 'cup_1', '100cc', 1);
    expect(p.cupTrophies.cup_1_100cc).toBe('gold');
    expect(awardTrophy(p, 'cup_1', '150cc', 4)).toBeNull();
  });

  it('tracks best lap and total separately', () => {
    const p = defaultProgress('kavis');
    expect(recordTimeTrial(p, 'bias_pitch', '100cc', 20000, 62000)).toEqual({ lap: true, total: true });
    expect(recordTimeTrial(p, 'bias_pitch', '100cc', 19000, 63000)).toEqual({ lap: true, total: false });
    expect(p.bestTimesMs.bias_pitch_100cc).toEqual({ lap: 19000, total: 62000 });
  });
});

describe('200cc', () => {
  it('opens with a cup won on 150cc (or Party Mode), never with silver or a lower class', () => {
    const p = defaultProgress('kavis');
    expect(isCcUnlocked(p, '150cc')).toBe(true);
    expect(isCcUnlocked(p, '200cc')).toBe(false);
    awardTrophy(p, 'cup_1', '100cc', 1);
    awardTrophy(p, 'cup_2', '150cc', 2);
    expect(isCcUnlocked(p, '200cc')).toBe(false);
    expect(playableCc(p, '200cc')).toBe('150cc');
    awardTrophy(p, 'cup_2', '150cc', 1);
    expect(isCcUnlocked(p, '200cc')).toBe(true);
    expect(playableCc(p, '200cc')).toBe('200cc');
    expect(isCcUnlocked({ ...defaultProgress('kavis'), unlockAllPartyMode: true }, '200cc')).toBe(true);
  });
});

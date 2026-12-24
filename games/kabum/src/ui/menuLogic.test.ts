import { describe, expect, it } from 'vitest';
import { campaignUnlocks } from '../engine/campaign';
import { CHARACTER_IDS } from '../engine/characters';
import type { GameEvent } from '../engine/types';
import { DEFAULT_SETUP, initialCampaign, sanitizeCampaign } from '../state/useSaveStore';
import { CAMEO_COOLDOWN_MS, DogCameos } from './dogCameos';
import { buildMatchConfig, fitSetup } from './matchConfig';

const ALL = campaignUnlocks('kavis', 0, [], true);

const ko = (byId: 'p1' | 'cpu1' | null, bomberId: 'p1' | 'cpu1' = 'cpu1') =>
  ({ type: 'bomber_ko', bomberId, byId, cause: 'flame', x: 1, y: 1 }) as unknown as GameEvent;
const coin = (kind: 'bronze' | 'bag', value: number) =>
  ({ type: 'coin_collected', bomberId: 'p1', kind, value, x: 1, y: 1 }) as GameEvent;

describe('dog cameos', () => {
  it('cheer when the player blows up a rival or grabs a big coin, with a cooldown', () => {
    const cameos = new DogCameos(() => 0);
    expect(cameos.handle([ko('cpu1', 'p1')], 0)).toBeNull();
    expect(cameos.handle([ko('p1', 'p1')], 0)).toBeNull();
    expect(cameos.handle([coin('bronze', 1)], 0)).toBeNull();
    const first = cameos.handle([ko('p1')], 0);
    expect(first).not.toBeNull();
    expect(cameos.handle([coin('bag', 25)], CAMEO_COOLDOWN_MS - 1)).toBeNull();
    const second = cameos.handle([coin('bag', 25)], CAMEO_COOLDOWN_MS);
    expect(second?.dog.id).not.toBe(first?.dog.id);
  });
});

describe('buildMatchConfig', () => {
  it('keeps picked rivals and fills random slots with unused characters', () => {
    const setup = { ...DEFAULT_SETUP, cpuCount: 3 as const, cpuPicks: ['marcelo' as const, null, null] };
    const config = buildMatchConfig(setup, 'kavis', 'seed', ALL, () => 0);
    expect(config.characters).toHaveLength(4);
    expect(config.characters.slice(0, 2)).toEqual(['kavis', 'marcelo']);
    expect(new Set(config.characters).size).toBe(4);
    expect(config.characters.every((id) => (CHARACTER_IDS as readonly string[]).includes(id))).toBe(true);
  });

  it('only uses as many rivals as the setup asks for', () => {
    const config = buildMatchConfig({ ...DEFAULT_SETUP, cpuCount: 1 }, 'drica', 'seed', ALL);
    expect(config.characters).toHaveLength(2);
  });

  it('only offers what the Campaign has unlocked', () => {
    const unlocks = campaignUnlocks('kavis', 3, ['factory', 'frost']);
    const setup = {
      ...DEFAULT_SETUP,
      mode: 'coin_rush' as const,
      arena: 'temple' as const,
      layout: 'boxes' as const,
      cpuCount: 3 as const,
      cpuPicks: ['maris' as const, null, null],
      cpuDifficulty: 'hard' as const,
      equalStats: true,
    };
    const fitted = fitSetup(setup, unlocks);
    expect(fitted).toMatchObject({
      arena: 'courtyard',
      layout: 'classic',
      cpuDifficulty: 'normal',
      equalStats: false,
    });
    expect(fitted.cpuPicks[0]).toBeNull();
    const config = buildMatchConfig(setup, 'kavis', 'seed', unlocks);
    expect(config.characters.every((id) => (unlocks.characters as string[]).includes(id))).toBe(true);
    expect(config.powerUpPool).toEqual(unlocks.powerUps);
    expect(config.mode).toBe('coin_rush');
  });
});

describe('campaign save', () => {
  it('loads old saves without campaign progress and rejects junk', () => {
    expect(sanitizeCampaign(undefined)).toEqual(initialCampaign);
    expect(
      sanitizeCampaign({
        playerId: 'kafladidristemarmaris',
        cleared: 99,
        playedArenas: ['frost', 'moon', 'courtyard'],
        unlockAll: 'yes',
        fighter: 'kafladidristemarmaris',
      }),
    ).toEqual({
      playerId: null,
      fighter: null,
      cleared: 16,
      playedArenas: ['courtyard', 'frost'],
      unlockAll: false,
    });
    expect(sanitizeCampaign({ playerId: 'maris', cleared: 4 })).toMatchObject({
      playerId: 'maris',
      cleared: 4,
    });
  });
});

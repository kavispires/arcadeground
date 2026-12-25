import { describe, expect, it } from 'vitest';
import {
  betterTrophy,
  clearRunStage,
  cupTrophy,
  isCupUnlocked,
  isRunComplete,
  runStage,
  startCup,
  trophyFor,
} from './cups';

describe('cups', () => {
  it('awards gold at 90% average accuracy, silver at 80%, bronze below', () => {
    expect(trophyFor([0.9, 0.95, 0.85])).toBe('gold');
    expect(trophyFor([0.8, 0.9, 0.7])).toBe('silver');
    expect(trophyFor([0.7, 0.7, 0.79])).toBe('bronze');
    expect(betterTrophy('silver', 'bronze')).toBe('silver');
    expect(betterTrophy('silver', 'gold')).toBe('gold');
  });

  it('opens Municipal first, each next cup after the previous one, and the Final after National', () => {
    expect(isCupUnlocked([], {}, 'municipal')).toBe(true);
    expect(isCupUnlocked([1, 2], {}, 'state')).toBe(false);
    expect(isCupUnlocked([], {}, 'state', true)).toBe(true);
    expect(isCupUnlocked([], {}, 'final', true)).toBe(true);
    expect(isCupUnlocked([1, 2, 3], { municipal: 'gold' }, 'state')).toBe(true);
    expect(isCupUnlocked([1, 2, 3], { municipal: 'gold' }, 'national')).toBe(false);
    expect(isCupUnlocked([], { municipal: 'gold', state: 'bronze', national: 'silver' }, 'final')).toBe(true);
  });

  it('treats an old save with every stage of a cup cleared as a bronze', () => {
    const cleared = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(cupTrophy(cleared, {}, 'state')).toBe('bronze');
    expect(cupTrophy(cleared, { state: 'gold' }, 'state')).toBe('gold');
    expect(cupTrophy([4, 5], {}, 'state')).toBeNull();
    expect(isCupUnlocked(cleared, {}, 'final')).toBe(true);
    expect(isCupUnlocked([10], {}, 'final')).toBe(true);
    expect(isCupUnlocked([1, 2, 3, 4], {}, 'state')).toBe(true);
  });

  it('plays a cup run stage by stage; a failed stage is retried', () => {
    let run = startCup('state');
    expect(runStage(run)).toBe(4);
    run = clearRunStage(run, 0.8);
    expect(runStage(run)).toBe(5);
    run = clearRunStage(clearRunStage(run, 1), 0.9);
    expect(isRunComplete(run)).toBe(true);
    expect(trophyFor(run.accuracies)).toBe('gold');
    expect(clearRunStage(run, 0.1)).toBe(run);
  });
});

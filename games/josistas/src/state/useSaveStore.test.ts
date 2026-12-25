// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { initialSave, STORAGE_KEY, useSaveStore } from './useSaveStore';

afterEach(() => {
  localStorage.clear();
  useSaveStore.setState({ ...initialSave });
});

async function load(saved: object) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: saved, version: 1 }));
  await useSaveStore.persist.rehydrate();
  return useSaveStore.getState();
}

describe('briefed stages', () => {
  it('defaults to none for older saves', async () => {
    expect((await load({ muted: true })).briefedStages).toEqual([]);
  });

  it('keeps only valid, unique League stage ids', async () => {
    const state = await load({ briefedStages: [3, 1, 3, 0, 11, 2.5, 'x', 10] });
    expect(state.briefedStages).toEqual([1, 3, 10]);
  });

  it('records a stage once and clears on reset', () => {
    const store = useSaveStore.getState();
    store.markBriefed(2);
    store.markBriefed(2);
    expect(useSaveStore.getState().briefedStages).toEqual([2]);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().briefedStages).toEqual([]);
  });
});

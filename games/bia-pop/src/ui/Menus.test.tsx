// @vitest-environment jsdom
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HudSnapshot } from '../engine/types';
import { LEGACY_STORAGE_KEY, useSaveStore } from '../state/useSaveStore';
import { PhaseOverlay, TitleScreen } from './Menus';

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

const readyHud: HudSnapshot = {
  mode: 'tour',
  phase: 'ready',
  score: 0,
  lives: 3,
  weapon: 'single',
  hasShield: false,
  stageIndex: 0,
  stageCode: '1',
  stageName: '',
  timeRemaining: 99,
  comboMultiplier: 1,
  panicLevel: 1,
  panicGauge: 0,
  inDanger: false,
  freezeTimer: 0,
  slowTimer: 0,
};

function renderReady(hud: HudSnapshot = readyHud) {
  render(
    <PhaseOverlay
      hud={hud}
      stageBonus={0}
      newRecord={false}
      onResume={vi.fn()}
      onRetry={vi.fn()}
      onSettings={vi.fn()}
      onMenu={vi.fn()}
    />,
  );
}

describe('ready banner', () => {
  it('calls READY! in English and PREPARE-SE! in Portuguese', () => {
    renderReady();
    expect(screen.getByText('READY!')).toBeTruthy();
    cleanup();

    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    renderReady();
    expect(screen.getByText('PREPARE-SE!')).toBeTruthy();
    expect(screen.queryByText('READY!')).toBeNull();
  });
});

describe('pause screen', () => {
  it('lists keyboard and Xbox controls', () => {
    renderReady({ ...readyHud, phase: 'paused' });
    const fire = screen.getByText('Fire').closest('tr');
    expect(fire?.textContent).toContain('Space');
    expect(fire?.textContent).toContain('A');
    expect(screen.getByText('D-pad / Left stick')).toBeTruthy();
  });
});

describe('reset progress', () => {
  it('asks first, then erases scores and stages but keeps sound settings', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, '{"state":{"furthestStage":4},"version":1}');
    const store = useSaveStore.getState();
    store.reachStage(4);
    store.recordRun('tour', 12000);
    store.setVolume('musicVolume', 40);
    const onReset = vi.fn(() => useSaveStore.getState().resetSave());
    render(
      <TitleScreen
        save={useSaveStore.getState()}
        onStart={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={onReset}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onReset).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(screen.getByText('Erase scores and unlocked stages?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, reset' }));

    const save = useSaveStore.getState();
    expect(save.furthestStage).toBe(0);
    expect(save.highScores.tour).toBe(0);
    expect(save.musicVolume).toBe(40);
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });
});

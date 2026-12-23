// @vitest-environment jsdom
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HudSnapshot } from '../engine/types';
import { PhaseOverlay } from './Menus';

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

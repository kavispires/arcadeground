// @vitest-environment jsdom
import { CONTROLS_STORAGE_KEY, setControls } from '@shared/controls';
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HudSnapshot } from '../engine/types';
import { LEGACY_STORAGE_KEY, useSaveStore } from '../state/useSaveStore';
import { HowToPlay, PhaseOverlay, TitleScreen } from './Menus';

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  localStorage.removeItem(CONTROLS_STORAGE_KEY);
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
  it('lists only the selected controller', () => {
    renderReady({ ...readyHud, phase: 'paused' });
    const fireRow = () => screen.getByText('Fire').closest('tr')?.textContent;
    expect(screen.getByRole('columnheader', { name: 'Keyboard' })).toBeTruthy();
    expect(fireRow()).toBe('FireSpace/Z/J');

    act(() => setControls('xbox'));
    expect(fireRow()).toBe('FireA/X');
    expect(screen.getByRole('img', { name: 'Xbox D-pad' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Xbox left stick' })).toBeTruthy();
    expect(screen.queryByText('Mute')).toBeNull();

    act(() => setControls('touch'));
    expect(fireRow()).toBe('FireFIRE');
    expect(screen.getByText('On-screen arrows')).toBeTruthy();
  });
});

describe('how to play', () => {
  it('explains the selected controller in Portuguese', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    setControls('touch');
    // jsdom has no modal dialogs yet.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    render(<HowToPlay onClose={vi.fn()} />);
    expect(screen.getByText('Setas na tela')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Tela de toque' })).toBeTruthy();
    expect(screen.queryByText(/Espaço/)).toBeNull();
  });
});

describe('reset progress', () => {
  it('asks first, then erases scores and stages but keeps sound settings and the outfit', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, '{"state":{"furthestStage":4},"version":1}');
    const store = useSaveStore.getState();
    store.reachStage(4);
    store.recordRun('tour', 12000);
    store.setVolume('musicVolume', 40);
    store.setSkin('shorts');
    const onReset = vi.fn(() => useSaveStore.getState().resetSave());
    render(
      <TitleScreen
        save={useSaveStore.getState()}
        onStart={vi.fn()}
        onDemo={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={onReset}
        onSkin={vi.fn()}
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
    expect(save.skin).toBe('shorts');
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });
});

describe('outfit picker', () => {
  it('marks the saved outfit and picks the other one', () => {
    const onSkin = vi.fn();
    render(
      <TitleScreen
        save={{ ...useSaveStore.getState(), skin: 'dress' }}
        onStart={vi.fn()}
        onDemo={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={vi.fn()}
        onSkin={onSkin}
      />,
    );
    expect(screen.getByRole('button', { name: 'Dress' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Shorts' }));
    expect(onSkin).toHaveBeenCalledWith('shorts');
  });
});

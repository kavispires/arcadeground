// @vitest-environment jsdom
import { CONTROLS_STORAGE_KEY, setControls } from '@shared/controls';
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialSave, STORAGE_KEY, useSaveStore } from '../state/useSaveStore';
import { HowToPlay, PauseMenu, SettingsModal, TitleScreen } from './Menus';

let restoreGetGamepads: (() => void) | undefined;
afterEach(cleanup);
afterEach(() => {
  localStorage.removeItem(CONTROLS_STORAGE_KEY);
  vi.unstubAllGlobals();
  restoreGetGamepads?.();
  restoreGetGamepads = undefined;
});

function PauseMenuWithGamepad() {
  useGamepadMenu(true);
  return (
    <PauseMenu
      fighterId="marcelo"
      onResume={vi.fn()}
      onRetry={vi.fn()}
      onQuit={vi.fn()}
      onSettings={vi.fn()}
    />
  );
}

describe('PauseMenu', () => {
  it('switches from controls to fighter moves with the keyboard', () => {
    render(
      <PauseMenu
        fighterId="marcelo"
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onQuit={vi.fn()}
        onSettings={vi.fn()}
      />,
    );

    const controlsTab = screen.getByRole('tab', { name: 'Controls' });
    const movesTab = screen.getByRole('tab', { name: 'Moves' });
    expect(controlsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByText('Dice Cannon')).toBeNull();

    fireEvent.keyDown(controlsTab, { key: 'ArrowRight' });

    expect(movesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(movesTab);
    expect(screen.getByText('Dice Cannon')).toBeTruthy();
    expect(screen.getByText('← → → + LP')).toBeTruthy();
    expect(screen.getByText('Signature combo')).toBeTruthy();
    const lowPunch = screen.getByText('LP', { exact: true });
    expect(within(lowPunch).getByText('U').tagName).toBe('KBD');
    expect(within(lowPunch).queryByText('X')).toBeNull();
  });

  it('shows only the selected controller in How to play', () => {
    render(<HowToPlay onClose={vi.fn()} />);
    const dialog = within(screen.getByRole('dialog', { name: 'How to play' }));
    expect(dialog.getByRole('columnheader', { name: 'Keyboard' })).toBeTruthy();
    expect(dialog.queryByRole('columnheader', { name: 'Xbox' })).toBeNull();
    expect(within(dialog.getByRole('row', { name: 'Low punch U' })).getByText('U').tagName).toBe('KBD');
    expect(dialog.getByRole('row', { name: 'Mute M' })).toBeTruthy();

    act(() => setControls('touch'));
    expect(dialog.getByRole('columnheader', { name: 'Touch screen' })).toBeTruthy();
    expect(dialog.getByRole('row', { name: 'Low punch Y' })).toBeTruthy();
    expect(dialog.getByText('Menus: tap a button to pick it.')).toBeTruthy();
    expect(dialog.queryByRole('row', { name: /^Mute/ })).toBeNull();

    act(() => setControls('xbox'));
    const punch = within(dialog.getByRole('row', { name: 'Low punch Xbox X' }));
    expect(punch.getByRole('img', { name: 'Xbox X' }).classList.contains('rounded-full')).toBe(true);
    expect(dialog.queryByText('U')).toBeNull();
  });

  it('opens the moves tab when selected', () => {
    render(
      <PauseMenu
        fighterId="flaviane"
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onQuit={vi.fn()}
        onSettings={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Moves' }));

    expect(screen.getByText('Flaviane Mug!')).toBeTruthy();
    expect(screen.getByText('← → + LP')).toBeTruthy();
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('pause-tab-moves');
  });

  it('opens the moves tab with gamepad directions and confirm', () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
    const gamepad = { connected: true, buttons, axes: [] };
    const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [gamepad] });
    restoreGetGamepads = () => {
      if (originalDescriptor) Object.defineProperty(navigator, 'getGamepads', originalDescriptor);
      else Reflect.deleteProperty(navigator, 'getGamepads');
    };
    const visibleRects = Object.create(DOMRectList.prototype) as DOMRectList;
    Object.defineProperty(visibleRects, 'length', { value: 1 });
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(visibleRects);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const label = this.textContent?.trim();
      const positions: Record<string, [number, number]> = {
        Resume: [50, 0],
        Restart: [150, 0],
        Quit: [250, 0],
        Controls: [50, 60],
        Moves: [150, 60],
        Settings: [50, 120],
      };
      const [x, y] = positions[label ?? ''] ?? [0, 180];
      return new DOMRect(x, y, 100, 30);
    });

    render(<PauseMenuWithGamepad />);
    const step = () => act(() => callbacks.shift()?.(0));
    step();
    buttons[13].pressed = true;
    step();
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Controls' }));

    buttons[13].pressed = false;
    step();
    buttons[15].pressed = true;
    step();
    const movesTab = screen.getByRole('tab', { name: 'Moves' });
    expect(document.activeElement).toBe(movesTab);

    buttons[15].pressed = false;
    step();
    const click = vi.spyOn(movesTab, 'click');
    buttons[0].pressed = true;
    step();
    expect(click).toHaveBeenCalled();
    expect(screen.getByText('Dice Cannon')).toBeTruthy();
  });
});

describe('Settings', () => {
  it('keeps audio controls off the title and pause screens', () => {
    const open = vi.fn();
    const title = render(
      <TitleScreen
        save={initialSave}
        onArcade={vi.fn()}
        onHowTo={vi.fn()}
        onDemo={vi.fn()}
        onSettings={open}
        onReset={vi.fn()}
      />,
    );
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'TD Fight' })).toBeTruthy();
    expect(
      title.container.querySelector('[aria-hidden="true"] img[src="/td-fight/poster.jpg"]'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    title.unmount();
    render(
      <PauseMenu
        fighterId="marcelo"
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onQuit={vi.fn()}
        onSettings={open}
      />,
    );
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('edits both audio levels and the opt-in blood setting in the dialog', () => {
    // jsdom does not implement native modal methods.
    const proto = HTMLDialogElement.prototype;
    Object.defineProperties(proto, {
      showModal: {
        configurable: true,
        value: function (this: HTMLDialogElement) {
          this.open = true;
        },
      },
      close: {
        configurable: true,
        value: function (this: HTMLDialogElement) {
          this.open = false;
        },
      },
    });
    const onVolume = vi.fn();
    const onExaggeratedBlood = vi.fn();
    const onEasySpecials = vi.fn();
    const onToggleMute = vi.fn();
    const onClose = vi.fn();
    try {
      const { unmount } = render(
        <SettingsModal
          preferences={initialSave}
          onVolume={onVolume}
          onExaggeratedBlood={onExaggeratedBlood}
          onEasySpecials={onEasySpecials}
          onToggleMute={onToggleMute}
          onClose={onClose}
        />,
      );
      try {
        const dialog = within(screen.getByRole('dialog', { name: 'Settings' }));
        fireEvent.change(dialog.getByRole('slider', { name: 'Music volume' }), {
          target: { value: '35' },
        });
        fireEvent.change(dialog.getByRole('slider', { name: 'Effects volume' }), {
          target: { value: '60' },
        });
        fireEvent.click(dialog.getByRole('button', { name: 'Mute sound (M)' }));
        const blood = dialog.getByRole<HTMLInputElement>('checkbox', { name: 'Exaggerated blood' });
        expect(blood.checked).toBe(false);
        fireEvent.click(blood);
        fireEvent.click(dialog.getByRole('checkbox', { name: 'Easy specials' }));
        // The example: the player's LP special (Kavis by default) and the motion it replaces.
        expect(dialog.getByText('Sound Wave')).toBeTruthy();
        expect(dialog.getByText('(instead of ↓ ↓ → + LP)')).toBeTruthy();
        fireEvent.click(dialog.getByRole('button', { name: 'Done' }));
        expect(onVolume.mock.calls).toEqual([
          ['musicVolume', 35],
          ['effectsVolume', 60],
        ]);
        expect(onToggleMute).toHaveBeenCalledOnce();
        expect(onExaggeratedBlood).toHaveBeenCalledWith(true);
        expect(onEasySpecials).toHaveBeenCalledWith(true);
        expect(onClose).toHaveBeenCalledOnce();
      } finally {
        unmount();
      }
    } finally {
      Reflect.deleteProperty(proto, 'showModal');
      Reflect.deleteProperty(proto, 'close');
    }
  });

  it('defaults old saves to no blood or easy specials and keeps both after reload and progress reset', async () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { playerId: 'marcelo' }, version: 1 }));
      await useSaveStore.persist.rehydrate();
      expect(useSaveStore.getState()).toMatchObject({ exaggeratedBlood: false, easySpecials: false });
      useSaveStore.getState().setExaggeratedBlood(true);
      useSaveStore.getState().setEasySpecials(true);
      const saved = localStorage.getItem(STORAGE_KEY) ?? '';
      useSaveStore.setState(initialSave);
      localStorage.setItem(STORAGE_KEY, saved);
      await useSaveStore.persist.rehydrate();
      expect(useSaveStore.getState()).toMatchObject({ exaggeratedBlood: true, easySpecials: true });
      useSaveStore.getState().resetSave();
      expect(useSaveStore.getState()).toMatchObject({ exaggeratedBlood: true, easySpecials: true });
    } finally {
      useSaveStore.setState(initialSave);
      localStorage.removeItem(STORAGE_KEY);
    }
  });
});

describe('Portuguese', () => {
  afterEach(() => localStorage.removeItem(LANGUAGE_STORAGE_KEY));

  it('follows the language picked on the hub, fighter content included', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    render(
      <TitleScreen
        save={initialSave}
        onArcade={vi.fn()}
        onHowTo={vi.fn()}
        onDemo={vi.fn()}
        onSettings={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    expect(screen.getByText('Amigos · Socos · Uma tarde divertida')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Opções' })).toBeTruthy();
    cleanup();

    render(
      <PauseMenu
        fighterId="marcelo"
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onQuit={vi.fn()}
        onSettings={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Golpes' }));
    expect(screen.getByText('Golpes de Marcelo')).toBeTruthy();
    expect(screen.getByText('Canhão de Dados')).toBeTruthy();
  });
});

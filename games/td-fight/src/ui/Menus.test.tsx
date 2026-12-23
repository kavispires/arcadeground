// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PauseMenu } from './Menus';
import { useGamepadMenu } from './useGamepadMenu';

let restoreGetGamepads: (() => void) | undefined;
afterEach(cleanup);
afterEach(() => {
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
      muted={false}
      onToggleMute={vi.fn()}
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
        muted={false}
        onToggleMute={vi.fn()}
      />,
    );

    const controlsTab = screen.getByRole('tab', { name: 'Controls' });
    const movesTab = screen.getByRole('tab', { name: 'Moves' });
    expect(controlsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByText('Water Cannon')).toBeNull();

    fireEvent.keyDown(controlsTab, { key: 'ArrowRight' });

    expect(movesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(movesTab);
    expect(screen.getByText('Water Cannon')).toBeTruthy();
    expect(screen.getByText('← → → + LP')).toBeTruthy();
    expect(screen.getByText('Signature combo')).toBeTruthy();
  });

  it('opens the moves tab when selected', () => {
    render(
      <PauseMenu
        fighterId="flaviane"
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onQuit={vi.fn()}
        muted={false}
        onToggleMute={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Moves' }));

    expect(screen.getByText('Mug Toss')).toBeTruthy();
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
        'Sound on (M)': [50, 120],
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
    expect(screen.getByText('Water Cannon')).toBeTruthy();
  });
});

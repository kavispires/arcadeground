import { useEffect, useRef } from 'react';
import { connectedGamepad, padDirections, padPressed } from './gamepad';

type Direction = keyof ReturnType<typeof padDirections>;
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

function nearestControl(controls: HTMLElement[], current: HTMLElement, direction: Direction) {
  const rect = current.getBoundingClientRect();
  const horizontal = direction === 'left' || direction === 'right';
  const sign = direction === 'left' || direction === 'up' ? -1 : 1;
  let nearest: HTMLElement | undefined;
  let best = Infinity;
  for (const control of controls) {
    if (control === current) continue;
    const other = control.getBoundingClientRect();
    const x = other.x + other.width / 2 - (rect.x + rect.width / 2);
    const y = other.y + other.height / 2 - (rect.y + rect.height / 2);
    const forward = sign * (horizontal ? x : y);
    if (forward <= 1) continue;
    const sideways = Math.abs(horizontal ? y : x);
    const score = forward + 3 * sideways;
    if (score < best) {
      nearest = control;
      best = score;
    }
  }
  return nearest;
}

/** `onNavigate` fires when the pad moves the highlight or changes a select/slider value. */
export function useGamepadMenu(enabled: boolean, onNavigate?: () => void) {
  const active = useRef(enabled);
  active.current = enabled;
  const navigated = useRef(onNavigate);
  navigated.current = onNavigate;

  useEffect(() => {
    let raf: number;
    let held = new Set<string>();
    let highlighted: HTMLElement | undefined;
    let editing: HTMLSelectElement | HTMLInputElement | undefined;

    const stopEditing = () => {
      editing?.removeAttribute('data-pad-editing');
      editing = undefined;
    };

    const clearHighlight = () => {
      highlighted?.removeAttribute('data-pad-focus');
      highlighted = undefined;
      stopEditing();
    };

    const focus = (control: HTMLElement) => {
      if (highlighted !== control) clearHighlight();
      highlighted = control;
      control.setAttribute('data-pad-focus', '');
      control.focus();
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pad = connectedGamepad();
      const directions = padDirections(pad);
      const next = new Set<string>(DIRECTIONS.filter((key) => directions[key]));
      if (padPressed(pad, 0)) next.add('confirm');
      if (padPressed(pad, 1)) next.add('back');
      const pressed = (key: string) => next.has(key) && !held.has(key);
      const confirm = pressed('confirm');
      const back = pressed('back');
      const direction = DIRECTIONS.find(pressed);
      held = next;

      if (!active.current || !pad || document.activeElement !== highlighted) clearHighlight();
      if (!active.current || document.hidden || (!confirm && !back && !direction)) return;

      const scope =
        document.querySelector<HTMLElement>('dialog[open][data-pad-modal]') ??
        document.querySelector<HTMLElement>('[data-pad-modal]') ??
        document.querySelector('main');
      if (!scope) return;
      const controls = Array.from(
        scope.querySelectorAll<HTMLElement>('button:enabled, select:enabled, input:enabled, a[href]'),
      ).filter(
        (control) =>
          (control.tabIndex >= 0 || control.getAttribute('role') === 'tab') &&
          control.getClientRects().length > 0 &&
          getComputedStyle(control).visibility === 'visible',
      );
      const current =
        controls.find((control) => control === document.activeElement) ??
        controls.find((control) => control.hasAttribute('data-pad-default')) ??
        controls[0];
      if (!current) return;
      focus(current);

      if (editing) {
        if (confirm || back) {
          stopEditing();
        } else if (direction) {
          const step = direction === 'up' || direction === 'left' ? -1 : 1;
          if (editing instanceof HTMLSelectElement) {
            const index = editing.selectedIndex + step;
            if (index >= 0 && index < editing.options.length && !editing.options[index].disabled) {
              editing.selectedIndex = index;
              editing.dispatchEvent(new Event('input', { bubbles: true }));
              navigated.current?.();
            }
          } else {
            if (step < 0) editing.stepDown();
            else editing.stepUp();
            editing.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      } else if (confirm) {
        if (
          current instanceof HTMLSelectElement ||
          (current instanceof HTMLInputElement && current.type === 'range')
        ) {
          editing = current;
          editing.setAttribute('data-pad-editing', '');
        } else {
          current.click();
        }
      } else if (back) {
        controls.find((control) => control.hasAttribute('data-pad-back'))?.click();
      } else if (direction) {
        const target = nearestControl(controls, current, direction);
        if (target) {
          focus(target);
          navigated.current?.();
        }
      }
    };

    raf = requestAnimationFrame(loop);
    window.addEventListener('pointerdown', clearHighlight);
    window.addEventListener('keydown', clearHighlight);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', clearHighlight);
      window.removeEventListener('keydown', clearHighlight);
      clearHighlight();
    };
  }, []);
}

import type { Language } from '@shared/i18n';
import type { Binding, ControlRow } from '@shared/ui/controls';
import { COLLECT_BUTTON, MOVE_BUTTONS } from '../engine/moves';
import type { FaceButton } from '../engine/types';
import { MOVE_NAMES } from '../i18n/content';
import type { JosistasText } from '../i18n/text';

/** Keyboard face buttons: an I / J / K / L diamond mirroring the pad (I = Y, J = X, K = A, L = B). */
export const FACE_KEYS: Record<FaceButton, string> = { Y: 'I', X: 'J', A: 'K', B: 'L' };

/** Signature moves played on a face button, in the order stages introduce them (Freeze rides the pass). */
export type ButtonMove = keyof typeof MOVE_BUTTONS;
export const BUTTON_MOVES: readonly ButtonMove[] = ['sip', 'across', 'slam'];

/**
 * Pass / Tira / Bota (and Freeze) are the shared movement row (arrows, WASD, D-pad, swipes); these are the
 * extra buttons. A only collects colour balls.
 */
export type ControlAction = ButtonMove | 'collect' | 'pause' | 'mute';

export function faceBinding(button: FaceButton): Binding {
  return { keyboard: [FACE_KEYS[button]], xbox: [button], touch: [button] };
}

export function controlBindings(touch: JosistasText['touch']): Record<ControlAction, Binding> {
  return {
    sip: faceBinding(MOVE_BUTTONS.sip),
    across: faceBinding(MOVE_BUTTONS.across),
    slam: faceBinding(MOVE_BUTTONS.slam),
    collect: faceBinding(COLLECT_BUTTON),
    pause: { keyboard: ['P', 'Esc', 'Enter'], xbox: ['Start'], touch: [touch.pause] },
    mute: { keyboard: ['M'], xbox: [], touch: [] },
  };
}

export const SUMMARY_ACTIONS: readonly ControlAction[] = [...BUTTON_MOVES, 'collect', 'pause'];

function isButtonMove(action: ControlAction): action is ButtonMove {
  return (BUTTON_MOVES as readonly string[]).includes(action);
}

export function controlRows(
  text: JosistasText,
  language: Language,
  actions: readonly ControlAction[],
): ControlRow[] {
  const bindings = controlBindings(text.touch);
  return actions.map((action) => ({
    label: isButtonMove(action) ? MOVE_NAMES[language][action] : text.controls[action],
    binding: bindings[action],
  }));
}

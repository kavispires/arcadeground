import type { Binding, ControlRow } from '@shared/ui/controls';
import type { JosistasText } from '../i18n/text';

/** Pass / Tira / Bota are the shared movement row (arrows, WASD, D-pad, swipes); these are the extra buttons. */
export type ControlAction = 'pause' | 'mute';

export function controlBindings(touch: JosistasText['touch']): Record<ControlAction, Binding> {
  return {
    pause: { keyboard: ['P', 'Esc', 'Enter'], xbox: ['Start'], touch: [touch.pause] },
    mute: { keyboard: ['M'], xbox: [], touch: [] },
  };
}

export const SUMMARY_ACTIONS: readonly ControlAction[] = ['pause'];

export function controlRows(text: JosistasText, actions: readonly ControlAction[]): ControlRow[] {
  const bindings = controlBindings(text.touch);
  return actions.map((action) => ({ label: text.controls[action], binding: bindings[action] }));
}

import { setControls } from './controls';

/** Standard-mapping gamepad (Xbox layout) helpers shared by every game. */
export const PAD_START = 9;
const STICK_DEADZONE = 0.35;

// Buttons down at the last poll, per pad. Null until a pad is first seen.
let lastPressed: boolean[] | null = null;

/**
 * The first connected pad. A fresh button press switches the shown instructions to Xbox; a button that is
 * already down when the pad is first seen, or stays down (a stuck D-pad), doesn't, so keyboard and touch
 * can still take the choice back.
 */
export function connectedGamepad() {
  const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : undefined;
  const pad = Array.from(pads ?? []).find((candidate) => candidate?.connected) ?? null;
  const pressed = pad ? pad.buttons.map((button) => button.pressed) : null;
  if (pressed && lastPressed && pressed.some((down, index) => down && !lastPressed?.[index])) {
    setControls('xbox');
  }
  lastPressed = pressed;
  return pad;
}

export function padPressed(pad: Gamepad | null, index: number): boolean {
  return pad?.buttons[index]?.pressed ?? false;
}

export function padDirections(pad: Gamepad | null) {
  const [x = 0, y = 0] = pad?.axes ?? [];
  return {
    up: padPressed(pad, 12) || y < -STICK_DEADZONE,
    down: padPressed(pad, 13) || y > STICK_DEADZONE,
    left: padPressed(pad, 14) || x < -STICK_DEADZONE,
    right: padPressed(pad, 15) || x > STICK_DEADZONE,
  };
}

/** Standard-mapping gamepad (Xbox layout) helpers shared by every game. */
export const PAD_START = 9;
const STICK_DEADZONE = 0.35;

export function connectedGamepad() {
  const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : undefined;
  return Array.from(pads ?? []).find((pad) => pad?.connected) ?? null;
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

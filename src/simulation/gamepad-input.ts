import { clamp } from './flight-atmosphere';

export interface GamepadFlightAxes {
  readonly rollAxis: number;
  readonly pitchAxis: number;
  readonly rudderAxis: number;
  readonly throttleAxis: number;
}

export interface GamepadState extends GamepadFlightAxes {
  readonly lookX: number;
  readonly lookY: number;
  readonly pressed: readonly boolean[];
}

const STICK_DEADZONE = 0.12;
const TRIGGER_DEADZONE = 0.04;
const BUTTON_PRESS = 0.5;

export const GAMEPAD_BUTTON = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  leftBumper: 4,
  rightBumper: 5,
  leftTrigger: 6,
  rightTrigger: 7,
  dpadLeft: 14,
  dpadRight: 15,
} as const;

function stick(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  const magnitude = Math.abs(value);
  if (magnitude <= STICK_DEADZONE) return 0;
  return clamp(Math.sign(value) * ((magnitude - STICK_DEADZONE) / (1 - STICK_DEADZONE)), -1, 1);
}

function trigger(button: GamepadButton | undefined): number {
  const value = button?.value ?? 0;
  if (!Number.isFinite(value) || value <= TRIGGER_DEADZONE) return 0;
  return clamp((value - TRIGGER_DEADZONE) / (1 - TRIGGER_DEADZONE), 0, 1);
}

function availableGamepads(): readonly (Gamepad | null)[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return [];
  return navigator.getGamepads();
}

/**
 * Reads the first connected standard-mapping controller.
 *
 * Xbox / standard mapping reports the left stick as -1 when pushed up. A flight
 * control pitches the nose down when pushed forward, so the vertical axis is
 * intentionally inverted: stick up = nose down, stick down = nose up.
 * The right stick is left free for camera look (up = look up, right = look right);
 * yaw moves to the shoulder buttons and D-pad.
 */
export function readGamepadState(
  pads: readonly (Gamepad | null)[] = availableGamepads(),
): GamepadState | null {
  const pad = pads.find((candidate) => candidate?.connected === true);
  if (!pad) return null;
  const axes = pad.axes;
  const buttons = Array.from(pad.buttons ?? []);
  const pressed = buttons.map(
    (button) => button?.pressed === true || (button?.value ?? 0) >= BUTTON_PRESS,
  );
  const held = (index: number) => pressed[index] === true;
  const yaw =
    (held(GAMEPAD_BUTTON.rightBumper) ? 1 : 0) -
    (held(GAMEPAD_BUTTON.leftBumper) ? 1 : 0) +
    (held(GAMEPAD_BUTTON.dpadRight) ? 1 : 0) -
    (held(GAMEPAD_BUTTON.dpadLeft) ? 1 : 0);
  return {
    rollAxis: stick(axes[0]),
    pitchAxis: stick(axes[1]),
    rudderAxis: clamp(yaw, -1, 1),
    throttleAxis: clamp(
      trigger(buttons[GAMEPAD_BUTTON.rightTrigger]) - trigger(buttons[GAMEPAD_BUTTON.leftTrigger]),
      -1,
      1,
    ),
    lookX: stick(axes[2]),
    lookY: stick(axes[3]),
    pressed,
  };
}

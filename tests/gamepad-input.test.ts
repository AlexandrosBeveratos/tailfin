import { describe, expect, it } from 'vitest';
import { GAMEPAD_BUTTON, readGamepadState } from '@/simulation/gamepad-input';

function pad(options: {
  axes?: readonly number[];
  buttons?: readonly { pressed?: boolean; value?: number }[];
  connected?: boolean;
}): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, index) => {
    const button = options.buttons?.[index] ?? {};
    return {
      pressed: button.pressed ?? (button.value ?? 0) >= 0.5,
      touched: false,
      value: button.value ?? (button.pressed ? 1 : 0),
    };
  });
  return {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    index: 0,
    connected: options.connected ?? true,
    timestamp: 0,
    mapping: 'standard',
    axes: options.axes ?? [0, 0, 0, 0],
    buttons,
    vibrationActuator: null,
  } as unknown as Gamepad;
}

describe('Xbox / standard gamepad input', () => {
  it('ignores missing or disconnected controllers', () => {
    expect(readGamepadState([])).toBeNull();
    expect(readGamepadState([null])).toBeNull();
    expect(readGamepadState([pad({ connected: false })])).toBeNull();
  });

  it('reads sticks, applies a deadzone, inverts pitch, and leaves the right stick for camera look', () => {
    const state = readGamepadState([pad({ axes: [0.8, -0.7, 0.5, -0.25] })]);
    expect(state).not.toBeNull();
    expect(state!.rollAxis).toBeCloseTo((0.8 - 0.12) / 0.88, 6);
    expect(state!.pitchAxis).toBeCloseTo(-((0.7 - 0.12) / 0.88), 6);
    expect(state!.rudderAxis).toBe(0);
    expect(state!.lookX).toBeCloseTo((0.5 - 0.12) / 0.88, 6);
    expect(state!.lookY).toBeCloseTo(-((0.25 - 0.12) / 0.88), 6);

    const down = readGamepadState([pad({ axes: [0, 0.7, 0, 0] })])!;
    expect(down.pitchAxis).toBeGreaterThan(0);

    const centered = readGamepadState([pad({ axes: [0.05, -0.08, 0.1, 0] })])!;
    expect(centered.rollAxis).toBe(0);
    expect(centered.pitchAxis).toBe(0);
    expect(centered.rudderAxis).toBe(0);
    expect(centered.lookX).toBe(0);
    expect(centered.lookY).toBe(0);
  });

  it('reads analog triggers as throttle and maps button presses', () => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    buttons[GAMEPAD_BUTTON.rightTrigger] = { pressed: false, value: 1 };
    buttons[GAMEPAD_BUTTON.leftTrigger] = { pressed: false, value: 0.2 };
    buttons[GAMEPAD_BUTTON.a] = { pressed: true, value: 1 };
    buttons[GAMEPAD_BUTTON.x] = { pressed: false, value: 0.8 };
    const state = readGamepadState([pad({ buttons })])!;
    expect(state.throttleAxis).toBeCloseTo(1 - (0.2 - 0.04) / 0.96, 6);
    expect(state.pressed[GAMEPAD_BUTTON.a]).toBe(true);
    expect(state.pressed[GAMEPAD_BUTTON.b]).toBe(false);
    expect(state.pressed[GAMEPAD_BUTTON.x]).toBe(true);

    const brake = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    brake[GAMEPAD_BUTTON.leftTrigger] = { pressed: true, value: 1 };
    expect(readGamepadState([pad({ buttons: brake })])!.throttleAxis).toBe(-1);
  });

  it('maps shoulder buttons and the D-pad to yaw', () => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    buttons[GAMEPAD_BUTTON.rightBumper] = { pressed: true, value: 1 };
    expect(readGamepadState([pad({ buttons })])!.rudderAxis).toBe(1);
    buttons[GAMEPAD_BUTTON.leftBumper] = { pressed: true, value: 1 };
    expect(readGamepadState([pad({ buttons })])!.rudderAxis).toBe(0);
    buttons[GAMEPAD_BUTTON.leftBumper] = { pressed: false, value: 0 };
    buttons[GAMEPAD_BUTTON.dpadLeft] = { pressed: true, value: 1 };
    expect(readGamepadState([pad({ buttons })])!.rudderAxis).toBe(0);
    buttons[GAMEPAD_BUTTON.rightBumper] = { pressed: false, value: 0 };
    expect(readGamepadState([pad({ buttons })])!.rudderAxis).toBe(-1);
  });
});

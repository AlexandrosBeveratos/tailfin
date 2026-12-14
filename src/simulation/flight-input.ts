import { CAMERA_MODE_BY_SHOT } from '@/config/constants';
import type { CameraMode } from '@/contracts';
import { clamp } from './flight-atmosphere';
import {
  GAMEPAD_BUTTON,
  type GamepadFlightAxes,
  type GamepadState,
  readGamepadState,
} from './gamepad-input';
import type { MotionControls } from './flight-model';

export function readManualFlightAxes(
  keysDown: ReadonlySet<string>,
  gamepad?: GamepadFlightAxes | null,
): MotionControls {
  const bankLeft = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
  const bankRight = keysDown.has('KeyD') || keysDown.has('ArrowRight');
  const pitchUp = keysDown.has('ArrowUp') || keysDown.has('KeyW');
  const pitchDown = keysDown.has('ArrowDown') || keysDown.has('KeyS');
  const speedUp = keysDown.has('Equal');
  const speedDown = keysDown.has('Minus');
  return {
    level: keysDown.has('KeyL'),
    rollAxis: clamp((bankRight ? 1 : 0) - (bankLeft ? 1 : 0) + (gamepad?.rollAxis ?? 0), -1, 1),
    pitchAxis: clamp((pitchUp ? 1 : 0) - (pitchDown ? 1 : 0) + (gamepad?.pitchAxis ?? 0), -1, 1),
    throttleAxis: clamp(
      (speedUp ? 1 : 0) - (speedDown ? 1 : 0) + (gamepad?.throttleAxis ?? 0),
      -1,
      1,
    ),
    rudderAxis: clamp(
      (keysDown.has('KeyE') ? 1 : 0) - (keysDown.has('KeyQ') ? 1 : 0) + (gamepad?.rudderAxis ?? 0),
      -1,
      1,
    ),
  };
}

export interface FlightInputBindings {
  sampleKeys(dt: number): ReadonlySet<string>;
  sampleGamepad(): GamepadState;
  clear(): void;
  dispose(): void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.closest('dialog[open], [contenteditable=""], [contenteditable="true"]') !== null
  );
}

export function bindFlightInputListeners(params: {
  domElement: HTMLElement;
  isPaused: () => boolean;
  isDisposed: () => boolean;
  isControlled?: () => boolean;
  getCameraMode: () => CameraMode;
  onSelectCameraMode: (mode: CameraMode) => void;
  onToggleAutopilot: () => void;
  onCycleFlaps: () => void;
  onToggleGear?: () => void;
  hasRetractableGear?: () => boolean;
  onCycleCameraMode?: () => void;
  onPointerDrag: (dx: number, dy: number) => void;
  onWheelZoom: (deltaY: number) => void;
}): FlightInputBindings {
  const {
    domElement,
    isPaused,
    isDisposed,
    getCameraMode,
    onSelectCameraMode,
    onToggleAutopilot,
    onCycleFlaps,
    onToggleGear,
    onCycleCameraMode,
    onPointerDrag,
    onWheelZoom,
  } = params;

  const acceptsInput = () => {
    if (!isDisposed() && (params.isControlled?.() ?? true)) return true;
    onWindowBlur();
    return false;
  };
  const keysDown = new Set<string>();
  const pending = new Set<string>();
  const NO_GAMEPAD_STATE: GamepadState = {
    rollAxis: 0,
    pitchAxis: 0,
    rudderAxis: 0,
    throttleAxis: 0,
    lookX: 0,
    lookY: 0,
    pressed: [],
  };
  let previousGamepadButtons: readonly boolean[] = [];

  // A press and release can both arrive between two rendered frames.
  const sampleKeys = (dt: number): ReadonlySet<string> => {
    if (!acceptsInput()) return keysDown;
    if (dt <= 0 && isPaused()) {
      keysDown.clear();
      pending.clear();
    }
    if (!pending.size || dt <= 0) return keysDown;
    const sampled = new Set([...keysDown, ...pending]);
    pending.clear();
    return sampled;
  };

  const sampleGamepad = (): GamepadState => {
    const state = readGamepadState();
    if (!state) {
      previousGamepadButtons = [];
      return NO_GAMEPAD_STATE;
    }
    const active = acceptsInput() && !isPaused();
    if (active) {
      const edge = (index: number) =>
        state.pressed[index] === true && previousGamepadButtons[index] !== true;
      if (edge(GAMEPAD_BUTTON.a)) onToggleAutopilot();
      if (edge(GAMEPAD_BUTTON.b)) onCycleFlaps();
      if (edge(GAMEPAD_BUTTON.x)) {
        if (onToggleGear && (params.hasRetractableGear?.() ?? false)) onToggleGear();
        else onCycleFlaps();
      }
      if (edge(GAMEPAD_BUTTON.y)) onCycleCameraMode?.();
    }
    previousGamepadButtons = state.pressed;
    return active ? state : NO_GAMEPAD_STATE;
  };
  let activePointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!acceptsInput() || isTypingTarget(event.target)) return;
    if (
      event.isComposing ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return;

    const code = event.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      event.preventDefault();
    }

    if (event.repeat) return;
    if (
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyQ' ||
      code === 'KeyE' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'KeyW' ||
      code === 'KeyS' ||
      code === 'Equal' ||
      code === 'Minus' ||
      code === 'KeyL'
    ) {
      if (isPaused()) return;
      pending.add(code);
    }
    keysDown.add(code);

    if (code.startsWith('Digit')) {
      const digit = Number(code.slice(5));
      const mode = CAMERA_MODE_BY_SHOT[digit];
      if (mode) onSelectCameraMode(mode);
      return;
    }

    if (code === 'KeyP') {
      onToggleAutopilot();
      return;
    }

    if (code === 'KeyG') {
      if (onToggleGear && (params.hasRetractableGear?.() ?? false)) onToggleGear();
      else onCycleFlaps();
      return;
    }

    if (code === 'KeyX') {
      onCycleFlaps();
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    keysDown.delete(event.code);
  };

  const endDrag = (): void => {
    const id = activePointerId;
    if (id === null) return;
    activePointerId = null;
    try {
      domElement.releasePointerCapture(id);
    } catch {
      // Focus loss and synthetic input can end capture ahead of the browser event.
    }
  };

  const onWindowBlur = (): void => {
    keysDown.clear();
    pending.clear();
    previousGamepadButtons = [];
    endDrag();
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (!acceptsInput() || event.button !== 0 || activePointerId !== null) return;
    activePointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    try {
      domElement.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!acceptsInput() || activePointerId !== event.pointerId) return;
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    onPointerDrag(dx, dy);
  };

  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId === activePointerId) endDrag();
  };

  const onWheel = (event: WheelEvent): void => {
    if (!acceptsInput() || getCameraMode() === 'cockpit') return;
    event.preventDefault();
    onWheelZoom(event.deltaY);
  };

  const onFocus = (event: FocusEvent) => {
    if (isTypingTarget(event.target)) onWindowBlur();
  };
  window.addEventListener('focusin', onFocus);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('pointercancel', onPointerUp);
  domElement.addEventListener('lostpointercapture', onPointerUp);
  domElement.addEventListener('wheel', onWheel, { passive: false });

  return {
    sampleKeys,
    sampleGamepad,
    clear: onWindowBlur,
    dispose: () => {
      onWindowBlur();
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerUp);
      domElement.removeEventListener('pointercancel', onPointerUp);
      domElement.removeEventListener('lostpointercapture', onPointerUp);
      domElement.removeEventListener('wheel', onWheel);
    },
  };
}

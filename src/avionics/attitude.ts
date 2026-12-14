import type { FlightTelemetry } from '@/contracts';

type Attitude = Pick<FlightTelemetry, 'rollDeg' | 'pitchDeg'>;

/** Match a canvas unit on each axis to the same length on the physical panel. */
export function panelScaleY(mmWidth: number, mmHeight: number, pxWidth: number, pxHeight: number) {
  return (mmWidth * pxHeight) / (mmHeight * pxWidth);
}

/** Track by value because the simulator reuses its telemetry object. */
export function trackAttitude() {
  let roll = NaN;
  let pitch = NaN;
  return (frame: Attitude) => {
    const changed = frame.rollDeg !== roll || frame.pitchDeg !== pitch;
    roll = frame.rollDeg;
    pitch = frame.pitchDeg;
    return changed;
  };
}

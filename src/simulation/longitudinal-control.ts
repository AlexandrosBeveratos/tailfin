import type { FixedWingProfile } from '@/config/flight-profiles';
import type { TurnResponse } from '@/contracts';
import { clamp, damp, DEG_TO_RAD } from './flight-atmosphere';

const RESPONSE = { gentle: 0.7, standard: 1, quick: 1.25 };
const DESCENT_RATIO = 0.8;

interface LongitudinalStep {
  dt: number;
  pitchAxis: number;
  tuning: FixedWingProfile['lateral'];
  response: TurnResponse;
  autoLevel: boolean;
  gustRad: number;
}

/** Nose-up is positive. Mirrors the roll controller so both axes share the same feel. */
export class LongitudinalControl {
  pitchRad = 0;
  pitchRateRadS = 0;
  private heldSeconds = 0;
  private lastAxis = 0;
  private holdRad: number | null = null;

  reset(pitchRad = 0) {
    this.pitchRad = pitchRad;
    this.pitchRateRadS = 0;
    this.heldSeconds = 0;
    this.lastAxis = 0;
    this.holdRad = null;
  }

  step(input: LongitudinalStep): number {
    const { dt, pitchAxis, tuning, response, autoLevel, gustRad } = input;
    if (dt <= 0) return this.pitchRad;
    const scale = RESPONSE[response];
    const rate = tuning.rate * scale * DEG_TO_RAD;
    const acceleration = tuning.acceleration * scale * DEG_TO_RAD;
    const limitUp = tuning.bank * DEG_TO_RAD;
    const limitDown = limitUp * DESCENT_RATIO;
    if (pitchAxis !== this.lastAxis) this.heldSeconds = 0;
    this.lastAxis = pitchAxis;

    if (pitchAxis || autoLevel) this.holdRad = null;
    else if (this.holdRad === null) {
      // Capture the attitude at control release, including the remaining stopping distance.
      const p = this.pitchRateRadS;
      this.holdRad = clamp(
        this.pitchRad + (p * Math.abs(p)) / (2 * acceleration),
        -limitDown,
        limitUp,
      );
    }

    const count = Math.ceil(dt * 120);
    const h = dt / count;
    for (let i = 0; i < count; i++) {
      let target: number;
      let maxRate = rate * 0.78;
      if (pitchAxis) {
        target = pitchAxis > 0 ? limitUp : -limitDown;
        const t = Math.max(0, Math.min(1, (this.heldSeconds + 0.5 * h) / tuning.ramp));
        const authority = 0.38 + 0.62 * t * t * (3 - 2 * t);
        const recovery = clamp((-pitchAxis * this.pitchRad) / (8 * DEG_TO_RAD), 0, 1);
        maxRate = rate * Math.max(authority, recovery);
        this.heldSeconds += h;
      } else {
        target = autoLevel ? 0 : (this.holdRad ?? 0);
      }
      const error = clamp(target, -limitDown, limitUp) + gustRad - this.pitchRad;
      const desiredRate = clamp(error * tuning.gain, -maxRate, maxRate);
      const p = this.pitchRateRadS;
      const delta = clamp(
        damp(p, desiredRate, 1 / tuning.lag, h) - p,
        -acceleration * h,
        acceleration * h,
      );
      this.pitchRateRadS += delta;
      this.pitchRad += (p + this.pitchRateRadS) * 0.5 * h;
    }
    return this.pitchRad;
  }
}

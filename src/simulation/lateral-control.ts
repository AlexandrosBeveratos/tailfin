import type { FixedWingProfile } from '@/config/flight-profiles';
import type { TurnResponse } from '@/contracts';
import { clamp, damp, DEG_TO_RAD, GRAVITY, wrapAngleRad } from './flight-atmosphere';

const RESPONSE = { gentle: 0.7, standard: 1, quick: 1.25 };

interface LateralStep {
  dt: number;
  speedMps: number;
  rollAxis: number;
  rudderAxis: number;
  gustRad: number;
  autopilotBankRad: number | null;
  tuning: FixedWingProfile['lateral'];
  response: TurnResponse;
  autoLevel: boolean;
  level: boolean;
}

/** Right bank and right pedal are positive. Yaw increases to the left. */
export class LateralControl {
  trackYawRad = 0;
  bankRightRad = 0;
  rollRateRadS = 0;
  aileron = 0;
  rudder = 0;
  private pedal = 0;
  private noseRightRad = 0;
  private heldSeconds = 0;
  private lastAxis = 0;
  private holdRad: number | null = null;

  get yawRad() {
    return wrapAngleRad(this.trackYawRad - this.noseRightRad);
  }

  reset(trackYawRad: number, bankRightRad = 0) {
    this.trackYawRad = trackYawRad;
    this.bankRightRad = bankRightRad;
    this.rollRateRadS = this.aileron = this.rudder = 0;
    this.pedal = this.noseRightRad = 0;
    this.heldSeconds = this.lastAxis = 0;
    this.holdRad = null;
  }

  /** Advance the attitude and return the mean track for this frame's displacement. */
  step(input: LateralStep) {
    const { dt, speedMps, rudderAxis, gustRad, autopilotBankRad, level } = input;
    if (dt <= 0) return this.trackYawRad;
    const { tuning } = input;
    const manual = autopilotBankRad === null;
    const axis = manual && !level ? input.rollAxis : 0;
    const scale = RESPONSE[input.response];
    const rate = tuning.rate * scale * DEG_TO_RAD;
    const acceleration = tuning.acceleration * scale * DEG_TO_RAD;
    const limit = tuning.bank * DEG_TO_RAD;
    if (axis !== this.lastAxis) this.heldSeconds = 0;
    this.lastAxis = axis;

    if (!manual || axis || input.autoLevel) this.holdRad = null;
    else if (level) this.holdRad = 0;
    else if (this.holdRad === null) {
      // Capture the bank at roll arrest, including the remaining stopping distance.
      const p = this.rollRateRadS;
      this.holdRad = clamp(
        this.bankRightRad + (p * Math.abs(p)) / (2 * acceleration),
        -limit,
        limit,
      );
    }

    const count = Math.ceil(dt * 120);
    const h = dt / count;
    let turn = 0;
    for (let i = 0; i < count; i++) {
      this.pedal = damp(this.pedal, rudderAxis, 8, h);
      this.noseRightRad = damp(this.noseRightRad, this.pedal * tuning.pedal * DEG_TO_RAD, 5, h);
      const bank = this.bankRightRad;
      let target = autopilotBankRad ?? (this.holdRad ?? 0) + this.noseRightRad * 1.8;
      let maxRate = manual ? rate * 0.78 : tuning.autopilot * DEG_TO_RAD;
      if (axis) {
        target = axis * limit;
        // Opposite input can arrest a roll immediately, even on a short press.
        const t = Math.min(1, (this.heldSeconds + 0.5 * h) / tuning.ramp);
        const authority = 0.38 + 0.62 * t * t * (3 - 2 * t);
        const recovery = clamp((-axis * bank) / (8 * DEG_TO_RAD), 0, 1);
        maxRate = rate * Math.max(authority, recovery);
        this.heldSeconds += h;
      }
      const error = clamp(target, -limit, limit) + gustRad - bank;
      const desiredRate = clamp(error * tuning.gain, -maxRate, maxRate);
      const p = this.rollRateRadS;
      const delta = clamp(
        damp(p, desiredRate, 1 / tuning.lag, h) - p,
        -acceleration * h,
        acceleration * h,
      );
      this.rollRateRadS += delta;
      this.bankRightRad += (p + this.rollRateRadS) * 0.5 * h;

      // Surface demand includes roll damping. Steady bank needs little aileron.
      const demand = (0.42 * delta) / (acceleration * h) + (0.58 * this.rollRateRadS) / rate;
      this.aileron = damp(this.aileron, clamp(demand, -1, 1), 16, h);
      this.rudder = 0.18 * this.aileron + 0.65 * this.pedal;
      turn += (GRAVITY * Math.tan((bank + this.bankRightRad) * 0.5) * h) / Math.max(45, speedMps);
    }
    this.trackYawRad = wrapAngleRad(this.trackYawRad - turn);
    return this.trackYawRad + turn * 0.5;
  }
}

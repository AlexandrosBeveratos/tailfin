import { afterEach, describe, expect, it, vi } from 'vitest';
import { DisposableBag } from '@engine/core/disposable';
import { createG1000Avionics } from '@/avionics/g1000-system';
import { createAirbusDisplays } from '@/avionics/widebody-displays';
import { createInitialTelemetry } from '@/simulation/flight-atmosphere';

afterEach(() => vi.unstubAllGlobals());

function traceInstruments() {
  const angles: number[] = [];
  const noop = () => {};
  vi.stubGlobal('document', {
    createElement() {
      const canvas = { width: 0, height: 0, getContext: () => ctx };
      const scales: number[] = [];
      let scaleY = 1;
      const ctx = new Proxy(
        {
          save() {
            scales.push(scaleY);
          },
          restore() {
            scaleY = scales.pop() ?? 1;
          },
          scale(x: number, y: number) {
            scaleY *= y / x;
          },
          rotate(a: number) {
            // Project texture coordinates back to the actual glass in the aircraft mesh.
            const aspect =
              canvas.width === 2560
                ? 302 / 384 / (419 / 512)
                : canvas.width === 1024
                  ? 202 / 640 / (310 / 1024)
                  : 26 / 59 / (61 / 140);
            if (scaleY !== 1)
              angles.push(
                (-Math.atan2(Math.sin(a) * scaleY * aspect, Math.cos(a)) * 180) / Math.PI,
              );
          },
          createLinearGradient: () => ({ addColorStop: noop }),
          createRadialGradient: () => ({ addColorStop: noop }),
        },
        { get: (target, prop): unknown => Reflect.get(target, prop) ?? noop },
      );
      return canvas;
    },
  });
  return angles;
}

describe('Attitude under motion', () => {
  it('updates standby and primary instruments between map frames and after re-entry', () => {
    const angles = traceInstruments();
    const system = createG1000Avionics();
    const frame = createInitialTelemetry('swiss-alps', 0.7);
    try {
      system.update(0, 0, frame);
      const map = system.mfdTexture.version;
      const primary = system.pfdTexture.version;
      for (const roll of [28.4, 0, -19.6]) {
        angles.length = 0;
        frame.rollDeg = roll;
        system.update(0.01, 0.01, frame);
        expect(angles).toHaveLength(3);
        for (const indicated of angles) expect(indicated).toBeCloseTo(roll, 6);
        expect(system.mfdTexture.version).toBe(map);
      }
      frame.pitchDeg += 3;
      system.update(0.01, 0.04, frame);
      expect(system.pfdTexture.version).toBe(primary + 4);
      system.update(0.011, 0.051, frame);
      expect(system.mfdTexture.version).toBe(map + 1);
      frame.rollDeg = -9;
      system.update(0.01, 0.061, frame, false);
      expect(system.pfdTexture.version).toBe(primary + 5);
      system.update(0.01, 0.071, frame);
      expect(system.pfdTexture.version).toBe(primary + 6);
    } finally {
      system.dispose();
    }
  });
  it('keeps both widebody horizons on the current bank without repainting the control unit', () => {
    const angles = traceInstruments();
    const frame = createInitialTelemetry('swiss-alps', 0.7);
    const bag = new DisposableBag();
    const system = createAirbusDisplays(bag);
    try {
      system.update(frame, 0, true);
      const controls = system.readout.version;
      let elapsed = 0;
      for (const roll of [-28.2, 12.04, 0]) {
        angles.length = 0;
        frame.rollDeg = roll;
        elapsed += 1 / 60;
        system.update(frame, elapsed, false);
        expect(angles).toHaveLength(2);
        for (const indicated of angles) expect(indicated).toBeCloseTo(roll, 6);
        expect(system.readout.version).toBe(controls);
      }
      system.update(frame, 0.07, false);
      expect(system.readout.version).toBe(controls + 1);
    } finally {
      bag.dispose();
    }
  });
});

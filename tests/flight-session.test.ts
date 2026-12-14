import { Group, PerspectiveCamera, Quaternion, Vector3 } from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFlightActors } from '@/app/flight-actors';
import { preloadAircraft } from '@/app/preload-aircraft';
import { DEFAULT_FLIGHT_SETTINGS } from '@/config/constants';
import { DEFAULT_AIRCRAFT, FLEET, type AircraftId } from '@/config/fleet.catalog';
import { createTimedCourse } from '@/gameplay/timed-course';

type Preload = Parameters<typeof preloadAircraft>[1]['preload'];
const ids = Object.keys(FLEET) as AircraftId[];
const alternate = ids.find((id) => id !== DEFAULT_AIRCRAFT)!;

afterEach(() => vi.unstubAllGlobals());

describe('Aircraft bootstrap', () => {
  it('preloads only the requested model and forwards progress', async () => {
    const progress = vi.fn<(ratio: number) => void>();
    const preload = vi.fn<Preload>(async (_id: AircraftId, report?: (ratio: number) => void) => {
      report?.(1);
    });
    await expect(
      preloadAircraft(alternate, { preload }, { isDisposed: false }, progress),
    ).resolves.toBe(alternate);
    expect(preload).toHaveBeenCalledExactlyOnceWith(alternate, progress);
    expect(progress).toHaveBeenCalledWith(1);
  });

  it('recovers once when the shared airframe is unavailable', async () => {
    const preload = vi
      .fn<Preload>()
      .mockRejectedValueOnce(new Error('Bad model'))
      .mockResolvedValueOnce(undefined);
    const progress = vi.fn<(ratio: number) => void>();
    await expect(
      preloadAircraft(alternate, { preload }, { isDisposed: false }, progress),
    ).resolves.toBe(DEFAULT_AIRCRAFT);
    expect(preload.mock.calls).toEqual([
      [alternate, progress],
      [DEFAULT_AIRCRAFT, progress],
    ]);
  });

  it('never retries a failing default or starts new work after closure', async () => {
    const failure = new Error('Bad model');
    const preload = vi.fn<Preload>().mockRejectedValue(failure);
    await expect(
      preloadAircraft(
        DEFAULT_AIRCRAFT,
        { preload },
        { isDisposed: false },
        vi.fn<(ratio: number) => void>(),
      ),
    ).rejects.toBe(failure);
    await expect(
      preloadAircraft(
        alternate,
        { preload },
        { isDisposed: true },
        vi.fn<(ratio: number) => void>(),
      ),
    ).rejects.toBe(failure);
    expect(preload).toHaveBeenCalledTimes(2);
  });
});

describe('Flight actor binding', () => {
  it.each(ids)('hands over the controls, follows the new subject and resumes %s', (id) => {
    const events = new EventTarget();
    vi.stubGlobal('window', events);
    vi.stubGlobal('HTMLElement', class extends EventTarget {});
    const camera = new PerspectiveCamera(48, 16 / 9);
    const params = { ...DEFAULT_FLIGHT_SETTINGS, aircraft: id, autopilot: false };
    const density = vi.fn<Parameters<typeof createFlightActors>[4]>(() => 0.32);
    const { session, aircraft, flightDynamics } = createFlightActors(
      {
        domElement: new EventTarget() as HTMLElement,
        isPaused: () => false,
        sampleElevation: () => 0,
      },
      params,
      camera,
      (x, z) => ({ lat: 60 - z / 100_000, lon: 15 + x / 100_000 }),
      density,
    );
    try {
      flightDynamics.attachAircraft(new Group(), id);
      const dt = 1 / 60;
      session.step(dt, dt);
      expect(aircraft.position).toBe(flightDynamics.aircraftPosition);
      expect(aircraft.velocity).toBe(flightDynamics.aircraftVelocity);
      expect(aircraft.attitude).toBe(flightDynamics.aircraftQuaternion);
      expect(density).toHaveBeenCalledOnce();
      expect(flightDynamics.getTelemetry().tasKt).toBeCloseTo(FLEET[id].motion.cruiseKt, 0);
      const position = new Vector3(4000, 2000, 5000);
      const guest = {
        position,
        velocity: new Vector3(),
        attitude: new Quaternion(),
        step: vi.fn<typeof aircraft.step>(),
        applyOriginShift: vi.fn<typeof aircraft.applyOriginShift>((x: number, z: number) => {
          position.x -= x;
          position.z -= z;
        }),
        dispose: vi.fn<() => void>(),
      };
      session.join(guest);
      session.takeControl(guest);
      const prior = aircraft.position.clone();
      camera.position.set(17, 13, 9);
      const { lat, lon } = session.point;
      session.start(
        createTimedCourse({ gates: [{ lat, lon, radiusM: 1 }], limitSeconds: 2 }, session.point),
      );
      session.step(dt, dt * 2);
      expect(session.status.phase).toBe('completed');
      expect(guest.step).toHaveBeenCalledWith(dt, dt * 2, true);
      expect(aircraft.position.distanceTo(prior)).toBeGreaterThan(0);
      expect(camera.position.toArray()).toEqual([17, 13, 9]);
      const previous = aircraft.position.clone();
      session.applyOriginShift(20, 10);
      expect(aircraft.position.x).toBeCloseTo(previous.x - 20);
      expect(aircraft.position.z).toBeCloseTo(previous.z - 10);
      expect(guest.applyOriginShift).toHaveBeenCalledWith(20, 10);
      session.takeControl(aircraft);
      session.step(dt, dt * 3);
      expect(guest.step).toHaveBeenLastCalledWith(dt, dt * 3, false);
      expect(camera.position.toArray()).not.toEqual([17, 13, 9]);
      session.reset();
      expect(guest.dispose).toHaveBeenCalledOnce();
    } finally {
      session.dispose();
    }
  });
});

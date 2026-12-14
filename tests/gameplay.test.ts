import { describe, expect, it, vi } from 'vitest';
import { FlightSession, type SessionActor, type WorldPoint } from '@/gameplay/session';
import { createTimedCourse, type CourseGate } from '@/gameplay/timed-course';

const point = (lon: number, lat = 0): WorldPoint => ({ lon, lat, altM: 5000 });
const gate = (lon: number, lat = 0, radiusM = 10): CourseGate => ({ lon, lat, radiusM });
const course = (gates: CourseGate[], start = point(0), limitSeconds = 5) =>
  createTimedCourse({ gates, limitSeconds }, start);

describe('Timed geographic course', () => {
  it('intersects the path in order, including multiple small gates in one step', () => {
    const spec = [{ ...gate(0.001) }, { ...gate(0.0015) }];
    const run = course(spec);
    spec[0]!.lat = 30;
    run.step(0, point(0.002));
    expect(run.status()).toMatchObject({ phase: 'running', elapsedSeconds: 0, completed: 0 });
    run.step(1, point(0.002));
    expect(run.status()).toMatchObject({ phase: 'completed', completed: 2, total: 2 });
    expect(run.status().elapsedSeconds).toBeCloseTo(0.705, 3);
    const result = run.status();
    run.step(8, point(0));
    expect(run.status()).toEqual(result);
    const reverse = course([gate(0.0015), gate(0.001)]);
    reverse.step(1, point(0.002));
    expect(reverse.status().completed).toBe(1);
    reverse.step(1, point(0));
    expect(reverse.status().phase).toBe('completed');
  });

  it('can end inside a frame, counts the final fraction and freezes on timeout', () => {
    const run = course([gate(0.001), gate(0.002)], point(0), 1);
    run.step(2, point(0.003));
    expect(run.status()).toEqual({
      kind: 'timed-course',
      phase: 'failed',
      completed: 1,
      total: 2,
      elapsedSeconds: 1,
    });
    run.step(1, point(0.002));
    expect(run.status().phase).toBe('failed');
    const retry = course([gate(0.001), gate(0.002)], point(0), 1);
    retry.step(1, point(0.003));
    expect(retry.status().phase).toBe('completed');
  });

  it('crosses the antimeridian in either direction without crossing Greenwich', () => {
    for (const sign of [-1, 1]) {
      const start = point(179.999 * sign, 68);
      const end = point(-179.999 * sign, 68);
      const run = course([gate(180, 68), gate(0, 68)], start);
      run.step(1, end);
      expect(run.status().completed).toBe(1);
      expect(run.status().phase).toBe('running');
    }
  });

  it('resolves opposite sides of a 25 km gate near the polar boundary', () => {
    const northEast = point(1.7003894273927789, 84.65600401959075);
    const southEast = point(1.6180838742536154, 84.33814157743818);
    const circle = gate(0, 84.5, 25000);
    const inside = course([circle], northEast);
    const outside = course([circle], southEast);
    inside.step(0.1, northEast);
    outside.step(0.1, southEast);
    expect(inside.status().phase).toBe('completed');
    expect(outside.status().phase).toBe('running');
  });

  it('handles stationary actors, missed gates, and starts within the radius', () => {
    const run = course([gate(0), gate(0.001, 0.001)]);
    run.step(1, point(0));
    expect(run.status().completed).toBe(1);
    run.step(1, point(0.002));
    expect(run.status().completed).toBe(1);
    run.step(1, point(0.001, 0.002));
    expect(run.status().completed).toBe(1);
    run.step(1, point(0.001, 0));
    expect(run.status().phase).toBe('completed');
  });

  it('rejects invalid dimensions, non-numeric coordinates, sparse arrays and bad time limits', () => {
    for (const invalid of [
      gate(181),
      gate(0, -86),
      gate(0, 0, 0),
      gate(0, 0, 25_001),
      gate(Number.NaN),
      gate(0, 0, Infinity),
      { ...gate(0), lon: '0' } as unknown as CourseGate,
    ]) {
      expect(() => course([invalid])).toThrow('Invalid geographic gate');
    }
    for (const gates of [[], Array<CourseGate>(1), Array<CourseGate>(129).fill(gate(0))]) {
      expect(() => course(gates)).toThrow('Invalid');
    }
    for (const limit of [0, -1, Infinity, Number.NaN]) {
      expect(() => course([gate(0)], point(0), limit)).toThrow('Invalid timed course');
    }
  });
});

function actor(x = 0) {
  const position = { x, y: 5000, z: 0 };
  return {
    position,
    step: vi.fn<(dt: number, elapsed: number, controlled: boolean) => void>(
      (dt, _elapsed, controlled) => {
        position.x += dt * (controlled ? 100 : 50);
      },
    ),
    applyOriginShift: vi.fn<SessionActor['applyOriginShift']>((east: number, south: number) => {
      position.x -= east;
      position.z -= south;
    }),
    releaseControls: vi.fn<() => void>(),
    dispose: vi.fn<() => void>(),
  } satisfies SessionActor;
}

const locate = (x: number, z: number) => ({ lat: -z / 100_000, lon: x / 100_000 });

describe('Flight session and input ownership', () => {
  it('transfers control without stopping the former actor and rejects foreign actors', () => {
    const pilot = actor();
    const guest = actor(1000);
    const session = new FlightSession(pilot, locate);
    expect(() => session.takeControl(guest)).toThrow('Unknown');
    session.join(guest);
    expect(() => session.join(guest)).toThrow('Invalid');
    const dispose = vi.fn<() => void>();
    session.start({ ...course([gate(1)]), dispose });
    session.takeControl(pilot);
    expect(dispose).not.toHaveBeenCalled();
    session.takeControl(guest);
    expect(dispose).toHaveBeenCalledOnce();
    expect(pilot.releaseControls).toHaveBeenCalledOnce();
    expect(session.status.phase).toBe('free');
    const next = session.step(1, 1);
    expect(next).toMatchObject({ altM: 5000, lon: 0.011 });
    expect(pilot.step).toHaveBeenCalledWith(1, 1, false);
    expect(guest.step).toHaveBeenCalledWith(1, 1, true);
    session.leave(guest);
    expect(guest.releaseControls).toHaveBeenCalledOnce();
    expect(session.controlled).toBe(pilot);
    session.leave(guest);
    session.leave(pilot);
    session.dispose();
    session.dispose();
    expect(guest.dispose).toHaveBeenCalledOnce();
    expect(pilot.dispose).toHaveBeenCalledOnce();
    expect(() => session.join(guest)).toThrow('Invalid');
    expect(() => session.start(course([gate(1)]))).toThrow('Closed');
  });

  it('cannot retire the next pilot inside a handoff callback', () => {
    const pilot = actor();
    const guest = actor();
    const session = new FlightSession(pilot, locate);
    session.join(guest);
    const interrupt = () => session.leave(guest);
    session.start({ ...course([gate(1)]), dispose: interrupt });
    expect(() => session.takeControl(guest)).toThrow('between frames');
    pilot.releaseControls.mockImplementationOnce(interrupt);
    expect(() => session.takeControl(guest)).toThrow('between frames');
    expect(session.controlled).toBe(pilot);
    expect(guest.dispose).not.toHaveBeenCalled();
    session.takeControl(guest);
    session.step(0.1, 1);
    expect(guest.step).toHaveBeenCalledWith(0.1, 1, true);
    session.dispose();
    expect(guest.dispose).toHaveBeenCalledOnce();
  });

  it('rebases every actor together and leaves the geographic activity on course', () => {
    let x = 0;
    let z = 0;
    const pilot = actor();
    const guest = actor(1000);
    const session = new FlightSession(pilot, (east, south) => locate(x + east, z + south));
    session.join(guest);
    session.start(course([gate(0.002)], session.point));
    session.step(1, 1);
    const before = session.point;
    x = 90;
    z = -20;
    session.applyOriginShift(x, z);
    expect(session.point).toEqual(before);
    expect(guest.position).toEqual({ x: 960, y: 5000, z: 20 });
    session.step(0, 2);
    expect(session.status).toMatchObject({ phase: 'running', elapsedSeconds: 1 });
    session.step(1, 3);
    expect(session.status.phase).toBe('completed');
    session.reset();
    expect(guest.dispose).toHaveBeenCalledOnce();
    expect(session.status.phase).toBe('free');
    expect(pilot.dispose).not.toHaveBeenCalled();
    session.dispose();
  });

  it('keeps a single owner throughout the frame and recovers if an actor throws', () => {
    const pilot = actor();
    const guest = actor();
    const session = new FlightSession(pilot, locate);
    session.join(guest);
    pilot.step.mockImplementationOnce(() => session.takeControl(guest));
    expect(() => session.step(1, 1)).toThrow('between frames');
    expect(session.controlled).toBe(pilot);
    pilot.step.mockImplementationOnce(() => session.leave(pilot));
    expect(() => session.step(1, 2)).toThrow('between frames');
    session.takeControl(guest);
    session.step(1, 3);
    expect(guest.step).toHaveBeenCalledExactlyOnceWith(1, 3, true);
    session.dispose();
    expect(() => session.step(1, 4)).toThrow('Closed');
  });

  it('reprojects passive actors and translates the pilot exactly', () => {
    const pilot = actor(100);
    const guest = actor(1100);
    const session = new FlightSession(pilot, locate);
    session.join(guest);
    const project = vi.fn<(x: number, z: number) => { x: number; z: number }>((x, z) => ({
      x: (x - 100) * 0.99,
      z: z - 90,
    }));
    session.applyOriginShift(100, 90, project);
    expect(project).toHaveBeenCalledExactlyOnceWith(1100, 0);
    expect(guest.position.x).toBe(990);
    expect(pilot.position).toEqual({ x: 0, y: 5000, z: -90 });
    session.dispose();
  });

  it('releases all actors even when activity and guest cleanup fail', () => {
    const pilot = actor();
    const guest = actor();
    const late = actor();
    const session = new FlightSession(pilot, locate);
    session.join(guest);
    session.join(late);
    session.start({
      ...course([gate(0)]),
      dispose() {
        throw Error('Activity cleanup');
      },
    });
    guest.dispose.mockImplementationOnce(() => {
      throw Error('Actor cleanup');
    });
    expect(() => session.dispose()).toThrow(AggregateError);
    session.dispose();
    for (const member of [pilot, guest, late]) expect(member.dispose).toHaveBeenCalledOnce();
    expect(session.status.phase).toBe('free');
  });

  it('cancels the old course on restart or teleport, without scoring the jump', () => {
    const pilot = actor();
    const guest = actor();
    const session = new FlightSession(pilot, locate);
    session.join(guest);
    session.takeControl(guest);
    const dispose = vi.fn<() => void>();
    session.start({ ...course([gate(1)]), dispose });
    session.start(course([gate(0.1)]));
    expect(dispose).toHaveBeenCalledOnce();
    session.reset();
    expect(session.controlled).toBe(pilot);
    pilot.position.x = 10000;
    session.step(1, 1);
    expect(session.status.phase).toBe('free');
    expect(guest.dispose).toHaveBeenCalledOnce();
    session.dispose();
  });
});

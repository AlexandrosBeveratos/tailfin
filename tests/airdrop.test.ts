import { describe, expect, it } from 'vitest';
import {
  ACTION_DURATION,
  distanceToLip,
  doorTravel,
  FallingLoad,
  FIRST_RELEASE,
  inflation,
  LOAD_COUNT,
  loadsOnBoard,
  rampTravel,
  releaseTime,
  ROLLER_SPEED,
  ROLLER_START,
} from '@/gameplay/airdrop';

const ground = () => 0;
const wind = { x: -5, z: 12 };
const start = { x: 132, y: 1200, z: -48 };
const velocity = { x: 132, y: 2, z: 102 };

function released() {
  const load = new FallingLoad(0);
  load.release(start, velocity);
  return load;
}

describe('Cargo sequence', () => {
  it('opens both doors before the leading loads reach the ramp and closes after the last', () => {
    expect(releaseTime(0)).toBe(FIRST_RELEASE);
    expect(LOAD_COUNT).toBe(12);
    for (const travel of [doorTravel, rampTravel]) {
      expect(travel(0)).toBe(0);
      expect(travel(ROLLER_START)).toBe(1);
      expect(travel(releaseTime(LOAD_COUNT - 1) + 0.45)).toBe(1);
      expect(travel(ACTION_DURATION)).toBe(0);
      for (let i = 0; i < 200; i++) {
        const t = (i * ACTION_DURATION) / 200;
        expect(travel(t)).toBeGreaterThanOrEqual(0);
        expect(travel(t)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('preserves lane spacing and matches the roller speed at every release', () => {
    for (let i = 0; i < LOAD_COUNT; i++) {
      const t = releaseTime(i);
      expect(loadsOnBoard(t - 0.001)).toBe(LOAD_COUNT - i);
      expect(loadsOnBoard(t)).toBe(LOAD_COUNT - i - 1);
      expect(t).toBeGreaterThan(i === 0 ? 0 : releaseTime(i - 1));
      expect(distanceToLip(i, t - 0.001) / 0.001).toBeCloseTo(ROLLER_SPEED, 8);
      expect(distanceToLip(i, t + 0.01)).toBe(0);
      expect(distanceToLip(i, 0)).toBe(distanceToLip(i, ROLLER_START - 0.001));
    }
    for (let i = 2; i < LOAD_COUNT; i++) {
      const gap = (time: number) => distanceToLip(i, time) - distanceToLip(i - 2, time);
      expect(gap(0)).toBeGreaterThan(2);
      expect(gap(releaseTime(i - 2))).toBeCloseTo(gap(0), 7);
      expect(gap(ROLLER_START + 0.18)).toBeCloseTo(gap(0), 7);
    }
  });

  it('deploys after clearance, overshoots and relaxes', () => {
    for (let i = 0; i < LOAD_COUNT; i++) {
      expect(inflation(0.08, i)).toBe(0);
      expect(inflation(0.9, i)).toBeLessThan(0.5);
      expect(inflation(2, i)).toBeGreaterThan(1);
      expect(inflation(3, i)).toBeCloseTo(1);
    }
  });
});

describe('Detached loads', () => {
  it('inherits the release velocity, then approaches the wind and its own descent rate', () => {
    const load = released();
    load.step(0.00001, wind, ground);
    for (const axis of ['x', 'y', 'z'] as const) {
      expect((load.position[axis] - start[axis]) / 0.00001).toBeCloseTo(velocity[axis], 3);
    }
    load.step(12, wind, ground);
    const { x, y, z } = load.position;
    load.step(1, wind, ground);
    expect(load.position.x - x).toBeCloseTo(wind.x, 4);
    expect(load.position.z - z).toBeCloseTo(wind.z, 4);
    expect(load.position.y - y).toBeCloseTo(-load.terminal, 4);
  });

  it('is independent of render cadence and does not move in a paused frame', () => {
    const trace = (fps: number) => {
      const load = released();
      for (let i = 0; i < 5 * fps; i++) load.step(1 / fps, wind, ground);
      const frozen = { ...load.position };
      const age = load.age;
      load.step(0, wind, () => 5000);
      expect(load.position).toEqual(frozen);
      expect(load.age).toBe(age);
      expect(load.landedAt).toBeNull();
      return frozen;
    };
    const slow = trace(24),
      fast = trace(120);
    for (const axis of ['x', 'y', 'z'] as const) expect(fast[axis]).toBeCloseTo(slow[axis], 7);
  });

  it('switches from aircraft range to a pause-aware ground hold at touchdown', () => {
    const load = released();
    expect(load.canRetire(12_000 ** 2)).toBe(false);
    expect(load.canRetire(12_001 ** 2)).toBe(true);
    load.step(1, wind, () => start.y);
    expect(load.landedAt).not.toBeNull();
    load.step(29.99, wind, ground);
    load.step(0, wind, ground);
    expect(load.canRetire(14_000 ** 2)).toBe(false);
    load.step(0.02, wind, ground);
    expect(load.canRetire(0)).toBe(true);
    load.release(start, velocity);
    expect(load.canRetire(0)).toBe(false);
  });

  it('rests on terrain or sea level, stops drifting and can be reused', () => {
    for (const surface of [-721, 354]) {
      const load = released();
      for (let i = 0; i < 220; i++) load.step(1, wind, () => surface);
      expect(load.landedAt).not.toBeNull();
      expect(load.position.y).toBe(Math.max(0, surface));
      const landed = { ...load.position };
      load.step(3, wind, ground);
      expect(load.position).toEqual(landed);
      load.release(start, velocity);
      expect(load.age).toBe(0);
      expect(load.landedAt).toBeNull();
      expect(load.position).toEqual(start);
    }
  });
});

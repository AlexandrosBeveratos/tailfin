import { describe, expect, it } from 'vitest';
import {
  createGlobalGeoTransform,
  createWorldReprojection,
  worldToGeo,
  wrapLongitudeDeg,
  type GeoTransform,
} from '@/world/geo-math';

function rebase(from: GeoTransform, shiftX: number, shiftZ: number) {
  const origin = worldToGeo(from, shiftX, shiftZ);
  const to = createGlobalGeoTransform(origin.lat, origin.lon);
  const reproject = createWorldReprojection(from, to);
  function check(x: number, z: number) {
    const previous = worldToGeo(from, x, z);
    const next = reproject(x, z);
    const actual = worldToGeo(to, next.x, next.z);
    expect(actual.lat).toBeCloseTo(previous.lat, 10);
    expect(wrapLongitudeDeg(actual.lon - previous.lon)).toBeCloseTo(0, 10);
    return next;
  }
  return { to, check };
}

describe('actor positions across atlas origin shifts', () => {
  it('preserves the position of a distant actor as the local Mercator scale changes', () => {
    const { check } = rebase(createGlobalGeoTransform(68, 13), 0, -30010);
    const pilot = check(0, -30010);
    expect(pilot.x).toBeCloseTo(0, 5);
    expect(pilot.z).toBeCloseTo(0, 5);
    const guest = check(10000, -30010);
    expect(guest.x).toBeCloseTo(9884.111, 2);
    expect(guest.z).toBeCloseTo(0, 5);
  });

  it.each([1, -1])('uses the short path across the antimeridian in direction %i', (sign) => {
    const { check, to } = rebase(createGlobalGeoTransform(0, sign * 179.9), sign * 35000, 0);
    expect(Math.sign(to.lonDeg)).toBe(-sign);
    expect(check(-sign * 1200, 100).x).toBeCloseTo(-sign * 36200, 5);
  });

  it.each([1, -1])(
    'preserves both actors entering and leaving polar terrain in hemisphere %i',
    (sign) => {
      const approach = createGlobalGeoTransform(sign * 84.9, 179.9);
      const polar = rebase(approach, 2000, -sign * 35000);
      expect(polar.to.fallbackKind).toBe('polar');
      const guest = polar.check(-15000, 5000);
      const beyond = polar.check(10000, -sign * 45000);
      const back = rebase(polar.to, -2000, sign * 35000);
      expect(back.to.fallbackKind).toBe('global');
      back.check(guest.x, guest.z);
      back.check(beyond.x, beyond.z);
      const pole = rebase(createGlobalGeoTransform(sign * 89.9, -179.9), -31000, -sign * 20000);
      expect(pole.to.latDeg).toBe(sign * 90);
      pole.check(3000, sign * 9000);
      pole.check(-4000, -sign * 16000);
    },
  );
});

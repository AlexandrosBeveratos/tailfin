import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { computeSunDirection, createSkyPalette, updateSkyPalette } from '@/atmosphere/sky-shader';
import { aircraftLightTransmission, sampleStormFlash } from '@/atmosphere/weather-lighting';
import { SOLAR_MIN_DEG, TIME_OF_DAY_PRESETS } from '@/config/weather.presets';
import { nightLightWindow } from '@/world/terrain/night-lights';
import { createGlobalGeoTransform, worldToTileFrac } from '@/world/geo-math';

function paletteAt(elevation: number, altitude: number) {
  const palette = createSkyPalette();
  updateSkyPalette(palette, elevation, altitude, 0, 0, 1, 1);
  return palette;
}

describe('Cirrus sky and light transport', () => {
  it('uses clockwise azimuth from north and retains below-horizon elevations', () => {
    const sun = new Vector3();
    expect(computeSunDirection(0, 0, sun).z).toBeCloseTo(-1);
    expect(computeSunDirection(0, 90, sun).x).toBeCloseTo(1);
    expect(computeSunDirection(0, 180, sun).z).toBeCloseTo(1);
    expect(computeSunDirection(SOLAR_MIN_DEG, 270, sun).y).toBeLessThan(0);
    expect(sun.length()).toBeCloseTo(1);
  });

  it('keeps sunlight on a high aircraft past ground sunset and removes it at night', () => {
    expect(paletteAt(-2, 0).sunColor.r).toBe(0);
    expect(paletteAt(-2, 12000).sunColor.r).toBeGreaterThan(0.1);
    const dark = paletteAt(SOLAR_MIN_DEG, 12000);
    expect(dark.sunColor.getHex()).toBe(0);
    expect(dark.midSkyColor.b).toBeGreaterThan(0);
    expect(dark.midSkyColor.b).toBeLessThan(paletteAt(-3, 12000).midSkyColor.b);
    expect(dark.cloudTopAmbient.r).toBeLessThan(paletteAt(52, 12000).cloudTopAmbient.r * 0.12);
    expect(TIME_OF_DAY_PRESETS.at(-1)?.sunElevation).toBe(SOLAR_MIN_DEG);
  });

  it('shadows a clear cabin under a bank while leaving aircraft above the tops sunlit', () => {
    const sun = new Vector3(1, 1, 0).normalize();
    const cloud = (x: number, y: number) => Number(x > 1400 && y > 5500 && y < 7200);
    expect(aircraftLightTransmission(new Vector3(0, 4000, 0), sun, 7600, cloud, 0)).toBeLessThan(
      0.3,
    );
    expect(
      aircraftLightTransmission(new Vector3(0, 4000, 0), new Vector3(0, 1, 0), 7600, cloud, 0),
    ).toBe(1);
    expect(aircraftLightTransmission(new Vector3(0, 12000, 0), sun, 7600, cloud, 0)).toBe(1);
  });

  it('produces one deterministic thunder threshold crossing per flash even at 10 Hz', () => {
    for (const fps of [10, 30, 60]) {
      let crossings = 0;
      let previous = 0;
      for (let frame = 0; frame < 55 * fps; frame++) {
        const { intensity } = sampleStormFlash(frame / fps);
        if (previous < 0.25 && intensity >= 0.25) crossings++;
        previous = intensity;
      }
      expect(crossings).toBe(5);
    }
  });

  it.each([
    [37.78, -122.33],
    [46.58, 7.98],
    [78.2, 179.95],
    [-52, -179.97],
  ])('aligns the local night mosaic with daytime imagery at %s, %s', (lat, lon) => {
    const { zoom, left, top, u, v, uvScale } = nightLightWindow(lat, lon);
    const { tx, ty } = worldToTileFrac(createGlobalGeoTransform(lat, lon), 26000, -58000, zoom);
    expect((tx - left) / 3).toBeCloseTo(u + 26000 * uvScale);
    expect((ty - top) / 3).toBeCloseTo(v - 58000 * uvScale);
    expect(u - 100000 * uvScale).toBeGreaterThan(0);
    expect(v + 100000 * uvScale).toBeLessThan(1);
  });
});

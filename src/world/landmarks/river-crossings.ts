import { architecture, BEACON, SEA_LEVEL } from './architecture';
import type { Point3 } from '../city/city-geometry';
import { BRIDGES } from './landmark-sites';

export function towerBridge() {
  const { box, beam, between, ring, finish } = architecture(BRIDGES.towerBridge.angle, SEA_LEVEL);
  const stone = 0xb5aa98,
    slate = 0x3a4e56,
    blue = 0x3b8ab6,
    tracery = 0xdddfd5;
  const light = 0xffdd9d;
  const pyramid = (x: number, z: number, y: number, h: number, w: number, r: number) => {
    between(ring(x, z, y, w, 4, Math.PI / 4), ring(x, z, y + h, r, 4, Math.PI / 4), slate);
  };
  for (const side of [-1, 1]) {
    const z = side * 41;
    box(0, z, -6, 8, 32, 20, 0x7e7467);
    box(0, z, 7.5, 10, 31, 19, stone);
    box(0, z, 34, 48, 20.4, 10.2, stone);
    box(0, z, 46.5, 47.5, 22.3, 11, tracery);
    pyramid(0, z, 48, 15, 11.1, 0.99);
    box(0, z, 62.5, 65, 1, 1, light, BEACON);
    box(0, side * 137, -6, 20, 25, 13, stone);
    box(0, side * 137, 20, 22, 27, 15, tracery);
    for (const x of [-1, 1]) {
      box(x * 10.6, z, 8, 48, 5.8, 12.5, stone);
      box(x * 10.6, z, 24, 25.3, 6.6, 13.7, tracery);
      box(x * 10.6, z, 41, 42.3, 6.6, 13.7, tracery);
      for (const dz of [-1, 1]) {
        const tx = x * 10.2,
          tz = z + dz * 5.2;
        box(tx, tz, 10, 47.4, 4.7, 4.7, stone);
        box(tx, tz, 46.5, 49, 5.62, 5.62, tracery);
        pyramid(tx, tz, 49, 8.5, 4.15, 0.38);
        box(tx, tz, 57, 59.4, 0.64, 0.64, light, BEACON);
        beam([x * 8.75, 26, tz], [0, 35.1, tz], 2.36, stone, 1.6);
        for (const h of [20, 32, 43]) box(tx, tz + dz * 2.38, h, h + 2.8, 1.38, 0.33, slate);
      }
      const chain = (d: number): Point3 => [x * 9.4, 18 + 23 * ((145 - d) / 104) ** 2, d * side];
      for (let i = 0; i < 24; i++) {
        const d = 41 + i * 4;
        const a = chain(d),
          b = chain(d + 4);
        beam(a, b, 1.47, blue, 1.08);
        beam([a[0], 10, a[2]], a, 0.32, tracery);
        beam([a[0], 10, a[2]], [b[0], 10, b[2]], 0.93, blue);
      }
    }
    const x = 6.65 * side;
    box(x, 0, 41.5, 45, 4.55, 82, blue);
    box(x, 0, 45, 45.9, 5.1, 82, tracery);
    for (let j = -9; j < 9; j++) {
      beam([x, j % 2 ? 42 : 45, j * 4], [x, j % 2 ? 45 : 42, j * 4 + 4], 0.68, tracery, 4.75);
    }
    box(0, side * 81, 7.4, 9.1, 18.4, 162, 0x565b5b);
    box(side * 9.23, 0, 7.4, 10.1, 1.28, 321, blue);
    for (let i = -7; i <= 7; i++) box(9.1 * side, 19 * i, 10, 11.56, 1.07, 1.02, light, BEACON);
  }
  return finish();
}

export function brooklynBridge() {
  const { box, beam, finish } = architecture(BRIDGES.brooklyn.angle, SEA_LEVEL);
  const stone = 0x998570,
    cornice = 0xd5b999,
    cable = 0x655d56;
  const deck = (z: number) => 42.75 - 10 * (z / 515) ** 2;
  for (let j = -26; j < 26; j++) {
    const a = j * 20,
      b = a + 20;
    beam([0, deck(a) - 1.75, a], [0, deck(b) - 1.75, b], 3.5, 0x7a7467, 25.6);
    beam([0, deck(a) + 1.26, a], [0, deck(b) + 1.26, b], 1.22, 0x917759, 4.38);
    for (const x of [-12.7, 12.7]) {
      beam([x, deck(a), a], [x, deck(b), b], 1.6, cable, 0.7);
      if (j % 2 === 0) box(x, a, deck(a), deck(a) + 1.9, 1.26, 1.31, 0xffd48d, BEACON);
    }
  }
  for (const side of [-1, 1]) {
    const z = side * 243.15;
    box(0, z, -5, 4, 44, 23, cornice);
    box(0, z, 4, 41, 40, 18, stone);
    box(0, z, 38, 40, 42, 19, cornice);
    for (const x of [-16.4, 0, 16.4]) box(x, z, 40, 79, 5.6, 15, stone);
    for (const dz of [-6.3, 6.3]) {
      for (const sign of [-1, 1]) {
        const midX = sign * 8.19;
        for (const d of [-1, 1]) {
          const point = (i: number): Point3 => [
            midX + d * 6.36 * (1 - (i / 6) ** 1.66),
            57 + i * 2.19,
            z + dz,
          ];
          for (let i = 0; i < 6; i++) beam(point(i), point(i + 1), 1.9, cornice, 2.7);
        }
      }
    }
    box(0, z, 69.5, 81.1, 38, 15.2, stone);
    box(0, z, 80.4, 82.4, 39.5, 16.1, cornice);
    for (const x of [-12, -2.6, 2.6, 12]) {
      const line = (d: number): Point3 => [
        x,
        d < 243 ? 45 + 37 * (d / 243) ** 2 : 39 + 43 * ((513 - d) / 270) ** 2,
        d * side,
      ];
      for (let j = 0; j < 57; j++) {
        const p = line(j * 9);
        beam(p, line(j * 9 + 9), 0.57, cable);
        if (j !== 27) beam([x, deck(j * 9), p[2]], p, 0.184, 0x837a70);
      }
      for (const dir of [-1, 1])
        for (let i = 1; i < 9; i++) {
          const d = 243 + dir * i * 15;
          beam(line(243), [x, deck(d), side * d], 0.23, cable);
        }
    }
  }
  return finish();
}

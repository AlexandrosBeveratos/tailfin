import { BRIDGES } from './landmark-sites';
import type { Point3 } from '../city/city-geometry';
import { architecture, BEACON, FLOODLIT, SEA_LEVEL } from './architecture';

export function eiffel() {
  const { beam, box, spire, finish } = architecture(0.68, 0, 56, -48);
  const metal = 0x634d39,
    lit = 0xe29a42;
  const sections = [
    [0, 50, 24],
    [25, 43, 22],
    [57, 32, 18],
    [84, 25, 15],
    [115, 18, 11],
    [154, 12, 8],
    [200, 8.6, 6],
    [245, 6.5, 5],
    [276, 5.1, 4],
  ] as const;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      for (let i = 1; i < sections.length; i++) {
        const [y0, w0, r0] = sections[i - 1]!,
          [y1, w1, r1] = sections[i]!;
        for (const a of [-0.5, 0.5]) {
          for (const b of [-0.5, 0.5]) {
            const foot: Point3 = [x * (w0 + r0 * a), y0 - 1, z * (w0 + r0 * b)];
            const crown: Point3 = [x * (w1 + r1 * a), y1, z * (w1 + r1 * b)];
            beam(foot, crown, y0 < 116 ? 2.6 : 1.55, metal);
            if (b > 0) beam(foot, [x * (w1 - r1 * a), y1, z * (w1 + r1 * b)], 1.32, metal);
            if (a > 0)
              beam(foot, [x * (w1 + r1 * a), y1, z * (w1 - r1 * b)], 1.32, lit, 1.32, FLOODLIT);
          }
        }
      }
    }
  for (const [y, w] of [
    [57, 73],
    [115, 41],
    [276, 19],
  ] as const) {
    const edge = w * 0.365;
    for (const side of [-1, 1]) {
      box(edge * side, 0, y - 2.8, y + 2.8, w * 0.27, w, metal);
      box(0, edge * side, y - 2.8, y + 2.8, w * 0.46, w * 0.27, metal);
      box(w * 0.5 * side, 0, y + 2, y + 3, 1.2, w, lit, FLOODLIT);
      box(0, w * 0.5 * side, y + 2, y + 3, w, 1.2, lit, FLOODLIT);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = -7; i < 7; i++) {
      const arch = (index: number) => 52 - Math.pow(index / 7, 2) * 27;
      beam([5 * i, arch(i), 40 * s], [5 * i + 5, arch(i + 1), 40 * s], 2.8, metal);
      beam([40 * s, arch(i), 5 * i], [40 * s, arch(i + 1), 5 * i + 5], 2.8, metal);
    }
    for (let j = 0; j < 8; j++) {
      const h = 122 + 19 * j;
      const r = 17 - 1.45 * j;
      beam([s * r, h, -r], [s * (r - 1), h + 19, r - 1], 1.35, metal);
      beam([-r, h, s * r], [r - 1, h + 19, s * (r - 1)], 1.35, metal);
      beam([s * r, h, r], [s * (r - 1), h + 19, 1 - r], 1.3, metal);
      beam([r, h, s * r], [1 - r, h + 19, s * (r - 1)], 1.3, metal);
    }
  }
  spire(0, 0, [
    [278, 9],
    [289, 8, metal],
    [298, 5, lit, FLOODLIT],
    [301, 4, metal],
    [325, 1, 0xe8e0cb],
    [330, 0.65, 0xff5238, FLOODLIT],
  ]);
  return finish();
}

export function pyramid(width: number, height: number, cap: number) {
  const { between, ring, finish } = architecture(0, 0, width * 0.56, 0);
  const rim = (h: number, w: number) => ring(0, 0, h, w * Math.SQRT1_2, 4, Math.PI * 0.25);
  for (let i = 0; i < 40; i++) {
    const t = i / 40;
    const a = height * t,
      b = (height * (i + 1)) / 40;
    const color = cap > 0 && a > height - cap ? 0xe3d3ac : i % 4 === 0 ? 0xb59d7e : 0xbda284;
    const span = width * (1 - t * 0.965);
    between(rim(i ? a : -6, span), rim(b, span - width / 40), color, 0, i === 39);
  }
  return finish();
}

export function harbourBridge() {
  const { beam, box, finish } = architecture(BRIDGES.harbour.angle, SEA_LEVEL);
  const steel = 0x455058,
    stone = 0x9b8e76;
  box(0, 0, 49, 55, 48.8, 943, 0x535458);
  for (const s of [-1, 1]) {
    box(0, s * 279, -4, 48, 63, 34, stone);
    for (const j of [-1, 1]) {
      box(j * 25, s * 279, 38, 83, 14, 25, stone);
      box(j * 25, s * 279, 81, 89, 12, 21, 0xab9982);
      box(j * 25, s * 279, 71, 73, 16, 26, 0xc5aa84);
    }
    for (const z of [325, 406, 465]) box(0, s * z, -6, 50, 32, 6, steel);
  }
  const arch = (i: number, s: number, top: boolean): Point3 => {
    const t = i / 14;
    const y = 118 - 104 * t * t + (top ? 16 + 34 * t * t : 0);
    return [24 * s, y, 251.5 * t];
  };
  for (let i = -14; i < 14; i++) {
    const j = i + 1;
    for (const s of [-1, 1]) {
      const low = arch(i, s, false),
        high = arch(i, s, true);
      beam(low, arch(j, s, false), 3.8, steel);
      beam(high, arch(j, s, true), 3.4, steel);
      beam(low, high, 1.75, steel);
      beam(low, arch(j, s, true), 1.4, steel);
      beam(high, arch(j, s, false), 1.4, steel);
      if (Math.abs(i) < 11) beam(low, [low[0], 52, low[2]], 0.96, steel);
      if (i % 2 === 0) box(21 * s, low[2], 54, 56, 1.5, 1.5, 0xffd09b, BEACON);
    }
    beam(arch(i, 1, true), arch(j, -1, true), 1.3, steel);
    beam(arch(i, -1, true), arch(j, 1, true), 1.3, steel);
  }
  for (const s of [-1, 1]) beam(arch(14, s, false), arch(14, s, true), 2, steel);
  return finish();
}

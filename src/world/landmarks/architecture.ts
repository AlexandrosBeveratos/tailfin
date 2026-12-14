import { cityGeometry, type Point3 } from '../city/city-geometry';

function normalized([x, y, z]: Point3): Point3 {
  const m = Math.hypot(x, y, z) || 1;
  return [x / m, y / m, z / m];
}
function subtract(a: Point3, b: Point3): Point3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: Point3, b: Point3): Point3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export type Structure = ReturnType<typeof architecture>;
export const SEA_LEVEL = -1,
  FLOODLIT = -2,
  BEACON = -3;

export function architecture(angle = 0, datum = 0, baseX = 0, baseZ = 0) {
  const builder = cityGeometry();
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const transform = ([x, y, z]: Point3): Point3 => [x * cos - z * sin, y, z * cos + x * sin];
  function face(
    a: Point3,
    b: Point3,
    c: Point3,
    d: Point3 | undefined,
    paint: number,
    level = datum,
  ) {
    const n = transform(normalized(cross(subtract(b, a), subtract(c, a))));
    if (d) {
      builder.quad(
        transform(a),
        transform(b),
        transform(c),
        transform(d),
        n,
        baseX,
        baseZ,
        level,
        paint,
      );
    } else {
      const offset = builder.vertex(transform(a), n, baseX, baseZ, level, paint);
      builder.vertex(transform(b), n, baseX, baseZ, level, paint);
      builder.vertex(transform(c), n, baseX, baseZ, level, paint);
      builder.indices.push(offset, offset + 1, offset + 2);
    }
  }
  function between(base: Point3[], top: Point3[], paint: number, level = datum, caps = true) {
    const n = base.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face(base[i]!, top[i]!, top[j]!, base[j], paint, level);
      if (caps && i > 0 && j !== 0) {
        face(top[0]!, top[j]!, top[i]!, undefined, paint, level);
        face(base[0]!, base[i]!, base[j]!, undefined, paint, level);
      }
    }
  }
  function beam(a: Point3, b: Point3, width: number, paint: number, depth = width, level = datum) {
    const dir = normalized(subtract(b, a));
    const u = normalized(cross(dir, Math.abs(dir[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1]));
    const v = cross(u, dir);
    const at = (p: Point3) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(
        ([i, j]) =>
          p.map(
            (n, k) => n + width * 0.5 * i! * u[k]! + depth * 0.5 * j! * v[k]!,
          ) as unknown as Point3,
      );
    between(at(a), at(b), paint, level);
  }
  function box(
    x: number,
    z: number,
    y0: number,
    y1: number,
    width: number,
    depth: number,
    paint: number,
    level = datum,
  ) {
    const rim = (h: number): Point3[] => [
      [x - width / 2, h, z - depth / 2],
      [x + width / 2, h, z - depth / 2],
      [x + width / 2, h, z + depth / 2],
      [x - width / 2, h, z + depth / 2],
    ];
    between(rim(y0), rim(y1), paint, level);
  }
  function ring(x: number, z: number, y: number, r: number, count: number, start = 0): Point3[] {
    return Array.from({ length: count }, (_, i) => {
      const a = start + (Math.PI * 2 * i) / count;
      return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    });
  }
  function spire(x: number, z: number, profile: number[][], sides = 12) {
    for (let i = 1; i < profile.length; i++) {
      const [y0, r0] = profile[i - 1]!,
        [y1, r1, paint, level] = profile[i]!;
      between(
        ring(x, z, y0!, r0!, sides),
        ring(x, z, y1!, r1!, sides),
        paint!,
        level,
        i === profile.length - 1,
      );
    }
  }
  return { face, between, beam, box, ring, spire, finish: builder.finish };
}

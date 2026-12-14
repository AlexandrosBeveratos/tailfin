import { architecture, FLOODLIT } from './architecture';

export function willisTower() {
  const { box, spire, finish } = architecture(-0.028, 0, 44, -25);
  const tubes = [
    [203, 355, 265],
    [442, 442, 355],
    [265, 355, 203],
  ];
  const width = 22.86;
  for (let ix = 0; ix < 3; ix++)
    for (let iz = 0; iz < 3; iz++) {
      const x = (ix - 1) * width,
        z = (iz - 1) * width,
        h = tubes[iz]![ix]!;
      box(x, z, -14, h, width - 0.11, width - 0.11, 0x1d2a37);
      for (const level of [119, 199, 257, 342, 417]) {
        if (level < h) box(x, z, level, level + 6, width, width, 0x252326);
      }
      box(x, z, h, h + 1, width, width, 0x4f5558);
      box(x, z, h, h + 2, 13.8, 12.5, 0x353c3d);
      if (h !== 442) continue;
      spire(x, z, [
        [h + 1, 3],
        [461, 2.9, 0xacafb1],
        [474, 1.5, 0xfefbde, FLOODLIT],
        [487, 1.5, 0xb13e28],
        [500, 1.3, 0xe6e3df],
        [509, 1.1, 0xba5844],
        [x < 0 ? 526 : 519, 0.95, 0xe3d6c9],
        [x < 0 ? 527 : 520, 0.86, 0xff3b21, FLOODLIT],
      ]);
    }
  return finish();
}

export function empireState() {
  const { box, beam, spire, finish } = architecture(0.508, 0, 30, -46);
  const stone = 0xb8aa92,
    limestone = 0xdcceba,
    windows = 0x3b4548,
    trim = 0xf9e5bc;
  const profile = [
    [-10, 117, 57],
    [25, 87, 54],
    [72, 72, 49],
    [109, 60, 44],
    [150, 49, 40],
    [260, 42, 35],
    [302, 36, 30],
    [320, 31, 25],
  ] as const;
  for (let i = 1; i < profile.length; i++) {
    const [a, width, depth] = profile[i - 1]!,
      b = profile[i]![0];
    box(0, 0, a, b, width, depth, stone);
    box(
      0,
      0,
      b - 1.4,
      b + 0.12,
      width + 0.55,
      depth + 0.55,
      i > 5 ? trim : limestone,
      i > 5 ? FLOODLIT : 0,
    );
    for (const side of [-1, 1]) {
      for (let j = 0; j < 11; j++)
        box((j - 5) * width * 0.082, (side * depth) / 2, a, b - 1.4, width * 0.046, 0.42, windows);
      for (let j = 0; j < 7; j++)
        box((side * width) / 2, (j - 3) * depth * 0.127, a, b - 1.4, 0.42, depth * 0.072, windows);
    }
  }
  spire(
    0,
    0,
    [
      [320, 11.1],
      [330, 9.2, limestone],
      [352, 6.4, trim, FLOODLIT],
      [366, 5.1, windows],
      [374, 6.2, limestone],
      [381, 5, trim, FLOODLIT],
      [391, 2.8, 0x77777d],
      [407, 2.3, limestone],
      [437, 1.4, 0xadacb7],
      [443.2, 0.91, 0xe6452a, FLOODLIT],
    ],
    16,
  );
  for (const d of [-1, 1])
    for (const k of [-1, 1]) {
      beam([d * 11.5, 320, k * 8], [d * 4, 367, k * 4], 2, limestone, 2, FLOODLIT);
    }
  return finish();
}

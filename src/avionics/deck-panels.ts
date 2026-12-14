import type { DisposableBag } from '@engine/core/disposable';
import { proceduralBumpNormal } from '@engine/three/procedural-bump';
import {
  color,
  float,
  fwidth,
  length,
  mx_noise_float,
  positionLocal,
  smoothstep,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createPaint } from '@engine/three/canvas-texture';

export function deckCoating(source: THREE.MeshStandardMaterial, bag: DisposableBag) {
  const m = bag.track(
    new THREE.MeshPhysicalNodeMaterial({ name: source.name, envMapIntensity: 0.36 }),
  );
  const fabric = source.name === 'Seat';
  const leather = source.name === 'Leather';
  const p = positionLocal.mul(vec3(1, 1, fabric ? 1.6 : 1));
  const scale = length(fwidth(p));
  const micro = mx_noise_float(p.mul(fabric ? 630 : 875)).mul(
    smoothstep(float(0.0006), float(0.0024), scale).oneMinus(),
  );
  const grain = mx_noise_float(p.mul(fabric ? 145 : 242)).mul(
    smoothstep(float(0.002), float(0.009), scale).oneMinus(),
  );
  const dyes = mx_noise_float(p.mul(41)).mul(fabric ? 0.11 : 0.036);
  const pattern = micro.mul(0.8).add(grain.mul(0.64));
  m.colorNode = color(source.color).mul(
    pattern
      .mul(fabric ? 0.32 : 0.134)
      .add(dyes)
      .add(1),
  );
  m.roughnessNode = pattern.mul(0.15).add(source.roughness);
  m.normalNode = proceduralBumpNormal(
    pattern,
    float(fabric ? 0.00038 : leather ? 0.00014 : 0.000054),
  );
  if (fabric || leather) {
    m.sheen = fabric ? 0.6 : 0.27;
    m.sheenColor.set(fabric ? 0xb6b1ab : 0x687184);
    m.sheenRoughness = 0.74;
  }
  return m;
}

export function instrumentCarrier(bag: DisposableBag, model: string, tag: string) {
  const { ctx: c, texture } = createPaint(3072, 808, bag);
  const w = 3072,
    h = 808;
  c.scale(w / 2592, h / 681);
  c.translate(1296, 957);
  const back = c.createLinearGradient(0, -957, 0, -276);
  back.addColorStop(0, '#171c24');
  back.addColorStop(0.41, '#88919a');
  back.addColorStop(1, '#495059');
  c.fillStyle = back;
  c.fillRect(-1296, -957, 2592, 681);
  const plate = (
    x: number,
    y: number,
    width: number,
    height: number,
    r: number,
    ink: string,
    blur = 0,
  ) => {
    c.save();
    c.beginPath();
    c.roundRect(x - width / 2, -y - height / 2, width, height, r);
    c.shadowColor = 'rgba(0,0,0,.75)';
    c.shadowBlur = blur;
    c.shadowOffsetY = blur * 0.4;
    c.fillStyle = ink;
    c.fill();
    c.restore();
  };
  const tool = (x: number, y: number, r: number) => {
    for (let i = 0; i <= 12; i++) {
      const a = (i - 6) * 0.312;
      plate(
        x + r * Math.sin(a),
        y + r * Math.cos(a),
        i % 3 === 0 ? 2.5 : 1.8,
        i % 3 === 0 ? 5 : 2.2,
        1,
        '#e4eae5',
      );
    }
    plate(x, y, r * 1.5, r * 1.5, 21, '#0e1015', 9);
  };
  function text(x: number, y: number, t: string, s = 11, ink = '#fcf8ec') {
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 ' + s + 'px Arial';
    c.fillText(t, x, -y);
  }
  function screw(x: number, y: number) {
    plate(x, y, 8, 8, 4, '#1e2027', 2);
    plate(x, y, 6, 6, 3, '#91949a');
    plate(x, y, 1.4, 4, 0.6, '#262733');
    plate(x, y, 4, 1, 0.6, '#262733');
  }
  for (const x of [-1011, -510, 0, 510, 1011]) {
    plate(x, 728, 466, 357, 18, '#363d47', 26);
    plate(x, 728, 457, 346, 16, '#0f1720', 12);
    for (const dir of [-1, 1]) for (const d of [-1, 1]) screw(x + dir * 226, 728 + d * 167);
  }
  for (const sign of [-1, 1]) {
    for (const x of [763, 1263])
      for (let i = 0; i < 3; i++)
        tool(sign * x, x === 763 ? 829 - i * 113 : 849 - i * 137, x === 763 ? 25 : 21);
    for (const [i, t] of ['BRT', 'WX', 'TERR'].entries()) text(sign * 763, 865 - 113 * i, t, 10);
    for (const [i, t] of ['BRT', 'GAIN', 'ND'].entries()) text(sign * 1263, 878 - 137 * i, t, 9);
    for (const y of [631, 820]) tool(sign * 265, y, 24);
    for (const x of [250, 286, 728, 799, 887, 1156]) screw(sign * x, 504);
    for (const [i, t] of ['DMC', 'NAV', 'ADR', 'ATT', 'GPWS', 'OXY'].entries()) {
      const x = sign * (331 + 76 * i);
      plate(x, 531, 69, 38, 5, '#242b34', 9);
      text(x, 502, t);
    }
    plate(sign * 510, 412, 444, 124, 14, '#252933', 18);
    plate(sign * 510, 416, 440, 118, 14, '#5a626c');
    plate(sign * 510, 447, 393, 12, 6, '#1f2730', 4);
    plate(sign * 510, 429, 337, 11, 5, '#353c47');
    text(sign * 510, 386, 'PULL    •    TABLE', 11);
    plate(sign * 980, 483, 365, 123, 6, '#3f4953', 12);
    text(sign * 980, 528, 'DISPLAY SYSTEM     /     REVERSION');
    for (const [i, t] of ['PFD', 'ND', 'ECAM', 'OIS'].entries()) {
      const x = sign * (866 + i * 74);
      plate(x, 486, 55, 34, 5, '#202831', 4);
      text(x, 486, t);
      plate(x, 458, 13, 4, 1, i === 0 ? '#76dfa1' : '#303841');
    }
    plate(sign * 756, 410, 18, 202, 3, '#292c33');
    for (let i = 0; i < 6; i++) screw(sign * 756, 326 + i * 33);
  }
  plate(0, 525, 288, 34, 3, '#1a2230', 5);
  text(0, 524, model + '    /    ' + tag, 16);
  return texture;
}

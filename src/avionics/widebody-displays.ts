import type { DisposableBag } from '@engine/core/disposable';
import type { FlightTelemetry } from '@/contracts';
import { createPaint } from '@engine/three/canvas-texture';
import { panelScaleY, trackAttitude } from './attitude';

const ATTITUDE_Y = panelScaleY(419, 302, 512, 384);
type C = CanvasRenderingContext2D;
const white = '#ecf2fd',
  green = '#62ea8b',
  cyan = '#51ceef',
  purple = '#f08bf7';
const deg = Math.PI / 180;
function label(
  c: C,
  text: string,
  x: number,
  y: number,
  color = white,
  size = 15,
  align: CanvasTextAlign = 'center',
) {
  c.fillStyle = color;
  c.textAlign = align;
  c.font = 'bold ' + size + 'px monospace';
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}
function stroke(c: C, x: number, y: number, x2: number, y2: number, color = white, w = 1.8) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
function dial(
  c: C,
  x: number,
  y: number,
  r: number,
  color: string,
  start = 0,
  end = 2 * Math.PI,
  w = 1.7,
) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.stroke();
}
function id(n: number, length = 3) {
  return Math.round(n).toString().padStart(length, '0');
}
function horizon(c: C, f: FlightTelemetry, ap: boolean) {
  c.fillStyle = '#10171d';
  c.fillRect(8, 6, 496, 43);
  for (let k = 1; k < 5; k++) stroke(c, 8 + k * 99, 6, 8 + k * 99, 47, '#758894');
  label(c, 'SPEED', 56, 18, green);
  label(c, f.altMode, 155, 18, green);
  label(c, 'HDG', 253, 18, green);
  label(c, 'ALT', 155, 36, cyan);
  label(c, 'NAV', 253, 36, cyan);
  label(c, '1 FD 2', 355, 20);
  label(c, ap ? 'AP 1' : 'FD', 450, 17);
  label(c, ap ? 'A/THR' : 'MAN', 450, 36);
  c.save();
  c.translate(237, 193);
  c.scale(1, ATTITUDE_Y);
  c.translate(-237, -193);
  c.save();
  c.translate(237, 193);
  c.beginPath();
  c.arc(0, 0, 124, 0, 2 * Math.PI);
  c.clip();
  c.rotate(-f.rollDeg * deg);
  c.translate(0, f.pitchDeg * 4.3);
  const sky = c.createLinearGradient(0, -150, 0, 125);
  sky.addColorStop(0, '#085ea1');
  sky.addColorStop(0.545, '#2996e3');
  sky.addColorStop(0.546, '#996136');
  sky.addColorStop(1, '#593a2e');
  c.fillStyle = sky;
  c.fillRect(-165, -180, 330, 360);
  stroke(c, -162, 0, 162, 0);
  for (let k = -8; k <= 8; k++) {
    if (!k) continue;
    const y = 10.75 * k,
      w = k % 4 === 0 ? 39 : k % 2 === 0 ? 18 : 9;
    stroke(c, -w, y, w, y);
    if (!(k % 4)) {
      label(c, String(-k * 2.5), -59, y);
      label(c, String(-k * 2.5), 59, y);
    }
  }
  c.restore();
  for (let k = -6; k <= 6; k++) {
    const a = k * deg * 10;
    const r = k % 3 === 0 ? 139 : 132;
    stroke(
      c,
      237 + 124 * Math.sin(a),
      193 - 124 * Math.cos(a),
      237 + r * Math.sin(a),
      193 - r * Math.cos(a),
    );
  }
  for (const dir of [-1, 1]) {
    stroke(c, 237 + dir * 99, 193, 237 + dir * 32, 193, '#ffdc45', 6);
    stroke(c, 237 + dir * 32, 193, 237 + dir * 32, 206, '#ffdc45', 6);
  }
  if (ap) {
    stroke(c, 181, 192, 295, 192, green, 3);
    stroke(c, 236, 133, 236, 249, green, 3);
  }
  c.restore();
  const tape = (x: number, val: number, step: number, scale: number) => {
    c.fillStyle = '#424d57';
    c.fillRect(x - 41, 73, 82, 239);
    for (let i = -7; i <= 7; i++) {
      const n = Math.round(val / step) + i,
        y = 193 - ((n * step - val) / step) * 19;
      if (y < 81 || y > 303) continue;
      stroke(c, x - 40, y, x - 31, y);
      if (n % 2 === 0) label(c, String((n * step) / scale), x + 3, y);
    }
    c.strokeStyle = '#e2cb54';
    c.fillStyle = '#03101c';
    c.fillRect(x - 43, 175, 86, 36);
    c.strokeRect(x - 43, 175, 86, 36);
    label(c, id(val), x, 194, green, 23);
  };
  tape(63, f.iasKt, 10, 1);
  tape(409, f.altFt, 100, 100);
  label(c, id(f.tasKt), 66, 61, cyan, 16);
  label(c, 'FL' + id(f.selectedAltM / 30.48), 409, 61, cyan, 16);
  label(c, '.' + id((f.tasKt / 573) * 1000), 69, 344, green, 21);
  label(c, 'STD', 412, 342, cyan, 19);
  stroke(c, 486, 89, 486, 299, '#657280', 11);
  stroke(c, 498, 193, 473, 193 - f.vsiFpm * 0.035, green, 3);
  for (let k = -3; k <= 3; k++)
    label(c, id((Math.round(f.headingDeg / 10) * 10 + k * 10 + 360) % 360), 237 + k * 36, 354);
  label(c, id(f.headingDeg), 237, 332, cyan, 17);
}

function compass(c: C, f: FlightTelemetry) {
  const y = 286;
  const x = 253;
  label(c, 'GS ' + id(f.tasKt) + '  TAS ' + id(f.tasKt), 15, 25, green, 16, 'left');
  label(c, f.locationLabel.toUpperCase().slice(0, 18), 498, 25, green, 15, 'right');
  label(c, 'HDG ' + id(f.headingDeg) + '°', x, 27, cyan);
  for (let k = 1; k <= 4; k++) {
    c.setLineDash(k === 4 ? [] : [5, 8]);
    dial(c, x, y, 54 * k, k === 4 ? white : '#9daab7', Math.PI * 1.02, Math.PI * 1.98);
    c.setLineDash([]);
    label(c, String(20 * k), x + 46 * k, y - 29 * k, cyan, 13);
  }
  const heading = f.headingDeg;
  for (let i = Math.floor(heading / 5) - 14; i < Math.ceil(heading / 5) + 14; i++) {
    const a = deg * (i * 5 - heading),
      r = i % 2 ? 222 : 230;
    stroke(
      c,
      x + 216 * Math.sin(a),
      y - 216 * Math.cos(a),
      x + r * Math.sin(a),
      y - r * Math.cos(a),
    );
    if (i % 2 === 0)
      label(c, id(((i * 5 + 360) % 360) / 10, 2), x + 243 * Math.sin(a), y - 243 * Math.cos(a));
  }
  stroke(c, x, 342, x, 78, green, 2);
  stroke(c, x, 78, x + 68, 42, green);
  label(c, '△', x, 145, cyan, 20);
  label(c, f.locationTag.slice(0, 10), x + 14, 156, cyan, 14, 'left');
  stroke(c, x, y - 31, x, y + 23, '#ffdf58', 4);
  stroke(c, x - 24, y, x + 24, y, '#ffdf58', 4);
  stroke(c, x - 10, y + 18, x + 10, y + 18, '#ffdf58', 3);
  label(c, 'VOR1', 12, 346, white, 15, 'left');
  label(c, 'WXR', 14, 365, green, 15, 'left');
  label(c, '80 NM', 498, 365, cyan, 16, 'right');
  label(
    c,
    Math.abs(f.lat).toFixed(3) +
      '°' +
      (f.lat >= 0 ? 'N' : 'S') +
      '    ' +
      Math.abs(f.lon).toFixed(3) +
      '°' +
      (f.lon >= 0 ? 'E' : 'W'),
    252,
    357,
    green,
  );
}

function engines(c: C, f: FlightTelemetry) {
  label(c, 'ENGINE', 80, 22, white, 19);
  stroke(c, 34, 35, 128, 35);
  label(c, 'TAT  ' + Math.round(f.oatC + 16) + '°C', 345, 22, green);
  label(c, 'CLB', 454, 22, cyan);
  for (const [j, name, v] of [
    [0, 'N1', 28 + 64 * f.throttle],
    [1, 'EGT', 354 + 472 * f.throttle],
  ] as const) {
    const y = 116 + 112 * j;
    label(c, name, 256, y - 38, white, 19);
    label(c, j ? '°C' : '%', 256, y - 14, cyan);
    for (let i = 0; i < 2; i++) {
      const x = 119 + i * 272;
      const value = v * (1 + i * 0.0014);
      dial(c, x, y, 69, white, Math.PI, 2 * Math.PI, 3);
      dial(c, x, y, 69, '#fe4723', Math.PI * 1.94, Math.PI * 2, 5);
      for (let k = 0; k < 11; k++)
        stroke(
          c,
          x - 68 * Math.cos((k * Math.PI) / 10),
          y - 68 * Math.sin((k * Math.PI) / 10),
          x - 62 * Math.cos((k * Math.PI) / 10),
          y - 62 * Math.sin((k * Math.PI) / 10),
        );
      const a = (Math.PI * value) / (j ? 985 : 105);
      stroke(c, x, y, x - 67 * Math.cos(a), y - 67 * Math.sin(a), green, 4);
      label(c, value.toFixed(j ? 0 : 1), x, y + 13, green, 23);
    }
  }
  label(c, 'N2   %', 256, 273, cyan);
  label(c, 'FF   KG/H', 256, 302, cyan);
  for (let i = 0; i < 2; i++) {
    label(c, (64 + f.throttle * 30 + i * 0.2).toFixed(1), 120 + i * 270, 273, green, 20);
    label(c, id(950 + f.throttle * 2410 + i * 15), 120 + i * 270, 302, green, 20);
  }
  stroke(c, 12, 324, 500, 324, '#7a8993');
  label(c, 'S / F', 82, 352);
  label(c, f.flaps > 0.66 ? 'FULL' : f.flaps > 0.2 ? '1 + F' : 'CLEAN', 167, 352, green, 17);
  label(c, f.altMode === 'ALT' ? 'CRUISE' : 'FLIGHT', 410, 352, green, 17);
}

export function createAirbusDisplays(bag: DisposableBag) {
  const panel = createPaint(2560, 768, bag, false),
    fcu = createPaint(2048, 200, bag, false);
  const attitudeChanged = trackAttitude();
  let stamp = -1;
  function update(f: FlightTelemetry, elapsed: number, ap: boolean) {
    const full = stamp < 0 || elapsed <= stamp || elapsed - stamp >= 0.065;
    if (!attitudeChanged(f) && !full) return;
    const c = panel.ctx;
    [compass, horizon, engines, horizon, compass].forEach((fn, i) => {
      if (!full && fn !== horizon) return;
      c.save();
      c.translate(i * 512, 0);
      c.fillStyle = '#040810';
      c.fillRect(0, 0, 512, 384);
      fn(c, f, ap);
      c.restore();
    });
    panel.texture.needsUpdate = true;
    if (!full) return;
    stamp = elapsed;
    c.fillStyle = '#040810';
    c.fillRect(0, 384, 2560, 384);
    c.save();
    c.translate(0, 384);
    label(c, 'F-PLN    FROM     ' + f.locationTag, 22, 31, cyan, 19, 'left');
    stroke(c, 15, 60, 491, 60);
    label(c, 'WAYPOINT          TRK     SPD     ALT', 19, 84, white, 17, 'left');
    label(c, f.locationLabel.toUpperCase().slice(0, 15), 23, 120, green, 17, 'left');
    label(
      c,
      id(f.headingDeg) + '     ' + id(f.tasKt) + '    FL' + id(f.altFt / 100),
      261,
      120,
      green,
      17,
      'left',
    );
    label(c, f.activeWaypoint.slice(0, 21), 22, 170, green, 16, 'left');
    label(c, 'GPS PRIMARY', 251, 259, green, 21);
    label(c, '< RETURN', 17, 341, cyan, 18, 'left');
    label(c, 'DIRECT TO >', 492, 341, purple, 18, 'right');
    c.restore();
    const d = fcu.ctx;
    d.fillStyle = '#303944';
    d.fillRect(0, 0, 2048, 200);
    for (const [i, name, value] of [
      [0, 'BARO', 'STD'],
      [1, 'HDG', id(f.headingDeg)],
      [2, 'SPD', id(f.iasKt)],
      [3, 'ALT', id(f.selectedAltM / 0.3048, 5)],
      [4, 'V / S', String(Math.round(f.vsiFpm / 100) * 100)],
      [5, 'BARO', 'STD'],
    ] as const) {
      const x = [160, 454, 748, 1238, 1596, 1883][i]!;
      d.fillStyle = '#0b1015';
      d.fillRect(x - 95, 19, 190, 63);
      label(d, value, x, 53, '#f5ebc4', 49);
      label(d, name, x, 104, white, 18);
    }
    label(d, ap ? 'AP 1' : 'FD', 1012, 49, green, 36);
    for (let i = 0; i < 14; i++)
      label(
        d,
        [
          'CSTR',
          'WPT',
          'VOR.D',
          'NDB',
          'ARPT',
          'LOC',
          'A/THR',
          'EXPED',
          'APPR',
          'CSTR',
          'WPT',
          'VOR.D',
          'NDB',
          'ARPT',
        ][i]!,
        72 + i * 146,
        178,
        white,
        15,
      );
    fcu.texture.needsUpdate = true;
  }
  return { update, screen: panel.texture, readout: fcu.texture };
}

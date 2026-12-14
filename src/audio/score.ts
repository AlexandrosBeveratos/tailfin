import { driftwood } from './driftwood';
import type { MusicProgram } from '@/contracts';

export type Instrument = 'piano' | 'ensemble' | 'tine' | 'pulse' | 'brush' | 'nylon';
export interface Note {
  instrument: Instrument;
  pitch: number;
  beat: number;
  velocity: number;
  hold: number;
  pan: number;
}

type Voicing = readonly [bass: number, fifth: number, tenor: number, alto: number, soprano: number];
type Measure = readonly [harmony: Voicing, ...melody: number[]];

const d = [38, 45, 54, 57, 64] as const;
const g = [43, 50, 54, 59, 62] as const;
const bm = [35, 42, 50, 57, 62] as const;
const a = [33, 40, 52, 57, 61] as const;
const em = [40, 47, 55, 59, 62] as const;
const fs = [42, 49, 52, 57, 61] as const;
const ds = [42, 45, 54, 57, 62] as const;
const sus = [45, 52, 55, 59, 62] as const;
const morning: Measure[] = [
  [d, 69, 0, 0, 66, 64, 0, 62, 64],
  [g, 66, 0, 0, 0, 0, 62, 66, 67],
  [bm, 69, 0, 0, 0, 71, 0, 69, 66],
  [a, 64, 0, 0, 0, 0, 0, 0, 0],
  [em, 67, 0, 0, 66, 64, 0, 62, 64],
  [ds, 66, 0, 69, 0, 0, 0, 62, 0],
  [g, 71, 0, 0, 69, 67, 0, 66, 62],
  [sus, 64, 0, 0, 0, 0, 0, 64, 66],
  [bm, 69, 0, 0, 0, 73, 0, 74, 0],
  [g, 71, 0, 0, 69, 0, 0, 66, 0],
  [d, 69, 0, 0, 66, 64, 0, 62, 0],
  [fs, 61, 0, 0, 0, 0, 0, 0, 57],
  [em, 59, 0, 62, 0, 67, 0, 0, 66],
  [g, 64, 0, 0, 62, 0, 0, 59, 0],
  [sus, 62, 0, 0, 64, 66, 0, 64, 0],
  [a, 61, 0, 0, 0, 0, 0, 64, 66],
  [g, 71, 0, 0, 0, 74, 0, 76, 0],
  [a, 73, 0, 0, 0, 69, 0, 0, 67],
  [bm, 66, 0, 69, 71, 0, 0, 74, 0],
  [ds, 69, 0, 0, 0, 0, 0, 0, 66],
  [em, 67, 0, 71, 0, 74, 0, 0, 76],
  [fs, 73, 0, 0, 69, 0, 0, 64, 66],
  [g, 67, 0, 66, 0, 64, 0, 62, 0],
  [sus, 64, 0, 0, 0, 0, 0, 0, 0],
  [d, 69, 0, 0, 66, 64, 0, 62, 64],
  [g, 66, 0, 0, 0, 0, 62, 66, 67],
  [bm, 69, 0, 0, 0, 71, 0, 74, 0],
  [a, 76, 0, 0, 0, 0, 0, 73, 0],
  [g, 71, 0, 0, 69, 67, 0, 0, 66],
  [ds, 69, 0, 0, 0, 0, 0, 64, 0],
  [g, 66, 0, 0, 64, 62, 0, 0, 0],
  [a, 64, 0, 0, 0, 0, 0, 0, 0],
];

const eb = [39, 46, 55, 62, 65] as const;
const dm = [38, 45, 53, 60, 64] as const;
const cm = [36, 43, 51, 58, 62] as const;
const bb = [34, 41, 50, 57, 62] as const;
const gm = [43, 50, 53, 58, 65] as const;
const fm = [41, 48, 51, 56, 60] as const;
const f7 = [41, 48, 51, 57, 62] as const;
const coast: Measure[] = [
  [eb, 70, 0, 0, 69, 0, 67, 0, 65],
  [dm, 0, 0, 62, 0, 65, 0, 0, 69],
  [cm, 67, 0, 0, 0, 63, 0, 62, 0],
  [bb, 0, 0, 0, 60, 62, 0, 0, 0],
  [eb, 0, 0, 67, 0, 70, 0, 74, 0],
  [gm, 0, 0, 0, 72, 0, 70, 0, 65],
  [cm, 67, 0, 0, 63, 0, 62, 60, 0],
  [f7, 0, 0, 0, 0, 0, 0, 0, 65],
  [eb, 67, 0, 0, 70, 0, 74, 0, 77],
  [dm, 0, 0, 0, 76, 74, 0, 0, 72],
  [cm, 70, 0, 0, 67, 0, 0, 62, 0],
  [bb, 65, 0, 0, 0, 0, 0, 0, 0],
  [fm, 68, 0, 0, 72, 0, 68, 0, 65],
  [eb, 67, 0, 0, 0, 0, 0, 62, 0],
  [cm, 63, 0, 0, 67, 0, 63, 0, 60],
  [f7, 65, 0, 0, 0, 62, 0, 0, 0],
];

const db = [37, 44, 53, 60, 65] as const;
const ab = [44, 51, 55, 60, 63] as const;
const gb = [42, 49, 53, 58, 61] as const;
const bbm = [34, 41, 53, 56, 61] as const;
const es = [39, 46, 53, 56, 63] as const;
const night: Measure[] = [
  [db, 72, 0, 0, 0, 68, 0, 0, 0],
  [ab, 67, 0, 0, 0, 0, 0, 63, 0],
  [fm, 65, 0, 0, 0, 0, 0, 0, 0],
  [gb, 0, 0, 0, 0, 61, 0, 63, 0],
  [db, 65, 0, 0, 0, 68, 0, 72, 0],
  [es, 70, 0, 0, 0, 0, 0, 68, 0],
  [gb, 65, 0, 0, 0, 0, 0, 0, 0],
  [ab, 0, 0, 0, 0, 0, 0, 0, 0],
  [bbm, 73, 0, 0, 0, 0, 0, 72, 0],
  [ab, 68, 0, 0, 0, 67, 0, 63, 0],
  [gb, 65, 0, 0, 0, 0, 0, 61, 0],
  [db, 60, 0, 0, 0, 0, 0, 0, 0],
  [fm, 63, 0, 0, 0, 65, 0, 68, 0],
  [gb, 70, 0, 0, 0, 0, 0, 65, 0],
  [es, 68, 0, 0, 0, 0, 0, 0, 0],
  [ab, 67, 0, 0, 0, 0, 0, 0, 0],
];

const themes: Record<Exclude<MusicProgram, 'driftwood'>, readonly Measure[]> = {
  'first-light': morning,
  'salt-air': coast,
  nocturne: night,
};

export function arrange(program: MusicProgram, bar: number) {
  if (program === 'driftwood') return driftwood(bar);
  const sea = program === 'salt-air';
  const dusk = program === 'nocturne';
  const score = themes[program];
  const cycle = Math.floor(bar / score.length);
  const [chord, ...lead] = score[bar % score.length]!;
  const section = Math.floor(bar / 8);
  const beatSeconds =
    (60 / (sea ? 83 : dusk ? 55 : 71)) *
    (1 + (sea ? 0 : 0.014 * Math.sin(0.51 * bar) + (bar % 8 === 7 ? 0.055 : 0)));
  const notes: Note[] = [];
  function play(
    instrument: Instrument,
    pitch: number,
    beat: number,
    velocity: number,
    hold: number,
    pan = 0,
  ) {
    const breath = Math.sin(beat * 16.08 + pitch + bar * 173.4);
    notes.push({
      instrument,
      pitch,
      beat: Math.max(0, beat + 0.011 * breath),
      velocity: velocity * (1 + 0.05 * breath),
      hold,
      pan,
    });
  }
  const open = bar % 8 === 7;
  const quiet = (section + 1) % 4 === 0;
  const key = sea ? 'tine' : 'piano';
  const emphasis = 0.93 + 0.09 * Math.sin(0.54 * bar);
  play(key, chord[0], 0, sea ? 0.56 : 0.38, sea ? 1.37 : 3.6, -0.17);
  if (sea) {
    play('pulse', 39, 0, 0.39, 0.4);
    play('pulse', 39, 2, 0.31, 0.4);
    if (!quiet) {
      for (let i = 0; i < 4; i++)
        play('brush', 72, i + 0.57, i % 2 === 0 ? 0.17 : 0.25, 0.16, 0.28);
      play('brush', 60, 3.06, 0.24, 0.26, -0.12);
    }
    play('tine', chord[1], 2.02, 0.43, 0.79, -0.15);
    if (!open) play('tine', chord[0] + 12, 3.55, 0.2, 0.35, -0.17);
    for (const b of [bar % 2 ? 0.59 : 0, 1.56, 3.03]) {
      for (let j = 2; j < 5; j++)
        play('tine', chord[j]!, b + 0.013 * j, b < 1 ? 0.19 : 0.12, b < 1 ? 0.95 : 0.62, 0.21);
    }
  } else if (dusk) {
    play('piano', chord[1], 1.01, 0.22, 3, -0.04);
    play('piano', chord[4], 2.54, 0.25, 2, 0.24);
    if (!open && bar % 4 === 2) play('tine', chord[3] + 24, 3.6, 0.1, 3, -0.37);
  } else {
    const pattern =
      section % 3 === 0
        ? [1, 2, 4, 3, 2, 1]
        : section % 3 === 1
          ? [1, 3, 4, 2, 3, 4]
          : [2, 3, 4, 1, 3, 2];
    for (let i = 0; i < (open ? 3 : quiet ? 4 : 6); i++) {
      const voice = pattern[i]!;
      play(
        'piano',
        chord[voice]!,
        i * 0.5 + 0.5,
        ([0.24, 0.26, 0.17, 0.21, 0.14, 0.1][i] ?? 0) * emphasis,
        2.33,
        -0.12 + i * 0.06,
      );
    }
  }
  if (dusk || (!sea && section % 4 !== 3) || (sea && section % 2 === 1)) {
    for (const j of [0, 2, 3, 4])
      play(
        'ensemble',
        chord[j]!,
        j * 0.035,
        (dusk ? 0.14 : sea ? 0.05 : section % 4 === 2 ? 0.112 : 0.072) * (j === 0 ? 1.4 : 1),
        4.5,
        j % 2 ? 0.51 : -0.49,
      );
  }
  for (let i = 0; i < lead.length; i++) {
    const pitch = lead[i]!;
    if (!pitch) continue;
    const up = cycle % 3 === 1 && bar % 8 < 4 && pitch <= 72;
    const instrument = (dusk && bar % 8 >= 4) || (sea && section % 2 === 1) ? 'tine' : 'piano';
    const delay = sea && i % 2 === 1 ? 0.067 : i === 0 ? 0.032 : 0;
    const velocity = (i === 0 ? 0.62 : i % 2 ? 0.39 : 0.52) * emphasis;
    play(
      instrument,
      pitch + (up ? 12 : 0),
      i * 0.5 + delay,
      velocity,
      dusk ? 3.28 : sea ? 1.25 : 1.92,
      0.102,
    );
    if (!sea && section % 4 === 2 && i === 0 && pitch > 67)
      play('piano', pitch - 12, 0.018, 0.22, 2.42, -0.05);
  }
  return { beatSeconds, notes };
}

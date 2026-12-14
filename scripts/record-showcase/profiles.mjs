import { readFileSync } from 'node:fs';
import { parsePlan } from './plan.mjs';

export const SCENE_PRESETS = {
  tailfin: {
    initialShot: 1,
    duration: 15,
    cues: [
      { at: 0.0, call: 'setRegion', args: ['swiss-alps'] },
      { at: 0.0, call: 'setWeather', args: ['golden-cumulus'] },
      { at: 2.8, shot: 2 },
      { at: 5.4, shot: 4 },
      { at: 7.4, shot: 1 },
      { at: 7.4, call: 'setWeather', args: ['thunderstorm'] },
      { at: 10.0, shot: 2 },
      { at: 10.0, call: 'setWeather', args: ['imc-storm'] },
      { at: 12.4, shot: 1 },
      { at: 12.4, call: 'overfly', args: ['lofoten-islands', 7], spanMeters: 12400 },
      { at: 12.4, call: 'setWeather', args: ['sky-clear'] },
      { at: 12.4, call: 'setCloudCoverage', args: [0.04] },
      { at: 12.4, call: 'setTimeOfDay', args: [20, 120] },
    ],
  },
};

export function buildPlan(opts) {
  if (opts.planPath)
    return parsePlan(JSON.parse(readFileSync(opts.planPath, 'utf8')), opts.duration);

  const hasCustomCamera = Boolean(opts.shots?.length || opts.orbit || opts.zoom !== null);
  if (hasCustomCamera) {
    const duration = Number(opts.duration ?? 15);
    const shots = opts.shots?.length ? opts.shots : [1];
    const cues = [];

    if (shots.length > 1) {
      const segment = duration / shots.length;
      for (let i = 1; i < shots.length; i++) {
        cues.push({ at: Number((segment * i).toFixed(3)), shot: shots[i] });
      }
    }

    const [winStart, winEnd] = opts.orbitWindow ?? [
      Number((duration * 0.34).toFixed(3)),
      Number((duration * 0.66).toFixed(3)),
    ];
    const winDur = Math.max(0.5, winEnd - winStart);

    if (opts.orbit) {
      cues.push({ at: winStart, duration: winDur, orbit: opts.orbit });
    }
    if (opts.zoom !== null && Number.isFinite(opts.zoom)) {
      cues.push({ at: winStart, duration: winDur, zoom: opts.zoom });
    }

    return { initialShot: shots[0] ?? 1, duration, cues };
  }

  const preset = SCENE_PRESETS[opts.slug];
  if (preset) {
    return {
      initialShot: preset.initialShot,
      duration: Number(opts.duration ?? preset.duration),
      cues: preset.cues,
    };
  }

  const duration = Number(opts.duration ?? 15);
  return {
    initialShot: 1,
    duration,
    cues: [
      { at: duration * 0.25, duration: duration * 0.45, orbit: [180, -10] },
      { at: duration * 0.76, shot: 1 },
    ],
  };
}

export function compilePlanTracks(plan, fps) {
  const totalFrames = Math.max(1, Math.round(plan.duration * fps));
  const instantByFrame = new Map();
  const orbitTracks = [];
  const zoomTracks = [];

  for (const cue of plan.cues) {
    const startFrame = Math.max(0, Math.round((cue.at ?? 0) * fps));
    if (startFrame >= totalFrames) continue;
    if (cue.orbit) {
      const spanFrames = Math.max(2, Math.round((cue.duration ?? 2.5) * fps));
      orbitTracks.push({
        startFrame,
        endFrame: Math.min(totalFrames - 1, startFrame + spanFrames),
        dx: Number(cue.orbit[0]),
        dy: Number(cue.orbit[1]),
        easing: cue.easing === 'linear' ? 'linear' : 'smoothstep',
      });
    }
    if (typeof cue.zoom === 'number' && Number.isFinite(cue.zoom)) {
      const spanFrames = Math.max(2, Math.round((cue.duration ?? 1.5) * fps));
      zoomTracks.push({
        startFrame,
        endFrame: Math.min(totalFrames - 1, startFrame + spanFrames),
        deltaY: cue.zoom,
      });
    }
    if (
      cue.spanMeters !== undefined ||
      cue.shot !== undefined ||
      cue.call !== undefined ||
      cue.timeScale !== undefined
    ) {
      const list = instantByFrame.get(startFrame) ?? [];
      list.push(cue);
      instantByFrame.set(startFrame, list);
    }
  }

  return { totalFrames, instantByFrame, orbitTracks, zoomTracks };
}

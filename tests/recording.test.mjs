import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildPlan,
  compilePlanTracks,
  SCENE_PRESETS,
} from '../scripts/record-showcase/profiles.mjs';
import { parsePlan } from '../scripts/record-showcase/plan.mjs';
import { findLandmarkById } from '@/navigation/global-landmarks.catalog';
import { WEATHER_OPTIONS } from '@/config/weather.presets';
import { CAMERA_MODE_BY_SHOT, CAMERA_SHOTS } from '@/config/constants';
import { DEFAULT_AIRCRAFT, FLEET, supportsCamera } from '@/config/fleet.catalog';
import { REGION_SPAWNS } from '@/config/regions.catalog';

describe('Flight plans', () => {
  const examples = readdirSync('examples').filter((file) => file.endsWith('.json'));
  it.each(examples)('directs %s with registered aircraft, cameras and landmarks', (file) => {
    const plan = buildPlan({ planPath: 'examples/' + file });
    const tracks = compilePlanTracks(plan, 60);
    expect(tracks.totalFrames).toBe(Math.round(plan.duration * 60));
    const opening = tracks.instantByFrame.get(0);
    expect(opening.some((cue) => cue.call === 'setAircraft')).toBe(true);
    const take = opening.find(({ call }) => call === 'overfly' || call === 'teleportToLocation');
    expect(take?.spanMeters).toBeGreaterThanOrEqual(920);

    let aircraft = DEFAULT_AIRCRAFT;
    const checkShot = (shot) => {
      const mode = CAMERA_MODE_BY_SHOT[shot];
      expect(mode).toBeDefined();
      expect(supportsCamera(aircraft, mode), aircraft + ' / ' + mode).toBe(true);
    };
    const actions = [];
    checkShot(plan.initialShot);
    for (const [, cues] of [...tracks.instantByFrame].toSorted(([a], [b]) => a - b)) {
      for (const { shot, call, args } of cues) {
        if (shot !== undefined) checkShot(shot);
        if (call === 'setAircraft') aircraft = args[0];
        expect(Object.hasOwn(FLEET, aircraft), aircraft).toBe(true);
        if (call === 'triggerAircraftAction') actions.push(aircraft);
        if (call !== 'overfly') continue;
        expect(findLandmarkById(args[0]), args[0]).toBeDefined();
        if (args[1] !== undefined) checkShot(args[1]);
      }
    }
    for (const id of actions) expect(FLEET[id].action, id).toBeTruthy();
  });
  it('accepts the built-in tour and every registered aircraft, region, camera and weather preset', () => {
    expect(parsePlan(SCENE_PRESETS.tailfin)).toEqual(SCENE_PRESETS.tailfin);
    const cues = [
      ...Object.keys(FLEET).map((id) => ({ call: 'setAircraft', args: [id] })),
      ...Object.keys(REGION_SPAWNS).map((id) => ({ call: 'setRegion', args: [id] })),
      ...WEATHER_OPTIONS.map(({ id }) => ({ call: 'setWeather', args: [id] })),
      ...CAMERA_SHOTS.map(({ id }) => ({ shot: id })),
    ];
    expect(parsePlan({ cues }, 2).duration).toBe(2);
  });
  it('rejects executable or malformed plan data before capture', () => {
    for (const cue of [
      { js: 'doSomething()' },
      { shot: 1, js: '' },
      { call: 'constructor' },
      { call: 'setRadio', args: ['live'] },
      { call: 'setAircraft', args: [{}] },
      { call: 'setWeather', args: ['unknown'] },
      { call: 'overfly', args: ['lofoten-islands', 9] },
      { call: 'triggerAircraftAction', args: ['airdrop'] },
      { call: 'setActionCamera', args: ['yes'] },
      { args: ['a'], shot: 2 },
      { shot: 1.5 },
      { orbit: [1] },
      { orbit: [false, 1] },
      { zoom: Infinity },
      { timeScale: 0 },
      { spanMeters: 919 },
      { spanMeters: 28001 },
      { at: -0.1, shot: 2 },
      { call: 'teleportToLocation', args: [{ lat: 3, lon: 5, label: 'A', source: 'unknown' }] },
    ])
      expect(() => parsePlan({ cues: [cue] })).toThrow(/Invalid flight plan/);
    for (const invalid of [
      null,
      [],
      { duration: 0 },
      { duration: Infinity },
      { cues: {} },
      { initialShot: 0 },
      { script: 'x' },
    ])
      expect(() => parsePlan(invalid)).toThrow(/Invalid flight plan/);
  });
});

import {
  doorTravel,
  ease,
  LAST_RELEASE,
  RAMP_OPEN,
  UNLATCH,
  DOOR_CLOSED,
  rampTravel,
  ROLLER_START,
  ROLLER_ACCELERATION_TIME,
} from '@/gameplay/airdrop';
import type { AircraftActionSound } from '@/gameplay/aircraft-action';
import type { AudioGraph } from './engine-synth';
import { SPEED_OF_SOUND_MPS } from './thunder';

function pulse(t: number, length: number) {
  return t < 0 ? 0 : (1 - Math.exp(-t * 115)) * Math.exp(-t / length);
}

function proximity(metres: number, range: number) {
  return 1 / Math.hypot(1, metres / range);
}

/** Derive the envelopes from simulated time. No queued one-shots can outlive a pause or reset. */
export function airdropLevels(input: AircraftActionSound, cabin: boolean) {
  const t = input.time;
  const near = proximity(input.distanceM, 34) * (cabin ? 0.18 : 1);
  const open = rampTravel(t);
  const door = doorTravel(t);
  const motor = Math.max(4 * door * (1 - door), 4 * open * (1 - open));
  const rolling =
    ease(ROLLER_START, ROLLER_START + ROLLER_ACCELERATION_TIME, t) -
    ease(LAST_RELEASE, LAST_RELEASE + 0.17, t);
  let impact =
    pulse(t - UNLATCH, 0.119) + 0.6 * pulse(t - RAMP_OPEN, 0.12) + pulse(t - DOOR_CLOSED, 0.118);
  let flutter = 0,
    billow = 0,
    lateral = 0;
  for (const load of input.loads) {
    if (load.age < 0) continue;
    impact += pulse(load.age, 0.071);
    const age = load.age - load.distanceM / SPEED_OF_SOUND_MPS;
    const volume = proximity(load.distanceM, 29) * (cabin ? 0.09 : 1);
    const extract = pulse(age - 0.438, 0.236);
    const fill = pulse(age - 1.288, 0.311) + 0.52 * pulse(age - 1.727, 0.17);
    const fabric = volume * (extract + fill);
    flutter += fabric;
    billow += volume * fill;
    lateral += fabric * load.pan;
  }
  return {
    wind: near * open,
    motor: near * motor,
    rollers: near * rolling * (0.79 + 0.21 * Math.sin(t * 53)),
    impact: near * impact,
    flutter: Math.min(1, flutter),
    billow: Math.min(1, billow),
    pan: flutter > 0 ? (0.76 * lateral) / flutter : 0,
  };
}

export function createAirdropSound(graph: AudioGraph) {
  const { ctx, pinkBuffer, brownBuffer, compressor } = graph;
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(compressor);
  const image = ctx.createStereoPanner();
  image.connect(output);
  const sources: AudioBufferSourceNode[] = [];
  function layer(buffer: AudioBuffer, hz: number, q: number, to: AudioNode = output) {
    const generator = ctx.createBufferSource();
    generator.buffer = buffer;
    generator.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    generator.connect(filter).connect(gain).connect(to);
    generator.start(0, 0.43 + sources.length * 1.32);
    sources.push(generator);
    return { gain: gain.gain, pitch: filter.frequency };
  }
  const roar = layer(brownBuffer, 147, 0.67);
  const hydraulic = layer(pinkBuffer, 383, 13);
  const rollers = layer(pinkBuffer, 651, 2.53);
  const latch = layer(brownBuffer, 125, 1.32);
  const flutter = layer(pinkBuffer, 1627, 0.74, image);
  const pressure = layer(brownBuffer, 79, 0.82, image);
  return {
    update(input: AircraftActionSound, cabin: boolean, paused: boolean) {
      const now = ctx.currentTime;
      const level = airdropLevels(input, cabin);
      const send = (param: AudioParam, value: number, tau = 0.037) =>
        param.setTargetAtTime(value, now, tau);
      send(output.gain, paused ? 0 : 1, 0.014);
      send(roar.gain, level.wind * 0.85, 0.13);
      send(hydraulic.gain, level.motor * 0.73);
      send(hydraulic.pitch, 348 + level.motor * 147, 0.09);
      send(rollers.gain, level.rollers * 0.91 + level.impact * 0.93, 0.019);
      send(latch.gain, level.impact * 1.67, 0.012);
      send(flutter.gain, level.flutter * 0.94, 0.021);
      send(flutter.pitch, 885 + level.flutter * 1080, 0.12);
      send(pressure.gain, level.billow * 1.74, 0.019);
      send(image.pan, level.pan, 0.065);
    },
    dispose() {
      const now = ctx.currentTime;
      output.gain.setTargetAtTime(0, now, 0.01);
      for (const source of sources) source.stop(now + 0.09);
      sources[0]!.addEventListener('ended', () => output.disconnect(), { once: true });
    },
  };
}

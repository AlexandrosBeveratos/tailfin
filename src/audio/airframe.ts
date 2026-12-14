import { flightRecordings } from './flight-recordings';
import type { AirframeMix } from './listener-mix';
import type { FlightTelemetry } from '@/contracts';

export function dropletTexture(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  const length = Math.round(rate * 7.37);
  const buffer = ctx.createBuffer(2, length, rate);
  // Each hit makes a short, broadband impact and a damped vibration in the glazing.
  for (let j = 0; j < 1470; j++) {
    const start = Math.floor(Math.random() * length);
    const pan = Math.random() * 1.7 - 0.85;
    const size = Math.random() ** 3;
    const hz = 2750 - 1950 * size;
    const decay = 0.0012 + 0.0048 * size;
    const level = (0.013 + size * 0.24) * (0.45 + Math.random() * 0.7);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < rate * decay * 6; i++) {
      const t = i / rate;
      const f = hz * (1 + 7 * t);
      const strike = Math.sin(t * f * Math.PI * 2) * 0.65 + (Math.random() * 2 - 1);
      const amp = level * strike * Math.exp(-t / decay);
      const index = (start + i) % length;
      left[index] = (left[index] ?? 0) + amp * (1 - pan);
      right[index] = (right[index] ?? 0) + amp * (1 + pan);
    }
  }
  return buffer;
}

function nacelle(
  ctx: AudioContext,
  send: AudioNode,
  side: number,
  noise: AudioBuffer,
  brown: AudioBuffer,
  sources: AudioScheduledSourceNode[],
) {
  const image = ctx.createStereoPanner();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(image).connect(send);
  const launch = (src: AudioScheduledSourceNode, offset = 0) => {
    if (src instanceof AudioBufferSourceNode) src.start(0, offset);
    else src.start();
    sources.push(src);
  };
  function layer(buffer: AudioBuffer, hz: number, q: number, level: number, offset: number) {
    const generator = ctx.createBufferSource();
    generator.buffer = buffer;
    generator.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = q;
    const volume = ctx.createGain();
    volume.gain.value = level;
    generator.connect(filter).connect(volume).connect(master);
    launch(generator, offset + (side < 0 ? 2.83 : 0));
    return { frequency: filter.frequency, gain: volume.gain };
  }
  const jet = layer(brown, 94, 0.72, 1.56, 0.27);
  const shear = layer(noise, 705, 0.56, 1.57, 1.34);
  const inlet = layer(noise, 1550, 1.4, 0.75, 2.09);
  const spool = layer(noise, 1360, 24, 1.3, 5.06);
  const fan = ctx.createOscillator();
  const fanLevel = ctx.createGain();
  // Unequal loading along the fan disc spreads the blade-passing tone across shaft harmonics.
  const harmonics = new Float32Array(34);
  for (const [slot, level] of [
    [1, 0.66],
    [2, 0.44],
    [3, 0.26],
    [4, 0.15],
    [5, 0.12],
    [8, 0.054],
    [13, 0.048],
    [18, 0.064],
    [19, 0.091],
    [20, 0.22],
    [21, 0.065],
    [25, 0.027],
    [31, 0.024],
  ] as const) {
    harmonics[slot] = level;
  }
  fan.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
  fan.frequency.value = 39;
  fanLevel.gain.value = 0.18;
  fan.connect(fanLevel).connect(master);
  launch(fan);
  const modulation = ctx.createOscillator();
  modulation.frequency.value = 0.27 + side * 0.035;
  const pitchVariation = ctx.createGain();
  pitchVariation.gain.value = 0.084;
  modulation.connect(pitchVariation).connect(fan.frequency);
  launch(modulation);
  return (now: number, mix: AirframeMix) => {
    const { mode, throttle, front, cabin } = mix;
    const power = throttle ** 0.76;
    const fanRate = (13.2 + power * 31.7) * (1 + side * 0.00224);
    const windowSeat = cabin && mode === 'wing';
    const channel = windowSeat ? (side < 0 ? -0.26 : 0.34) : (0.32 - 0.14 * front) * side;
    const wide = mode === 'valley' ? 0.71 : 1;
    const local = windowSeat ? (side < 0 ? 0.49 : 0.14) : cabin ? 0.216 : 0.535 * wide;
    image.pan.setTargetAtTime(channel, now, 0.22);
    master.gain.setTargetAtTime(
      (mix.profile?.turbofanGain ?? 0) * local * (0.42 + power * 0.6),
      now,
      0.131,
    );
    fan.frequency.setTargetAtTime(fanRate, now, 0.59);
    fanLevel.gain.setTargetAtTime(0.104 + 0.104 * front + 0.044 * power, now, 0.29);
    jet.frequency.setTargetAtTime(57 + power * 45, now, 0.56);
    jet.gain.setTargetAtTime(1.84 - 0.83 * front, now, 0.22);
    shear.frequency.setTargetAtTime(250 + power * 520, now, 0.66);
    shear.gain.setTargetAtTime(1.92 - 0.69 * front, now, 0.3);
    inlet.frequency.setTargetAtTime(980 + power * 1330, now, 0.52);
    inlet.gain.setTargetAtTime(0.4 + front * 1.37, now, 0.29);
    spool.frequency.setTargetAtTime(635 + power * 1070 + side * 28, now, 0.74);
    spool.gain.setTargetAtTime(0.86 + 1.39 * front, now, 0.34);
  };
}

export function airframeLayers(
  ctx: AudioContext,
  send: AudioNode,
  inside: AudioNode,
  pink: AudioBuffer,
  brown: AudioBuffer,
  droplets: AudioBuffer,
  sources: AudioScheduledSourceNode[],
) {
  const recordings = flightRecordings(ctx, send, inside, sources);
  const left = nacelle(ctx, send, -1, pink, brown, sources);
  const right = nacelle(ctx, send, 1, pink, brown, sources);
  const glass = ctx.createBufferSource();
  glass.buffer = droplets;
  glass.loop = true;
  const onGlass = ctx.createGain();
  onGlass.gain.value = 0;
  glass.connect(onGlass).connect(inside);
  glass.start();

  const slipstream = ctx.createBufferSource();
  slipstream.buffer = brown;
  slipstream.loop = true;
  const turbulence = ctx.createBiquadFilter();
  turbulence.type = 'bandpass';
  turbulence.frequency.value = 109;
  turbulence.Q.value = 0.82;
  const airGain = ctx.createGain();
  airGain.gain.value = 0;
  slipstream.connect(turbulence).connect(airGain).connect(send);
  slipstream.start(0, 5.13);
  const chop = ctx.createOscillator();
  chop.frequency.value = 118;
  const depth = ctx.createGain();
  depth.gain.value = 0;
  chop.connect(depth).connect(airGain.gain);
  chop.start();
  const flutter = ctx.createBufferSource();
  flutter.buffer = brown;
  flutter.loop = true;
  const gust = ctx.createBiquadFilter();
  gust.type = 'lowpass';
  gust.frequency.value = 12;
  const gustLevel = ctx.createGain();
  gustLevel.gain.value = 0.31;
  flutter.connect(gust).connect(gustLevel).connect(airGain.gain);
  flutter.start(0, 1.11);
  sources.push(glass, slipstream, chop, flutter);
  return {
    dispose: recordings.dispose,
    update(now: number, mix: AirframeMix, t: FlightTelemetry, selectedFlaps: number) {
      recordings.update(now, mix, selectedFlaps);
      left(now, mix);
      right(now, mix);
      const buffet = Math.min(1, Math.abs(t.rollDeg) / 52) * 0.08 + t.inCloud * 0.12;
      const flow = mix.profile ? (mix.cabin ? 0.44 : 0.76) * (0.46 + mix.speed * 0.53 + buffet) : 0;
      gustLevel.gain.setTargetAtTime(mix.profile ? 0.31 : 0, now, 0.19);
      turbulence.frequency.setTargetAtTime(89 + 52 * mix.speed + 27 * buffet, now, 0.23);
      airGain.gain.setTargetAtTime(flow, now, 0.19);
      chop.frequency.setTargetAtTime(mix.rpm / 20, now, 0.09);
      depth.gain.setTargetAtTime((mix.profile?.pistonGain ?? 0) * flow * 0.48, now, 0.17);
      onGlass.gain.setTargetAtTime(
        mix.profile ? mix.rain * (mix.cabin ? 0.348 : 0.065) : 0,
        now,
        0.33,
      );
    },
  };
}

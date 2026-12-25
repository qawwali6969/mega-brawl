// Two parallel FM pairs: carrier multiple, modulator multiple, initial and held
// modulation index, brightness decay (seconds), level. Fractional multiples
// beat against the first pair. A zero modulator leaves the carrier clean.
const patches = {
  brass: { attack: .013, sustain: .77, release: .105, color: 'saw',
    pairs: [[1, 1, 2.55, 1.48, .13, .83], [1.008, 1.008, .75, .21, .07, .65]] },
  silk: { attack: .014, sustain: .78, release: .16, color: 'square',
    pairs: [[1, 1, 1.44, .82, .12, .8], [.993, 0, 0, 0, 0, .64]] },
  reed: { attack: .011, sustain: .74, release: .115, color: 'square',
    pairs: [[1, 2, .97, .41, .11, .91], [2.007, 1, .7, .29, .08, .52]] },
  wire: { attack: .006, sustain: .72, release: .07, color: 'saw',
    pairs: [[1, 1, 2.68, 1.9, .125, .84], [.992, 0, 0, 0, 0, .68]] },
  grind: { attack: .004, sustain: .7, release: .057, color: 'saw',
    pairs: [[1, 1, 3.2, 2.15, .09, .92], [2.008, 1, .9, .54, .06, .57]] },
  stab: { attack: .007, sustain: .38, release: .066, color: 'saw',
    pairs: [[1, 1, 2.7, .9, .055, .95], [1.01, 1, .98, .29, .04, .61]] },
  organ: { attack: .006, sustain: .82, release: .07, color: 'square',
    pairs: [[1, 2, .78, .35, .045, .86], [2, 0, 0, 0, 0, .52]] },
  keys: { attack: .004, sustain: .42, release: .2,
    pairs: [[1, 1, 1.31, .48, .17, .92], [2.005, 3, 1.9, .12, .05, .46]] },
  pad: { attack: .054, sustain: .85, release: .24,
    pairs: [[1, 1, 1, .6, .42, .78], [.994, 2, .57, .24, .25, .46]] },
  mallet: { attack: .003, sustain: .18, release: .21,
    pairs: [[1, 3, .74, .09, .105, 1], [3.01, 4, .6, .02, .047, .22]] },
  pluck: { attack: .002, sustain: .26, release: .145, color: 'square',
    pairs: [[1, 3, 1.8, .51, .052, .92], [2, 1, 1.3, .24, .05, .49]] },
  clav: { attack: .003, sustain: .33, release: .09, color: 'saw',
    pairs: [[1, 3, 1.87, .26, .062, .98], [2, 1, 1.42, .26, .044, .51]] },
  slap: { attack: .002, sustain: .69, release: .044, color: 'saw',
    pairs: [[1, 1, 2.7, .66, .046, .96], [2, 3, 1.7, .28, .032, .62]] },
  rubber: { attack: .004, sustain: .76, release: .05, color: 'square',
    pairs: [[1, 2, 1.1, .25, .06, .93], [2, 1, 2.1, .5, .09, .59]] },
  deep: { attack: .005, sustain: .78, release: .072,
    pairs: [[1, 0, 0, 0, 0, .94], [2, 1, 2.1, .55, .125, .47]] },
  iron: { attack: .003, sustain: .73, release: .043, color: 'saw',
    pairs: [[1, 1, 3.1, 1.1, .092, .93], [2, 2, 1.8, .61, .066, .65]] },
  pulse: { attack: .003, sustain: .71, release: .035, color: 'square',
    pairs: [[1, 1, 2.18, .75, .067, .87], [2, 3, .9, .21, .04, .54]] },
};

function note(ctx, waves, output, at, duration, { patch, pitch, volume, bend, vibrato }) {
  const { attack, sustain, release, pairs, color } = patches[patch];
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const end = at + duration * .89;
  const stop = end + release;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  amp.gain.setValueAtTime(.0001, at);
  amp.gain.linearRampToValueAtTime(volume, at + attack);
  amp.gain.setTargetAtTime(volume * sustain, at + attack, .11);
  amp.gain.setTargetAtTime(0, end, release / 5);
  amp.connect(output);

  let lfo;
  if (vibrato && duration > .29) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = 5.3;
    lfo.start(at + .15);
    lfo.stop(stop);
  }
  function oscillator(multiple) {
    const osc = ctx.createOscillator();
    const freq = hz * multiple;
    if (bend) {
      osc.frequency.setValueAtTime(freq * .944, at);
      osc.frequency.exponentialRampToValueAtTime(freq, at + .055);
    } else osc.frequency.setValueAtTime(freq, at);
    if (lfo) {
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(.001, at + .15);
      depth.gain.linearRampToValueAtTime(freq * .0055, at + .33);
      lfo.connect(depth).connect(osc.frequency);
    }
    osc.start(at);
    osc.stop(stop);
    return osc;
  }
  for (const pair of pairs) {
    const [ratio, mod, bright, held, decay, level] = pair;
    const carrier = oscillator(ratio);
    if (pair === pairs[1] && color) carrier.setPeriodicWave(waves[color]);
    if (mod) {
      const index = ctx.createGain();
      index.gain.setValueAtTime(hz * mod * bright, at);
      index.gain.setTargetAtTime(hz * mod * held, at, decay);
      const modulator = oscillator(mod);
      modulator.setPeriodicWave(waves.cosine);
      modulator.connect(index).connect(carrier.frequency);
    }
    const mix = ctx.createGain();
    mix.gain.value = level;
    carrier.connect(mix).connect(amp);
  }
}

// Render each DAC hit once. The kick and toms drop quickly to a tuned body;
// the snare has two drumhead modes and a separate band of rattling wires.
const kit = {
  k: [.27, .28, 0], s: [.28, .165, 0], c: [.26, .145, 0], g: [.11, .069, -1],
  t: [.22, .18, -1], T: [.27, .2, 1], h: [.074, .094, -1], x: [.042, .055, -1],
  o: [.205, .095, -1], crash: [.86, .107, 1],
};
const samples = new Map();
const rate = 22050;
const tau = 2 * Math.PI;

function drum(ctx, hit) {
  if (samples.has(hit)) return samples.get(hit);
  const [seconds] = kit[hit];
  const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
  const data = buffer.getChannelData(0);
  let seed = 127, lo = 0, mid = 0, phase = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    mid += .76 * (noise - mid);
    lo += .22 * (mid - lo);
    const snap = mid - lo;
    let value;
    if (hit === 'k') {
      phase += tau * (52 + 121 * Math.exp(-66 * t) + 330 * Math.exp(-490 * t)) / rate;
      const body = Math.sin(phase) + .37 * Math.sin(phase * 2);
      value = Math.tanh(2.2 * body * Math.exp(-19 * t) + 1.4 * snap * Math.exp(-160 * t));
    } else if (hit === 't' || hit === 'T') {
      phase += tau * ((hit === 't' ? 132 : 91) + 93 * Math.exp(-50 * t)) / rate;
      value = Math.sin(phase + .76 * Math.sin(phase * 1.6)) * Math.exp(-14 * t) + snap * Math.exp(-90 * t);
    } else if (hit === 's' || hit === 'g' || hit === 'c') {
      const clap = hit === 'c';
      phase += tau * (177 + 138 * Math.exp(-86 * t)) / rate;
      const skin = (Math.sin(phase) + .4 * Math.sin(phase * 1.63)) * Math.exp(-36 * t);
      const burst = clap && t < .037 ? 1.8 * Math.exp(-200 * (t % .012)) : 0;
      value = Math.tanh((clap ? .46 : 1.5) * skin + snap * (1.48 * Math.exp(-18 * t) + burst));
    } else {
      const metal = Math.sin(tau * 5127 * t + 2.5 * Math.sin(tau * 1743 * t));
      value = (noise - lo - .6 * snap + .16 * metal) * Math.exp(-4 * t / seconds);
    }
    const fade = Math.min(1, i / 12, (data.length - 1 - i) / 110);
    data[i] = Math.round(255 * fade * value) / 255;
  }
  samples.set(hit, buffer);
  return buffer;
}

export function createBand(ctx, bus) {
  // A cosine modulator integrates to sine phase modulation. Cap the PSG
  // overtones rather than running a full-bandwidth square into the FM pair.
  const harmonics = weights => ctx.createPeriodicWave(new Float32Array(weights.length), weights);
  const waves = {
    cosine: ctx.createPeriodicWave([0, 1], [0, 0]),
    square: harmonics([0, 1, 0, .33, 0, .18, 0, .1]),
    saw: harmonics([0, 1, .55, .36, .26, .2, .14, .1, .07]),
  };
  const body = ctx.createBiquadFilter();
  body.type = 'highpass';
  body.frequency.value = 30;
  const air = ctx.createBiquadFilter();
  air.type = 'lowpass';
  air.frequency.value = 9200;
  body.connect(air).connect(bus);
  const sides = [-.65, 0, .65].map(pan => {
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(body);
    return side;
  });
  // Early reflections in the midrange only; keep kick and bass centred.
  const room = ctx.createBiquadFilter();
  room.type = 'bandpass';
  room.frequency.value = 1150;
  room.Q.value = .45;
  body.connect(room);
  for (const [seconds, pan, volume] of [[.023, -1, .26], [.041, 1, .25], [.084, -.6, .12], [.126, .6, .09]]) {
    const tap = ctx.createDelay();
    tap.delayTime.value = seconds;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    const level = ctx.createGain();
    level.gain.value = volume;
    room.connect(tap).connect(side).connect(level).connect(air);
  }
  return (at, event, duration) => {
    if (!event.drum) return note(ctx, waves, sides[event.pan + 1], at, duration, event);
    const [, level, pan] = kit[event.drum];
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    source.buffer = drum(ctx, event.drum);
    amp.gain.value = level * event.volume;
    source.connect(amp).connect(sides[pan + 1]);
    source.start(at);
  };
}

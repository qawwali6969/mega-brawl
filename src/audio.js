const sounds = {
  boot: [392, 392, .19, 2, 150],
  punch: [122, 45, .085, 2.5, 360], heavy: [87, 32, .16, 1.5, 520],
  clang: [720, 285, .13, 3.53, 720], jump: [165, 505, .17, 2, 116],
  ko: [190, 44, .32, 1.33, 330], food: [493, 784, .12, 2, 116],
  go: [520, 770, .1, 2, 132], alarm: [220, 152, .26, 1.5, 280],
  clear: [392, 392, .16, 2, 93], select: [260, 390, .09, 2, 100],
  armor: [310, 72, .21, 2.01, 460], break: [875, 142, .23, 2.67, 830],
  dodge: [430, 92, .16, 2.8, 460],
  crunch: [185, 47, .19, 3.45, 840], glass: [1320, 275, .19, 2.79, 1130],
  boost: [142, 610, .24, 1.51, 390],
  thud: [88, 34, .15, 1.5, 110], tell: [880, 1245, .07, 2, 90], charge: [64, 148, .28, 1.5, 230],
  perfect: [659, 1318, .13, 2, 120],
  coin: [988, 988, .13, 2, 60], count: [147, 98, .3, 1.5, 260], continue: [523, 523, .1, 2, 110],
};
// Cabinet menu bleeps on the PSG's square wave: notes in hertz, seconds per note, volume.
const bleeps = {
  move: [[988, 1319], .042, .12],
  confirm: [[784, 1047, 1319, 1568], .048, .13],
  back: [[880, 659, 440], .05, .12],
  deny: [[156, 0, 156], .07, .14],
  start: [[523, 659, 784, 1047, 784, 1047, 1319, 1568], .055, .13],
};
// Filtered noise gives impacts their crack and swings their air: length, volume, filter, sweep.
const textures = {
  punch: [.06, .3, 'bandpass', 2600, 800], heavy: [.15, .42, 'lowpass', 3400, 260],
  ko: [.28, .32, 'lowpass', 2800, 160], thud: [.12, .5, 'lowpass', 620, 90],
  clang: [.05, .14, 'highpass', 5200, 3000], armor: [.09, .18, 'highpass', 3600, 1800],
  break: [.2, .28, 'bandpass', 3800, 900], crunch: [.18, .32, 'bandpass', 1500, 420],
  glass: [.24, .2, 'highpass', 4200, 7600], dodge: [.14, .13, 'bandpass', 2200, 700],
  whoosh: [.09, .12, 'bandpass', 900, 2700], swing: [.15, .18, 'bandpass', 520, 2100],
};
const quiet = { tell: .06, charge: .11, thud: .2 };
const ducking = { heavy: .6, ko: .35, perfect: .4 };
// Looping background bed per stage: filter, center, volume, swell speed and swell depth.
const beds = [
  ['lowpass', 520, .05, .12, 300], ['lowpass', 170, .13, .3, 60], ['highpass', 3600, .016, .2, 400],
  ['lowpass', 310, .1, .5, 160], ['bandpass', 650, .024, .35, 220], ['bandpass', 480, .06, .6, 260],
  ['bandpass', 2200, .008, 1.5, 500], ['lowpass', 430, .06, .09, 260],
];
let context;
let master;
let musicOutput;
let track;
let timer;
let nextNote;
let step = 0;
let sides;
let stageIndex;
let ambience;
let noiseBuffer;
let voiceFile;
let voice;
export let muted = false;

export function unlockAudio() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : .85;
    master.connect(context.destination);
    decodeVoice();
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
}

export async function loadVoice() {
  const response = await fetch(new URL('../assets/audio/sega.wav', import.meta.url));
  if (!response.ok) throw new Error('Boot voice returned ' + response.status);
  voiceFile = await response.arrayBuffer();
  if (context) await decodeVoice();
}

async function decodeVoice() {
  if (!voiceFile) return;
  const file = voiceFile;
  voiceFile = undefined;
  try {
    voice = await context.decodeAudioData(file);
  } catch (error) {
    console.warn('Boot voice unavailable', error);
  }
}

// Plays the "SEGA" chant and returns a function that cuts it short, or nothing while it cannot be heard.
export function speak() {
  // A cold audio device reports "running" for up to two seconds before its clock moves.
  if (muted || !voice || context.state !== 'running' || context.currentTime < .1) return;
  const source = context.createBufferSource();
  const level = context.createGain();
  source.buffer = voice;
  level.gain.value = .75;
  source.connect(level).connect(master);
  source.start(context.currentTime);
  return () => level.gain.setTargetAtTime(0, context.currentTime, .02);
}

function bleep(t, [notes, length, volume]) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const end = t + notes.length * length;
  oscillator.type = 'square';
  envelope.gain.value = 0;
  notes.forEach((note, i) => {
    const at = t + i * length;
    if (note) oscillator.frequency.setValueAtTime(note, at);
    envelope.gain.setValueAtTime(note ? volume : .0001, at);
    if (note) envelope.gain.exponentialRampToValueAtTime(volume * .45, at + length * .9);
  });
  envelope.gain.setTargetAtTime(0, end, .015);
  oscillator.connect(envelope).connect(master);
  oscillator.start(t);
  oscillator.stop(end + .12);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : .85, context.currentTime, .015);
}

function fm(t, start, end, length, ratio, depth, volume, type = 'sine', output = master) {
  const carrier = context.createOscillator();
  const modulator = context.createOscillator();
  const index = context.createGain();
  const envelope = context.createGain();
  // Gain defaults to 1, which clicks if the source starts a sample before the envelope does.
  envelope.gain.value = 0;
  carrier.type = type;
  carrier.frequency.setValueAtTime(start, t);
  carrier.frequency.exponentialRampToValueAtTime(end, t + length);
  modulator.frequency.setValueAtTime(start * ratio, t);
  index.gain.setValueAtTime(depth, t);
  index.gain.exponentialRampToValueAtTime(1, t + length);
  envelope.gain.setValueAtTime(.001, t);
  envelope.gain.exponentialRampToValueAtTime(volume, t + .008);
  envelope.gain.exponentialRampToValueAtTime(.001, t + length);
  modulator.connect(index).connect(carrier.frequency);
  carrier.connect(envelope).connect(output);
  modulator.start(t);
  carrier.start(t);
  modulator.stop(t + length);
  carrier.stop(t + length);
}

function noiseSource() {
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  return source;
}

function hiss(t, [length, volume, type, start, end], output = master) {
  const source = noiseSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  envelope.gain.value = 0;
  filter.type = type;
  filter.frequency.setValueAtTime(start, t);
  filter.frequency.exponentialRampToValueAtTime(end, t + length);
  envelope.gain.setValueAtTime(.001, t);
  envelope.gain.exponentialRampToValueAtTime(volume, t + .004);
  envelope.gain.exponentialRampToValueAtTime(.001, t + length);
  source.connect(filter).connect(envelope).connect(output);
  source.start(t, Math.random());
  source.stop(t + length);
}

function startAmbience() {
  const [type, center, volume, speed, depth] = beds[stageIndex];
  const source = noiseSource();
  const swell = context.createOscillator();
  const sweep = context.createGain();
  const filter = context.createBiquadFilter();
  const level = context.createGain();
  filter.type = type;
  filter.frequency.value = center;
  swell.frequency.value = speed;
  sweep.gain.value = Math.min(depth, center * .7);
  level.gain.value = volume;
  swell.connect(sweep).connect(filter.frequency);
  source.connect(filter).connect(level).connect(musicOutput);
  source.start(context.currentTime);
  swell.start(context.currentTime);
  ambience = [source, swell];
}

// Two-operator FM patches: modulator ratio, brightness, how fast it dulls, attack, decay, sustain and release.
// A patch without a ratio is a plain PSG-style oscillator.
const patches = {
  brass: { ratio: 1, bright: 2.4, dull: .22, floor: .5, attack: .014, decay: .2, sustain: .7, release: .07 },
  synth: { ratio: 2, bright: 1.7, dull: .3, floor: .6, attack: .006, decay: .2, sustain: .7, release: .08 },
  growl: { ratio: .5, bright: 2.6, dull: .5, floor: .7, attack: .005, decay: .3, sustain: .75, release: .05 },
  organ: { ratio: 2, bright: .9, dull: 1, floor: .95, attack: .01, decay: .5, sustain: .9, release: .09 },
  reed: { ratio: 3, bright: 1.1, dull: .3, floor: .6, attack: .02, decay: .2, sustain: .8, release: .09 },
  bell: { ratio: 3.5, bright: 1.7, dull: .18, floor: .1, attack: .003, decay: .32, sustain: .18, release: .3 },
  glass: { ratio: 7, bright: .8, dull: .12, floor: .1, attack: .003, decay: .25, sustain: .25, release: .25 },
  koto: { ratio: 3, bright: 2.2, dull: .05, floor: .08, attack: .002, decay: .16, sustain: .2, release: .14 },
  clav: { ratio: 4, bright: 1.6, dull: .05, floor: .2, attack: .002, decay: .09, sustain: .3, release: .04 },
  pad: { ratio: 1, bright: .8, dull: .6, floor: .5, attack: .06, decay: .5, sustain: .8, release: .2 },
  square: { wave: 'square', attack: .004, decay: .08, sustain: .45, release: .04 },
  slap: { ratio: 1, bright: 3.6, dull: .05, floor: .25, attack: .003, decay: .16, sustain: .6, release: .03 },
  sub: { ratio: 1, bright: 1.3, dull: .2, floor: .5, attack: .008, decay: .3, sustain: .8, release: .06 },
  grind: { ratio: .5, bright: 3.4, dull: .14, floor: .45, attack: .003, decay: .2, sustain: .7, release: .03 },
};

// Score notation. Lead: note, accidental (+/-), length in steps; o sets the octave, < and > shift it, r rests, | ends a bar.
// Bass: R root, 8 octave, 3/4/5/7 chord degrees, 2 semitone above, 6 tritone, L fifth below. Comp: x chord, 1-6 arpeggio.
// Drums: kick/snare/hat lanes; s snare, g ghost, t/T toms, h closed and o open hat. In every pattern _ holds and - rests.
export const stageSongs = [
  // Neon Docks: swung waterfront club groove with brass hooks.
  { bpm: 112, swing: .18, lead: 'brass', comp: 'clav', bass: 'slap', form: 'ABC', sections: {
    A: { chords: 'Em7 Em7 C D Em7 G C B7',
      lead: 'o4 b2>d1e3r2e1g1e1d1e2<b2|a2b1>d3r2<b6r2|g2a1>c3r2c1e1d1c1d2<g2|a2f+1a3r2>d4<a2f+2|b2>d1e3r2e1g1a1b1a2g2|b3a1g2d3r1g2a2b2|>c4<b2g2e4g2a2|f+4d+2f+2<b6r2',
      bass: 'R_-R--8-R-7-5-7-', comp: '---x--x----x--x-', drums: 'k--k--k---k-----/----s--g-g--s--g/h-hhh-h-h-hhh-o-' },
    B: { harmony: true, chords: 'Am7 D G Em7 Am7 D B7 B7',
      lead: 'o5 c4<a2>c2e6d2|f+6e2d4<a4|b6>d2g6f+2|e8r2d2e2g2|a4g2e2c6e2|f+4e2d2a6g2|f+4d+4b4a2f+2|d+3f+3a2b6r2',
      bass: 'R__R-5-8R__R-857', comp: 'x___--x___--x---', drums: 'k-----kk--k-----/----s-------s-g-/h-h-h-h-h-h-h-o-' },
    C: { voice: 'synth', chords: 'Em7 Cmaj7 Em7 Cmaj7 Am7 Bm7 C D',
      lead: 'o5 e1r1e1r1g2e2r8|r4g1a1b2g4e4|e1r1e1r1b2a2r8|r4b1a1g2e4d4|c4e4a4g4|f+4d4b4a4|g3e3c2e3g3>c2|<a3f+3d2f+3a3>d2',
      bass: 'R--R--R---8-7-5-', comp: '1-3-2-4-3-1-4-2-', drums: 'k--k--k---k---k-/----s-------s--g/hhhhhhhhhhhhhhhh' } } },
  // Floodline Metro: half-time tunnel dub, bells answering their own echoes.
  { bpm: 104, lead: 'bell', comp: 'pad', bass: 'sub', echo: 6, form: 'ABC', sections: {
    A: { chords: 'C#m C#m A G#m C#m C#m F#m G#7',
      lead: 'o5 g+6e2c+8|r4c+2d+2e4d+2c+2|<a6>c+2e8|d+6<b2g+8|>g+6e2c+4e4|g+4b4g+8|a6g+2f+4c+4|c6d+2g+8',
      bass: 'R___--R-5_--8_7_', comp: 'x___________----', drums: 'k---------k-----/--------s-------/h--hh--hh--hh-o-' },
    B: { chords: 'A B C#m C#m A B G#7 G#7',
      lead: 'o5 r2e2a4g+2f+2e4|f+6d+2<b8|r2>g+2>c+4<b2g+2e4|g+8r8|a4g+2e2c+8|b4f+2d+2<b8|>c4d+4g+4f+4|d+8c8',
      bass: 'R_____R_L_--R_5_', comp: '--x_--x_--x_--x_', drums: 'k--k------k-----/--------s-----g-/h-hhh-hhh-hhh-hh' },
    C: { voice: 'reed', chords: 'C#m F# C#m F# A E F#m G#7',
      lead: 'o5 c+2r2c+2e2r2g+2r4|a+4g+2f+2c+8|c+2r2c+2e2r2b2r4|a+4f+2a+2>c+8|<e4c+4<a8|b4>e4g+8|a4g+4f+4c+4|d+4c4<g+8',
      bass: 'R-R---5-R-8---7-', comp: '1---3---2---4---', drums: 'k-----k---k-----/--------s--t--T-/--h---h---h---o-' } } },
  // Skyline Heliport: soaring major-key flight.
  { bpm: 150, lead: 'synth', comp: 'square', bass: 'slap', form: 'ABAC', sections: {
    A: { chords: 'A E F#m D A E D E',
      lead: 'o5 e4a8g+2a2|b6g+2e8|c+4f+8g+2a2|a6f+2d8|e4a8b2>c+2|<b6>e2<b8|a4f+4d4f+4|g+6a2b8',
      bass: 'R-R-8-R-R-R-8-5-', comp: '1234543212345432', drums: 'k-----k-k-------/----s-------s---/h-h-h-h-h-h-h-o-' },
    B: { chords: 'F#m D A E F#m D Bm E',
      lead: 'o5 f+2g+2a2f+2>c+4<a4|f+2g+2a2f+2>d4<a4|e2a2>c+2<a2>e4c+4|<b6g+2e8|f+2g+2a2f+2>c+4<a4|>d4c+2<b2a4f+4|d4f+4b4>d4|<b12g+4',
      bass: 'R-RR--R-R-RR--57', comp: 'x--x--x---x--x--', drums: 'k--k--k-k--k----/----s-------s--g/h-hhh-hhh-hhh-hh' },
    C: { voice: 'reed', harmony: true, chords: 'Dmaj7 C#m Dmaj7 E F#m E D E',
      lead: 'o5 r4f+4a4>c+4|<b4g+4e8|r4f+4a4>d4|e4d4<b4g+4|a4>c+2<a2f+8|g+4b2g+2e8|f+2a2>d4<a2>d2f+4|e4<b4g+4b4',
      bass: 'R_______8___5___', comp: '1-2-3-4-5-4-3-2-', drums: 'k---k---k---k---/----s-------s-ss/--o---o---o---o-' } } },
  // Foundry Furnace: Phrygian machine-shop stomp.
  { bpm: 120, lead: 'growl', comp: 'clav', bass: 'grind', form: 'ABC', sections: {
    A: { chords: 'Bm Bm C Bm Bm Bm C F#',
      lead: 'o4 b3r1b1r1>c2<b4f+4|a2b2r4f2f+2r4|g3r1g1r1>c2<b4g4|f+4e2f+2<b8|>b3r1b1r1>c2<b2a2b4|>d4c2<b2f+8|g2>c2e4d2c2<g4|a+4f+4c+4f+4',
      bass: 'R-RR--R-R-RR--2-', comp: 'x-----x---x-----', drums: 'k--k----k-k-----/----s--T----s-tT/h---h---h---h---' },
    B: { harmony: true, chords: 'Em F Em F G A A#dim F#',
      lead: 'o4 e2g2b4a2g2e4|f2a2>c4<b2a2f4|e2g2b4>e4<b4|>f4e2c2<a8|g2b2>d4g4d4|e4c+4<a4>c+4|<a+2>c+2e2g2e2c+2<a+4|f+4a+4>c+4f+4',
      bass: 'R---8-R-R---8-5-', comp: '--x---x---x---x-', drums: 'k-k-----k-k---k-/----s-------s---/h-h-h-h-h-h-h-o-' },
    C: { chords: 'Bm C Bm C Bm C D F#',
      lead: 'o4 b1r1b1r3b2r8|r4>c2<b2a2g2e4|b1r1b1r3b2r8|r4>e2d2c2<b2g4|b4>d4f4e2d2|c4e4g4f2e2|f+4d4a4f+4|e4c+4<a+4f+4',
      bass: 'R-R---R-RRRR----', comp: '--------1-2-3-4-', drums: 'k-k---k-k-------/--------t-t-T-T-/o-------o-------' } } },
  // Neon Bazaar: plucked harmonic-minor market chase.
  { bpm: 132, swing: .1, lead: 'koto', comp: 'square', bass: 'slap', echo: 3, form: 'ABAC', sections: {
    A: { chords: 'Am Am F E Am Dm E Am',
      lead: 'o5 a1r1a1b1>c2<b1a1e4r4|e1f1e1d1c2d1e1<a4r4|>a1r1a1b1>c2d1c1<a4f4|g+2f1e1f1e1d2e4<b4|>a1r1a1b1>c2<b1a1>e4c4|d2c1<b1a2f2d4f4|e1f1g+1b1>d2c2<b2g+2e4|a6b1>c1<a8',
      bass: 'R--R--5-R--R--8-', comp: '--x---x---x---xx', drums: 'k--k--k---k-k---/----s--g----s--g/h-hhh-hhh-hhh-hh' },
    B: { voice: 'reed', chords: 'Dm Am E Am Dm Am B7 E',
      lead: 'o5 f3e1d2f2a4f4|e3d1c2e2a4e4|g+3f1e2g+2b4g+4|>c3<b1a2b2>c4e4|f3e1d2<a2>d4f4|e3d1c2<a2e4a4|b2a1f+1d+2f+2b4a4|g+2b2e2g+2b2>d2<b4',
      bass: 'R_--5_--8_--5_--', comp: '1-3-2-3-1-3-2-3-', drums: 'k-----k-k-----k-/----s-------s---/--h---h---h---h-' },
    C: { harmony: true, chords: 'Am Bb Am Bb F G E E',
      lead: 'o5 r2e2a2r2e2a2b2>c2|<b-4a2f2d8|r2e2a2r2e2a2>c2e2|d4c2<b-2f8|a4>c2<a2f4a4|b4>d2<b2g4b4|g+1a1b1g+1e1f1g+1e1d1e1f1d1<b1>d1e1g+1|b8e4r4',
      bass: 'R-R-8-R-R-R-857-', comp: 'x--x--x-x--x--x-', drums: 'k---k---k---k---/--t-s--T--t-s--T/h-o-h-o-h-o-h-o-' } } },
  // Freight Express: galloping rail western.
  { bpm: 160, lead: 'brass', comp: 'clav', bass: 'slap', form: 'ABAC', sections: {
    A: { chords: 'Dm C Bb A Dm C Bb A',
      lead: 'o5 d2d1d1f2a2d2f2a4|g2g1g1e2c2g2e2c4|f2f1f1d2f2b-2a2g2f2|e6c+2<a8|>d2d1d1f2a2>d4<a4|>c2c1c1<g2e2>c4<g4|b-2a1b-1>d2<b-2f2g2a2b-2|a12r4',
      bass: 'R-RRR-RRR-RR5-55', comp: '--x---x---x---x-', drums: 'k---k---k---k---/--gg--gg--gg--ss/h-hhh-hhh-hhh-hh' },
    B: { harmony: true, chords: 'F C Gm Dm F C A A',
      lead: 'o5 a6g2f4c4|e6f2g8|b-6a2g4d4|f6e2d8|a6b-2>c4<a4|g4>c4e4c4|c+4<a4e4a4|c+2e2a2>c+2e4r4',
      bass: 'R---5---R---5-7-', comp: 'x_--x_--x_--x_--', drums: 'k-----k-k-----k-/----s-------s---/h-h-h-h-h-h-h-h-' },
    C: { voice: 'growl', chords: 'Dm Dm Gm Gm Bb C Dm A',
      lead: 'o5 d1r1d1r1a2g2f2e2d4|r8a2>c2d4|<b-1r1b-1r1b-2a2g2f2d4|r8g2b-2>d4|f4d4<b-4>d4|e4c4<g4>c4|d4<a4f4a4|a2g2f2e2c+4<a4',
      bass: 'RRR-RRR-RRR-RR8-', comp: '1-1-3-3-2-2-4-4-', drums: 'k-k-k-k-k-k-k-k-/----s--s----s-ss/hhhhhhhhhhhhhhho' } } },
  // Bio-Lab Vault: glassy signals in five-four.
  { bpm: 140, bar: 20, lead: 'glass', comp: 'square', bass: 'sub', echo: 4, form: 'ABC', sections: {
    A: { chords: 'Cm Db Cm Db Fm Gb G7 G7',
      lead: 'o5 e-4r2c2g4f+2r2e-4|f4r2d-2a-4g2r2f4|e-4r2c2g4b2r2>c4|<a-4f2d-2a-8r4|c4e-2f2a-4g2f2c4|d-4g-2a-2b-4a-2g-2d-4|d4f4a-4g4b4|g12r8',
      bass: 'R---R-8---R-5---6-5-', comp: '1-2-3-4-3-2-1-3-2-4-', drums: 'k-----k-----k-------/--------s-------s---/h-h-h-h-h-h-h-h-h-hh' },
    B: { voice: 'synth', harmony: true, chords: 'Abmaj7 Bb Cm Cm Abmaj7 Bb G7 G7',
      lead: 'o5 g8e-4c4e-4|f8d4<b-4>d4|g6f2e-4c4g4|>c12<r8|>c8<g4e-4g4|>d8<b-4f4b-4|b6a-2g4f4d4|<b4>d4f4a-4g4',
      bass: 'R_____R_8___5___R-5-', comp: 'x_________--x_____--', drums: 'k-----k---k-----k---/--------s-------s-g-/h---h---h---h---h-o-' },
    C: { chords: 'Cm Gb Cm Gb Fm Fm Db G7',
      lead: 'o6 c1r1c1r1c2r2<g2r2e-4r4|g-2b-2>d-4<b-4g-8|>c1r1c1r1c2r2e-2r2<g4r4|b-2>d-2g-4d-4<b-8|a-4g2f2c4f4a-4|>c4<b2a-2f4a-4>c4|d-4<a-4f4a-4f4|g4f4d4<b4g4',
      bass: 'R-R-R---6-6-6---R-8-', comp: '4---3---2---1---3---', drums: 'k-k-----k-k-----k---/------------t-t-s-T-/hhhhhhhhhhhhhhhhhhhh' } } },
  // Syndicate Penthouse: a stately final-climb anthem.
  { bpm: 140, lead: 'brass', comp: 'organ', bass: 'slap', form: 'ABAC', sections: {
    A: { chords: 'Fm Db Eb Cm Fm Db Eb C',
      lead: 'o5 c6f2a-8|f6a-2>d-8|<b-6g2e-8|g6f2e-4c4|c6f2a-4>c4|d-6c2<b-4a-4|b-4g4e-4b-4|g4e4c8',
      bass: 'R-RRR-R-8-R-5-7-', comp: 'x___--x___--x_x_', drums: 'k--k--k-k--k----/----s-------s-gg/h-h-h-h-h-h-h-o-' },
    B: { chords: 'Bbm Eb Ab Db Bbm C Fm Fm',
      lead: 'o5 f2f2b-4a-2g2f4|g2g2b-4a-2g2e-4|e-2e-2a-4g2a-2>c4|<a-8f8|b-2b-2>d-4c2<b-2a-4|g4b-4>c4e4|f8c4<a-4|f12r4',
      bass: 'R---R-5-8---5-R-', comp: '1-2-3-2-4-3-2-3-', drums: 'k-----k-k-k-----/----s--g----s---/h-hhh-hhh-hhh-hh' },
    C: { voice: 'synth', harmony: true, chords: 'Db Eb Fm Ab Db Eb C C',
      lead: 'o5 a-4f4d-4f4|g4b-4e-4g4|a-4>c4<f4a-4|>e-6c2<a-8|f4a-4>d-4f4|e-4<b-4g4b-4|>c4<g4e4g4|c2e2g2b-2>c8',
      bass: 'R_______R___5___', comp: 'x_______x_______', drums: 'k-------k-k-----/s--ss-s-s--ss-ss/o-------o-------' } } },
];

export const bossSongs = [
  // Dock King: twelve-bar bruiser shuffle.
  { bpm: 152, beat: 3, lead: 'growl', comp: 'organ', bass: 'slap', form: 'ABC', sections: {
    A: { chords: 'E7 A7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7',
      lead: 'o4 e2g1g+2b1>d2<b1g+2e1|a2>c1c+2e1<a3r3|e2g1g+2b1>d2e1d2<b1|b3g3e3r3|a2>c1c+2e1g2e1c+2<a1|>c3<a3g3a3|b2b1>d2<b1e6|r3g2g+1b3>d3|d+2f+1a2f+1d+3<b3|>c+2e1g2e1c+3<a3|g2g+1b2>d1e3<b3|a2a1b2>c1c+2d1d+3',
      bass: 'R-R3-35-57-5', comp: '---x-----x-x', drums: 'k-----k-k---/---s-----s-g/h-hh-hh-hh-h' },
    B: { harmony: true, chords: 'E7 A7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7',
      lead: 'o5 e3e2d1<b3g3|>c+3c+2<b1a3g3|b2>d1e2g1g+3e3|g2e1d2<b1>d3<b3|>e2g1a2g1e3c+3|c2e1g2e1c3<a3|b2>d1e2d1<b3g3|g+6b3>d3|f+3d+2f+1a3f+3|e3c+2e1g3e3|d2<b1g2g+1b3>d3|d+3f+3b3a3',
      bass: 'R-R5-58-87-5', comp: 'x-x---x-x---', drums: 'k-k---k-k---/---s-g---s-s/h-hh-hh-hh-o' },
    C: { chords: 'E7 E7 A7 A7 G A B7 B7',
      lead: 'o4 e3r3r3g2g+1|e3r3r3b2>d1|<a3r3r3>c2c+1|<a3r3>e3g3|g3d3<b3>d3|a3e3c+3e3|f+2d+1<b2>d+1f+2a1b2a1|f+3d+3<b6',
      bass: 'R--------3-5', comp: 'x-----------', drums: 'k-----------/---s--s--s-s/o--h--h--h--' } } },
  // Iron Warden: riot-shield march.
  { bpm: 138, lead: 'brass', comp: 'growl', bass: 'grind', form: 'ABAC', sections: {
    A: { chords: 'Bbm B Bbm B Bbm Gb Edim F',
      lead: 'o4 b-2r1b-1b-2r2>f4<b-4|b2r1b1b2r2>f+4<b4|b-2r1b-1b-2r2>d-4f4|e4d+2c+2<b8|b-2r1b-1>d-2r2f4b-4|g-4f2d-2<b-8|>e2g2b-2g2e4d-4|c4e-4f8',
      bass: 'R--RR---R--RR-5-', comp: 'x--xx-------x---', drums: 'k--kk---k--kk---/----s-gg----s-ss/h---h---h---h---' },
    B: { harmony: true, chords: 'Ebm Bbm Ebm Bbm Gb Ab F F',
      lead: 'o5 e-4g-2b-2a-2g-2f2e-2|f4d-4<b-8|>e-4g-2b-2>d-4<b-4|f12r4|g-4b-4>d-4<b-4|a-4>c4e-4c4|c4<a4f4a4|f2g2a2b-2>c4r4',
      bass: 'R-R-5-5-R-R-8-5-', comp: '----x-------x-x-', drums: 'k-k---k-k-k---k-/----s-------s---/h-h-h-h-h-h-h-h-' },
    C: { chords: 'Bbm Bbm B B Bbm Bbm Gb F',
      lead: 'o4 b-4r12|r8f2f2b-4|b4r12|r8f+2f+2b4|>d-4c2<b-2f8|>f4e-2d-2<b-8|>g-4f4d-4<b-4|a4>c4e-4c4',
      bass: 'R___--R-R-R-----', comp: '1---1---2---1---', drums: 'k-------k-------/s-sss-s-s-sssss-/--------------o-' } } },
  // Queen Vex: aerial baroque metal.
  { bpm: 168, lead: 'synth', comp: 'square', bass: 'slap', form: 'ABAC', sections: {
    A: { chords: 'Bm G A F# Bm G Em F#',
      lead: 'o5 b2f+2d2f+2b2>c+2d4|d2<b2g2b2>d4<b4|c+2e2a2e2>c+4<a4|a+4f+4c+4f+4|b2>c+2d2c+2<b2a2f+4|g2b2>d2<b2g4d4|e2g2b2g2>e4d4|c+4<a+4f+8',
      bass: 'R-RRR-RRR-RR8-5-', comp: '1-3-2-3-4-3-2-3-', drums: 'k-k-k-k-k-k-k-k-/----s-------s---/h-h-h-h-h-h-h-o-' },
    B: { chords: 'Em A D G Em F# Bm Bm',
      lead: 'o5 g6f+2e4b4|a6g2e4c+4|f+6e2d4a4|b6a2g8|g2b2>e4d2<b2g4|a+2>c+2e4c+2<a+2f+4|b4>d4f+4d4|<b12r4',
      bass: 'R---R-R-5---5-7-', comp: 'x---x-x-x---x-x-', drums: 'k-----k-k-----kk/----s-------s---/h-h-h-h-h-h-h-h-' },
    C: { voice: 'clav', harmony: true, chords: 'Bm A G F# Bm A G F#',
      lead: 'o5 b1f+1d1f+1b1f+1d1f+1>d4c+4|<a1e1c+1e1a1e1c+1e1>c+4<b4|g1d1<b1>d1g1d1<b1>d1b4a4|f+1c+1<a+1>c+1f+1c+1<a+1>c+1a+4f+4|b4f+4d4f+4|c+4e4a4e4|d4g4b4g4|a+4>c+4f+4r4',
      bass: 'R-------8-------', comp: 'x_______x_______', drums: 'k-------k-------/s--s--s-s--s--ss/o---h---o---h---' } } },
  // Slag Titan: lumbering twelve-eight hammer blows.
  { bpm: 104, beat: 3, lead: 'growl', comp: 'brass', bass: 'grind', form: 'ABC', sections: {
    A: { chords: 'Am Bb Am Bb Am C Bb E',
      lead: 'o4 a3r3a3e3|b-3r3b-2a1f3|a3r3>c3<a3|>d2c1<b-2a1f6|a3r2a1>c2d1e3|g3e2c1<g6|b-2b-1>d2<b-1f3>d3|<b3g+3e6',
      bass: 'R__--RR__5--', comp: 'x_----x_----', drums: 'k----kk--k--/---s-----s-T/h--h--h--h--' },
    B: { voice: 'brass', harmony: true, chords: 'Dm Am Bb F Dm Am E E',
      lead: 'o5 d6f3e3|c6<a6|>d6<b-3f3|a9r3|>d3e3f3a3|e6c3<a3|b3>e3g+3e3|d3<b3g+6',
      bass: 'R-RR-R5-58-5', comp: '--x--x--x--x', drums: 'k--k--k--k--/---s-----s--/h-hh-hh-hh-h' },
    C: { chords: 'Am Am Bb Bb Gm Gm E E',
      lead: 'o4 a1r2a1r2a1r5|r6e2f1e3|b-1r2b-1r2b-1r5|r6f2a1>d3|<g3b-3>d3g3|f3d3<b-3g3|g+3b3>e3d3|<b6g+6',
      bass: 'R--R--R-----', comp: '------1-23-4', drums: 'k--k--k-----/------T-tT-t/o-----o-----' } } },
  // Kage Viper: ninja runs in a Japanese scale.
  { bpm: 164, lead: 'koto', comp: 'clav', bass: 'slap', echo: 3, form: 'ABAC', sections: {
    A: { chords: 'Em F Em F Am F B5 E5',
      lead: 'o5 e1f1e1r1b2a2e2f2e4|a1b1a1r1>c2<b2a2f2e4|e1f1e1r1b2>c2e2c2<b4|a2f2e2c2<b8|>a1b1>c1r1e2c2<b2a2e4|f2a2>c2<b2a4f4|b1>c1<b1a1b1>c1<b1a1f4b4|e12r4',
      bass: 'R-R-R-RRR-R-2-R-', comp: '---x--x----x--x-', drums: 'k-k---k-k-k---k-/----s--g-g--s--g/hhh-hhh-hhh-hhh-' },
    B: { voice: 'reed', chords: 'Am Em F Em Am F B5 B5',
      lead: 'o5 a6b2>c4<b4|b6a2e8|f6a2>c4e4|<b12r4|>c4<b2a2e4a4|>c4e4f4e4|<b2>c2<b2a2f2a2b4|b1a1f1e1f1e1c1<b1>e4f4',
      bass: 'R--R--R-5--5--8-', comp: '1-2-3-1-2-3-1-2-', drums: 'k--k--k---k-k---/----s-------s---/h-h-h-h-h-h-h-o-' },
    C: { chords: 'E5 E5 F F E5 E5 F B5',
      lead: 'o5 r4e1r1e1r1f2e2r4|r8<b2>c2e4|r4f1r1f1r1a2f2r4|r8>c2<b2a4|b1>c1e1c1<b1>c1<b1a1b1a1f1e1f1e1c1<b1|>e4<b4>e8|f1a1b1>c1<b1a1f1a1>c4<a4|f2e2f2a2b8',
      bass: 'R-----R-------R-', comp: '--------x-------', drums: 'k-----k-------k-/--t--t--T--T--t-/h---h---h---h---' } } },
  // Rail Crusher: runaway thrash on a low pedal.
  { bpm: 176, lead: 'growl', comp: 'square', bass: 'grind', form: 'ABAC', sections: {
    A: { chords: 'C5 C5 Eb F C5 C5 Ab G',
      lead: 'o4 c1c1>c2<c1c1b-2c1c1g2f+2f2|e-2f2g-2f2e-2c2<b-2>c2|e-1e-1>e-2<e-1e-1>d2<e-1e-1b-2a2a-2|f2a2>c2<a2f4r4|c1c1>c2<c1c1b-2c1c1g2f+2f2|g2b-2>c2e-2c2<b-2g2b-2|a-4>c4e-4c4|d4<b4g4b4',
      bass: 'RRR-RRR-RRR-RR5-', comp: 'x-------x-----x-', drums: 'k-kkk-kkk-kkk-kk/----s-------s---/h---h---h---h---' },
    B: { voice: 'brass', harmony: true, chords: 'Ab Bb Cm Cm Ab Bb G G',
      lead: 'o5 c6<a-2>e-8|d6<b-2>f8|g4f2e-2c4e-4|g12r4|a-4g2e-2c4e-4|b-4a-2f2d4f4|g4b4>d4<b4|g2f2d2<b2g8',
      bass: 'R-RRR-RR8-RR5-RR', comp: '1-3-4-3-1-3-4-3-', drums: 'k-------k-k-----/----s-------s---/o---o---o---o---' },
    C: { chords: 'C5 Db C5 Db Cm Cm Db G',
      lead: 'o4 c2r2c2r2c1c1c1c1d-2c2|d-2r2d-2r2d-1d-1d-1d-1f2a-2|c2r2c2r2c1c1c1c1e-2g2|a-2g2f2d-2a-4f4|g4>c4e-4d4|c4<g4>c4e-4|f4d-4<a-4>d-4|d2<b2g2b2>d2f2g4',
      bass: 'R---R---RRRR2-R-', comp: 'x---x---xxxx--x-', drums: 'k---k---kkkk----/--s---s-----s-ss/o---o---h-h-h-h-' } } },
  // Dr. Volt: unstable seven-eight electrics.
  { bpm: 148, bar: 14, lead: 'clav', comp: 'square', bass: 'grind', echo: 2, form: 'ABAC', sections: {
    A: { chords: 'Em Bb Em Bb C Bb A B7',
      lead: 'o5 e1e1b2a+2g2e2g2a+2|d1d1b-2a2f2d2f2b-2|e1e1b2a+2g2b2>e2<b2|b-2>d2f2d2<b-2a2f2|g2e2>c4<g2e2c2|f2d2b-4f2d2<b-2|>c+2e2a2>c+4<a2e2|f+2d+2b2a2f+2d+2<b2',
      bass: 'R-RR8-R-6-R-5-', comp: 'x---x---x--x--', drums: 'k--k----k-k---/----s-------s-/h-hhh-hhh-h-hh' },
    B: { voice: 'synth', harmony: true, chords: 'Am Em F C Am Em F#dim B7',
      lead: 'o5 c4e4a4g2|e4g4b6|f4a4>c4<a2|g8e6|a4>c4e4c2|<b4g4e6|c4f+4a4>c2|<b6a4f+4',
      bass: 'R___5___8___5-', comp: '1-2-3-4-3-2-3-', drums: 'k-------k-----/----s-------s-/h-h-h-h-h-h-h-' },
    C: { voice: 'glass', chords: 'Em Em F F F# F# G B7',
      lead: 'o5 r4e1f1e2r4b2|r4b1a+1b2r2g2e2|r4f1f+1f2r4>c2|<r4>c1<b1>c2<r2a2f2|r4f+1g1f+2a+2>c+2<a+2|>c+2<a+2f+2a+2>c+2e2f+2|d2<b2g2b2>d4<b2|a2f+2d+2f+2a2b2r2',
      bass: 'R-R-----R-8---', comp: '4321432143214-', drums: 'k-k-----k-----/----s-g-g-s-ss/hhhhhhhhhhhhhh' } } },
  // Lord Kronos: gothic organ toccata over double-time drums.
  { bpm: 162, lead: 'organ', comp: 'pad', bass: 'grind', form: 'ABAC', sections: {
    A: { chords: 'Gm Ab Gm D7 Gm Eb Ab D7',
      lead: 'o5 g2f+1g1d4b-4a2g2|a-2g1a-1e-4>c4<b-2a-2|b-2a1b-1g4>d4c2<b-2|a2f+2d4c4<a4|>g2a1b-1>d4g4f2e-2|e-4<b-4g4b-4|a-2b-2>c2<a-2e-4a-4|f+4a4>c4<a4',
      bass: 'R-RRR-R28-RRR-6-', comp: 'x_____--x_____--', drums: 'k-kk--k-k-kk--k-/----s-------s--g/h-h-h-h-h-h-h-o-' },
    B: { voice: 'brass', chords: 'Cm Gm D7 Gm Cm Gm Ab D7',
      lead: 'o5 e-6d2c4g4|d6c2<b-8|>f+6e-2d4a4|b-6a2g8|>c6<b-2a-4g4|b-4g4d4g4|a-4>c4e-4c4|d4c4<a4f+4',
      bass: 'R-8-R-8-R-8-5-7-', comp: '1-2-3-4-5-4-3-2-', drums: 'k-----k-k-----k-/----s-------s---/h-h-h-h-h-h-h-h-' },
    C: { harmony: true, chords: 'Gm C#dim Gm C#dim Eb Cm Ab D7',
      lead: 'o5 g1r1g1r1a-2g2r4c+4|e4g4b-4>c+4|<g1r1g1r1a-2g2r4d4|c+4e4g4b-4|g4b-4>e-4<b-4|g4>c4e-4c4|<a-4>c4e-4a-4|f+2e-2d2c2<a2f+2d4',
      bass: 'R-R-2-R-------6-', comp: 'x_______________', drums: 'k-k-k-k---------/------------T-tT/o-------o-------' } } },
];

const semitones = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const shapes = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6],
};
const fills = { 12: '---s--t-tTTT', 14: '------s-tts-TT', 16: '----s---ssttttTT', 20: '--------s---ssttttTT' };

function parseChord(symbol) {
  const [, name, accidental, quality] = symbol.match(/^([A-G])([#b]?)(.*)$/);
  const pitch = semitones[name.toLowerCase()] + { '#': 1, b: -1, '': 0 }[accidental];
  const shape = shapes[quality];
  const tones = [...new Set(shape.map(tone => 53 + (pitch + tone + 7) % 12))].sort((a, b) => a - b);
  return { root: 31 + (pitch + 5) % 12, shape, tones };
}

function parseLead(text) {
  let octave = 5, step = 0;
  const notes = [];
  for (const [token, name, accidental, length, set] of text.matchAll(/([a-gr])([+-]?)(\d+)|o(\d)|[<>]/g)) {
    if (set) octave = +set;
    else if (token === '>') octave++;
    else if (token === '<') octave--;
    else {
      if (name !== 'r') {
        const pitch = 12 * (octave + 1) + semitones[name] + { '+': 1, '-': -1, '': 0 }[accidental];
        notes.push({ step, pitch, length: +length });
      }
      step += +length;
    }
  }
  return notes;
}

// Turns a score into the notes and drum hits that start on each step of its loop.
function arrange(song) {
  const beat = song.beat ?? 4, bar = song.bar ?? beat * 4, echo = song.echo ?? 3;
  const steps = [];
  const add = (step, event) => (steps[step] ??= []).push(event);
  const heard = new Set();
  let start = 0;
  for (const name of song.form) {
    const section = song.sections[name];
    const chords = section.chords.split(' ').map(parseChord);
    const length = chords.length * bar;
    const harmony = section.harmony || heard.has(name);
    const patch = section.voice ?? song.lead;
    heard.add(name);

    for (const { step, pitch, length: held } of parseLead(section.lead)) {
      add(start + step, { patch, pitch, length: held, volume: .05, pan: 0, vibrato: true });
      if (step + echo < length) add(start + step + echo, { patch, pitch, length: held, volume: .014, pan: 1 });
      if (!harmony) continue;
      const { shape, root } = chords[Math.floor(step / bar)];
      let low = pitch - 3;
      while (!shape.some(tone => (root + tone - low) % 12 === 0)) low--;
      add(start + step, { patch, pitch: low, length: held, volume: .024, pan: -1 });
    }

    const [kick, snare, hat] = section.drums.split('/');
    chords.forEach(({ root, shape, tones }, index) => {
      const degrees = { R: 0, 8: 12, 2: 1, 3: shape[1] === 7 ? 0 : shape[1], 4: 5, 5: shape.includes(6) ? 6 : 7, 6: 6, 7: 10, L: -5 };
      const last = index === chords.length - 1;
      const hold = (pattern, i) => {
        let end = i + 1;
        while (pattern[end] === '_') end++;
        return end - i;
      };
      for (let i = 0; i < bar; i++) {
        const step = start + index * bar + i;
        const low = degrees[section.bass[i]], stroke = section.comp[i];
        if (low !== undefined) add(step, { patch: song.bass, pitch: root + low, length: hold(section.bass, i), volume: .085, pan: 0 });
        if (stroke === 'x') {
          tones.forEach((pitch, tone) => add(step, { patch: song.comp, pitch, length: hold(section.comp, i), volume: .016, pan: tone % 2 ? 1 : -1 }));
        } else if (stroke >= '1' && stroke <= '6') {
          const tone = stroke - 1;
          const pitch = tones[tone % tones.length] + 12 * Math.floor(tone / tones.length) + 12;
          add(step, { patch: song.comp, pitch, length: hold(section.comp, i), volume: .02, pan: tone % 2 ? 1 : -1 });
        }
        const filling = last && i >= bar - beat * 2;
        for (const hit of [kick[i], (filling ? fills[bar] : snare)[i], hat[i]]) if (drums[hit]) add(step, { drum: hit });
        if (!index && !i) add(step, { drum: 'crash' });
      }
    });
    start += length;
  }
  return { steps, length: start, stepLength: 60 / song.bpm / beat, swing: song.swing ?? 0, seconds: start * 60 / song.bpm / beat };
}

// Drum hits: optional FM body [start, end, length, ratio, depth, volume] and noise [length, volume, filter, start, end].
const drums = {
  k: { body: [138, 40, .15, 1.4, 105, .17], noise: [.012, .05, 'lowpass', 3000, 900] },
  s: { body: [205, 120, .1, 1.7, 160, .07], noise: [.15, .13, 'bandpass', 2300, 1500] },
  g: { noise: [.05, .04, 'bandpass', 2500, 1700] },
  t: { body: [230, 120, .16, 1.5, 90, .11] },
  T: { body: [155, 72, .2, 1.5, 90, .13] },
  h: { noise: [.035, .035, 'highpass', 8200, 7000] },
  o: { noise: [.16, .035, 'highpass', 7200, 6400] },
  crash: { noise: [.9, .06, 'highpass', 4800, 6800] },
};

const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function playNote(t, { patch, pitch, length, volume, pan, vibrato }, stepLength) {
  const { wave, ratio, bright, dull, floor, attack, decay, sustain, release } = patches[patch];
  const end = t + Math.max(attack, length * stepLength * .92);
  const stop = end + release;
  const frequency = hz(pitch);
  const carrier = context.createOscillator();
  const envelope = context.createGain();
  envelope.gain.value = 0;
  const loudness = wave ? volume * .55 : volume;
  if (wave) carrier.type = wave;
  carrier.frequency.setValueAtTime(frequency, t);
  envelope.gain.setValueAtTime(.0001, t);
  envelope.gain.linearRampToValueAtTime(loudness, t + attack);
  envelope.gain.setTargetAtTime(loudness * sustain, t + attack, decay);
  envelope.gain.setTargetAtTime(0, end, release / 4);
  carrier.connect(envelope).connect(sides[pan + 1]);
  const oscillators = [carrier];
  if (ratio) {
    const modulator = context.createOscillator();
    const index = context.createGain();
    modulator.frequency.setValueAtTime(frequency * ratio, t);
    index.gain.setValueAtTime(frequency * ratio * bright, t);
    index.gain.setTargetAtTime(frequency * ratio * bright * floor, t, dull);
    modulator.connect(index).connect(carrier.frequency);
    oscillators.push(modulator);
  }
  if (vibrato && end - t > .3) {
    const wobble = context.createOscillator();
    const depth = context.createGain();
    wobble.frequency.setValueAtTime(5.6, t);
    depth.gain.setValueAtTime(.001, t + .16);
    depth.gain.linearRampToValueAtTime(frequency * .008, t + .4);
    wobble.connect(depth).connect(carrier.frequency);
    oscillators.push(wobble);
  }
  for (const oscillator of oscillators) {
    oscillator.start(t);
    oscillator.stop(stop);
  }
}

function playDrum(t, { body, noise }) {
  if (body) fm(t, ...body, 'sine', musicOutput);
  if (noise) hiss(t, noise, musicOutput);
}

function schedule() {
  if (context.state !== 'running') return;
  if (!ambience && !muted) startAmbience();
  const { steps, length, stepLength, swing } = track;
  const now = context.currentTime;
  if (nextNote < now) nextNote = now + .035;
  while (nextNote < now + .16) {
    if (!muted) {
      for (const event of steps[step] ?? []) {
        if (event.drum) playDrum(nextNote, drums[event.drum]);
        else playNote(nextNote, event, stepLength);
      }
    }
    nextNote += stepLength * (step % 2 ? 1 - swing : 1 + swing);
    step = (step + 1) % length;
  }
}

const arrangements = new Map();
export function getTrack(stage, boss = false) {
  const song = (boss ? bossSongs : stageSongs)[stage];
  if (song && !arrangements.has(song)) arrangements.set(song, arrange(song));
  return arrangements.get(song);
}

export function startMusic(stage, boss = false) {
  const selected = context && getTrack(stage, boss);
  if (!selected || selected === track) return;
  stopMusic();
  track = selected;
  stageIndex = stage;
  musicOutput = context.createGain();
  musicOutput.connect(master);
  sides = [-.45, 0, .45].map(pan => {
    const side = context.createStereoPanner();
    side.pan.value = pan;
    side.connect(musicOutput);
    return side;
  });
  step = 0;
  nextNote = context.currentTime + .035;
  schedule();
  timer = window.setInterval(schedule, 45);
}

export function stopMusic() {
  if (!track) return;
  window.clearInterval(timer);
  const tail = musicOutput, loops = ambience ?? [];
  tail.gain.setTargetAtTime(0, context.currentTime, .012);
  window.setTimeout(() => {
    tail.disconnect();
    for (const loop of loops) loop.stop();
  }, 80);
  track = musicOutput = ambience = undefined;
}

export function sound(name) {
  if (muted || !context || context.state !== 'running') return false;
  const phrase = { boot: [1, 1.5, 2], food: [1, 1.33, 1.5], go: [1, 1.2], alarm: [1, 1, 1], clear: [1, 1.25, 1.5, 2], perfect: [1, 1.5], coin: [1, 1.335], continue: [1, 1.25, 1.5, 2] };
  if (textures[name]) hiss(context.currentTime, textures[name]);
  if (musicOutput && ducking[name]) {
    musicOutput.gain.setTargetAtTime(ducking[name], context.currentTime, .01);
    musicOutput.gain.setTargetAtTime(1, context.currentTime + .14, .12);
  }
  if (bleeps[name]) bleep(context.currentTime, bleeps[name]);
  if (!sounds[name]) return true;
  const [start, end, length, ratio, depth] = sounds[name];
  // A little drift keeps repeated hits from sounding like one sample.
  const drift = ['punch', 'heavy', 'thud'].includes(name) ? .93 + Math.random() * .14 : 1;
  (phrase[name] ?? [1]).forEach((pitch, i) => {
    const t = context.currentTime + i * (length * .77);
    fm(t, start * pitch * drift, end * pitch * drift, length, ratio, depth, quiet[name] ?? .16);
  });
  return true;
}

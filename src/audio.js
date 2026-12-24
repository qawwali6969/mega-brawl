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
};
let context;
let master;
let musicOutput;
let track;
let timer;
let nextNote;
let beat = 0;
export let muted = false;

export function unlockAudio() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : .85;
    master.connect(context.destination);
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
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

const streetBass = [0, null, 0, 12, 0, null, 7, null, 0, 0, null, 12, 0, null, 7, 10];
const battleBass = [0, 0, null, 0, 7, null, 0, 12, 0, null, 0, 7, 0, 0, null, 7];
const kronosBass = [0, null, 0, 1, null, 0, 6, null, 0, 0, null, 1, 0, null, 6, 1];
const streetKick = [0, 6, 8, 11];
const battleKick = [0, 3, 6, 8, 10, 14];
const theme = (bpm, roots, ratio, color, [a, b, c], bass = streetBass, kick = streetKick) =>
  ({ stepLength: 15 / bpm, roots, ratio, color, bars: [a, b, a, c], bass, kick });
const battle = (bpm, roots, ratio, color, bars) => theme(bpm, roots, ratio, color, bars, battleBass, battleKick);

const stageThemes = [
  // Neon Docks: syncopated electric brass.
  theme(136, [40, 43, 40, 38], 2, .95, [
    [64, 0, 67, 0, 69, 0, 67, 0, 71, 0, 69, 0, 67, 64, 0, 62],
    [67, 0, 71, 0, 74, 0, 76, 0, 74, 0, 71, 0, 69, 0, 67, 0],
    [62, 0, 66, 0, 69, 0, 71, 0, 74, 0, 71, 0, 69, 67, 66, 0],
  ]),
  // Floodline Metro: sparse, echoing minor bells.
  theme(112, [37, 33, 37, 32], 3.5, .7, [
    [73, 0, 0, 0, 68, 0, 0, 64, 0, 0, 66, 0, 0, 63, 0, 0],
    [69, 0, 0, 0, 76, 0, 0, 73, 0, 0, 71, 0, 0, 68, 0, 0],
    [68, 0, 0, 75, 0, 0, 72, 0, 0, 68, 0, 0, 63, 0, 0, 60],
  ], [0, null, null, null, 0, null, 7, null, 0, null, null, 12, 0, null, null, null], [0, 8, 13]),
  // Skyline Heliport: bright, ascending arpeggios.
  theme(150, [42, 45, 42, 40], 2, .62, [
    [66, 69, 73, 0, 78, 0, 76, 73, 69, 0, 73, 76, 78, 0, 81, 0],
    [69, 73, 76, 0, 81, 0, 83, 81, 76, 0, 73, 76, 81, 0, 76, 0],
    [68, 71, 76, 0, 80, 0, 78, 76, 71, 0, 68, 0, 71, 73, 76, 0],
  ]),
  // Foundry Furnace: low, metallic stabs.
  theme(118, [35, 36, 35, 42], 1.5, 1.8, [
    [59, 0, 0, 59, 0, 65, 0, 0, 66, 0, 0, 62, 0, 59, 0, 0],
    [60, 0, 0, 67, 0, 66, 0, 0, 63, 0, 0, 60, 0, 58, 0, 0],
    [66, 0, 0, 66, 0, 65, 0, 0, 61, 0, 0, 60, 0, 58, 0, 0],
  ], battleBass, [0, 3, 8, 12]),
  // Neon Bazaar: offbeat plucks in harmonic minor.
  theme(126, [45, 41, 45, 40], 4, .8, [
    [0, 69, 72, 0, 76, 0, 0, 77, 76, 0, 72, 0, 71, 0, 68, 69],
    [0, 77, 76, 0, 72, 0, 0, 69, 72, 0, 74, 0, 72, 0, 69, 0],
    [0, 76, 77, 0, 76, 0, 0, 74, 71, 0, 68, 0, 65, 0, 64, 0],
  ], streetBass, [0, 5, 8, 10, 15]),
  // Freight Express: a steady rail rhythm under a galloping hook.
  theme(158, [38, 41, 38, 45], 2.5, 1.1, [
    [62, 0, 62, 65, 69, 0, 65, 62, 74, 0, 74, 72, 69, 0, 65, 0],
    [65, 0, 65, 69, 72, 0, 69, 65, 77, 0, 77, 76, 72, 0, 69, 0],
    [69, 0, 69, 73, 76, 0, 73, 69, 81, 0, 79, 76, 73, 0, 69, 0],
  ], streetBass, [0, 4, 8, 12]),
  // Bio-Lab Vault: angular, glassy signals.
  theme(132, [39, 45, 39, 37], 5.5, 1.3, [
    [75, 0, 81, 0, 0, 76, 0, 70, 0, 73, 0, 0, 82, 0, 78, 0],
    [81, 0, 75, 0, 0, 82, 0, 76, 0, 72, 0, 0, 78, 0, 75, 0],
    [73, 0, 79, 0, 0, 74, 0, 68, 0, 71, 0, 0, 80, 0, 74, 0],
  ], streetBass, [0, 7, 10, 13]),
  // Syndicate Penthouse: a measured, descending anthem.
  theme(144, [44, 40, 44, 39], 2, 1.25, [
    [80, 0, 0, 78, 76, 0, 0, 75, 76, 0, 71, 0, 68, 0, 71, 0],
    [83, 0, 0, 80, 78, 0, 0, 76, 78, 0, 76, 0, 71, 0, 76, 0],
    [82, 0, 0, 78, 75, 0, 0, 74, 75, 0, 70, 0, 67, 0, 70, 0],
  ]),
];

const bossThemes = [
  // Dock King: swaggering blues hits.
  battle(151, [40, 38, 40, 35], 2.5, 1.5, [
    [64, 64, 0, 67, 0, 70, 71, 0, 74, 0, 71, 70, 67, 0, 64, 0],
    [62, 62, 0, 65, 0, 68, 69, 0, 72, 0, 69, 68, 65, 0, 62, 0],
    [71, 0, 77, 76, 74, 0, 71, 0, 69, 0, 66, 65, 63, 0, 59, 0],
  ]),
  // Iron Warden: a pounding industrial march.
  battle(139, [34, 35, 34, 41], 1.5, 2, [
    [58, 0, 58, 0, 65, 0, 58, 0, 64, 0, 64, 0, 65, 64, 58, 0],
    [59, 0, 59, 0, 66, 0, 59, 0, 65, 0, 65, 0, 66, 65, 59, 0],
    [65, 0, 72, 0, 71, 0, 68, 0, 65, 0, 64, 0, 63, 59, 58, 0],
  ]),
  // Queen Vex: a high, diving melody.
  battle(166, [47, 43, 47, 42], 3, .95, [
    [83, 0, 81, 78, 74, 0, 78, 81, 86, 0, 83, 81, 78, 74, 71, 0],
    [79, 0, 78, 74, 71, 0, 74, 78, 83, 0, 79, 78, 74, 71, 67, 0],
    [82, 0, 85, 82, 78, 0, 76, 75, 78, 0, 73, 71, 70, 66, 0, 0],
  ]),
  // Slag Titan: spaced hammer blows and a low falling response.
  theme(128, [33, 36, 33, 34], 1.25, 2.1, [
    [57, 0, 0, 57, 0, 64, 0, 0, 69, 0, 68, 0, 64, 61, 57, 0],
    [60, 0, 0, 60, 0, 67, 0, 0, 72, 0, 70, 0, 67, 63, 60, 0],
    [58, 0, 0, 58, 0, 65, 0, 0, 70, 0, 68, 0, 65, 62, 58, 0],
  ], battleBass, [0, 3, 8, 11]),
  // Kage Viper: darting chromatic runs.
  battle(160, [44, 45, 44, 39], 4.5, 1.2, [
    [68, 69, 71, 72, 0, 76, 75, 72, 0, 71, 69, 68, 0, 64, 67, 68],
    [69, 70, 72, 73, 0, 77, 76, 73, 0, 72, 70, 69, 0, 65, 68, 69],
    [75, 76, 78, 79, 0, 82, 79, 78, 0, 76, 75, 72, 0, 70, 67, 63],
  ]),
  // Rail Crusher: a relentless pedal note and octave jumps.
  battle(174, [36, 39, 36, 43], 2, 1.65, [
    [60, 0, 60, 72, 60, 0, 60, 67, 60, 0, 60, 75, 67, 66, 63, 0],
    [63, 0, 63, 75, 63, 0, 63, 70, 63, 0, 63, 78, 70, 69, 66, 0],
    [67, 0, 67, 79, 67, 0, 67, 74, 67, 0, 67, 77, 74, 71, 67, 0],
  ]),
  // Dr. Volt: jagged bursts and electric trills.
  battle(156, [46, 40, 46, 41], 6, 1.45, [
    [82, 83, 82, 0, 76, 0, 77, 76, 0, 70, 0, 76, 0, 82, 83, 0],
    [76, 77, 76, 0, 82, 0, 83, 82, 0, 88, 0, 82, 0, 76, 77, 0],
    [77, 78, 77, 0, 83, 0, 84, 83, 0, 89, 0, 83, 0, 76, 77, 0],
  ]),
  // Lord Kronos: a semitone pulse, tritones and an unresolved turnaround.
  theme(168, [31, 32, 31, 37], 3.5, 2.05, [
    [67, 0, 68, 67, 0, 73, 0, 0, 74, 73, 0, 68, 67, 0, 61, 0],
    [68, 0, 69, 68, 0, 74, 0, 0, 75, 74, 0, 69, 68, 0, 62, 0],
    [73, 0, 74, 73, 79, 0, 78, 0, 74, 73, 0, 68, 67, 0, 68, 0],
  ], kronosBass, [0, 3, 7, 8, 11, 14]),
];

const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function schedule() {
  if (context.state !== 'running') return;
  const { stepLength, roots, bars, bass, kick, ratio, color } = track;
  const now = context.currentTime;
  if (nextNote < now) nextNote = now + .035;
  while (nextNote < now + .16) {
    const bar = Math.floor(beat / 16) % bars.length;
    const step = beat % 16;
    if (!muted) {
      const offset = bass[step];
      if (offset !== null) {
        const pitch = hz(roots[bar] + offset);
        fm(nextNote, pitch, pitch, stepLength * .92, 2, pitch * 1.7, .072, 'sine', musicOutput);
      }
      const lead = bars[bar][step];
      if (lead) {
        const pitch = hz(lead);
        fm(nextNote, pitch, pitch, stepLength * 1.35, ratio, pitch * color, .044, 'sine', musicOutput);
        fm(nextNote + .033, pitch * 1.005, pitch, stepLength * 1.2, 3, pitch * .33, .013, 'sine', musicOutput);
      }
      if (kick.includes(step)) fm(nextNote, 126, 38, .13, 1.4, 105, .12, 'sine', musicOutput);
      if (step === 4 || step === 12) fm(nextNote, 191, 92, .09, 17.13, 1140, .066, 'triangle', musicOutput);
      if (step % 2 === 0) fm(nextNote, 6700, 2800, .047, 2.73, 4520, step % 4 ? .024 : .012, 'triangle', musicOutput);
    }
    beat++;
    nextNote += stepLength;
  }
}

export function startMusic(stageIndex, boss = false) {
  const selected = (boss ? bossThemes : stageThemes)[stageIndex];
  if (!context || !selected || selected === track) return;
  stopMusic();
  track = selected;
  musicOutput = context.createGain();
  musicOutput.connect(master);
  beat = 0;
  nextNote = context.currentTime + .035;
  schedule();
  timer = window.setInterval(schedule, 45);
}

export function stopMusic() {
  if (!track) return;
  window.clearInterval(timer);
  const tail = musicOutput;
  tail.gain.setTargetAtTime(0, context.currentTime, .012);
  window.setTimeout(() => tail.disconnect(), 80);
  track = musicOutput = undefined;
}

export function sound(name) {
  if (muted || !context || context.state !== 'running') return false;
  const phrase = { boot: [1, 1.5, 2], food: [1, 1.33, 1.5], go: [1, 1.2], alarm: [1, 1, 1], clear: [1, 1.25, 1.5, 2] };
  const [start, end, length, ratio, depth] = sounds[name];
  (phrase[name] ?? [1]).forEach((pitch, i) => {
    const t = context.currentTime + i * (length * .77);
    fm(t, start * pitch, end * pitch, length, ratio, depth, .16);
  });
  return true;
}

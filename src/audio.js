const sounds = {
  punch: [122, 45, .085, 2.5, 360], heavy: [87, 32, .16, 1.5, 520],
  clang: [720, 285, .13, 3.53, 720], jump: [165, 505, .17, 2, 116],
  ko: [190, 44, .32, 1.33, 330], food: [493, 784, .12, 2, 116],
  go: [520, 770, .1, 2, 132], alarm: [220, 152, .26, 1.5, 280],
  clear: [392, 392, .16, 2, 93], select: [260, 390, .09, 2, 100],
  armor: [310, 72, .21, 2.01, 460], break: [875, 142, .23, 2.67, 830],
  dodge: [430, 92, .16, 2.8, 460],
};
let context;
let master;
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

function fm(t, start, end, length, ratio, depth, volume, type = 'sine') {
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
  carrier.connect(envelope).connect(master);
  modulator.start(t);
  carrier.start(t);
  modulator.stop(t + length);
  carrier.stop(t + length);
}

const stepLength = 60 / 136 / 4;
const riffs = [
  [64, 0, 67, 0, 69, 0, 67, 0, 71, 0, 69, 0, 67, 64, 0, 62],
  [64, 0, 67, 0, 71, 0, 72, 0, 74, 0, 71, 0, 69, 0, 67, 0],
  [60, 0, 64, 0, 67, 0, 69, 0, 72, 0, 71, 0, 67, 64, 0, 62],
  [62, 0, 66, 0, 69, 0, 71, 0, 74, 0, 71, 0, 69, 67, 66, 0],
];
const bassline = [0, null, 0, 12, 0, null, 7, null, 0, 0, null, 12, 0, null, 7, 10];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function schedule() {
  if (context.state !== 'running') return;
  if (nextNote < context.currentTime) nextNote = context.currentTime + .035;
  while (nextNote < context.currentTime + .16) {
    const bar = Math.floor(beat / 16) % riffs.length;
    const step = beat % 16;
    if (!muted) {
      const bass = bassline[step];
      if (bass !== null) {
        const pitch = hz([40, 43, 36, 38][bar] + bass);
        fm(nextNote, pitch, pitch, .102, 2, pitch * 1.7, .072);
      }
      const lead = riffs[bar][step];
      if (lead) {
        const pitch = hz(lead);
        fm(nextNote, pitch, pitch, .15, 2, pitch * .95, .044);
        fm(nextNote + .033, pitch * 1.005, pitch, .13, 3, pitch * .33, .013);
      }
      if ([0, 6, 8, 11].includes(step)) fm(nextNote, 126, 38, .13, 1.4, 105, .12);
      if (step === 4 || step === 12) fm(nextNote, 191, 92, .09, 17.13, 1140, .066, 'triangle');
      if (step % 2 === 0) fm(nextNote, 6700, 2800, .047, 2.73, 4520, step % 4 ? .024 : .012, 'triangle');
    }
    beat++;
    nextNote += stepLength;
  }
}

export function startMusic() {
  if (!context || timer) return;
  nextNote = context.currentTime + .035;
  schedule();
  timer = window.setInterval(schedule, 45);
}

export function sound(name) {
  if (muted || !context || context.state !== 'running') return;
  const phrase = { food: [1, 1.33, 1.5], go: [1, 1.2], alarm: [1, 1, 1], clear: [1, 1.25, 1.5, 2] };
  const [start, end, length, ratio, depth] = sounds[name];
  (phrase[name] ?? [1]).forEach((pitch, i) => {
    const t = context.currentTime + i * (length * .77);
    fm(t, start * pitch, end * pitch, length, ratio, depth, .16);
  });
}

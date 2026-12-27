import { effects, renderEffect } from './sfx.js';
import { createBand } from './instruments.js';
import { getTrack } from './score.js';
import { voicebank } from './voicebank.js';

export { getTrack };
export { stageSongs, bossSongs, menuSongs } from './songs.js';

const sounds = {
  boot: [392, 392, .19, 2, 150],
  clang: [720, 285, .13, 3.53, 720],
  coin: [988, 988, .13, 2, 60], count: [147, 98, .3, 1.5, 260], continue: [523, 523, .1, 2, 110],
};
const phrases = { boot: [1, 1.5, 2], coin: [1, 1.335], continue: [1, 1.25, 1.5, 2] };
// Cabinet menu bleeps on the PSG's square wave: notes in hertz, seconds per note, volume.
const bleeps = {
  move: [[988, 1319], .042, .12],
  confirm: [[784, 1047, 1319, 1568], .048, .13],
  back: [[880, 659, 440], .05, .12],
  deny: [[156, 0, 156], .07, .14],
  start: [[523, 659, 784, 1047, 784, 1047, 1319, 1568], .055, .13],
  warn: [[660, 0, 660], .043, .08],
  wave: [[392, 523, 784], .065, .11],
  ramp: [[523, 784, 1047, 1568], .044, .11],
};
const bank = new Map();
const varyPitch = new Set(['punch', 'cross', 'heavy', 'hurt', 'thud', 'whoosh', 'swing', 'crash', 'explosion']);
const ducking = { heavy: .6, finish: .53, ko: .35, knockout: .28, perfect: .4, explosion: .54, team: .4, shock: .6 };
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
let play;
let stageIndex;
let ambience;
let noiseBuffer;
let voiceFile;
let voices;
let chantFile;
let chantVoice;
const spoken = new Map();
export let muted = false;

export function unlockAudio() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : .85;
    master.connect(context.destination);
    decodeVoices();
    decodeChant();
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
}

export async function loadVoices() {
  const response = await fetch(new URL('../assets/audio/voices.mp3', import.meta.url));
  if (!response.ok) throw new Error('Voices returned ' + response.status);
  voiceFile = await response.arrayBuffer();
  if (context) await decodeVoices();
}

async function decodeVoices() {
  if (!voiceFile) return;
  const file = voiceFile;
  voiceFile = undefined;
  try {
    voices = await context.decodeAudioData(file);
  } catch (error) {
    console.warn('Voices unavailable', error);
  }
}

export async function loadChant() {
  const response = await fetch(new URL('../assets/audio/sega.wav', import.meta.url));
  if (!response.ok) throw new Error('Boot voice returned ' + response.status);
  chantFile = await response.arrayBuffer();
  if (context) await decodeChant();
}

async function decodeChant() {
  if (!chantFile) return;
  const file = chantFile;
  chantFile = undefined;
  try {
    chantVoice = await context.decodeAudioData(file);
  } catch (error) {
    console.warn('Boot voice unavailable', error);
  }
}

// Plays the "SEGA" chant and returns a function that cuts it short, or nothing while it cannot be heard.
export function chant() {
  // A cold audio device reports "running" for up to two seconds before its clock moves.
  if (muted || !chantVoice || context.state !== 'running' || context.currentTime < .1) return;
  const source = context.createBufferSource();
  const level = context.createGain();
  source.buffer = chantVoice;
  level.gain.value = .75;
  source.connect(level).connect(master);
  source.start(context.currentTime);
  return () => level.gain.setTargetAtTime(0, context.currentTime, .02);
}

const VOICE_GAP = .16, VOICE_FADE = .03;
// Voices are named "voice:<fighter>.<cue>", with an optional ":<rate>" that makes the speaker bigger or smaller.
function speak(name) {
  const [, cue, rate = 1] = name.split(':');
  const takes = Object.hasOwn(voicebank, cue) && voicebank[cue];
  if (!takes) return false;
  const now = context.currentTime, [speaker] = cue.split('.');
  const last = spoken.get(speaker);
  const death = cue.endsWith('.death'), dying = last?.cue.endsWith('.death');
  // One throat says one thing at a time: a new cue cuts the old one short, but only a death cuts a death.
  // Thugs are a crowd sharing one set of recordings, so they may talk over each other.
  const talking = last && speaker !== 'thug' && now < last.until;
  if (!voices || (last && now - last.at < VOICE_GAP && (dying || !death)) || (talking && dying && !death)) return true;
  if (talking) {
    last.level.gain.setTargetAtTime(0, now, VOICE_FADE / 3);
    last.source.stop(now + VOICE_FADE);
  }
  let take = Math.floor(Math.random() * takes.length);
  if (takes.length > 1 && last?.cue === cue && last.take === take) take = (take + 1) % takes.length;
  const [start, length] = takes[take];
  const source = context.createBufferSource(), level = context.createGain();
  source.buffer = voices;
  source.playbackRate.value = rate * (speaker === 'announcer' ? 1 : .97 + Math.random() * .06);
  level.gain.value = speaker === 'announcer' ? .75 : .5;
  source.connect(level).connect(master);
  // The lead-in covers the padding an MP3 decoder may leave in front.
  source.start(now, Math.max(0, start - .01), length + .05);
  spoken.set(speaker, { at: now, until: now + (length + .05) / source.playbackRate.value, cue, take, source, level });
  return true;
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

function schedule() {
  if (context.state !== 'running') return;
  if (!ambience && !muted && Number.isInteger(stageIndex)) startAmbience();
  const { steps, length, stepLength, swing } = track;
  const now = context.currentTime;
  if (nextNote < now) nextNote = now + .035;
  while (nextNote < now + .16) {
    const offset = step % 2 ? -swing : swing;
    if (!muted) {
      for (const event of steps[step]) {
        const count = event.length ?? 1;
        play(nextNote, event, stepLength * (count + (count % 2 ? offset : 0)));
      }
    }
    nextNote += stepLength * (1 + offset);
    step = (step + 1) % length;
  }
}

export function startMusic(stage, boss = false) {
  const selected = context && getTrack(stage, boss);
  if (!selected || selected === track) return;
  stopMusic();
  track = selected;
  stageIndex = stage;
  musicOutput = context.createGain();
  musicOutput.connect(master);
  play = createBand(context, musicOutput);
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
  track = musicOutput = ambience = play = undefined;
}

export function sound(name) {
  if (muted || !context || context.state !== 'running') return false;
  if (name.startsWith('voice:')) return speak(name);
  const now = context.currentTime;
  if (Object.hasOwn(effects, name)) {
    if (!bank.has(name)) bank.set(name, { buffer: renderEffect(context, effects[name]), last: -1 });
    const entry = bank.get(name);
    // One swing can hit a whole crowd. Don't stack identical samples in the same frame.
    if (now - entry.last < .025) return true;
    entry.last = now;
    const source = context.createBufferSource();
    source.buffer = entry.buffer;
    if (varyPitch.has(name)) source.playbackRate.value = .95 + Math.random() * .1;
    source.connect(master);
    source.start(now);
    if (musicOutput && ducking[name]) {
      musicOutput.gain.setTargetAtTime(ducking[name], now, .01);
      musicOutput.gain.setTargetAtTime(1, now + .14, .12);
    }
  } else if (Object.hasOwn(bleeps, name)) {
    bleep(now, bleeps[name]);
  } else if (Object.hasOwn(sounds, name)) {
    if (name === 'clang') hiss(now, [.05, .14, 'highpass', 5200, 3000]);
    const [start, end, length, ratio, depth] = sounds[name];
    (phrases[name] ?? [1]).forEach((pitch, i) => {
      fm(now + i * length * .77, start * pitch, end * pitch, length, ratio, depth, .16);
    });
  } else return false;
  return true;
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { stages } from './src/levels.js';
import { effects } from './src/sfx.js';

let run = 0;
async function audioHarness() {
  const notes = [];
  const gains = [];
  const sources = [];
  const intervals = new Set();
  const timeouts = [];
  const parameter = () => ({
    value: 1,
    setValueAtTime(value, time) {
      assert.ok(value > 0 && Number.isFinite(value) && Number.isFinite(time));
      this.value = value;
    },
    exponentialRampToValueAtTime(value, time) {
      assert.ok(value > 0 && Number.isFinite(value) && Number.isFinite(time));
      this.ramp = value;
    },
    linearRampToValueAtTime(value, time) { assert.ok(value > 0 && Number.isFinite(time)); },
    setTargetAtTime(value) { this.target = value; },
  });
  const connect = target => target;
  const context = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createGain() {
      const gain = { gain: parameter(), connect, disconnect() { this.disconnected = true; } };
      gains.push(gain);
      return gain;
    },
    createStereoPanner: () => ({ pan: parameter(), connect }),
    createDelay: () => ({ delayTime: parameter(), connect }),
    createPeriodicWave(real, imag) {
      assert.equal(real.length, imag.length);
      return { real, imag };
    },
    sampleRate: 100,
    createBuffer(_, length, sampleRate) {
      const samples = new Float32Array(length);
      return { sampleRate, getChannelData: () => samples };
    },
    createBufferSource() {
      const source = { connect, playbackRate: parameter(), start() { source.playing = true; }, stop() { source.playing = false; } };
      sources.push(source);
      return source;
    },
    createBiquadFilter: () => ({ frequency: parameter(), Q: parameter(), connect }),
    createOscillator() {
      const frequency = parameter();
      return {
        frequency, connect,
        setPeriodicWave(wave) { assert.ok(wave); },
        start(time) { notes.push({ time, start: frequency.value, end: frequency.ramp }); },
        stop() {},
      };
    },
  };
  globalThis.window = {
    AudioContext: globalThis.AudioContext = function () { return context; },
    setInterval(callback) { intervals.add(callback); return callback; },
    clearInterval(callback) { intervals.delete(callback); },
    setTimeout(callback) { timeouts.push(callback); },
  };
  const audio = await import(`./src/audio.js?run=${run++}`);
  return {
    audio, notes, gains, sources, context, intervals,
    advance(seconds) {
      for (let elapsed = 0; elapsed < seconds; elapsed += .045) {
        context.currentTime += .045;
        for (const tick of intervals) tick();
      }
    },
    flushTails() { timeouts.splice(0).forEach(callback => callback()); },
  };
}

const melody = notes => notes.filter(note => note.start === note.end && note.start >= 220)
  .map(note => Math.round(69 + 12 * Math.log2(note.start / 440)));

test('boot chime only plays when audio is unlocked and unmuted', async () => {
  const { audio, context, notes, intervals } = await audioHarness();
  assert.equal(audio.sound('boot'), false);
  audio.unlockAudio();
  context.state = 'suspended';
  assert.equal(audio.sound('boot'), false);
  context.state = 'running';
  audio.toggleMute();
  assert.equal(audio.sound('boot'), false);
  assert.equal(notes.length, 0);
  audio.toggleMute();
  assert.equal(audio.sound('boot'), true);
  assert.deepEqual(melody(notes), [67, 74, 79]);
  assert.equal(intervals.size, 0);
});

test('voices wait for their recording and unlocked audio, and one throat says one thing at a time', async t => {
  const { audio, context, sources } = await audioHarness();
  const recording = readFileSync(new URL('./assets/audio/voices.mp3', import.meta.url));
  t.mock.method(globalThis, 'fetch', async () => new Response(recording));
  context.decodeAudioData = async file => ({ bytes: file.byteLength });
  const started = () => sources.filter(({ buffer }) => buffer?.bytes === recording.length).length;
  assert.equal(audio.sound('voice:rivet.hurt'), false);
  audio.unlockAudio();
  audio.sound('voice:rivet.hurt');
  assert.equal(started(), 0);
  await audio.loadVoices();
  context.currentTime = 1;
  audio.sound('voice:rivet.hurt');
  audio.sound('voice:rivet.attack');
  assert.equal(started(), 1);
  audio.sound('voice:thug.hurt:0.80');
  audio.sound('voice:rivet.death');
  assert.equal(started(), 3);
  assert.equal(audio.sound('voice:nobody.hurt'), false);
  const [hurt, , death] = sources.filter(({ buffer }) => buffer?.bytes === recording.length);
  assert.equal(hurt.playing, false, 'a death cuts the hurt cry short');
  context.currentTime = 1.5;
  audio.sound('voice:rivet.attack');
  assert.equal(started(), 3, 'nothing talks over a death');
  assert.equal(death.playing, true);
  audio.sound('voice:thug.death');
  context.currentTime = 1.7;
  audio.sound('voice:thug.hurt');
  assert.equal(started(), 5, 'one thug dying does not silence the rest');
  audio.toggleMute();
  audio.sound('voice:goran.hurt');
  assert.equal(started(), 5);
});

test('the SEGA voice waits for its recording, unlocked audio and sound on', async t => {
  const { audio, context, sources } = await audioHarness();
  const recording = readFileSync(new URL('./assets/audio/sega.wav', import.meta.url));
  assert.equal(recording.toString('ascii', 8, 12), 'WAVE');
  t.mock.method(globalThis, 'fetch', async () => new Response(recording));
  context.decodeAudioData = async file => ({ bytes: file.byteLength });
  audio.unlockAudio();
  assert.equal(audio.chant(), undefined);
  await audio.loadChant();
  assert.equal(audio.chant(), undefined);
  context.currentTime = 1;
  audio.toggleMute();
  assert.equal(audio.chant(), undefined);
  audio.toggleMute();
  const hush = audio.chant();
  assert.deepEqual(sources.map(({ buffer }) => buffer.bytes), [recording.length]);
  hush();
});

test('menu actions each have their own bleep', async () => {
  const { audio, context, notes } = await audioHarness();
  audio.unlockAudio();
  const waves = [];
  const create = context.createOscillator;
  context.createOscillator = () => { const oscillator = create(); waves.push(oscillator); return oscillator; };
  for (const name of ['move', 'confirm', 'back', 'deny', 'start']) assert.equal(audio.sound(name), true);
  assert.deepEqual(waves.map(({ type }) => type), Array(5).fill('square'));
  assert.deepEqual(notes.map(({ start }) => start), [1319, 1568, 440, 156, 1568]);
});

const themes = [
  { index: 'title', label: 'Title' },
  { index: 'select', label: 'Character select' },
  ...stages.flatMap((stage, index) => [
    { index, boss: false, label: stage.name }, { index, boss: true, label: stage.boss },
  ]),
];

test('both menus and every stage and boss have their own 40-60 second loop', async () => {
  const { audio } = await audioHarness();
  const melodies = new Set();
  for (const { index, boss, label } of themes) {
    const { steps, seconds } = audio.getTrack(index, boss);
    assert.ok(seconds >= 40 && seconds <= 60, `${label}: ${seconds}s`);
    const events = steps.flat();
    const lead = events.filter(event => event.vibrato);
    assert.ok(lead.length > 80, label);
    assert.ok(new Set(lead.map(note => note.pitch)).size >= 8, label);
    assert.ok(events.some(event => event.drum === 'k') && events.some(event => event.drum === 's'), label);
    for (const event of events) if (!event.drum) assert.ok(event.pitch >= 24 && event.pitch <= 96 && event.length > 0, label);
    const intervals = lead.slice(1, 13).map((note, i) => note.pitch - lead[i].pitch).join(',');
    assert.equal(melodies.has(intervals), false, label);
    melodies.add(intervals);
  }
  assert.equal(melodies.size, 18);
});

test('every score fills its bars exactly', async () => {
  const { audio } = await audioHarness();
  for (const song of [...Object.values(audio.menuSongs), ...audio.stageSongs, ...audio.bossSongs]) {
    for (const { chords, lead, bass, turn, comp, drums } of Object.values(song.sections)) {
      const bars = lead.split('|');
      assert.equal(bars.length, chords.split(' ').length, lead);
      for (const text of bars) {
        assert.match(text, /^(?:[<>]|~?[a-gr][+-]?\d+)+$/);
        const length = [...text.matchAll(/[a-gr][+-]?(\d+)/g)].reduce((sum, [, steps]) => sum + +steps, 0);
        assert.equal(length, 16, text);
      }
      for (const pattern of [bass, turn, comp, ...drums.split('/')]) assert.equal(pattern.length, 16, pattern);
      assert.notEqual(bass, turn);
      for (const pattern of [bass, turn]) assert.match(pattern, /^[R8g357p<>_-]+$/);
      assert.match(comp, /^[x1-6_-]+$/);
      assert.match(drums, /^[k-]+\/[scgtT-]+\/[hox-]+$/);
    }
  }
});

test('all tracks play through and repeat from the top', async () => {
  const { audio, notes, advance, intervals, flushTails } = await audioHarness();
  audio.unlockAudio();
  for (const { index, boss, label } of themes) {
    notes.length = 0;
    audio.startMusic(index, boss);
    flushTails();
    const { seconds } = audio.getTrack(index, boss);
    advance(seconds + 6);
    const score = notes.filter(note => note.start > 2);
    const began = score[0].time;
    const again = score.findIndex(note => note.time > began + seconds - .001);
    assert.ok(Math.abs(score[again].time - began - seconds) < .001, label);
    const pitches = from => score.slice(from, from + 60).map(note => note.start);
    assert.deepEqual(pitches(again), pitches(0), label);
    assert.equal(intervals.size, 1, label);
  }
});

test('menu changes replace one another without stage noise or stacked schedulers', async () => {
  const { audio, notes, gains, intervals, sources, advance, flushTails } = await audioHarness();
  audio.unlockAudio();
  audio.startMusic('title');
  const title = gains[1];
  advance(.25);
  const count = notes.length;
  assert.ok(count > 0);
  audio.startMusic('title');
  assert.equal(notes.length, count);
  audio.startMusic('select');
  assert.equal(title.gain.target, 0);
  assert.ok(notes.length > count);
  advance(.35);
  assert.ok(!sources.some(source => source.loop));
  audio.startMusic(0);
  flushTails();
  assert.ok(title.disconnected);
  assert.equal(intervals.size, 1);
  assert.equal(sources.filter(source => source.loop && source.playing).length, 1);
  audio.startMusic('select');
  flushTails();
  assert.ok(!sources.some(source => source.loop && source.playing));
});

test('stage and boss changes fade old notes and stopping music leaves effects active', async () => {
  const { audio, notes, gains, sources, intervals, advance, flushTails } = await audioHarness();
  audio.unlockAudio();
  audio.startMusic(0);
  const stageBus = gains[1];
  const started = notes.length;
  audio.startMusic(0);
  assert.equal(notes.length, started);
  assert.notEqual(stageBus.gain.target, 0);
  notes.length = 0;
  audio.startMusic(7, true);
  assert.equal(stageBus.gain.target, 0);
  assert.ok(notes.length > 0);
  flushTails();
  assert.equal(stageBus.disconnected, true);
  assert.equal(intervals.size, 1);
  audio.stopMusic();
  audio.stopMusic();
  notes.length = 0;
  advance(.5);
  assert.equal(intervals.size, 0);
  assert.equal(notes.length, 0);
  const before = sources.length;
  assert.equal(audio.sound('clear'), true);
  assert.equal(sources.length, before + 1);
  assert.equal(sources.at(-1).playing, true);
});

test('mute silences new notes and effects, and unmute continues the selected track', async () => {
  const { audio, notes, gains, sources, advance, intervals } = await audioHarness();
  audio.toggleMute();
  audio.unlockAudio();
  assert.equal(gains[0].gain.value, 0);
  audio.startMusic(0);
  advance(.5);
  assert.equal(audio.sound('equip'), false);
  assert.equal(sources.length, 0);
  assert.equal(notes.length, 0);

  audio.startMusic(7, true);
  advance(.5);
  assert.equal(notes.length, 0);
  audio.toggleMute();
  assert.equal(gains[0].gain.target, .85);
  advance(.5);
  assert.ok(notes.length > 0);
  assert.equal(intervals.size, 1);

  audio.toggleMute();
  assert.equal(gains[0].gain.target, 0);
  notes.length = 0;
  advance(.5);
  assert.equal(notes.length, 0);
});

test('missing audio and unknown stages do not start a timer', async () => {
  const { audio, notes, intervals } = await audioHarness();
  const AudioContext = window.AudioContext;
  delete window.AudioContext;
  audio.unlockAudio();
  audio.startMusic(0);
  audio.stopMusic();
  assert.equal(intervals.size, 0);
  window.AudioContext = AudioContext;
  audio.unlockAudio();
  audio.startMusic(stages.length);
  audio.startMusic(-1, true);
  audio.startMusic('title', true);
  audio.startMusic('unknown');
  audio.startMusic('constructor');
  assert.equal(intervals.size, 0);
  assert.equal(notes.length, 0);
});

test('every in-game effect is a distinct finite one-shot with headroom and silent edges', async () => {
  const { audio, sources } = await audioHarness();
  audio.unlockAudio();
  const waveforms = new Set();
  for (const name of Object.keys(effects)) {
    assert.equal(audio.sound(name), true, name);
    const { playing, buffer } = sources.at(-1);
    assert.equal(playing, true, name);
    const data = buffer.getChannelData(0);
    assert.ok(data.length < buffer.sampleRate, name);
    assert.ok(data.every(x => Math.abs(x) <= 1 / 3), name);
    assert.ok(data.some(x => Math.abs(x) > .03), name);
    assert.ok(!data[0] && !data.at(-1), name);
    const wave = Buffer.from(data.buffer).toString('base64');
    assert.ok(!waveforms.has(wave), name);
    waveforms.add(wave);
  }
});

test('a crowd hit plays once, later strikes reuse the buffer and other cues still play', async () => {
  const { audio, context, sources } = await audioHarness();
  audio.unlockAudio();
  for (const name of ['punch', 'punch', 'rankD', 'punch']) audio.sound(name);
  assert.equal(sources.length, 2);
  context.currentTime += .1;
  audio.sound('punch');
  assert.equal(sources.length, 3);
  assert.equal(sources[0].buffer, sources[2].buffer);
  assert.notEqual(sources[0], sources[2]);
  assert.equal(audio.sound('unknown'), false);
});

test('impacts duck the music, and the stage bed stops with the track', async () => {
  const { audio, gains, sources, flushTails } = await audioHarness();
  audio.unlockAudio();
  audio.startMusic(3);
  const [bed] = sources;
  assert.equal(bed.loop, true);
  assert.equal(bed.playing, true);
  const before = sources.length;
  audio.sound('ko');
  assert.equal(sources.length, before + 1);
  assert.equal(gains[1].gain.target, 1);
  for (const name of ['whoosh', 'swing', 'thud', 'tell', 'charge', 'perfect']) assert.equal(audio.sound(name), true);
  audio.stopMusic();
  flushTails();
  assert.equal(bed.playing, false);
});

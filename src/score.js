import { bossSongs, menuSongs, stageSongs } from './songs.js';

const keys = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const chords = {
  5: [0, 7, 12], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14],
  maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14],
  sus4: [0, 5, 7], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9],
};

function chord(symbol) {
  const [, note, accidental, quality] = symbol.match(/^([A-G])([b#]?)(.*)$/);
  const pitch = keys[note.toLowerCase()] + { b: -1, '': 0, '#': 1 }[accidental];
  const root = 28 + (pitch + 8) % 12;
  const shape = chords[quality];
  // Keep inversions close; on ninth chords let the bass play the root.
  const voices = shape.slice(-4).map(interval => 53 + (pitch + interval + 7) % 12);
  const tones = [...new Set(voices)].sort((a, b) => a - b);
  return { root, shape, tones };
}

function melody(text) {
  const notes = [];
  let octave = 4, step = 0;
  for (const [token, bend, name, sign, length] of text.matchAll(/(~?)([a-gr])([+-]?)(\d+)|[<>]/g)) {
    if (token === '>') octave++;
    else if (token === '<') octave--;
    else {
      if (name !== 'r') {
        const pitch = 12 * (octave + 1) + keys[name] + { '+': 1, '': 0, '-': -1 }[sign];
        notes.push({ step, pitch, length: +length, bend: Boolean(bend) });
      }
      step += +length;
    }
  }
  return notes;
}

function hold(pattern, i) {
  let end = i + 1;
  while (pattern[end] === '_') end++;
  return end - i;
}

const fills = { A: 's--gst-T', B: 'c--g-tT-', C: 's-ttT-T-' };

function arrange(song) {
  const bars = [...song.form].flatMap((name, sectionIndex) => {
    const section = song.sections[name];
    const lead = section.lead.split('|');
    const reprise = song.form.indexOf(name) !== sectionIndex;
    return section.chords.split(' ').map((symbol, i) => ({
      ...chord(symbol), section, notes: melody(lead[i]), bar: i, reprise, fill: fills[name],
    }));
  });
  const length = bars.length * 16;
  const steps = Array.from({ length }, () => []);
  bars.forEach(({ root, shape, tones, section, notes, bar, reprise, fill }, index) => {
    const add = (i, event) => steps[index * 16 + i].push(event);
    const patch = section.voice ?? song.lead;
    for (const { step, pitch, length, bend } of notes) {
      const volume = length === 1 ? .061 : .082;
      add(step, { patch, pitch, length, volume, pan: 0, bend, vibrato: true });
      if (step + 3 < 16 && length > 1) {
        add(step + 3, { patch, pitch, length: Math.min(length, 13 - step), volume: .016, pan: 1 });
      }
      if ((section.harmony || reprise) && length >= 3) {
        let low = pitch - 3;
        while (!shape.some(tone => (root + tone - low) % 12 === 0)) low--;
        add(step, { patch: 'silk', pitch: low, length, volume: .036, pan: -1 });
      }
    }

    const next = bars[(index + 1) % bars.length].root;
    const bass = bar % 2 ? section.turn : section.bass;
    const degrees = {
      R: root, g: root, 8: root + 12, 3: root + shape[1], 5: root + (shape.includes(6) ? 6 : 7),
      7: root + (shape[3] ?? 10), p: root + 1, '<': next - 1, '>': next + 1,
    };
    const { comp, drums } = section;
    const [kick, snare, hat] = drums.split('/');
    for (let i = 0; i < 16; i++) {
      const pitch = degrees[bass[i]];
      if (pitch !== undefined) {
        const volume = bass[i] === 'g' ? .045 : i % 4 ? .12 : .145;
        add(i, { patch: song.bass, pitch, length: hold(bass, i), volume, pan: 0 });
      }
      const length = hold(comp, i);
      if (comp[i] === 'x') {
        tones.forEach((pitch, j) => add(i, {
          patch: song.comp, pitch, length, volume: .073 / Math.sqrt(tones.length), pan: j % 2 ? 1 : -1,
        }));
      } else if (+comp[i]) {
        const j = comp[i] - 1;
        const pitch = tones[j % tones.length] + 12 * Math.floor(j / tones.length);
        add(i, { patch: song.comp, pitch, length, volume: .055, pan: j % 2 ? 1 : -1 });
      }

      const rolling = bar === 7 && i >= 8;
      const backbeat = rolling ? fill[i - 8] : snare[i];
      if (kick[i] === 'k') add(i, { drum: 'k', volume: i % 4 ? .79 : 1 });
      if (backbeat !== '-') add(i, { drum: backbeat, volume: i % 4 ? .75 : 1 });
      if (hat[i] !== '-' && !rolling) add(i, { drum: hat[i], volume: i % 4 ? .82 : 1 });
      if (bar === 3 && i === 15 && backbeat === '-') add(i, { drum: 'g', volume: 1 });
    }
    if (bar === 0) add(0, { drum: 'crash', volume: .8 });
  });
  const stepLength = 15 / song.bpm;
  return { steps, length, stepLength, swing: song.swing, seconds: length * stepLength };
}

const arrangements = new Map();
export function getTrack(stage, boss = false) {
  const song = Number.isInteger(stage) ? (boss ? bossSongs : stageSongs)[stage]
    : !boss && Object.hasOwn(menuSongs, stage) && menuSongs[stage];
  if (song && !arrangements.has(song)) arrangements.set(song, arrange(song));
  return arrangements.get(song);
}

// Short mono one-shots, rendered once at cartridge PCM resolution. Times in ms, pitches in Hz.
const rate = 22050;
const samples = ms => Math.round(ms * rate / 1000);
const tau = 2 * Math.PI;
const fm = (ms, gain, from, to, ratio, index, delay = 0, attack = 1) =>
  ({ ms, gain, from, to, ratio, index, delay, attack });
const noise = (ms, gain, from, to, delay = 0, attack = 1) =>
  ({ ms, gain, from, to, delay, attack, noise: true });
const psg = (step, gain, notes, delay = 0) => notes.map((from, i) =>
  ({ ms: step * 1.4, gain, from, to: from, delay: delay + step * i, attack: 1, square: true }));

function mix(data, { ms, gain, from, to, ratio, index, delay, attack, noise, square }) {
  const start = samples(delay), length = samples(ms), rise = samples(attack);
  let phase = 0, bits = 0x4a6d, filtered = 0;
  for (let i = 0; i < length; i++) {
    const t = i / (length - 1);
    const decay = (1 - t) ** 2;
    // Fast initial pitch bend, then settle into the body of the note.
    phase += (to + (from - to) * decay ** 2) / rate;
    let wave;
    if (noise) {
      // Clock a 15-bit shift register like the PSG noise channel.
      if (phase >= 1) {
        phase--;
        bits = (bits >> 1) | (((bits ^ (bits >> 1)) & 1) << 14);
      }
      filtered += ((bits & 1 ? 1 : -1) - filtered) * .64;
      wave = filtered;
    } else if (square) {
      wave = phase % 1 < .5 ? 1 : -1;
    } else {
      wave = Math.sin(tau * phase + index * decay * Math.sin(tau * phase * ratio));
    }
    data[start + i] += wave * gain * Math.min(1, i / rise) * decay;
  }
}

// Body, contact snap and a delayed second transient give the big impacts their weight.
const snap = noise(42, .62, 17500, 3100);
const slam = [fm(228, 1, 185, 48, 1.5, 3), noise(116, .58, 13300, 570), fm(92, .48, 410, 91, 2.7, 4, 13)];
const steel = fm(255, .48, 846, 790, 2.72, 2.1);
const debris = [noise(113, .5, 7800, 2400, 26), noise(90, .32, 5400, 830, 87), noise(75, .21, 3600, 630, 148)];
const rush = noise(180, .42, 600, 9900, 0, 55);
const flare = fm(285, .48, 112, 660, 2, 3.4, 0, 36);
const zap = [fm(126, .56, 1260, 89, .5, 4.8), noise(132, .34, 18500, 4800)];

export const effects = {
  punch: [snap, fm(101, .88, 312, 82, 2.5, 1.8), fm(43, .32, 810, 194, 3, 2.8)],
  cross: [noise(75, .54, 9800, 1200), fm(147, 1, 230, 63, 1.5, 2.5), snap],
  heavy: slam,
  finish: [...slam, noise(233, .48, 4200, 140, 23), fm(285, .67, 111, 38, 2, 1.7, 45)],
  hurt: [snap, fm(178, .75, 183, 81, 3, 3.2), fm(95, .38, 534, 145, .5, 2, 9)],
  grab: [noise(68, .4, 5600, 730), fm(63, .6, 280, 121, 3, 2), fm(68, .52, 316, 145, 3, 2, 48)],
  throw: [fm(163, .65, 315, 64, 2, 2.2), rush, noise(242, .37, 7500, 260, 47, 24)],
  thud: [fm(170, .7, 122, 48, 2, 1.6), noise(83, .46, 3400, 120)],
  crash: [...slam, ...debris],
  guard: [snap, steel, fm(135, .5, 365, 232, 3.5, 2)],
  armor: [noise(84, .34, 16000, 1800), fm(180, .72, 322, 106, 4.4, 3.1)],
  break: [...slam, steel, ...debris],
  ko: [fm(364, .62, 343, 55, 1.5, 2, 22), ...psg(58, .17, [494, 370, 247, 123], 55)],
  knockout: [fm(612, .7, 265, 38, 1.5, 3, 38), noise(412, .48, 8200, 180, 85),
    ...psg(102, .22, [740, 554, 370, 185], 103), fm(365, .6, 166, 49, 1, 2, 286)],
  special: [rush, flare, ...psg(35, .14, [196, 294, 392, 587, 784])],
  super: [flare, noise(368, .48, 760, 14800, 0, 90), ...psg(32, .2, [262, 392, 523, 784, 1047, 1568, 2093])],
  team: [...slam, flare, ...psg(62, .21, [392, 587, 784, 1175, 1568, 2349]), fm(480, .6, 244, 48, 2, 3, 105)],

  whoosh: [noise(93, .27, 1300, 6600, 0, 21)],
  swing: [rush, fm(154, .26, 285, 56, 2.5, 2, 0, 27)],
  jump: [noise(66, .23, 3800, 520), fm(215, .42, 126, 533, 2, 1.2), ...psg(25, .08, [175, 262, 349, 466])],
  land: [noise(72, .31, 4400, 500), fm(88, .35, 156, 72, 2, 1)],
  dodge: [noise(154, .4, 9800, 650, 0, 18), fm(142, .29, 570, 87, 1.5, 2)],
  perfect: [fm(432, .53, 988, 988, 3.5, 1.3), fm(362, .41, 1480, 1480, 3.5, 1.1, 60), rush],

  pipe: [steel, snap, fm(142, .65, 236, 105, 3.41, 2)],
  pipeSmash: [steel, ...slam, fm(260, .25, 1110, 1047, 2.8, 2, 32)],
  bat: [noise(32, .98, 13700, 2900), fm(160, .84, 483, 198, 2.3, 1.8), fm(185, .62, 142, 65, 2, 1, 7)],
  blade: [noise(106, .58, 18700, 5100), fm(83, .67, 620, 117, 3, 4)],
  knife: [fm(183, .37, 1430, 455, 2.67, 1.6), rush],
  ricochet: [snap, fm(225, .52, 710, 1980, 2.41, 2)],
  drop: [fm(134, .37, 745, 705, 3.6, 2), fm(90, .24, 615, 555, 3.6, 2, 77)],
  crate: [fm(135, .68, 258, 89, 2.4, 3.7), snap, ...debris],
  barrel: [steel, fm(253, .7, 172, 110, 3.52, 2.9), ...debris],
  door: [noise(209, .23, 790, 3500), fm(189, .32, 89, 154, 3, 3), noise(68, .26, 4800, 300, 136)],
  hatch: [fm(242, .38, 319, 272, 3.52, 2), noise(115, .28, 3200, 730), fm(136, .23, 444, 442, 2.4, 1.7, 90)],
  crunch: [...slam, fm(158, .58, 874, 102, 4.3, 2.9, 28)],
  glass: [snap, ...debris, ...[1890, 2860, 1350, 2250, 1660].map((hz, i) => fm(152, .32, hz, hz * .8, 1.48, 2, i * 37))],
  boost: [fm(351, .58, 68, 360, 1.5, 4), noise(301, .34, 860, 13700, 0, 85)],

  alarm: [0, 225, 450].flatMap(at => [fm(185, .42, 660, 577, 2, 1.7, at), fm(185, .26, 494, 439, 2, 1.7, at)]),
  train: [fm(647, .48, 190, 102, 2, 2.7), noise(593, .38, 2100, 780, 0, 98),
    ...[0, 80, 201, 281, 400, 480].map(at => noise(84, .48, 6200, 680, at))],
  live: [...psg(48, .14, [880, 1175, 880]), noise(160, .17, 12200, 3800)],
  zap: [...zap, fm(125, .51, 894, 64, .5, 5, 78), noise(112, .33, 13300, 1200, 87)],
  fuse: [noise(145, .36, 13900, 17800), ...psg(38, .16, [1568, 2093])],
  explosion: [snap, fm(480, 1, 148, 37, 1.5, 4), noise(630, .93, 12400, 170),
    noise(475, .6, 2200, 140, 90), noise(265, .36, 4500, 130, 227)],
  water: [noise(360, .6, 980, 13400, 0, 52), ...[176, 397, 280, 535].map((hz, i) => fm(106, .35, hz, hz * 2.2, 2, .4, i * 63))],
  lava: [noise(490, .46, 16500, 8300), ...debris, fm(290, .45, 97, 51, 1.5, 3)],
  void: [fm(485, .44, 840, 58, 2, 1.4), noise(370, .27, 6100, 370, 0, 80)],

  tell: [...psg(43, .17, [988, 1397])],
  charge: [fm(352, .46, 59, 196, 1.5, 3.4, 0, 63), noise(262, .26, 540, 4200, 0, 74)],
  rush: [rush, fm(249, .36, 104, 56, 3, 4)],
  spin: [rush, noise(180, .38, 9700, 550, 124, 39), noise(160, .38, 580, 8600, 245, 36)],
  chain: [rush, ...[925, 1286, 714, 1052].map((hz, i) => fm(82, .35, hz, hz * .76, 3.5, 3, i * 29))],
  slash: [noise(185, .5, 18700, 1500), fm(241, .34, 2120, 510, 2.7, 1.65)],
  brake: [noise(175, .32, 9100, 2700), fm(205, .27, 1318, 415, 2, 1.9)],
  lob: [fm(276, .35, 225, 887, 2, 1.4), rush],
  fire: [noise(402, .78, 6900, 480), fm(238, .78, 188, 40, 1.5, 3), ...debris],
  blink: [...psg(20, .17, [1568, 988, 622, 392, 622, 988, 1568]), noise(148, .24, 14900, 500)],
  molten: [fm(356, .6, 207, 71, 1.5, 4.3), noise(288, .41, 4600, 400)],
  shuriken: [0, 44, 88].map(at => fm(133, .31, 1870, 685, 2.5, 2, at)),
  volt: [...zap, ...psg(29, .16, [1319, 659, 1760, 880])],
  energy: [fm(346, .52, 1047, 73, 1.5, 3.5), fm(216, .32, 1319, 117, 2, 1.5, 47)],
  shock: [fm(396, .98, 132, 36, 1, 2.3), noise(378, .65, 5400, 170), ...debris],
  boss: [0, 163, 326].map(at => fm(276, .53, 185, 119, 1.5, 3.4, at)),
  roar: [fm(587, .6, 72, 157, 2.5, 5), fm(456, .5, 202, 58, 1.5, 4, 180)],

  food: [...psg(49, .2, [523, 659, 784]), fm(178, .3, 1047, 1047, 2, .8, 129)],
  points: [fm(112, .42, 1319, 1319, 3.5, 1), fm(204, .37, 1760, 1760, 3.5, 1, 44)],
  equip: [noise(63, .28, 8800, 1900), fm(88, .4, 392, 392, 3.5, 2), fm(168, .41, 784, 784, 3.5, 1, 61)],
  revive: [...psg(51, .2, [392, 523, 659, 784, 1047, 1319]), flare],
  go: [...psg(67, .24, [659, 988, 1319])],
  clear: [...psg(97, .23, [523, 659, 784, 1047, 1319]), fm(420, .4, 1047, 1047, 2, .9, 484)],
};

for (const [rank, hz] of Object.entries({ D: 523, C: 659, B: 784, A: 988, S: 1047, SS: 1319, SSS: 1568 })) {
  effects['rank' + rank] = [fm(150, .3, hz, hz, 2, .8, 46), ...psg(47, .11, [hz, hz * 1.5], 64)];
}

export function renderEffect(context, layers) {
  const length = Math.max(...layers.map(({ ms, delay }) => samples(delay) + samples(ms)));
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  for (const layer of layers) mix(data, layer);
  // Remove subsonic rumble, saturate to 8 bits and reserve headroom for simultaneous hits.
  const release = samples(5);
  let dc = 0;
  for (let i = 0; i < length; i++) {
    dc += (data[i] - dc) * .007;
    const fade = Math.min(1, (length - 1 - i) / release);
    data[i] = Math.round(127 * Math.tanh(data[i] - dc) * fade) / 384;
  }
  return buffer;
}

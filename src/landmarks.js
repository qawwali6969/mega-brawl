import { frame, spr } from './art.js';
import { GROUND } from './levels.js';
import { pixelText } from './pixels.js';

const step = (tick, ticks, count) => Math.floor(tick / ticks) % count;
const label = (ctx, text, x, y, color, align = 'center') => pixelText(ctx, text, x, y, { color, align });
// Draws a piece standing on the ground line, centred in its slot, and returns its top-left corner.
function stand(ctx, name, x, width, index = 0) {
  const [, , w, h] = frame(name);
  const left = Math.round(x + (width - w) / 2), top = GROUND - h;
  spr(ctx, name, left, top, { index });
  return [left, top];
}
const BOARD = [['07 APEX', 'LATE'], ['03 DOCKS', 'HELD'], ['99 ????', 'DUE']];

// Two set pieces per stage on the near parallax layer: [width, draw].
const pieces = [
  [[112, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_0_0', x, 112, step(tick, 30, 2));
    spr(ctx, 'landmark_0_0_load', left + 73 + Math.round(Math.sin(tick / 45)), top + 37);
  }], [76, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_0_1', x, 76, tick % 90 < 45 ? 0 : 1);
    const beam = Math.sin(tick / 40), reach = Math.floor(Math.abs(beam) * 5);
    if (reach) spr(ctx, 'landmark_0_1_beam', left + (beam < 0 ? 15 : 40), top + 13, { index: reach - 1, flip: beam < 0 });
    label(ctx, 'PIER 9', left + 28, top + 96, tick % 100 < 90 ? '#bcffe6' : '#3d6c6a');
  }]],
  [[96, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_1_0', x, 96);
    label(ctx, 'DEPARTURES', left + 53, top + 8, '#e8ffd8');
    for (let i = 0; i < 3; i++) {
      const [route, status] = BOARD[(i + step(tick, 150, 3)) % 3];
      label(ctx, route, left + 16, top + 22 + i * 10, '#ffe28a', 'left');
      if (tick % 60 < 46 || i) label(ctx, status, left + 91, top + 22 + i * 10, '#ff8a70', 'right');
    }
  }], [190, (ctx, x, tick) => {
    const run = (tick * 3) % 640 - 300;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(x) + 2, GROUND - 46, 186, 46);
    ctx.clip();
    for (let car = 0; car < 3; car++) spr(ctx, 'landmark_1_1_car', x + run + car * 99, GROUND - 34);
    ctx.restore();
    stand(ctx, 'landmark_1_1', x, 190);
  }]],
  [[64, (ctx, x, tick) => {
    stand(ctx, 'landmark_2_0', x, 64, step(tick, 30, 2));
  }], [116, (ctx, x, tick) => {
    stand(ctx, 'landmark_2_1', x, 116, [0, 1, 2, 1][step(tick, 3, 4)]);
  }]],
  [[92, (ctx, x, tick) => {
    stand(ctx, 'landmark_3_0', x, 92, step(tick, 8, 6));
  }], [104, (ctx, x, tick) => {
    stand(ctx, 'landmark_3_1', x, 104, step(tick, 6, 4));
  }]],
  [[70, (ctx, x, tick) => {
    stand(ctx, 'landmark_4_0', x, 70, step(tick, 16, 4));
  }], [150, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_4_1', x, 150, step(tick, 25, 2));
    label(ctx, 'DRAGON GATE', left + 67, top + 53, tick % 130 < 118 ? '#fff6b4' : '#754584');
  }]],
  [[80, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_5_0', x, 80);
    label(ctx, 'RAIL 06', left + 29, top + 37, '#e5eebf');
    for (let i = 0; i < 2; i++) spr(ctx, 'drip', left + 42, top + 58 + (tick + i * 37) % 60, { tint: '#9bd5e0' });
  }], [108, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_5_1', x, 108, step(tick, 45, 2));
    label(ctx, 'HIGHLINE', left + 69, top + 7, '#e5eebf');
  }]],
  [[84, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_6_0', x, 84);
    if (tick % 75 < 52) spr(ctx, 'landmark_6_0_arc', left + 38, top - 6, { index: step(tick, 4, 3) });
    label(ctx, 'DANGER', left + 57, top + 37, tick % 40 < 20 ? '#fff6a0' : '#8a7434');
  }], [92, (ctx, x, tick) => {
    const [left, top] = stand(ctx, 'landmark_6_1', x, 92, step(tick, 8, 8));
    label(ctx, 'EXP-07', left + 35, top + 98, tick % 60 < 30 ? '#a5f472' : '#317d70');
  }]],
  [[70, (ctx, x, tick) => {
    stand(ctx, 'landmark_7_0', x, 70, step(tick, 10, 4));
  }], [104, (ctx, x, tick) => {
    const phase = tick % 150;
    const [left, top] = stand(ctx, 'landmark_7_1', x, 104, phase < 12 ? 1 : phase < 110 ? 0 : 2);
    label(ctx, 'KRONOS', left + 31, top + 109, '#fff0bc');
  }]],
];

export const landmarks = pieces.map(pair => pair.map(([width, draw]) => ({ width, draw })));

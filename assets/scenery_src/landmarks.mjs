// Source drawings for bake.mjs; the game only ever shows the baked PNG frames.
let labels = null;
export const recordLabels = list => { labels = list; };
const pixelText = (ctx, label, x, y, { color }) => labels?.push([label, x, y, color]);

// Two set pieces per stage, drawn in local coordinates on the near parallax layer (ground line y = 148).
const ink = '#100e26';

function line(r, x0, y0, x1, y1, color, size = 1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    r(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), size, size, color);
  }
}
function disc(r, cx, cy, radius, color, squash = 1) {
  for (let y = -Math.floor(radius * squash); y <= radius * squash; y++) {
    const w = Math.floor(Math.sqrt(Math.max(0, radius ** 2 - (y / squash) ** 2)));
    r(cx - w, cy + y, w * 2 + 1, 1, color);
  }
}
function plate(r, ctx, label, x, y, w, rim, core) {
  r(x - 2, y - 2, w + 4, 15, ink);
  r(x, y, w, 11, rim);
  r(x + 1, y + 1, w - 2, 9, '#1c1134');
  pixelText(ctx, label, x + (w >> 1), y + 2, { color: core });
}

const crane = {
  width: 112,
  draw(r, ctx, tick) {
    for (let y = 18; y < 146; y += 10) {
      line(r, 12, y, 24, y + 10, '#8a5560');
      line(r, 24, y, 12, y + 10, '#8a5560');
    }
    r(10, 16, 3, 130, '#e0785a'); r(24, 16, 3, 130, '#a4485a'); r(4, 142, 29, 6, ink);
    r(0, 14, 110, 4, '#e0785a'); r(0, 18, 110, 2, '#6a2c48');
    for (let x = 28; x < 106; x += 9) line(r, x, 14, x + 5, 7, '#c8685a');
    r(28, 7, 82, 2, '#e0785a');
    r(13, 4, 12, 12, '#3b2444'); r(15, 6, 8, 5, '#ffd99a');
    r(108, 9, 4, 4, tick % 60 < 30 ? '#ff5a5a' : '#7a2c3c');
    const sway = Math.round(Math.sin(tick / 45) * 6);
    line(r, 86, 20, 78 + sway, 46, '#d8c8b8'); line(r, 86, 20, 98 + sway, 46, '#d8c8b8');
    r(70 + sway, 46, 36, 19, ink); r(71 + sway, 47, 34, 17, '#2d8c88');
    for (let x = 75; x < 105; x += 5) r(x + sway, 47, 2, 17, '#1f5c66');
    r(71 + sway, 47, 34, 2, '#8ce8d0');
  },
};
const lighthouse = {
  width: 76,
  draw(r, ctx, tick) {
    const beam = Math.sin(tick / 40);
    const reach = Math.round(beam * 62);
    for (let i = 0; i < Math.abs(reach); i++) {
      const spread = 1 + Math.floor(i / 9);
      r(38 + Math.sign(reach) * (8 + i), 26 - spread, 1, spread * 2, '#fff2b42c');
    }
    for (let y = 34; y < 146; y++) {
      const half = 8 + Math.floor((y - 34) / 13);
      const band = Math.floor((y - 34) / 16) % 2;
      r(38 - half, y, half * 2, 1, band ? '#c9485a' : '#f3dcc8');
      r(38 + half - 4, y, 4, 1, band ? '#7c2c4a' : '#a88c9c');
    }
    r(27, 33, 23, 3, ink); r(30, 19, 17, 14, ink); r(32, 21, 13, 11, tick % 90 < 45 ? '#fff5b8' : '#ffd272');
    r(29, 16, 19, 3, '#c9485a'); r(34, 12, 9, 4, '#7c2c4a'); r(37, 8, 3, 4, ink);
    plate(r, ctx, 'PIER 9', 16, 118, 45, '#2bbbaf', tick % 100 < 90 ? '#bcffe6' : '#3d6c6a');
  },
};
const train = {
  width: 190,
  draw(r, ctx, tick) {
    r(0, 104, 190, 40, '#0b1a24');
    const run = (tick * 3) % 640 - 150;
    for (let car = 0; car < 3; car++) {
      const x = run + car * 58;
      const from = Math.max(2, x), to = Math.min(188, x + 55);
      if (to <= from) continue;
      r(from, 109, to - from, 28, '#c0c8b8'); r(from, 109, to - from, 3, '#eef2d8');
      r(from, 128, to - from, 4, '#d8603c'); r(from, 137, to - from, 3, ink);
      for (let a = 6; a < 48; a += 14) {
        if (x + a >= 2 && x + a + 10 <= 188) { r(x + a, 114, 10, 10, ink); r(x + a + 1, 115, 8, 8, '#ffe9a0'); r(x + a + 3, 118, 3, 5, '#5a5070'); }
      }
    }
    r(0, 100, 190, 4, '#6e8f74'); r(0, 140, 190, 4, '#44605a'); r(0, 144, 190, 2, '#a8c0a0');
    for (const x of [0, 62, 124, 186]) { r(x, 100, 4, 48, '#3a5753'); r(x, 100, 1, 48, '#90b088'); }
  },
};
const departures = {
  width: 96,
  draw(r, ctx, tick) {
    r(14, 20, 2, 22, '#769478'); r(80, 20, 2, 22, '#769478');
    r(2, 40, 92, 46, ink); r(4, 42, 88, 42, '#16313a'); r(4, 42, 88, 10, '#63a871');
    pixelText(ctx, 'DEPARTURES', 48, 44, { color: ink, align: 'center', shade: null });
    const board = [['07 APEX', 'LATE'], ['03 DOCKS', 'HELD'], ['99 ????', 'DUE']];
    const flip = Math.floor(tick / 150);
    for (let i = 0; i < 3; i++) {
      const [route, status] = board[(i + flip) % 3];
      pixelText(ctx, route, 8, 55 + i * 10, { color: '#ffe28a', shade: null });
      if (tick % 60 < 46 || i) pixelText(ctx, status, 89, 55 + i * 10, { color: '#ff8a70', align: 'right', shade: null });
    }
    r(44, 86, 8, 62, '#3a5753'); r(45, 86, 2, 62, '#769478');
  },
};
const helicopter = {
  width: 116,
  draw(r, ctx, tick) {
    const lift = Math.round(Math.sin(tick / 30) * 3);
    const y = 76 + lift;
    r(16, 132, 90, 4, '#654f64'); r(16, 132, 90, 1, '#e8a070');
    for (let x = 20; x < 104; x += 12) r(x, 133, 3, 2, tick % 40 < 20 === x % 24 < 12 ? '#ffd07b' : '#59334d');
    r(56, 136, 8, 12, '#33283e');
    r(4, y + 9, 46, 5, '#5a4a72'); r(2, y - 1, 6, 14, '#a43758');
    const tail = tick % 4 < 2;
    r(tail ? 4 : -2, tail ? y - 6 : y + 5, tail ? 2 : 14, tail ? 24 : 2, '#f4d8c0');
    disc(r, 68, y + 12, 23, ink, .62); disc(r, 68, y + 12, 21, '#c9485a', .62);
    disc(r, 77, y + 8, 11, '#8ce0f0', .7); r(72, y + 3, 6, 2, '#eaffff');
    r(52, y + 17, 34, 3, '#f3d27a');
    r(56, y + 26, 2, 6, ink); r(80, y + 26, 2, 6, ink); r(46, y + 31, 48, 3, '#3b243d');
    r(66, y - 8, 4, 8, ink);
    const blade = [54, 36, 14, 36][Math.floor(tick / 3) % 4];
    r(68 - blade, y - 9, blade * 2, 2, '#e8d8e8'); r(68 - blade, y - 7, blade * 2, 1, '#8a6a90');
    r(65, y - 11, 6, 3, '#d45150');
  },
};
const radioTower = {
  width: 64,
  draw(r, ctx, tick) {
    for (let y = 16; y < 146; y += 13) {
      const half = 3 + Math.floor((y - 16) / 9);
      const next = 3 + Math.floor((y - 3) / 9);
      line(r, 32 - half, y, 32 + next, y + 13, '#8a5a70');
      line(r, 32 + half, y, 32 - next, y + 13, '#8a5a70');
      r(32 - half, y, half * 2, 1, '#d88070');
    }
    line(r, 29, 16, 15, 146, '#f4a078', 2); line(r, 35, 16, 49, 146, '#a4486a', 2);
    r(31, 2, 2, 15, '#f4d8c0');
    r(30, 0, 4, 4, tick % 50 < 25 ? '#ff5a5a' : '#6a2438');
    for (let ring = 0; ring < 3; ring++) {
      const age = (tick + ring * 20) % 60;
      const reach = 4 + Math.floor(age / 3);
      if (age < 45) { r(31 - reach, 8, 1, 6, '#ffd29a'); r(32 + reach, 8, 1, 6, '#ffd29a'); }
    }
    const flap = Math.floor(tick / 8) % 3;
    for (let i = 0; i < 5; i++) r(36 + i * 4, 44 + Math.floor(i / 2) + ((i + flap) % 3 === 0 ? 1 : 0), 4, 7 - i, i % 2 ? '#fff0d0' : '#ff7947');
  },
};
const crucible = {
  width: 104,
  draw(r, ctx, tick) {
    r(8, 6, 88, 5, '#754b47'); r(8, 11, 88, 2, ink);
    r(40, 13, 3, 20, '#b57858'); r(68, 13, 3, 20, '#b57858');
    for (let y = 0; y < 32; y++) {
      const half = 26 - Math.floor(y / 5);
      r(55 - half, 33 + y, half * 2, 1, y % 14 < 2 ? '#b57858' : '#583a41');
      r(55 - half, 33 + y, 3, 1, '#c0785a'); r(55 + half - 5, 33 + y, 5, 1, '#31202c');
    }
    r(27, 31, 56, 4, '#b57858'); r(31, 30, 48, 3, tick % 20 < 10 ? '#fff3a4' : '#ffc166');
    r(20, 42, 12, 5, '#754b47'); r(18, 46, 6, 3, '#31202c');
    for (let y = 48; y < 126; y++) {
      const wob = Math.round(Math.sin((y - tick * 3) / 6));
      r(17 + wob, y, 5, 1, '#ff7036'); r(18 + wob, y, 3, 1, (y - tick * 3) % 14 < 6 ? '#fff3a4' : '#ffc166');
    }
    r(2, 124, 42, 20, ink); r(5, 126, 36, 16, '#49313a'); r(6, 126, 34, 4, '#ffc166'); r(6, 130, 34, 2, '#ff7036');
    for (let i = 0; i < 9; i++) {
      const age = (tick + i * 7) % 26;
      r(19 + (i % 2 ? 1 : -1) * (age * (1 + i % 3)) / 3, 124 - age + (age * age) / 20, 1, 2, i % 2 ? '#fff3a4' : '#ff9a46');
    }
  },
};
const gears = {
  width: 92,
  draw(r, ctx, tick) {
    const gear = (cx, cy, radius, turn, body, teeth) => {
      for (let i = 0; i < teeth; i++) {
        const a = turn + i * Math.PI * 2 / teeth;
        r(cx + Math.round(Math.cos(a) * (radius + 2)) - 2, cy + Math.round(Math.sin(a) * (radius + 2)) - 2, 5, 5, body);
      }
      disc(r, cx, cy, radius, body); disc(r, cx, cy, radius - 5, '#31202c');
      for (let i = 0; i < 4; i++) {
        const a = turn + i * Math.PI / 2;
        line(r, cx, cy, cx + Math.round(Math.cos(a) * (radius - 5)), cy + Math.round(Math.sin(a) * (radius - 5)), body, 2);
      }
      disc(r, cx, cy, 4, '#ffc166');
    };
    r(22, 52, 7, 96, '#49313a'); r(62, 90, 7, 58, '#49313a');
    gear(26, 52, 21, tick / 70, '#8f4d42', 12);
    gear(64, 89, 17, -tick / 57, '#b57858', 10);
    for (let i = 0; i < 4; i++) {
      const age = (tick + i * 22) % 88;
      disc(r, 80 + Math.round(Math.sin(age / 12) * 3), 58 - age / 2, 3 + Math.floor(age / 18), '#d8a08040');
    }
    r(76, 60, 9, 88, '#583a41'); r(74, 57, 13, 4, '#b57858');
  },
};
const dragon = {
  width: 150,
  draw(r, ctx, tick) {
    r(8, 40, 3, 108, '#4d315e'); r(138, 40, 3, 108, '#4d315e');
    for (let i = 24; i >= 0; i--) {
      const x = 12 + i * 5;
      const y = 40 + Math.round(Math.sin(i / 3 - tick / 18) * 11);
      disc(r, x, y, i > 20 ? 3 : 6, ink);
      disc(r, x, y, i > 20 ? 2 : 5, i % 2 ? '#ff56b6' : '#d93b8c');
      r(x - 2, y - 8, 3, 3, '#fff6b4'); r(x - 1, y + 3, 3, 2, '#45e8df');
    }
    const y = 40 + Math.round(Math.sin(-tick / 18) * 11);
    disc(r, 11, y, 11, ink); disc(r, 11, y, 9, '#ff56b6');
    r(0, y + 2, 12, 4, '#d93b8c'); r(1, y + 6, 10, 3, tick % 50 < 25 ? '#fff6b4' : '#ffb04c');
    r(6, y - 4, 4, 4, '#fff6b4'); r(7, y - 3, 2, 2, ink);
    line(r, 14, y - 8, 22, y - 18, '#45e8df', 2); line(r, 9, y - 8, 13, y - 19, '#45e8df', 2);
    plate(r, ctx, 'DRAGON GATE', 38, 72, 75, '#ff56b6', tick % 130 < 118 ? '#fff6b4' : '#754584');
  },
};
const luckyCat = {
  width: 70,
  draw(r, ctx, tick) {
    r(8, 130, 54, 18, ink); r(10, 132, 50, 5, '#c5a04c'); r(10, 137, 50, 11, '#8c2c4c');
    disc(r, 35, 108, 22, ink); disc(r, 35, 108, 20, '#fff0d8');
    disc(r, 35, 78, 18, ink); disc(r, 35, 78, 16, '#fff0d8');
    for (const [x, way] of [[19, 1], [51, -1]]) for (let i = 0; i < 11; i++) r(x - Math.floor(i / 2), 56 + i, i + 1, 1, way > 0 ? '#ffd8c0' : '#f0b0a0');
    for (const x of [28, 42]) { r(x - 3, 76, 7, 2, ink); r(x - 2, 74, 5, 2, ink); }
    r(33, 82, 4, 3, '#ff7896'); r(27, 87, 6, 2, ink); r(37, 87, 6, 2, ink);
    r(19, 92, 33, 5, '#cf3039'); disc(r, 35, 99, 4, '#ffd272');
    r(28, 108, 15, 20, '#ffd272'); pixelText(ctx, '×', 36, 114, { color: '#8c2c4c', align: 'center', shade: null });
    const wave = tick % 40 < 20 ? 0 : 8;
    disc(r, 58, 92 + wave, 8, ink); disc(r, 58, 92 + wave, 6, '#fff0d8'); r(52, 96 + wave, 8, 14, '#fff0d8');
    r(56, 90 + wave, 2, 4, '#ff7896');
  },
};
const signalGantry = {
  width: 108,
  draw(r, ctx, tick) {
    r(6, 22, 5, 126, '#617381'); r(6, 22, 1, 126, '#c8d8d0'); r(98, 22, 5, 126, '#304052');
    r(4, 22, 101, 3, '#92a6a4'); r(4, 34, 101, 3, '#405465');
    for (let x = 11; x < 96; x += 12) { line(r, x, 25, x + 12, 34, '#617381'); line(r, x + 12, 25, x, 34, '#617381'); }
    for (const [i, x] of [[0, 30], [1, 70]]) {
      r(x, 37, 14, 28, ink);
      const on = (Math.floor(tick / 45) + i) % 2;
      disc(r, x + 7, 44, 4, on ? '#ff5a5a' : '#4a1c2c'); disc(r, x + 7, 57, 4, on ? '#1f4a3c' : '#76f3aa');
    }
    plate(r, ctx, 'HIGHLINE', 29, 8, 56, '#da815a', '#e5eebf');
  },
};
const waterTower = {
  width: 80,
  draw(r, ctx, tick) {
    for (const [a, b] of [[18, 10], [60, 68]]) line(r, a, 76, b, 146, '#405465', 3);
    line(r, 14, 98, 66, 130, '#617381'); line(r, 66, 98, 14, 130, '#617381');
    for (let y = 0; y < 14; y++) r(38 - y * 2, 18 + y, y * 4 + 4, 1, y < 3 ? '#ffb969' : '#da815a');
    r(11, 32, 58, 44, ink); r(13, 32, 54, 42, '#8a5a50');
    for (let x = 17; x < 66; x += 7) r(x, 32, 1, 42, '#5a3440');
    for (const y of [38, 66]) { r(12, y, 56, 3, '#304052'); r(12, y, 56, 1, '#92a6a4'); }
    pixelText(ctx, 'RAIL 06', 40, 49, { color: '#e5eebf', align: 'center' });
    for (let i = 0; i < 2; i++) {
      const age = (tick + i * 37) % 74;
      r(52, 76 + age, 1, 3, '#9bd5e0');
    }
  },
};
const specimen = {
  width: 92,
  draw(r, ctx, tick) {
    r(12, 8, 66, 12, ink); r(15, 10, 60, 8, '#3d8c83'); r(40, 0, 10, 10, '#245258');
    r(16, 20, 58, 108, ink); r(19, 20, 52, 108, '#115048');
    r(22, 24, 4, 100, '#62eeb050'); r(62, 24, 2, 100, '#f1ffd230');
    const bob = Math.round(Math.sin(tick / 28) * 4);
    disc(r, 45, 62 + bob, 14, '#2c7a52', .85); disc(r, 45, 82 + bob, 9, '#2c7a52', 1.4);
    for (let i = 0; i < 4; i++) {
      const sway = Math.round(Math.sin(tick / 16 + i * 1.6) * 5);
      line(r, 39 + i * 4, 90 + bob, 31 + i * 9 + sway, 114 + bob, '#2c7a52', 3);
    }
    const eye = tick % 170 < 140 ? '#f1ffd2' : '#2c7a52';
    r(38, 60 + bob, 4, 3, eye); r(49, 60 + bob, 4, 3, eye);
    for (let i = 0; i < 10; i++) {
      const y = 124 - ((tick / (1 + i % 3) + i * 23) % 100);
      r(23 + (i * 17) % 44, Math.round(y), i % 3 ? 1 : 2, i % 3 ? 1 : 2, '#b8ffe0');
    }
    r(10, 126, 70, 22, ink); r(13, 129, 64, 6, '#426c6c');
    pixelText(ctx, 'EXP-07', 46, 138, { color: tick % 60 < 30 ? '#a5f472' : '#317d70', align: 'center', shade: null });
  },
};
const tesla = {
  width: 84,
  draw(r, ctx, tick) {
    for (const x of [8, 66]) {
      r(x + 3, 60, 6, 80, '#245258');
      for (let y = 66; y < 134; y += 7) { r(x, y, 12, 3, '#72aba0'); r(x, y + 3, 12, 1, ink); }
      disc(r, x + 6, 52, 9, ink); disc(r, x + 6, 52, 8, '#a5f472'); r(x + 2, 47, 4, 3, '#f1ffd2');
      r(x - 2, 138, 16, 10, '#183a41');
    }
    if (tick % 75 < 52) {
      let y = 52;
      for (let x = 23; x < 66; x += 3) {
        const next = 52 + ((x * 13 + (tick >> 2) * 29) % 19) - 9;
        line(r, x - 3, y, x, next, tick % 6 < 3 ? '#f1ffd2' : '#62eeb0');
        y = next;
      }
    }
    plate(r, ctx, 'DANGER', 20, 110, 43, '#e0b84c', tick % 40 < 20 ? '#fff6a0' : '#8a7434');
  },
};
const colossus = {
  width: 104,
  draw(r, ctx, tick) {
    r(18, 122, 70, 26, ink); r(21, 124, 64, 4, '#c59883'); r(21, 128, 64, 20, '#4e2b4c');
    plate(r, ctx, 'KRONOS', 30, 132, 45, '#ffc982', '#fff0bc');
    for (let y = 48; y < 122; y++) {
      const half = 14 + Math.floor((y - 48) / 5);
      r(52 - half, y, half * 2, 1, '#834b63'); r(52 - half, y, 4, 1, '#c59883'); r(52 + half - 6, y, 6, 1, '#35213b');
    }
    disc(r, 52, 36, 13, '#834b63'); r(42, 33, 4, 9, '#c59883');
    for (const [x, h] of [[39, 12], [50, 17], [61, 12]]) r(x, 24 - h, 4, h + 2, '#ffc982');
    r(39, 22, 26, 4, '#ffc982');
    const glare = tick % 120 < 90 ? '#ff5a5a' : '#fff0bc';
    r(45, 35, 5, 2, glare); r(55, 35, 5, 2, glare);
    r(16, 54, 16, 18, '#834b63'); r(72, 54, 16, 18, '#4e2b4c');
    r(88, 8, 4, 112, '#ffc982'); r(84, 62, 12, 4, '#c59883');
    const glint = (tick * 2) % 150;
    if (glint < 104) r(88, 8 + glint, 4, 8, '#fff8e0');
  },
};
const hourglass = {
  width: 70,
  draw(r, ctx, tick) {
    r(8, 34, 54, 6, '#ffc982'); r(8, 118, 54, 6, '#ffc982'); r(10, 124, 50, 3, '#834b63');
    r(11, 40, 3, 78, '#c59883'); r(56, 40, 3, 78, '#834b63');
    const drained = (tick % 600) / 600;
    for (let y = 0; y < 39; y++) {
      const half = Math.max(2, 19 - Math.floor(y / 2.2));
      r(35 - half, 40 + y, half * 2, 1, '#ef7e7a30'); r(35 + half - 1, 40 + y, 1, 1, '#fff0bc');
      r(35 - half, 117 - y, half * 2, 1, '#ef7e7a30'); r(35 - half, 117 - y, 1, 1, '#fff0bc');
      if (y > drained * 32 + 4) r(36 - half, 40 + y, half * 2 - 2, 1, '#ffc982');
      if (y < drained * 30 + 2) r(36 - half, 117 - y, half * 2 - 2, 1, '#ffc982');
    }
    for (let y = 79; y < 116; y += 3) r(34, y + tick % 3, 2, 2, '#fff0bc');
    r(31, 127, 8, 21, '#4e2b4c'); r(18, 142, 34, 6, ink);
  },
};

export const landmarks = [
  [crane, lighthouse], [departures, train], [radioTower, helicopter], [gears, crucible],
  [luckyCat, dragon], [waterTower, signalGantry], [tesla, specimen], [hourglass, colossus],
];

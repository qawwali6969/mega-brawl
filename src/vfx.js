import { pixelText, pixelWidth } from './pixels.js';

const ink = '#100b24';

function sheet(width, height, count, paint) {
  return Array.from({ length: count }, (_, frame) => {
    const art = document.createElement('canvas');
    art.width = width;
    art.height = height;
    const ctx = art.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const dot = (x, y, color, size = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    };
    paint(dot, frame, width, height);
    return art;
  });
}

// Tapered pixel arc: thick at the leading end, thinning into the tail.
function arc(dot, cx, cy, rx, ry, from, sweep, [dark, mid, light], thick = 4) {
  const steps = Math.ceil(Math.abs(sweep) * Math.max(rx, ry) * 1.4);
  for (let i = 0; i <= steps; i++) {
    const lead = i / steps;
    const angle = from + sweep * lead;
    const size = Math.max(1, Math.round(thick * lead));
    for (let k = 0; k <= size; k++) {
      const color = k === 0 ? dark : k >= size - 1 && lead > .5 ? light : mid;
      dot(cx + Math.cos(angle) * (rx - size + k), cy + Math.sin(angle) * (ry - size + k), color, k === 0 ? 1 : 2);
    }
  }
}

function blade(dot, x, y, dx, dy, length, [dark, mid, light]) {
  for (let i = 0; i < length; i++) {
    const size = Math.max(1, Math.round(3 * (1 - i / length)));
    const px = x + dx * i, py = y + dy * i;
    dot(px - 1, py - 1, dark, size + 2);
    dot(px, py, i < length / 2 ? light : mid, size);
  }
}

export const palettes = {
  piston: ['#7a2b33', '#ff8f47', '#fff0b0'],
  gale: ['#1d5c5a', '#5fe3b0', '#e6fff0'],
  lariat: ['#6b1d3a', '#ff5a5a', '#ffd9a0'],
  gold: ['#8a4a1c', '#ffcc48', '#fffbe0'],
  cyan: ['#1c4a78', '#5cd8f0', '#e8ffff'],
  violet: ['#43206e', '#c774f0', '#fbe4ff'],
  toxic: ['#1f5a35', '#76f3aa', '#eaffd0'],
  steel: ['#3b4266', '#a9b9df', '#ffffff'],
  dust: ['#5a3a3a', '#cc9368', '#fff0c8'],
};
export const bossPalettes = [palettes.dust, palettes.cyan, palettes.violet, palettes.piston,
  palettes.violet, palettes.gold, palettes.toxic, palettes.gold];

const painters = {
  cyclone(dot, f, w, h, colors) {
    for (let i = 0; i < 3; i++) {
      const spin = f * Math.PI / 3 + i * 2.1;
      arc(dot, w / 2, h / 2 + (i - 1) * 7, w / 2 - 2 - i * 3, 8 - i, spin, 3.6, colors, 4);
    }
    for (let i = 0; i < 6; i++) dot((i * 29 + f * 11) % (w - 2), (i * 13 + f * 5) % (h - 2), colors[2], 2);
  },
  gale(dot, f, w, h, colors) {
    for (let i = 0; i < 4; i++) {
      const spin = -f * Math.PI / 3 + i * Math.PI / 2;
      arc(dot, w / 2, h / 2, w / 2 - 2 - (i % 2) * 7, h / 2 - 2 - (i % 2) * 5, spin, 1.3, colors, 4);
    }
  },
  sweep(dot, f, w, h, colors) {
    arc(dot, w / 2 - 6, h / 2, w / 2 - 2, h / 2 - 2, -2.3 + f * .45, 2.1 + f * .25, colors, 7);
    for (let i = 0; i < 5; i++) blade(dot, w / 2 + 8 + (f * 3 + i) % 8, 5 + i * (h - 10) / 4, 1, (i - 2) * .25, 5 + (f + i) % 4, colors);
  },
  flame(dot, f, w, h, [dark, mid, light]) {
    for (let i = 0; i < 7; i++) {
      const y = 3 + i * (h - 8) / 6;
      const length = w * (.45 + .5 * (((i * 5 + f * 3) % 7) / 7));
      for (let x = 0; x < length; x++) {
        const t = x / length;
        dot(w - 3 - x, y + Math.sin((x + f * 4 + i) / 3) * 1.5, t < .25 ? light : t < .65 ? mid : dark, t < .5 ? 3 : 2);
      }
    }
  },
  bolt(dot, f, w, h, [dark, mid, light]) {
    for (let line = 0; line < 3; line++) {
      let y = 6 + line * (h - 12) / 2;
      for (let x = 0; x < w; x++) {
        if (x % 5 === 0) y += (((x * 7 + f * 13 + line * 5) % 9) - 4) * .8;
        dot(x, y + 1, dark, 2);
        dot(x, y, (x + f * 6) % 17 < 9 ? light : mid);
      }
    }
  },
  eruption(dot, f, w, h, colors) {
    const rise = [.45, .8, 1, .65][f];
    for (let i = -3; i <= 3; i++) {
      const tall = (h - 6) * rise * (1 - Math.abs(i) * .19);
      blade(dot, w / 2 + i * 5, h - 4, i * .12, -1, Math.max(2, tall), colors);
    }
    for (let i = 0; i < 9; i++) dot((i * 17 + 5) % w, h - 6 - ((i * 11) % 17) * rise - f * 2, colors[i % 3], 2);
    arc(dot, w / 2, h - 4, w / 2 - 2, 4, 0, Math.PI * 2, colors, 2);
  },
  barrier(dot, f, w, h, [dark, mid, light]) {
    for (let y = 2; y < h - 2; y++) {
      const bend = Math.round(Math.sin(y / h * Math.PI) * (w - 7));
      dot(bend, y, dark, 3);
      dot(bend + 1, y, (y + f * 4) % 12 < 4 ? light : mid, 2);
      if ((y + f * 2) % 7 === 0) for (let x = 1; x < bend; x += 3) dot(x, y, mid);
    }
  },
  portal(dot, f, w, h, colors) {
    for (let i = 0; i < 4; i++) {
      arc(dot, w / 2, h / 2, w / 2 - 2 - i * 3, h / 2 - 2 - i * 5, f * 1.05 + i * 1.7, 4.2, colors, 3);
    }
  },
  aura(dot, f, w, h, colors) {
    for (let i = 0; i < 13; i++) {
      const x = 2 + (i * 19) % (w - 6);
      const y = h - 4 - ((i * 17 + f * 9) % (h - 10));
      blade(dot, x, y, 0, -1, 4 + i % 7, colors);
    }
    arc(dot, w / 2, h - 5, w / 2 - 2, 5, f * 1.3, 5.6, colors, 3);
  },
  claws(dot, f, w, h, colors) {
    for (let i = 0; i < 3; i++) arc(dot, 2 + i * 5, h / 2, w - 16, h / 2 - 2, -1.25 + f * .16, 1.8, colors, 4);
  },
  flash(dot, f, w, h, colors) {
    const reach = [w / 2 - 1, w / 2 - 3, w / 3, w / 4][f];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + f * .3;
      blade(dot, w / 2, h / 2, Math.cos(a), Math.sin(a), i % 2 ? reach * .55 : reach, colors);
    }
    dot(w / 2 - 2, h / 2 - 2, colors[2], 4);
  },
};
const sizes = {
  cyclone: [76, 46, 6], gale: [72, 52, 6], sweep: [66, 54, 4], flame: [40, 32, 6], bolt: [46, 36, 4],
  eruption: [44, 40, 4], barrier: [22, 54, 3], portal: [42, 62, 6], aura: [50, 70, 6], claws: [40, 38, 4], flash: [30, 30, 4],
};
const cache = new Map();
export function vfxFrames(name, colors) {
  const key = name + colors[1];
  if (!cache.has(key)) {
    const [w, h, count] = sizes[name];
    cache.set(key, sheet(w, h, count, (dot, f) => painters[name](dot, f, w, h, colors)));
  }
  return cache.get(key);
}

function stamp(name, colors, x, y, frame, facing = 1, scale = 1) {
  const frames = vfxFrames(name, colors);
  return { art: frames[frame % frames.length], x, y, facing, scale };
}

const heroSpecials = { rivet: ['sweep', palettes.piston], nika: ['gale', palettes.gale], goran: ['cyclone', palettes.lariat] };

// Effects for an actor, as sprites centred on screen offsets from its feet; `back` ones draw behind it.
export function actorVfx(actor, tick) {
  const back = [], front = [];
  const beat = Math.floor(tick / 3);
  const way = actor.facing;
  if (actor.hero) {
    const move = actor.attack?.move;
    if (!move?.cost) return { back, front };
    const [name, colors] = heroSpecials[actor.sprite];
    const swatch = move.superFree ? palettes.gold : colors;
    const scale = move.superFree ? 1.5 : 1;
    if (actor.sprite === 'rivet') {
      if (actor.attack.tick >= move.frame - 3) {
        front.push(stamp(name, swatch, way * 22, -30, beat, way, scale));
        back.push(stamp(name, swatch, -way * 22, -30, beat + 2, -way, scale));
      }
    } else {
      back.push(stamp(name, swatch, 0, -30, beat + 3, way, scale));
      front.push(stamp(name, swatch, 0, -18, beat, way, scale));
    }
    if (move.superFree) back.push(stamp('aura', palettes.gold, 0, -34, beat));
    return { back, front };
  }
  const colors = actor.boss ? bossPalettes[actor.stage] : null;
  const big = actor.boss ? 1.35 : 1;
  switch (actor.mode) {
    case 'rush':
      back.push(stamp('flame', colors ?? palettes.piston, -way * 26, -25, beat, way, big));
      break;
    case 'dash':
      back.push(stamp('bolt', colors, -way * 30, -30, beat, way, big));
      break;
    case 'leap':
      back.push(stamp('flame', colors ?? palettes.violet, -way * 18, -34, beat, way, actor.boss ? 1.1 : .8));
      break;
    case 'lunge':
      if (actor.timer > 6) front.push(stamp('claws', palettes.toxic, way * 25, -28, beat, way));
      break;
    case 'spin':
      back.push(stamp('cyclone', colors ?? palettes.cyan, 0, -30, beat + 3, way, actor.boss ? 1.3 : .8));
      front.push(stamp('cyclone', colors ?? palettes.cyan, 0, -17, beat, way, actor.boss ? 1.15 : .7));
      break;
    case 'guard':
      front.push(stamp('barrier', colors, way * 23, -30, beat, way, big));
      break;
    case 'slam':
      if (actor.timer <= 19 && actor.timer > 5) {
        front.push(stamp('eruption', colors, way * 24, -18, Math.min(3, Math.floor((19 - actor.timer) / 3)), way, 1.4));
      }
      break;
    case 'blink':
      back.push(stamp('portal', colors, 0, -32, beat, way, 1.2));
      break;
    case 'roar':
      back.push(stamp('aura', colors, 0, -38, beat, way, 1.5));
      break;
    case 'throw': {
      const release = actor.boss ? 20 : 16;
      if (actor.timer <= release && actor.timer > release - 8) {
        front.push(stamp('flash', colors ?? palettes.steel, way * 24, -20, Math.floor((release - actor.timer) / 2), way, big));
      }
      break;
    }
    case 'wind':
      if (actor.boss) back.push(stamp('aura', colors, 0, -34, beat, way, 1.1));
      break;
    case 'strike':
      if (actor.kind === 'heavy' && actor.timer <= 13 && actor.timer > 3) {
        front.push(stamp('eruption', palettes.dust, way * 24, -18, Math.min(3, Math.floor((13 - actor.timer) / 2)), way));
      } else if (actor.kind === 'blocker' && actor.timer <= 15 && actor.timer > 7) {
        front.push(stamp('barrier', palettes.steel, way * 22, -30, beat, way));
      } else if (actor.kind === 'brawler' && ((actor.timer <= 20 && actor.timer > 15) || (actor.timer <= 8 && actor.timer > 3))) {
        front.push(stamp('claws', palettes.dust, way * 22, -30, 2, way, .7));
      }
      break;
  }
  return { back, front };
}

export function drawEffect(ctx, effect, x, y) {
  const { art, facing, scale } = effect;
  const w = Math.round(art.width * scale), h = Math.round(art.height * scale);
  ctx.save();
  ctx.translate(x + effect.x, y + effect.y);
  ctx.scale(facing, 1);
  ctx.drawImage(art, -Math.floor(w / 2), -Math.floor(h / 2), w, h);
  ctx.restore();
}

export const CALLOUT_TICKS = 34;
const rank = { 'POW!': 1, 'BAM!': 2, 'BOOM!': 3, 'KO!': 4, 'K.O.!': 5, 'REVIVED!': 6, 'TEAM SUPER!': 7 };

// Nearby fresh callouts never stack: the stronger word wins.
export function addCallout(particles, word, x, y, z) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const other = particles[i];
    if (other.sprite !== 'callout' || other.life - other.ttl > 16
        || Math.abs(other.x - x) > 60 || Math.abs(other.y - y) > 30) continue;
    if (rank[other.label] >= rank[word]) return false;
    particles.splice(i, 1);
  }
  particles.push({ sprite: 'callout', label: word, x, y, z, ttl: CALLOUT_TICKS, life: CALLOUT_TICKS });
  return true;
}

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  const ys = points.map(point => point[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const cuts = [];
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= y) !== (by <= y)) cuts.push(ax + (y - ay) * (bx - ax) / (by - ay));
    });
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      ctx.fillRect(Math.round(cuts[i]), y, Math.max(1, Math.round(cuts[i + 1]) - Math.round(cuts[i])), 1);
    }
  }
}

export function drawTeamSuper(ctx, particle, x, y, width, height) {
  const age = particle.life - particle.ttl;
  const colors = ['#77eaff', '#ff87cc', '#ffdb75'];
  const core = y - 18;
  ctx.save();
  ctx.globalAlpha = Math.min(.8, particle.ttl / 24);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? -1 : 1;
    const tip = side < 0 ? -8 : width + 8;
    const end = height / 2 + ((i * 47 + age * 3) % 160) - 66;
    const spread = Math.max(1, 10 - Math.floor(age / 4));
    polygon(ctx, [[x, core], [tip, end - spread], [tip, end + spread]], colors[i % 3]);
    polygon(ctx, [[x, core], [tip, end - 1], [tip, end + 2]], '#fffbe8');
  }
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16;
    const radius = 12 + age * (3 + i % 5) + (i * 19) % 39;
    const px = Math.round(x + Math.cos(angle) * radius);
    const py = Math.round(core + Math.sin(angle) * radius * .55);
    const size = i % 4 === 0 ? 7 : 3;
    ctx.fillStyle = colors[i % 3];
    ctx.fillRect(px - size, py, size * 2 + 1, 2);
    ctx.fillRect(px, py - size, 2, size * 2 + 1);
    ctx.fillStyle = '#fffbe8';
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.restore();
}

const burstColors = {
  'POW!': ['#e5484f', '#ffd23f', '#fffbe8'], 'BAM!': ['#5a47c9', '#5cd8f0', '#fff4a8'],
  'BOOM!': ['#a3243f', '#ff7a2f', '#ffe66b'], 'KO!': ['#8c1f4a', '#ff4f5e', '#ffe66b'],
  'K.O.!': ['#8c1f4a', '#ff4f5e', '#ffe66b'],
  'REVIVED!': ['#186568', '#4aca9c', '#dbffad'], 'TEAM SUPER!': ['#4b289e', '#fe5dae', '#9ff9ff'],
};
const callouts = new Map();
function calloutArt(word) {
  if (callouts.has(word)) return callouts.get(word);
  const big = word === 'K.O.!' || word === 'TEAM SUPER!';
  const scale = big ? 3 : 2;
  const textWidth = pixelWidth(word, scale);
  const rx = Math.ceil(textWidth / 2) + (big ? 15 : 11), ry = big ? 25 : 18;
  const art = document.createElement('canvas');
  art.width = rx * 2 + 8;
  art.height = ry * 2 + 8;
  const ctx = art.getContext('2d');
  const cx = art.width / 2, cy = art.height / 2;
  const star = (grow, dx = 0, dy = 0) => Array.from({ length: 22 }, (_, i) => {
    const angle = i * Math.PI / 11;
    const reach = i % 2 ? .74 : i % 4 ? .93 : 1.04;
    return [cx + dx + Math.cos(angle) * (rx * reach + grow), cy + dy + Math.sin(angle) * (ry * reach + grow)];
  });
  const [rim, body, core] = burstColors[word];
  polygon(ctx, star(2, 1, 2), ink);
  polygon(ctx, star(1), ink);
  polygon(ctx, star(-1), rim);
  polygon(ctx, star(-4), body);
  polygon(ctx, star(-9), core);
  const left = Math.round(cx - textWidth / 2), top = Math.round(cy - 7 * scale / 2);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1], [2, 2], [3, 3]]) {
    pixelText(ctx, word, left + dx, top + dy, { scale, color: ink, shade: null });
  }
  pixelText(ctx, word, left, top, { scale, color: '#fffdf0', shade: null });
  callouts.set(word, art);
  return art;
}

export function drawCallout(ctx, particle, x, y, viewWidth) {
  const art = calloutArt(particle.label);
  const age = particle.life - particle.ttl;
  const scale = age < 2 ? .6 : age < 5 ? 1.2 : 1;
  const w = Math.round(art.width * scale), h = Math.round(art.height * scale);
  const cx = Math.max(art.width / 2, Math.min(viewWidth - art.width / 2, x));
  const cy = Math.max(58, y - Math.floor(Math.max(0, age - 5) / 4));
  if (particle.ttl < 7 && particle.ttl % 2) return;
  ctx.drawImage(art, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
}

import { cut, frame, frameCount, spr } from './art.js';
import { atlas } from './atlas.js';
import { CHARGE_TICKS } from './entities.js';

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

const paletteName = colors => Object.keys(palettes).find(name => palettes[name] === colors) ?? 'steel';
const cache = new Map();
export function vfxFrames(name, colors) {
  const key = 'fx_' + name + '_' + paletteName(colors);
  if (!cache.has(key)) cache.set(key, Array.from({ length: frameCount(key) }, (_, i) => cut(key, i)));
  return cache.get(key);
}

// `size` picks a strip drawn at that size, so effect pixels are never stretched.
function stamp(name, colors, x, y, frame, facing = 1, size = '') {
  const frames = vfxFrames(name + size, colors);
  return { art: frames[frame % frames.length], x, y, facing };
}
const LARGE = '_large', SMALL = '_small', TINY = '_tiny';

const heroSpecials = { rivet: ['sweep', palettes.piston], nika: ['windmill', palettes.gale], goran: ['cyclone', palettes.lariat] };

export const strikeColors = {
  rivet: ['#ff6526', '#ffbc38', '#fff6c4'],
  nika: ['#148dc9', '#38facc', '#efffff'],
  goran: ['#ce234d', '#ff613c', '#ffec9a'],
};
// Start, bend and tip of each ribbon, relative to the planted foot.
const trails = {
  jab: [-4, 34, 14, 41, 36, 38], cross: [-9, 29, 18, 45, 40, 41],
  hook: [-8, 30, 9, 50, 43, 31], finish: [-6, 68, 39, 60, 26, 3],
  blitz: [-31, 37, 6, 26, 38, 32], dive: [-19, 46, 12, 16, 33, 9],
  upper: [5, 12, 41, 24, 30, 65], low: [-13, 18, 14, -4, 36, 9],
  power: [-24, 20, 11, 42, 46, 31], knee: [9, 9, 28, 13, 23, 33],
};
const kicks = {
  jab: [5, 8, 34, 11, 35, 37], cross: [1, 10, 42, 16, 30, 55],
  hook: [-20, 20, 14, -6, 43, 17], finish: [-25, 20, -2, 96, 42, 51],
  blitz: [-33, 30, -3, 82, 31, 32], power: [-16, 14, 26, 4, 38, 47],
};

// Cache pixel-stepped curves instead of antialiasing a stroke at game resolution.
function ribbon(sprite, pose, cel) {
  const key = sprite + ':' + pose + ':' + cel;
  if (cache.has(key)) return cache.get(key);
  const [ax, ay, bx, by, cx, cy] = (sprite === 'nika' && kicks[pose]) || trails[pose];
  const art = document.createElement('canvas');
  art.width = 104;
  art.height = 88;
  const ctx = art.getContext('2d');
  const weight = (sprite === 'goran' ? 2 : 1) + Number(pose === 'power' || pose === 'finish');
  const start = [0, 0, 14, 32, 50][cel];
  const end = cel ? 64 : 39;
  strikeColors[sprite].forEach((color, layer) => {
    ctx.fillStyle = color;
    for (let i = start; i <= end; i++) {
      const t = i / 64, u = 1 - t;
      const x = Math.round(52 + u*u*ax + 2*u*t*bx + t*t*cx);
      const y = Math.round(76 - (u*u*ay + 2*u*t*by + t*t*cy));
      const width = Math.round((weight + 2) * Math.sin(Math.PI * (i - start) / (end - start)) * (1 - cel * .14)) - layer;
      if (width >= 0) ctx.fillRect(x - width, y - width, width * 2 + 1, width * 2 + 1);
      if (layer === 1 && i % 17 < 12) ctx.fillRect(x - 5, y - 7, 2, 1);
    }
  });
  cache.set(key, art);
  return art;
}

// Arc centres relative to the planted foot, for the regular and larger gold slashes.
const windmill = [
  [8, -48, 16, -53], [18, -43, 23, -46], [26, -29, 33, -28], [21, -20, 26, -17],
  [4, -17, 5, -14], [-16, -18, -20, -15], [-24, -30, -30, -30], [-19, -42, -24, -45],
];
const kickFlash = [[20, -55], [38, -24], [42, -24], [45, -24]];

function spinKick(actor, back, front, name, colors, size) {
  const { move, tick } = actor.attack;
  // Contact is phase 2. The team super plays the six poses just once.
  let phase;
  if (move.frames) {
    const last = move.frames.at(-1);
    phase = tick < last ? (tick - move.frame + 2) % 8 : tick - last + 2;
  } else {
    phase = Math.floor(tick * 12 / move.duration) - 2;
  }
  if (phase < 0 || phase >= 8) return;
  const way = actor.facing;
  function blade(index) {
    const [x, y, sx, sy] = windmill[index];
    return stamp(name, colors, way * (size ? sx : x), size ? sy : y, index, way, size);
  }
  back.push(blade((phase + 4) % 8));
  front.push(blade(phase));
  const flash = kickFlash[phase - 1];
  if (flash) front.push(stamp('flash', colors, way * flash[0], flash[1], phase - 1, way));
}

// Effects for an actor, as sprites centred on screen offsets from its feet; `back` ones draw behind it.
export function actorVfx(actor, tick) {
  const back = [], front = [];
  const beat = Math.floor(tick / 3);
  const way = actor.facing;
  if (actor.hero) {
    const move = actor.attack?.move;
    if (!move) return { back, front };
    if (!move.cost) {
      const age = actor.attack.tick - move.frame;
      if (move.pose === 'charge') {
        const ready = actor.attack.tick >= CHARGE_TICKS;
        if (ready) back.push(stamp('aura', palettes.gold, 0, -30, beat, way));
        front.push(stamp('flash', ready ? palettes.piston : palettes.steel, -way * 9, -27, beat, way, SMALL));
      } else if (trails[move.pose] && age >= -1 && age <= 6) {
        const cel = Math.floor((age + 2) / 2);
        front.push({ art: ribbon(actor.sprite, move.pose, cel), facing: way, x: 0, y: -32 });
      }
      return { back, front };
    }
    const [name, colors] = heroSpecials[actor.sprite];
    const swatch = move.superFree ? palettes.gold : colors;
    const size = move.superFree ? LARGE : '';
    if (actor.sprite === 'rivet') {
      const swing = actor.attack.tick - move.frame + 3;
      if (swing >= 0) {
        front.push(stamp(name, swatch, way * 24, -32, Math.floor(swing / 3), way, size));
        back.push(stamp(name, swatch, -way * 24, -32, Math.floor(swing / 3) + 2, -way, size));
      }
    } else if (actor.sprite === 'nika') {
      spinKick(actor, back, front, name, swatch, size);
    } else {
      back.push(stamp(name, swatch, 0, move.superFree ? -36 : -32, beat, way, size));
      front.push(stamp(name, colors, 0, -14, beat + 2, way, SMALL));
    }
    if (move.superFree) back.push(stamp('aura', palettes.gold, 0, -46, beat, 1, LARGE));
    return { back, front };
  }
  const colors = actor.boss ? bossPalettes[actor.stage] : null;
  const big = actor.boss ? LARGE : '';
  switch (actor.mode) {
    case 'rush':
      back.push(stamp('flame', colors ?? palettes.piston, -way * 26, -25, beat, way, big));
      break;
    case 'dash':
      back.push(stamp('bolt', colors, -way * 30, -30, beat, way, big));
      break;
    case 'leap':
      back.push(stamp('flame', colors ?? palettes.violet, -way * 18, -34, beat, way, actor.boss ? '' : SMALL));
      break;
    case 'lunge':
      if (actor.timer > 6) front.push(stamp('claws', palettes.toxic, way * 25, -28, Math.floor(tick / 2), way));
      break;
    case 'spin':
      back.push(stamp('cyclone', colors ?? palettes.cyan, 0, -34, beat, way, big));
      front.push(stamp('cyclone', colors ?? palettes.cyan, 0, -14, beat + 2, way, SMALL));
      break;
    case 'skate':
      if (actor.timer > 38 || actor.timer <= 26) back.push(stamp('bolt', palettes.gold, -way * 24, -5, beat, way, TINY));
      break;
    case 'lob':
      if (actor.timer < 36 && actor.timer >= 28) front.push(stamp('flash', palettes.piston, way * 24, -48, Math.floor((35 - actor.timer) / 2), way, SMALL));
      break;
    case 'parry':
      front.push(stamp('barrier', palettes.gold, way * 20, -32, beat, way, SMALL));
      break;
    case 'slash':
      if (actor.timer < 17 && actor.timer > 7) front.push(stamp('sweep', palettes.steel, way * 30, -26, Math.floor((16 - actor.timer) / 3), way, SMALL));
      break;
    case 'guard':
      front.push(stamp('barrier', colors, way * 25, -31, beat, way, big));
      break;
    case 'slam':
      if (actor.timer <= 19 && actor.timer > 5) {
        front.push(stamp('eruption', colors, way * 24, -23, Math.min(3, Math.floor((19 - actor.timer) / 3)), way, LARGE));
      }
      break;
    case 'blink':
      back.push(stamp('portal', colors, 0, -38, beat, way, LARGE));
      break;
    case 'roar':
    case 'wind':
      if (actor.boss) back.push(stamp('aura', colors, 0, -47, beat, way, LARGE));
      break;
    case 'throw': {
      const release = actor.boss ? 20 : 16;
      if (actor.timer <= release && actor.timer > release - 8) {
        front.push(stamp('flash', colors ?? palettes.steel, way * 24, -20, Math.floor((release - actor.timer) / 2), way, big));
      }
      break;
    }
    case 'strike':
      if (actor.kind === 'heavy' && actor.timer <= 13 && actor.timer > 3) {
        front.push(stamp('eruption', palettes.dust, way * 24, -16, Math.min(3, Math.floor((13 - actor.timer) / 2)), way));
      } else if (actor.kind === 'blocker' && actor.timer <= 15 && actor.timer > 7) {
        front.push(stamp('barrier', palettes.steel, way * 22, -30, beat, way));
      } else if (actor.kind === 'brawler' && ((actor.timer <= 20 && actor.timer > 15) || (actor.timer <= 8 && actor.timer > 3))) {
        front.push(stamp('claws', palettes.dust, way * 22, -30, 1, way, SMALL));
      } else if ((actor.kind === 'lasher' || actor.kind === 'skater') && actor.timer <= 13 && actor.timer > 7) {
        front.push(stamp('flash', palettes.steel, way * 34, -34, Math.floor((13 - actor.timer) / 2), way, SMALL));
      }
      break;
  }
  return { back, front };
}

export function drawEffect(ctx, effect, x, y) {
  const { art, facing } = effect;
  ctx.save();
  ctx.translate(x + effect.x, y + effect.y);
  ctx.scale(facing, 1);
  ctx.drawImage(art, -Math.floor(art.width / 2), -Math.floor(art.height / 2));
  ctx.restore();
}

// Frame order per hit; the first one is what the hit-stop holds on screen.
const hits = { spark: ['hit_light', [1, 2, 3, 4]], heavy: ['hit_heavy', [0, 1, 2, 3, 4]], block: ['hit_block', [1, 2, 3, 4]], dust: ['hit_dust', [0, 1, 2, 3, 4]] };
export function drawHit(ctx, particle, x, y) {
  const [name, order] = hits[particle.size > 1 && particle.sprite === 'spark' ? 'heavy' : particle.sprite];
  const step = Math.floor((particle.life - particle.ttl) * order.length / particle.life);
  spr(ctx, name, x, y, { index: order[step] });
}

const spriteName = word => word.toLowerCase().replace(/[!]|\.(?=!|$)/g, '').replace(/[ .]+/g, '_');
// The drawn status word, or null for text without a sprite such as "+80".
export function labelSprite(word) {
  const name = 'label_' + spriteName(word);
  return atlas[name] ? name : null;
}

export const CALLOUT_TICKS = 34;
const rank = { 'POW!': 1, 'BAM!': 2, 'BOOM!': 3, 'HOME RUN!': 4, 'KO!': 5, 'K.O.!': 6, 'REVIVED!': 7, 'TEAM SUPER!': 8 };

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

export function drawTeamSuper(ctx, particle, x, y, width, height) {
  const age = particle.life - particle.ttl;
  const core = y - 18;
  ctx.save();
  ctx.globalAlpha = Math.min(.8, particle.ttl / 24);
  spr(ctx, 'rays', width / 2, height / 2, { index: Math.floor(age / 3) });
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16;
    const radius = 12 + age * (3 + i % 5) + (i * 19) % 39;
    spr(ctx, 'twinkle', x + Math.cos(angle) * radius, core + Math.sin(angle) * radius * .55,
      { index: i % 4 === 0 ? 2 : (i + age) % 2 });
  }
  ctx.restore();
}

// Callouts slam down onto a spot above the fighters' heads, clear of the hit and the status words.
const BOSS_HUD_BOTTOM = 81;
// The combo counter covers this much of the left side, widest at three digits.
const COMBO_RIGHT = 90, COMBO_BOTTOM = 112;
const slam = [-10, -6, -2, 2, 1];
export function drawCallout(ctx, particle, x, y, viewWidth, comboShown = false, left = 0) {
  if (particle.ttl < 7 && particle.ttl % 2) return;
  const name = 'call_' + spriteName(particle.label);
  const age = particle.life - particle.ttl;
  const [, , width, height] = frame(name);
  const half = Math.ceil(width / 2);
  const cx = Math.max(half, Math.min(viewWidth - half, x));
  // Beside the counter a word drops below it rather than sliding right, so two knockouts keep their own spots.
  const ceiling = comboShown && cx - half < COMBO_RIGHT + left ? COMBO_BOTTOM : BOSS_HUD_BOTTOM;
  const cy = Math.max(ceiling + Math.ceil(height / 2), y - 34 - Math.floor(Math.max(0, age - 5) / 4)) + (slam[age] ?? 0);
  spr(ctx, name, cx, cy);
}

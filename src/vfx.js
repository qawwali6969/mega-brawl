import { cut, frame, frameCount, spr } from './art.js';
import { pixelText, pixelWidth } from './pixels.js';

const ink = '#100b24';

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
    case 'skate':
      if (actor.timer > 38 || actor.timer <= 26) back.push(stamp('bolt', palettes.gold, -way * 24, -5, beat, way, .45));
      break;
    case 'lob':
      if (actor.timer < 36 && actor.timer >= 28) front.push(stamp('flash', palettes.piston, way * 24, -48, Math.floor((35 - actor.timer) / 2), way, .8));
      break;
    case 'parry':
      front.push(stamp('barrier', palettes.gold, way * 20, -32, beat, way, .8));
      break;
    case 'slash':
      if (actor.timer < 17 && actor.timer > 7) front.push(stamp('sweep', palettes.steel, way * 30, -26, Math.floor((16 - actor.timer) / 3), way, .8));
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
      } else if ((actor.kind === 'lasher' || actor.kind === 'skater') && actor.timer <= 13 && actor.timer > 7) {
        front.push(stamp('flash', palettes.steel, way * 34, -34, Math.floor((13 - actor.timer) / 2), way, .8));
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

export function drawTeamSuper(ctx, particle, x, y, width, height) {
  const age = particle.life - particle.ttl;
  const core = y - 18;
  ctx.save();
  ctx.globalAlpha = Math.min(.8, particle.ttl / 24);
  spr(ctx, 'rays', x, core, { index: Math.floor(age / 3) });
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16;
    const radius = 12 + age * (3 + i % 5) + (i * 19) % 39;
    spr(ctx, 'twinkle', x + Math.cos(angle) * radius, core + Math.sin(angle) * radius * .55,
      { index: i % 4 === 0 ? 2 : (i + age) % 2 });
  }
  ctx.restore();
}

const burstStyles = {
  'POW!': 'hot', 'BAM!': 'cool', 'BOOM!': 'hot', 'KO!': 'royal', 'K.O.!': 'royal', 'REVIVED!': 'cool', 'TEAM SUPER!': 'royal',
};
const callouts = new Map();
function calloutArt(word) {
  if (callouts.has(word)) return callouts.get(word);
  const big = word === 'K.O.!' || word === 'TEAM SUPER!';
  const scale = big ? 3 : 2;
  const textWidth = pixelWidth(word, scale);
  const burst = 'burst_' + burstStyles[word];
  const fit = [0, 1, 2, 3, 4].find(i => frame(burst, i)[2] >= textWidth + 22) ?? 4;
  const art = document.createElement('canvas');
  [, , art.width, art.height] = frame(burst, fit);
  const ctx = art.getContext('2d');
  const cx = art.width / 2, cy = art.height / 2;
  spr(ctx, burst, cx, cy, { index: fit });
  const left = Math.round(cx - textWidth / 2), top = Math.round(cy - 7 * scale / 2);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1], [2, 2], [3, 3]]) {
    pixelText(ctx, word, left + dx, top + dy, { scale, color: ink });
  }
  pixelText(ctx, word, left, top, { scale, color: '#fffdf0' });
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

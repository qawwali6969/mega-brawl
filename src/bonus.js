import { MIN_VIEW_W, VIEW_H, VIEW_W } from './levels.js';
import { artReady, frame, image, meter, panel, spr, tile, veil } from './art.js';
import { pixelText } from './pixels.js';
import { fillShakeGap, makeShake, startShake, updateShake } from './shake.js';

const CAR_X = 160;
const CAR_Y = 147;
const CAR_HALF = 88;
const LANES = [115, 149, 183];
const CAR_HP = 120;
const CAR_TIME = 30 * 60;
const COURSE_LENGTH = 3600;
const BIKE_X = 69;
const WARNING_X = 304;
const SPAWN_X = 511;
const WAVE_LENGTH = COURSE_LENGTH / 4;
const WAVE_SPEEDS = [3.3, 4.1, 4.9, 6.1];
const GAP_LEAD = 84;
const GAP_HALF = 24;
const ROAD_TOP = 98;
const GAP_SHADOW_HALF = 38;
const SHIELDS = 3;
const INTRO = 105;
const RESULTS = 165;
const title = { car: 'CAR SMASH', hoverbike: 'TURBO TUNNEL' };
const cream = '#fff6d4';
const gold = '#ffd272';
const mint = '#99ffe7';
const colors = [gold, mint, '#ff9aad'];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const warningSprites = { tall: 'warn_wall', low: 'warn_low', ramp: 'warn_ramp' };
const obstacleSprites = { tall: 'barrier_tall', low: 'barrier_low', ramp: 'turbo_ramp', ring: 'boost_ring' };
const courseWave = distance => Math.min(WAVE_SPEEDS.length, Math.floor(distance / WAVE_LENGTH) + 1);
// Distance at which each obstacle meets a bike in the default riding position.
const course = [
  [455, 'tall', 1], [570, 'ring', 0], [690, 'low', 0], [830, 'tall', 2],
  [970, 'tall', 0, 1], [1110, 'rival', 2], [1260, 'tall', 1, 2],
  [1450, 'tall', 0, 2], [1620, 'rival', 1], [1750, 'tall', 0, 1],
  [1950, 'ramp', 2], [2200, 'low', 1], [2380, 'ramp', 0], [2610, 'ring', 0],
  [2730, 'tall', 0, 1], [2870, 'tall', 0, 2], [3010, 'tall', 1, 2],
  [3135, 'low', 0], [3135, 'rival', 2], [3320, 'ramp', 1],
];

export function nextBonusAfterStage(stageIndex) {
  return stageIndex === 1 ? 'car' : stageIndex === 4 ? 'hoverbike' : null;
}

export function createBonus(kind, fighters) {
  const players = fighters.map(({ id, sprite, slot }, i) => ({
    id, sprite, slot: slot ?? i, x: kind === 'car' ? [62, 258, 141][i] : BIKE_X,
    y: kind === 'car' ? [147, 147, 171][i] : LANES[[1, 0, 2][i]],
    lane: [1, 0, 2][i], z: 0, vz: 0, facing: kind === 'car' && i === 1 ? -1 : 1,
    pose: 'idle', shields: SHIELDS, iframes: 0, swing: 0, cooldown: 0,
    ...(kind === 'car' && { boostCooldown: 0 }),
  }));
  return {
    kind, players, phase: 'intro', timer: INTRO, tick: 0, points: 0, tally: [],
    hp: CAR_HP, damage: 0, remaining: CAR_TIME, freeze: 0, shake: 0, quake: makeShake(), particles: [],
    distance: 0, speed: 0, next: 0, obstacles: [],
    ...(kind === 'hoverbike' && { wave: 1, waveTimer: 0, warnCooldown: 0 }),
  };
}

function end(bonus, outcome, tally = []) {
  bonus.phase = 'result';
  bonus.timer = RESULTS;
  bonus.outcome = outcome;
  bonus.tally = tally;
  bonus.points += tally.reduce((score, [, amount]) => score + amount, 0);
}

function motion(player) {
  if (player.z || player.vz) {
    player.z = Math.max(0, player.z + player.vz);
    player.vz = player.z ? player.vz - .42 : 0;
  }
}

function spray(bonus, x, y, z, kind, count, way = 1) {
  for (let i = 0; i < count; i++) {
    const seed = (bonus.tick * 31 + i * 23) % 97;
    bonus.particles.push({
      kind, x, y, z, part: i, age: 0, spin: (i % 2 ? 1 : -1) * (.13 + seed % 5 * .04),
      vx: way * (seed % 9 - (kind === 'debris' ? 2 : 4)) * .52,
      vy: (seed % 11 - 5) * .16, vz: 2 + seed % 6 * .48,
      life: kind === 'debris' ? 160 : kind === 'smoke' ? 44 : 16 + seed % 10,
    });
  }
}

function popup(bonus, x, y, label) {
  bonus.particles.push({ kind: 'label', x, y, label, age: 0, life: 48 });
}

function updateEffects(bonus) {
  bonus.particles = bonus.particles.filter(p => ++p.age < p.life);
  for (const p of bonus.particles) {
    if (p.kind === 'label') { p.y -= .35; continue; }
    p.x += p.vx;
    p.y += p.vy;
    p.z += p.vz;
    p.vz -= p.kind === 'smoke' ? .045 : .34;
    if (p.z > 0) continue;
    p.z = 0;
    p.vz = Math.abs(p.vz) > 1.3 ? -p.vz * .4 : 0;
    p.vx *= .62;
    p.vy *= .6;
  }
  if (bonus.shake) bonus.shake--;
  updateShake(bonus.quake);
}

function updateCar(bonus, inputs, cue) {
  bonus.remaining--;
  if (bonus.freeze) bonus.freeze--;
  else for (const p of bonus.players) {
    const input = inputs(p);
    const dx = Number(!!input?.held('right')) - Number(!!input?.held('left'));
    const dy = Number(!!input?.held('down')) - Number(!!input?.held('up'));
    const x = clamp(p.x + dx * 1.9, 17, 303);
    const y = clamp(p.y + dy * 1.5, 98, 196);
    if (Math.abs(x - CAR_X) > CAR_HALF || Math.abs(y - CAR_Y) > 11 || p.z > 15 ||
        (Math.abs(p.x - CAR_X) <= CAR_HALF && Math.abs(p.y - CAR_Y) <= 11)) {
      p.x = x;
      p.y = y;
    }
    if (dx) p.facing = dx;
    if (!p.z && input?.tap('jump')) { p.vz = 5.3; cue('jump'); }
    motion(p);
    if (p.cooldown) p.cooldown--;
    if (p.boostCooldown) p.boostCooldown--;
    if (p.swing) p.swing--;
    if (!p.swing) p.pose = p.z ? 'air' : dx || dy ? 'run1' : 'idle';
    const special = input?.tap('special') && !p.boostCooldown;
    if (p.cooldown || (!special && !input?.tap('attack'))) continue;
    const airborne = p.z > 0;
    const reach = Math.abs(CAR_X - p.x) <= (special ? 112 : 108) &&
      Math.abs(CAR_Y - p.y) <= (special ? 34 : 25);
    const facing = Math.sign(CAR_X - p.x) || p.facing;
    if (reach) p.facing = facing;
    p.pose = special ? 'special' : airborne ? 'dive' : 'cross';
    p.swing = 11;
    p.cooldown = special ? 24 : 13;
    if (special) p.boostCooldown = 90;
    if (!reach) {
      cue(special || airborne ? 'swing' : 'whoosh');
      continue;
    }
    const damage = Math.min(bonus.hp, special ? 22 : airborne ? 13 : 8);
    bonus.hp -= damage;
    bonus.points += damage * 10;
    const before = bonus.damage;
    bonus.damage = !bonus.hp ? 4 : Math.min(3, Math.floor((CAR_HP - bonus.hp) / 30));
    if (bonus.damage !== before) spray(bonus, CAR_X, CAR_Y, 22, 'debris', bonus.damage === 4 ? 5 : 2 + bonus.damage, facing);
    const hitX = clamp(p.x + facing * 25, CAR_X - 82, CAR_X + 82);
    spray(bonus, hitX, CAR_Y, 16, 'spark', special ? 18 : 10, facing);
    popup(bonus, hitX, CAR_Y - 56, '+' + damage * 10);
    bonus.freeze = special ? 5 : 3;
    bonus.shake = special ? 10 : 6;
    startShake(bonus.quake, bonus.damage === 4 ? 'quake' : bonus.damage !== before ? 'slam' : special || airborne ? 'thud' : null);
    cue(bonus.damage !== before ? 'glass' : 'crunch');
    if (!bonus.hp) {
      cue('clear');
      end(bonus, 'TOTAL WRECK!', [['TIME BONUS', Math.ceil(bonus.remaining / 60) * 100], ['PERFECT BONUS', 3000]]);
      return;
    }
  }
  if (bonus.damage >= 2 && bonus.tick % 6 === 0) {
    spray(bonus, CAR_X + 58, CAR_Y - 5, 36, 'smoke', bonus.damage);
    if (bonus.damage >= 3) spray(bonus, CAR_X + 58, CAR_Y - 5, 36, 'ember', 3);
  }
  if (!bonus.remaining) end(bonus, 'TIME UP', [['DAMAGE BONUS', (CAR_HP - bonus.hp) * 20]]);
}

function spawnObstacles(bonus, cue) {
  while (bonus.next < course.length) {
    const [distance, kind, ...lanes] = course[bonus.next];
    const x = BIKE_X + distance - bonus.distance;
    if (x > SPAWN_X) break;
    bonus.next++;
    if (x < -GAP_LEAD - 34) continue;
    for (const lane of lanes) bonus.obstacles.push({ kind, lane, x });
    if (kind === 'ramp') bonus.obstacles.push({ kind: 'gap', x: x + GAP_LEAD });
    if (x > 316 && (warningSprites[kind] || kind === 'rival') && !bonus.warnCooldown) {
      cue('warn');
      bonus.warnCooldown = 24;
    }
  }
}

function bikeHit(bonus, p, cue) {
  if (p.iframes) return;
  p.shields--;
  p.iframes = 54;
  startShake(bonus.quake, 'slam');
  spray(bonus, p.x, p.y, p.z + 5, 'spark', 13, -1);
  cue('armor');
}

function updateBike(bonus, inputs, cue) {
  const previous = bonus.distance;
  bonus.distance = Math.min(COURSE_LENGTH, previous + WAVE_SPEEDS[courseWave(previous) - 1]);
  const wave = courseWave(bonus.distance);
  bonus.speed = WAVE_SPEEDS[wave - 1];
  if (bonus.waveTimer) bonus.waveTimer--;
  if (bonus.warnCooldown) bonus.warnCooldown--;
  if (!previous || wave !== bonus.wave) {
    bonus.wave = wave;
    bonus.waveTimer = 62;
    cue('wave');
  }
  for (const o of bonus.obstacles) o.x -= bonus.distance - previous;
  spawnObstacles(bonus, cue);
  for (const p of bonus.players) {
    if (!p.shields) continue;
    const input = inputs(p);
    const shift = Number(!!input?.tap('down')) - Number(!!input?.tap('up'));
    if (shift) p.lane = clamp(p.lane + shift, 0, LANES.length - 1);
    p.y += clamp(LANES[p.lane] - p.y, -3.8, 3.8);
    const dx = Number(!!input?.held('right')) - Number(!!input?.held('left'));
    if (p.iframes) p.iframes--;
    if (p.cooldown) p.cooldown--;
    if (p.swing) p.swing--;
    if (!p.z && input?.tap('jump')) { p.vz = 5.4; cue('jump'); }
    motion(p);
    p.x = clamp(p.x + dx * 2.05 - (p.x > BIKE_X && !dx ? .35 : 0), 42, 135);
    if (!p.cooldown && input?.tap('attack')) {
      p.swing = 12;
      p.cooldown = 22;
      cue('swing');
    }
  }
  for (const obstacle of bonus.obstacles) {
    const y = LANES[obstacle.lane];
    for (const p of bonus.players) {
      if (!p.shields) continue;
      const dx = obstacle.x - p.x;
      if (obstacle.kind === 'gap') {
        if (Math.abs(dx) <= GAP_HALF && p.z < 6) bikeHit(bonus, p, cue);
        continue;
      }
      if (Math.abs(p.y - y) > (obstacle.kind === 'tall' ? 17 : 12)) continue;
      const rival = obstacle.kind === 'rival';
      if (rival && p.swing && dx >= -16 && dx <= 38 && p.z < 23) {
        obstacle.spent = true;
        bonus.points += 500;
        spray(bonus, obstacle.x, y, 8, 'spark', 16);
        popup(bonus, obstacle.x, y - 22, 'KO +500');
        cue('ko');
        break;
      }
      if (Math.abs(dx) > (rival ? 18 : 14)) continue;
      if (obstacle.kind === 'ring') {
        if (p.z > 20) continue;
        obstacle.spent = true;
        bonus.points += 250;
        popup(bonus, obstacle.x, y - 18, '+250');
        cue('points');
        break;
      }
      if (obstacle.kind === 'ramp') {
        if (p.z || p.vz) continue;
        p.vz = 8.4;
        bonus.points += 300;
        popup(bonus, p.x, p.y - 28, '+300');
        cue('ramp');
      } else if (obstacle.kind !== 'low' || p.z < 13) {
        bikeHit(bonus, p, cue);
      }
    }
  }
  bonus.obstacles = bonus.obstacles.filter(o => !o.spent && o.x > -32);
  if (!bonus.players.some(p => p.shields)) end(bonus, 'BIKE DISABLED');
  else if (bonus.distance === COURSE_LENGTH) {
    const shields = bonus.players.reduce((sum, p) => sum + p.shields, 0);
    cue('clear');
    end(bonus, 'COURSE CLEAR!', [['FINISH BONUS', 3000], ['SHIELD BONUS', shields * 300]]);
  }
}

export function updateBonus(bonus, inputs = () => null, cue = () => {}) {
  if (bonus.phase === 'done') return;
  bonus.tick++;
  updateEffects(bonus);
  if (bonus.phase !== 'play') {
    if (!--bonus.timer) bonus.phase = bonus.phase === 'intro' ? 'play' : 'done';
    return;
  }
  if (bonus.kind === 'car') updateCar(bonus, inputs, cue);
  else updateBike(bonus, inputs, cue);
}

export const bonusArtReady = artReady;

function label(ctx, value, x, y, color = cream, scale = 1, align = 'left') {
  pixelText(ctx, value, x, y, { color, scale, align });
}

function center(ctx, value, y, color, scale) {
  label(ctx, value, 160, y, color, scale, 'center');
}

function shadow(ctx, x, y, w) {
  const [sx, sy, sw, sh] = frame('shadow');
  ctx.drawImage(image, sx, sy, sw, sh, Math.round(x - w / 2), Math.round(y - 4), w, 9);
}

// The course is played on the original 320 columns; the scenery runs on past both sides of them.
const side = () => (VIEW_W - MIN_VIEW_W) >> 1;
function backdrop(ctx, name) {
  spr(ctx, name, 0, 0);
  if (!side()) return;
  spr(ctx, name, 0, 0, { flip: true });
  spr(ctx, name, MIN_VIEW_W * 2, 0, { flip: true });
}

function garage(ctx, tick) {
  backdrop(ctx, 'garage');
  center(ctx, 'MIDNIGHT', 50, '#ff9377', 2);
  center(ctx, 'MOTOR WORKS', 70, tick % 87 > 82 ? '#b96984' : '#ffa9b0');
}

function highway(ctx, bonus) {
  const scroll = bonus.distance;
  backdrop(ctx, 'highway_sky');
  tile(ctx, 'highway_far', -side(), 12, VIEW_W, scroll * .25 - side());
  tile(ctx, 'highway_rail', -side(), 66, VIEW_W, scroll * .8 - side());
  tile(ctx, 'highway_road', -side(), ROAD_TOP, VIEW_W, scroll - side());
}

function drawCar(ctx, bonus, fighter) {
  garage(ctx, bonus.tick);
  shadow(ctx, CAR_X, CAR_Y + 3, 208);
  const actors = [{ car: true, y: CAR_Y }, ...bonus.players].sort((a, b) => a.y - b.y);
  for (const p of actors) {
    if (p.car) spr(ctx, 'car', CAR_X, CAR_Y + 4, { index: bonus.damage * 4 + (bonus.shake ? 1 + (bonus.shake >> 1) % 3 : 0) });
    else {
      shadow(ctx, p.x, p.y, 30);
      fighter?.(ctx, p, p.x, p.y, bonus.tick);
    }
  }
}

function drawWarnings(ctx, bonus) {
  const warnings = new Set();
  for (const o of bonus.obstacles) {
    const icon = warningSprites[o.kind];
    if (o.x <= 316 || (!icon && o.kind !== 'gap' && o.kind !== 'rival') || warnings.has(o.lane)) continue;
    warnings.add(o.lane);
    const cycle = o.x < 392 ? 10 : 20;
    ctx.globalAlpha = bonus.tick % cycle < cycle * .7 ? 1 : .55;
    if (o.kind === 'gap') {
      panel(ctx, 'panel', WARNING_X - 29, 73, 43, 15);
      const [sx, sy, w, h] = frame('road_gap');
      ctx.drawImage(image, sx, sy, w, h, WARNING_X - 26, 76, 15, 9);
      label(ctx, 'GAP', WARNING_X - 8, 77, '#ffc378');
    } else if (o.kind === 'rival') {
      const y = LANES[o.lane] - 12;
      panel(ctx, 'panel', WARNING_X - 18, y - 8, 32, 16);
      label(ctx, 'BIKE', WARNING_X - 2, y - 3, gold, 1, 'center');
    } else {
      spr(ctx, icon, WARNING_X, LANES[o.lane] - 12);
    }
    ctx.globalAlpha = 1;
  }
}

function drawBike(ctx, bonus) {
  highway(ctx, bonus);
  if (bonus.phase === 'play' && bonus.waveTimer) {
    panel(ctx, 'panel', 81, 47, 158, 31);
    center(ctx, 'WAVE ' + bonus.wave, 52, gold);
    center(ctx, ['WARM-UP', 'WALL SLALOM', 'RAMP / CHASM', 'TURBO SPEED'][bonus.wave - 1], 64, mint);
  }
  const gaps = bonus.obstacles.filter(o => o.kind === 'gap');
  for (const gap of gaps) {
    if (gap.x <= 316 + side()) spr(ctx, 'road_gap', gap.x, ROAD_TOP);
  }
  const actors = [...bonus.obstacles.filter(o => o.kind !== 'gap' && o.x <= 316 + side())
    .map(o => ({ ...o, y: LANES[o.lane] })),
    ...bonus.players.filter(p => p.shields)].sort((a, b) => a.y - b.y);
  for (const p of actors) {
    if (p.kind) {
      if (p.kind === 'rival') {
        shadow(ctx, p.x, p.y + 2, 86);
        spr(ctx, 'bike', p.x, p.y + 2, { index: 8 + (bonus.tick >> 2) % 4 });
      } else {
        shadow(ctx, p.x, p.y + 2, p.kind === 'ring' ? 24 : 46);
        spr(ctx, obstacleSprites[p.kind], p.x, p.y + 2);
      }
      continue;
    }
    if (!gaps.some(gap => Math.abs(gap.x - p.x) < GAP_SHADOW_HALF)) shadow(ctx, p.x, p.y + 3, 86);
    const altitude = Math.round(p.z) + (bonus.tick % 12 < 6 ? 1 : 0);
    const flash = p.iframes > 40 && bonus.tick % 6 < 3;
    if (!flash && p.iframes && bonus.tick % 8 < 4) ctx.globalAlpha = .45;
    const step = (bonus.tick >> 2) % 4;
    const changing = p.y !== LANES[p.lane];
    for (let pass = 0; pass < (flash ? 2 : 1); pass++) {
      ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      spr(ctx, 'bike', p.x, p.y + 2 - altitude, { index: changing ? 12 : step });
      spr(ctx, 'rider_' + p.sprite, p.x, p.y + 2 - altitude);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    spr(ctx, 'arrow', p.x - 30, Math.max(47, p.y - 72 - altitude), { tint: colors[p.slot] });
    if (p.swing) spr(ctx, 'fx_sweep_gold', p.x + 34, p.y - 30 - altitude, { index: Math.floor((12 - p.swing) / 3) });
  }
  tile(ctx, 'highway_near', -side(), 200, VIEW_W, bonus.distance - side());
  drawWarnings(ctx, bonus);
}

function drawEffects(ctx, bonus) {
  for (const p of bonus.particles) {
    const y = p.y - (p.z ?? 0);
    if (p.kind === 'label') {
      label(ctx, p.label, Math.round(p.x), Math.round(y), gold, 1, 'center');
    } else if (p.kind === 'debris') {
      if (p.age > 132 && p.age % 6 < 3) continue;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(y));
      ctx.rotate(Math.round(Math.min(p.age, 38) * p.spin * 2) / 2);
      spr(ctx, 'car_debris', 0, 0, { index: p.part });
      ctx.restore();
    } else if (p.kind === 'smoke') {
      spr(ctx, 'smoke', p.x, y, { index: Math.floor(p.age / 11) });
    } else if (p.kind === 'ember') {
      spr(ctx, 'twinkle', p.x, y, { index: p.age < 8 ? 1 : 0 });
    } else {
      spr(ctx, 'twinkle', p.x, y, { index: p.age < 6 ? 2 : p.part % 2 });
    }
  }
}

function hud(ctx, bonus, fade) {
  panel(ctx, 'panel', -side(), 207, VIEW_W, 17);
  if (bonus.kind === 'car') center(ctx, 'ATTACK / JUMP ATTACK / SPECIAL', 212, '#d4b3c9');
  else center(ctx, 'CHANGE LANES / JUMP / ATTACK', 212, '#c0b8de');
  ctx.globalAlpha = fade;
  panel(ctx, 'panel', -side(), 0, VIEW_W, 40);
  label(ctx, 'BONUS STAGE', 10, 8, gold);
  label(ctx, title[bonus.kind], 10, 22);
  label(ctx, 'PTS ' + bonus.points, 309, 8, gold, 1, 'right');
  if (bonus.kind === 'car') {
    const time = Math.ceil(bonus.remaining / 60);
    center(ctx, String(time).padStart(2, '0'), 9, time <= 10 ? '#ff7781' : cream, 3);
    label(ctx, 'CAR', 227, 24, '#ffb29f');
    panel(ctx, 'gauge', 248, 21, 64, 12);
    meter(ctx, 250, 23, 60, bonus.hp / CAR_HP, '#ea626b');
  } else {
    const progress = bonus.distance / COURSE_LENGTH;
    center(ctx, Math.floor(progress * 100) + '/100', 8, mint, 2);
    panel(ctx, 'gauge', 114, 26, 92, 12);
    meter(ctx, 116, 29, 88, progress, mint);
    label(ctx, 'W' + bonus.wave, 216, 9, gold);
    for (const p of bonus.players) {
      const x = 253 + 20 * p.slot;
      for (let i = 0; i < SHIELDS; i++) {
        spr(ctx, p.shields > i ? 'pip_on' : 'pip_off', x + i * 6, 22, p.shields > i ? { tint: colors[p.slot] } : {});
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawBonus(ctx, bonus, fighter, paused = false) {
  const shakeY = paused ? 0 : bonus.quake.y;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  veil(ctx, 0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(side(), shakeY);
  if (bonus.kind === 'car') drawCar(ctx, bonus, fighter);
  else drawBike(ctx, bonus);
  drawEffects(ctx, bonus);
  ctx.restore();
  fillShakeGap(ctx, shakeY, VIEW_W, VIEW_H);
  ctx.translate(side(), 0);
  // A rider jumping behind the top bar stays visible through it.
  hud(ctx, bonus, bonus.kind === 'hoverbike' && bonus.players.some(p => p.shields && p.y - p.z < 110) ? .55 : 1);
  if (bonus.phase === 'intro' || bonus.phase === 'result') {
    const intro = bonus.phase === 'intro';
    panel(ctx, 'panel', 36, 66, 248, intro ? 76 : 104);
    center(ctx, intro ? 'BONUS STAGE' : 'RESULTS', 76, gold);
    center(ctx, intro ? title[bonus.kind] : bonus.outcome, 89, cream, 2);
    if (intro) {
      center(ctx, bonus.kind === 'car' ? 'TRASH THE CAR BEFORE TIME EXPIRES' : 'DODGE WALLS. JUMP HURDLES. HIT RAMPS.', 118, mint);
    } else {
      bonus.tally.forEach(([name, points], i) => {
        label(ctx, name, 57, 114 + i * 13);
        label(ctx, '+' + points, 263, 114 + i * 13, mint, 1, 'right');
      });
      center(ctx, 'TOTAL +' + bonus.points, 146, gold, 2);
    }
  }
  ctx.restore();
}

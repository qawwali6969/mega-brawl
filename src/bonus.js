import { VIEW_H, VIEW_W } from './levels.js';
import { pixelText } from './pixels.js';

const CAR_X = 160;
const CAR_Y = 147;
const LANES = [101, 137, 173];
const CAR_HP = 120;
const CAR_TIME = 30 * 60;
const COURSE_LENGTH = 3600;
const SHIELDS = 3;
const INTRO = 105;
const RESULTS = 165;
const title = { car: 'CAR SMASH', hoverbike: 'HOVERBIKE RUN' };
const cream = '#fff6d4';
const gold = '#ffd272';
const mint = '#99ffe7';
const colors = [gold, mint, '#ff9aad'];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const course = [
  ['low', 1], ['rival', 1], ['tall', 1, 1], ['ring', 0], ['low', 0],
  ['rival', 2], ['tall', 0, 1], ['ring', 2], ['low', 2], ['tall', 2, -1],
  ['rival', 0], ['low', 1, 1], ['ring', 1], ['rival', 1], ['tall', 0, 1],
  ['low', 2], ['tall', 2, -1], ['ring', 0], ['rival', 0], ['low', 0, 1],
  ['tall', 2, -1], ['rival', 1], ['ring', 2], ['low', 2], ['tall', 0, 1],
  ['rival', 2], ['low', 1, 1], ['ring', 0],
];

export function nextBonusAfterStage(stageIndex) {
  return stageIndex === 1 ? 'car' : stageIndex === 4 ? 'hoverbike' : null;
}

export function createBonus(kind, fighters) {
  const players = fighters.map(({ id, sprite, slot }, i) => ({
    id, sprite, slot: slot ?? i, x: kind === 'car' ? [103, 221, 141][i] : 69,
    y: kind === 'car' ? [147, 147, 171][i] : LANES[[1, 0, 2][i]],
    lane: [1, 0, 2][i], z: 0, vz: 0, facing: kind === 'car' && i === 1 ? -1 : 1,
    pose: 'idle', shields: SHIELDS, iframes: 0, swing: 0, cooldown: 0, boost: 0, boostCooldown: 0,
  }));
  return {
    kind, players, phase: 'intro', timer: INTRO, tick: 0, points: 0, tally: [],
    hp: CAR_HP, damage: 0, remaining: CAR_TIME, freeze: 0, shake: 0, particles: [],
    distance: 0, speed: 0, next: 0, obstacles: [],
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
    if (Math.abs(x - CAR_X) > 46 || Math.abs(y - CAR_Y) > 11 || p.z > 15 ||
        (Math.abs(p.x - CAR_X) <= 46 && Math.abs(p.y - CAR_Y) <= 11)) {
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
    const reach = Math.abs(CAR_X - p.x) <= (special ? 79 : 66) &&
      Math.abs(CAR_Y - p.y) <= (special ? 34 : 25);
    const facing = Math.sign(CAR_X - p.x) || p.facing;
    if (reach) p.facing = facing;
    p.pose = special ? 'special' : airborne ? 'dive' : 'cross';
    p.swing = 11;
    p.cooldown = special ? 24 : 13;
    if (special) p.boostCooldown = 90;
    if (!reach) continue;
    const damage = Math.min(bonus.hp, special ? 22 : airborne ? 13 : 8);
    bonus.hp -= damage;
    bonus.points += damage * 10;
    const before = bonus.damage;
    bonus.damage = !bonus.hp ? 4 : Math.min(3, Math.floor((CAR_HP - bonus.hp) / 30));
    if (bonus.damage !== before) spray(bonus, CAR_X, CAR_Y, 22, 'debris', bonus.damage === 4 ? 5 : 2 + bonus.damage, facing);
    const hitX = clamp(p.x + facing * 25, CAR_X - 36, CAR_X + 36);
    spray(bonus, hitX, CAR_Y, 16, 'spark', special ? 18 : 10, facing);
    popup(bonus, hitX, CAR_Y - 36, '+' + damage * 10);
    bonus.freeze = special ? 5 : 3;
    bonus.shake = special ? 10 : 6;
    cue(bonus.damage !== before ? 'glass' : 'crunch');
    if (!bonus.hp) {
      cue('clear');
      end(bonus, 'TOTAL WRECK!', [['TIME BONUS', Math.ceil(bonus.remaining / 60) * 100], ['PERFECT BONUS', 3000]]);
      return;
    }
  }
  if (bonus.damage >= 2 && bonus.tick % 6 === 0) {
    spray(bonus, CAR_X + 29, CAR_Y - 5, 21, 'smoke', bonus.damage);
    if (bonus.damage >= 3) spray(bonus, CAR_X + 29, CAR_Y - 5, 21, 'ember', 3);
  }
  if (!bonus.remaining) end(bonus, 'TIME UP', [['DAMAGE BONUS', (CAR_HP - bonus.hp) * 20]]);
}

function spawnWave(bonus) {
  const [kind, lane, pair] = course[bonus.next++];
  bonus.obstacles.push({ kind, lane, x: 511 });
  if (pair) bonus.obstacles.push({ kind, lane: lane + pair, x: 511 });
}

function updateBike(bonus, inputs, cue) {
  bonus.speed = 3.25 + 1.55 * Math.min(1, bonus.distance / COURSE_LENGTH);
  bonus.distance = Math.min(COURSE_LENGTH, bonus.distance + bonus.speed);
  if (bonus.next < course.length && bonus.distance >= bonus.next * 117) spawnWave(bonus);
  for (const p of bonus.players) {
    if (!p.shields) continue;
    const input = inputs(p);
    const shift = Number(!!input?.tap('down')) - Number(!!input?.tap('up'));
    if (shift) p.lane = clamp(p.lane + shift, 0, LANES.length - 1);
    p.y += clamp(LANES[p.lane] - p.y, -3.8, 3.8);
    const dx = Number(!!input?.held('right')) - Number(!!input?.held('left'));
    if (p.iframes) p.iframes--;
    if (p.cooldown) p.cooldown--;
    if (p.boostCooldown) p.boostCooldown--;
    if (p.boost) p.boost--;
    if (p.swing) p.swing--;
    if (!p.z && input?.tap('jump')) { p.vz = 5.4; cue('jump'); }
    motion(p);
    if (!p.boostCooldown && (input?.tap('dodge') || input?.tap('special'))) {
      p.boost = 16;
      p.boostCooldown = 85;
      cue('boost');
    }
    p.x = clamp(p.x + dx * 2.05 + (p.boost ? 2.2 : p.x > 69 && !dx ? -.35 : 0), 42, 135);
    if (!p.cooldown && input?.tap('attack')) {
      p.swing = 12;
      p.cooldown = 22;
      cue('punch');
    }
  }
  for (const obstacle of bonus.obstacles) {
    obstacle.x -= obstacle.kind === 'rival' ? bonus.speed * .87 : bonus.speed;
    const y = LANES[obstacle.lane];
    for (const p of bonus.players) {
      if (!p.shields || Math.abs(p.y - y) > 12) continue;
      const dx = obstacle.x - p.x;
      const rival = obstacle.kind === 'rival';
      if (rival && (p.swing || p.boost) && dx >= -16 && dx <= 38 && p.z < 23) {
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
        cue('food');
        break;
      }
      if (p.iframes || p.boost || (obstacle.kind === 'low' && p.z >= 13)) continue;
      p.shields--;
      p.iframes = 54;
      bonus.shake = 9;
      spray(bonus, p.x, p.y, p.z + 5, 'spark', 13, -1);
      cue('armor');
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

const sheets = new Map();
export const bonusArtReady = typeof Image === 'undefined' ? Promise.resolve() :
  Promise.all(Object.keys(title).map(async kind => {
    const image = new Image();
    image.src = new URL('../assets/sprites/bonus_' + kind + '.png', import.meta.url).href;
    try {
      await image.decode();
      sheets.set(kind, image);
    } catch (error) {
      console.warn('Bonus sprites unavailable:', kind, error);
    }
  }));

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function sprite(ctx, kind, sx, sy, w, h, x, y, fallback) {
  const image = sheets.get(kind);
  if (image) ctx.drawImage(image, sx, sy, w, h, Math.round(x), Math.round(y), w, h);
  else rect(ctx, x + 3, y + h / 2, w - 6, h / 2 - 2, fallback);
}

function label(ctx, value, x, y, color = cream, scale = 1, align = 'left') {
  pixelText(ctx, value, x, y, { color, scale, align });
}

function center(ctx, value, y, color, scale) {
  label(ctx, value, 160, y, color, scale, 'center');
}

function shadow(ctx, x, y, w) {
  rect(ctx, x - w / 2, y - 2, w, 5, '#181329');
  rect(ctx, x - w / 2 + 4, y - 3, w - 8, 7, '#181329');
}

function garage(ctx, tick) {
  rect(ctx, 0, 0, VIEW_W, VIEW_H, '#17172e');
  rect(ctx, 0, 39, 320, 61, '#252340');
  for (let x = 3; x < 320; x += 29) {
    rect(ctx, x, 45, 25, 42, '#171a32');
    for (let y = 48; y < 88; y += 5) rect(ctx, x + 2, y, 21, 1, '#383752');
  }
  rect(ctx, 37, 45, 246, 53, '#16182f');
  rect(ctx, 43, 48, 234, 47, '#343049');
  for (let y = 55; y < 94; y += 5) {
    rect(ctx, 45, y, 230, 1, '#4b3e59');
    rect(ctx, 45, y + 1, 230, 1, '#28263e');
  }
  rect(ctx, 107, 54, 106, 32, '#190f28');
  rect(ctx, 110, 56, 100, 28, '#412449');
  center(ctx, 'MIDNIGHT', 59, '#ff9377', 2);
  center(ctx, 'MOTOR WORKS', 76, tick % 87 > 82 ? '#b96984' : '#ffa9b0');
  for (const x of [24, 286]) {
    rect(ctx, x, 47, 10, 48, '#44435d');
    rect(ctx, x, 49, 2, 44, '#6d6076');
    rect(ctx, x - 3, 50, 16, 4, '#ebcfb5');
    rect(ctx, x - 1, 54, 12, 2, '#ec977d');
  }
  rect(ctx, 0, 94, 320, 7, '#97636a');
  rect(ctx, 0, 101, 320, 113, '#403852');
  for (const [y, shade] of [[117, '#4b4158'], [141, '#504359'], [175, '#59485d']]) {
    rect(ctx, 0, y, 320, 2, shade);
    rect(ctx, 0, y + 2, 320, 1, '#312942');
  }
  ctx.strokeStyle = '#332d47';
  ctx.beginPath();
  for (const x of [-81, 26, 120, 200, 294, 401]) {
    ctx.moveTo(160 + (x - 160) * .54, 101);
    ctx.lineTo(x, 214);
  }
  ctx.stroke();
  rect(ctx, 87, 131, 146, 35, '#4d4054');
  for (let i = 0; i < 14; i++) {
    rect(ctx, 85 + i * 11, 129, 7, 2, '#ad7863');
    rect(ctx, 85 + i * 11, 166, 7, 2, '#ad7863');
  }
  for (let i = 0; i < 23; i++) {
    const x = i * 47 % 307;
    const y = 109 + i * 19 % 94;
    rect(ctx, x, y, 2 + i % 6, 1, '#6b5667');
  }
}

function highway(ctx, bonus) {
  rect(ctx, 0, 0, VIEW_W, VIEW_H, '#18132f');
  rect(ctx, 0, 39, 320, 43, '#2b2048');
  for (let y = 46; y < 79; y += 5) rect(ctx, 0, y, 320, 2, y < 64 ? '#392353' : '#58305d');
  for (let i = 0; i < 16; i++) {
    const x = ((i * 29 - bonus.distance * .25 + 4640) % 464) - 38;
    const h = 8 + i * 13 % 30;
    rect(ctx, x, 79 - h, 12 + i % 4 * 5, h, '#151630');
    rect(ctx, x + 2, 80 - h, 8, 1, '#775283');
    for (let y = 85 - h; y < 76; y += 5) {
      rect(ctx, x + 3, y, 3, 1, i % 3 ? '#b05b96' : '#70abb8');
    }
  }
  rect(ctx, 0, 81, 320, 117, '#21203e');
  for (const y of [83, 119, 155, 191]) {
    rect(ctx, 0, y - 3, 320, 8, '#2c3154');
    rect(ctx, 0, y, 320, 1, y === 83 || y === 191 ? '#73d5d7' : '#4b6486');
    for (let i = 0; i < 8; i++) {
      const x = (i * 48 - bonus.distance * 1.45 + 5760) % 384 - 45;
      rect(ctx, x, y + 2, 34, 1, '#388395');
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = (i * 67 - bonus.distance * (1.2 + i % 5 * .21) + 8800) % 440 - 100;
    const y = 88 + i * 17 % 110;
    rect(ctx, x, y, 9 + i % 6 * 8, 1, i % 3 ? '#33395c' : '#43577b');
  }
  rect(ctx, 0, 198, 320, 6, '#50335f');
  rect(ctx, 0, 198, 320, 1, '#d467aa');
}

function drawCar(ctx, bonus, fighter) {
  garage(ctx, bonus.tick);
  shadow(ctx, CAR_X, CAR_Y - 1, 94);
  const actors = [{ car: true, y: CAR_Y }, ...bonus.players].sort((a, b) => a.y - b.y);
  for (const p of actors) {
    if (p.car) sprite(ctx, 'car', bonus.damage * 96, 0, 96, 48, CAR_X - 48, CAR_Y - 45, '#d43b52');
    else {
      shadow(ctx, p.x, p.y, 23);
      if (fighter) fighter(ctx, p, p.x, p.y, bonus.tick);
      else rect(ctx, p.x - 5, p.y - p.z - 20, 10, 20, colors[p.slot]);
    }
  }
}

function drawBike(ctx, bonus) {
  highway(ctx, bonus);
  const actors = [...bonus.obstacles.map(o => ({ ...o, y: LANES[o.lane] })),
    ...bonus.players.filter(p => p.shields)].sort((a, b) => a.y - b.y);
  const warnings = new Set();
  for (const p of actors) {
    if (p.kind) {
      if (p.x > 325) {
        if (p.kind === 'ring' || warnings.has(p.lane)) continue;
        warnings.add(p.lane);
        if (bonus.tick % 14 < 10) {
          rect(ctx, 290, p.y - 20, 30, 22, '#762753');
          sprite(ctx, 'hoverbike', 72, 28, 36, 28, 300, p.y - 23, gold);
          label(ctx, '!', 293, p.y - 14, gold);
        }
      } else if (p.kind === 'rival') {
        shadow(ctx, p.x, p.y + 2, 37);
        sprite(ctx, 'hoverbike', 168, 0, 56, 28, p.x - 34, p.y - 30, '#f84c87');
      } else {
        const frame = p.kind === 'low' ? 0 : p.kind === 'tall' ? 1 : 3;
        sprite(ctx, 'hoverbike', frame * 36, 28, 36, 28, p.x - 18, p.y - 26, gold);
      }
      continue;
    }
    shadow(ctx, p.x, p.y + 2, 35);
    const altitude = Math.round(p.z) + (bonus.tick % 12 < 6 ? 1 : 0);
    if (p.iframes > 40 && bonus.tick % 6 < 3) ctx.filter = 'brightness(2.4)';
    else if (p.iframes && bonus.tick % 8 < 4) ctx.globalAlpha = .45;
    const frame = p.boost ? 2 : Math.floor(bonus.tick / 4) % 3;
    sprite(ctx, 'hoverbike', frame * 56, 0, 56, 28, p.x - 34, p.y - 31 - altitude, mint);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    rect(ctx, p.x - 6, p.y - 32 - altitude, 8, 1, colors[p.slot]);
    if (p.boost) {
      for (let i = 0; i < 4; i++) rect(ctx, p.x - 57 + i * 5, p.y - 12 - altitude + i * 2, 10, 1, mint);
    }
    if (p.swing) {
      rect(ctx, p.x + 15, p.y - 20 - altitude, 18 - p.swing, 2, gold);
      rect(ctx, p.x + 21, p.y - 18 - altitude, 17 - p.swing, 1, cream);
    }
  }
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
      sprite(ctx, 'car', p.part * 16, 48, 16, 16, -8, -8, '#d43b52');
      ctx.restore();
    } else if (p.kind === 'smoke') {
      const size = 2 + Math.floor(p.age / 8);
      const color = p.age < 7 && bonus.damage >= 3 ? '#ff9f63' : p.age < 26 ? '#8b6880' : '#5e506c';
      rect(ctx, p.x, y, size, size, color);
    } else if (p.kind === 'ember') {
      rect(ctx, p.x, y, 2, p.age < 8 ? 4 : 2, p.age < 6 ? gold : '#f27152');
    } else {
      rect(ctx, p.x, y, p.age < 9 ? 3 : 2, 1, p.age < 6 ? cream : p.part % 2 ? gold : '#ff7b65');
    }
  }
}

function hud(ctx, bonus) {
  rect(ctx, 0, 0, 320, 39, '#151226');
  rect(ctx, 0, 37, 320, 2, '#765879');
  label(ctx, 'BONUS STAGE', 10, 6, gold);
  label(ctx, title[bonus.kind], 10, 17);
  label(ctx, 'PTS ' + bonus.points, 309, 6, gold, 1, 'right');
  rect(ctx, 0, 204, 320, 20, '#151226');
  if (bonus.kind === 'car') {
    const time = Math.ceil(bonus.remaining / 60);
    center(ctx, String(time).padStart(2, '0'), 8, time <= 10 ? '#ff7781' : cream, 3);
    label(ctx, 'CAR', 231, 22, '#ffb29f');
    rect(ctx, 251, 22, 59, 7, '#482e4e');
    rect(ctx, 252, 23, 57 * bonus.hp / CAR_HP, 5, '#ea626b');
    center(ctx, 'ATTACK / JUMP ATTACK / SPECIAL', 211, '#d4b3c9');
  } else {
    const progress = bonus.distance / COURSE_LENGTH;
    const cameraLabel = Math.floor(progress * 100) + '/100';
    center(ctx, cameraLabel, 8, mint, 2);
    rect(ctx, 119, 27, 82, 5, '#393b5f');
    rect(ctx, 120, 28, 80 * progress, 3, mint);
    for (const p of bonus.players) {
      const x = 253 + 20 * p.slot;
      for (let i = 0; i < SHIELDS; i++) {
        rect(ctx, x + i * 6, 22, 4, 7, p.shields > i ? colors[p.slot] : '#3c304e');
      }
    }
    center(ctx, 'CHANGE LANES / JUMP / ATTACK / BOOST', 211, '#c0b8de');
  }
}

export function drawBonus(ctx, bonus, fighter) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(ctx, 0, 0, VIEW_W, VIEW_H, '#181329');
  ctx.save();
  if (bonus.shake) ctx.translate(bonus.tick % 2 ? -2 : 2, bonus.tick % 3 - 1);
  if (bonus.kind === 'car') drawCar(ctx, bonus, fighter);
  else drawBike(ctx, bonus);
  drawEffects(ctx, bonus);
  ctx.restore();
  hud(ctx, bonus);
  if (bonus.phase === 'intro' || bonus.phase === 'result') {
    const intro = bonus.phase === 'intro';
    rect(ctx, 36, 66, 248, intro ? 76 : 103, '#100d22');
    rect(ctx, 36, 66, 248, 2, bonus.kind === 'car' ? gold : mint);
    rect(ctx, 36, intro ? 140 : 167, 248, 2, '#64466e');
    center(ctx, intro ? 'BONUS STAGE' : 'RESULTS', 76, gold);
    center(ctx, intro ? title[bonus.kind] : bonus.outcome, 89, cream, 2);
    if (intro) {
      center(ctx, bonus.kind === 'car' ? 'TRASH THE CAR BEFORE TIME EXPIRES' : 'DODGE BARRIERS. TAKE OUT RIVALS.', 118, mint);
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

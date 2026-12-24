import { actorXBounds, clamp, party, primeBarrel, releaseGrab } from './entities.js';
import { BOTTOM, TOP, VIEW_W } from './levels.js';
import { pixelText } from './pixels.js';

const TRAIN_SPEED = 14;
const CAR_WIDTH = 52;
const TRAIN_LENGTH = CAR_WIDTH * 3;
const BLAST_RADIUS = 48;
export const PIT_FALL_TICKS = 16;

export function makeStageHazards(stage) {
  return (stage.hazards ?? []).map(hazard => {
    switch (hazard.type) {
      case 'train': return { startDelay: 110, cooldown: 235, warnTicks: 75, ...hazard, state: 'idle', trainX: hazard.x };
      case 'electric': return { period: 188, warnTicks: 33, activeTicks: 62, phase: 0, ...hazard, state: 'off' };
      case 'explosiveBarrel': return { ...hazard, z: 0, state: 'intact' };
      default: return { ...hazard };
    }
  });
}

const inRect = (rect, x, y) => x >= rect.x && x < rect.x + rect.w && y >= rect.y
  && (y < rect.y + rect.h || (y === BOTTOM && y === rect.y + rect.h));
const visible = (world, x, end) => end >= world.camera && x <= world.camera + VIEW_W;
const trainHits = new WeakMap();

function hurt(world, actor, damage, vx, vy, lift) {
  if (!actor?.hp || actor.out || actor.invuln || actor.dodge || actor.mode === 'spawn') return false;
  actor.hp = Math.max(0, actor.hp - damage);
  Object.assign(actor, { vx, vy, hitFlash: 6, attack: null, queued: 0, telegraph: false });
  if (lift || !actor.hp) {
    Object.assign(actor, { vz: lift || 2.2, bounce: true, down: actor.hp ? 23 : 45, pose: 'down' });
  } else {
    actor.stun = 12;
    if (!actor.down) actor.pose = 'hurt';
  }
  if (actor.hero) {
    releaseGrab(actor);
    actor.chain = actor.chainTimer = actor.landing = actor.jumpBuffer = 0;
    actor.invuln = actor.hp ? 66 : 0;
    world.resetCombo();
  } else {
    Object.assign(actor, { mode: 'approach', cooldown: 25, wallBounced: false });
    if (!actor.hp) world.defeat(actor, Math.sign(vx) || 1);
  }
  return true;
}

function updateTrain(world, hazard, actors) {
  const { x, end, y, laneHalf, startDelay, warnTicks, cooldown } = hazard;
  if (world.tick < startDelay) return;
  const passTicks = Math.ceil((end - x + TRAIN_LENGTH) / TRAIN_SPEED);
  const clock = (world.tick - startDelay) % (warnTicks + passTicks + cooldown);
  const passTick = clock - warnTicks;
  hazard.state = clock < warnTicks ? 'warn' : passTick < passTicks ? 'active' : 'idle';
  if (!clock) {
    trainHits.set(hazard, new WeakSet());
    if (visible(world, x, end)) world.sound('alarm');
  }
  if (hazard.state !== 'active') return;
  const prev = x + passTick * TRAIN_SPEED;
  hazard.trainX = prev + TRAIN_SPEED;
  const hit = trainHits.get(hazard) ?? new WeakSet();
  trainHits.set(hazard, hit);
  for (const actor of actors) {
    if (actor.z >= 24 || Math.abs(actor.y - y) > laneHalf || actor.x < Math.max(x, prev - TRAIN_LENGTH)
        || actor.x > Math.min(end, hazard.trainX) || hit.has(actor)) continue;
    if (hurt(world, actor, 48, 8, 0, 4.6)) {
      hit.add(actor);
      world.impact(actor.x, actor.y, actor.z + 14, 'spark', 7, 'heavy', 1, 4);
    }
  }
}

function pushFrom(actor, origin, xSpeed, ySpeed, z = 0) {
  const dx = actor.x - origin.x, dy = actor.y - origin.y;
  const distance = Math.hypot(dx, dy, z);
  return [distance ? dx / distance * xSpeed : (actor.facing || 1) * xSpeed, distance ? dy / distance * ySpeed : 0];
}

function updateElectric(world, hazard, actors) {
  const { period, warnTicks, activeTicks, phase, x, y, w, h } = hazard;
  const activeAge = (world.tick + phase) % period - (period - activeTicks);
  hazard.state = activeAge >= 0 ? 'active' : activeAge >= -warnTicks ? 'warn' : 'off';
  if (hazard.state !== 'active' || activeAge % 24) return;
  for (const actor of actors) {
    if (actor.z > 2 || actor.vz > 0 || !inRect(hazard, actor.x, actor.y)) continue;
    const [vx, vy] = pushFrom(actor, { x: x + w / 2, y: y + h / 2 }, 2, 1.5);
    if (hurt(world, actor, 14, vx, vy, 0)) {
      world.impact(actor.x, actor.y, 11, 'block', 3, 'clang', Math.sign(vx));
      effect(world, 'tileZap', actor.x, actor.y, 16);
    }
  }
}

function effect(world, sprite, x, y, ttl, label) {
  world.particles.push({ sprite, x, y, z: 0, ttl, life: ttl, label });
}

function explode(world, barrel, actors) {
  barrel.state = 'spent';
  const { x, y } = barrel;
  effect(world, 'barrelBlast', x, y, 25);
  world.impact(x, y, 10, 'dust', 6, 'heavy', 0, 5);
  world.callout('BOOM!', x, y, 48);
  for (const actor of actors) {
    if (Math.hypot(actor.x - x, actor.y - y, actor.z) > BLAST_RADIUS) continue;
    const [vx, vy] = pushFrom(actor, barrel, 5.8, 3.2);
    hurt(world, actor, 40, vx, vy, 3.6);
  }
  for (const other of world.hazards) {
    if (other.type === 'explosiveBarrel' && Math.hypot(other.x - x, other.y - y) <= BLAST_RADIUS) primeBarrel(world, other, 5);
  }
}

function safeLedge(world, actor, pits, steer) {
  const [left, right] = actorXBounds(world, actor);
  const xs = [clamp(actor.x, left, right), left, right];
  const ys = [clamp(actor.y, TOP, BOTTOM), TOP, BOTTOM];
  for (const pit of pits) {
    xs.push(clamp(pit.x - 5, left, right), clamp(pit.x + pit.w + 5, left, right));
    ys.push(clamp(pit.y - 5, TOP, BOTTOM), clamp(pit.y + pit.h + 5, TOP, BOTTOM));
  }
  let best = Infinity, ledge;
  for (const x of xs) for (const y of ys) {
    const distance = Math.hypot((x - actor.x) * (steer ? 6 : 1), y - actor.y);
    if (distance >= best || pits.some(pit => inRect(pit, x, y))) continue;
    best = distance;
    ledge = { x, y };
  }
  return ledge;
}

function updatePits(world, pits, actors) {
  for (const actor of actors) {
    if (actor.pitFall) {
      actor.pitFall--;
      continue;
    }
    if (!actor.hp || actor.out || actor.mode === 'spawn' || actor.held || actor.z > 2 || actor.vz > 0) continue;
    const pit = pits.find(pit => inRect(pit, actor.x, actor.y));
    if (!pit) continue;
    const knocked = actor.down || actor.stun || actor.vx || actor.vy || actor.vz < 0 || actor.mode === 'leap';
    const ledge = safeLedge(world, actor, pits, !actor.hero && !knocked);
    if (!ledge) continue;
    if (!actor.hero && !knocked) {
      Object.assign(actor, ledge);
      continue;
    }
    const { x, y } = actor;
    effect(world, 'pitSplash', x, y, 23, pit.style);
    world.particle('label', x, y, 26, pit.style === 'water' ? 'SPLASH!' : pit.style === 'lava' ? 'SIZZLE!' : 'WHOOSH!');
    if (!actor.hero && !actor.boss) {
      Object.assign(actor, { hp: 0, down: 0, pitFall: PIT_FALL_TICKS, pose: 'down', z: 0 });
      world.defeat(actor, Math.sign(actor.vx) || actor.facing, ledge);
      continue;
    }
    Object.assign(actor, ledge, { vx: 0, vy: 0, vz: 0, z: 0, down: 0, bounce: false,
      attack: null, queued: 0, telegraph: false, hitFlash: 6 });
    actor.hp = Math.max(0, actor.hp - (actor.boss ? 52 : 24));
    if (actor.hero) {
      releaseGrab(actor);
      Object.assign(actor, { invuln: 90, dodge: 0, stun: 13, landing: 0, jumpBuffer: 0, airUsed: false,
        chain: 0, chainTimer: 0, pose: 'hurt' });
      world.resetCombo();
      if (!actor.hp) {
        actor.pose = 'down';
        actor.stun = 0;
        if (!(world.heroes?.length > 1)) world.loseLife(actor);
      }
    } else if (!actor.hp) {
      Object.assign(actor, { down: 45, pose: 'down', mode: 'approach' });
      world.defeat(actor, actor.facing);
    } else {
      Object.assign(actor, { stun: 17, vz: 3.6, pose: 'air', mode: 'approach', cooldown: 25, invuln: 0 });
    }
  }
}

export function updateHazards(world) {
  if (!world.hazards?.length) return;
  const actors = [...party(world), ...world.enemies];
  for (const hazard of world.hazards) {
    if (hazard.type === 'train') updateTrain(world, hazard, actors);
    if (hazard.type === 'electric') updateElectric(world, hazard, actors);
    if (hazard.type === 'explosiveBarrel' && hazard.state === 'fuse' && world.tick >= hazard.detonateAt) explode(world, hazard, actors);
  }
  updatePits(world, world.hazards.filter(hazard => hazard.type === 'pit'), actors);
}

const ink = '#141027';
const cream = '#fff3ce';
const fill = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

function arc(ctx, x, y, segments, tick, dark, light) {
  let dy = 0;
  for (let i = 0; i < segments; i++) {
    const next = (i * 11 + tick * 7 + i * tick) % 9 - 4;
    const high = y + Math.min(dy, next);
    fill(ctx, x + i * 4, high, 2, Math.abs(next - dy) + 2, dark);
    fill(ctx, x + i * 4, y + next, 5, 3, dark);
    fill(ctx, x + i * 4 + 1, high + 1, 1, Math.abs(next - dy) + 1, light);
    fill(ctx, x + i * 4 + 1, y + next + 1, 4, 1, light);
    dy = next;
  }
}

function rails(ctx, hazard, camera, tick) {
  const { x, y, end, laneHalf, state } = hazard;
  const left = Math.max(x, Math.floor(camera));
  const right = Math.min(end, Math.ceil(camera + VIEW_W));
  const near = y - laneHalf, far = y + laneHalf;
  fill(ctx, left - camera, near - 3, right - left, far - near + 7, '#211c2f');
  for (let tie = Math.ceil(left / 12) * 12; tie < right; tie += 12) {
    fill(ctx, tie - camera, near - 3, 5, far - near + 7, '#573644');
    fill(ctx, tie - camera + 1, near - 3, 4, 2, '#986250');
  }
  for (const rail of [near, far]) {
    fill(ctx, left - camera, rail, right - left, 3, '#675a75');
    fill(ctx, left - camera, rail, right - left, 1, '#d0b8ae');
    if (state !== 'warn') continue;
    const phase = Math.floor(tick / 6);
    for (let mark = Math.ceil(left / 32) * 32; mark < right; mark += 32) {
      const lit = (mark / 32 + phase) % 2;
      fill(ctx, mark - camera - 1, rail - 1, 6, 5, ink);
      fill(ctx, mark - camera, rail, 4, 3, lit ? '#ff563f' : '#ffac52');
      fill(ctx, mark - camera + 1, rail, 2, 1, lit ? '#ffb683' : cream);
      if (lit) arc(ctx, mark - camera + 8, rail + 1, 2, phase, '#d35132', '#ffe192');
    }
  }
}

function tile(ctx, hazard, x, tick) {
  const { y, w, h, state } = hazard;
  const on = state === 'active', warn = state === 'warn', lit = Math.floor(tick / 5) % 2;
  const trim = on ? '#66fcff' : warn ? (lit ? '#f5c160' : '#98706a') : '#647382';
  fill(ctx, x, y, w, h, ink);
  fill(ctx, x + 1, y + 1, w - 2, h - 2, trim);
  fill(ctx, x + 3, y + 3, w - 6, h - 6, on ? '#217899' : warn ? '#483953' : '#293550');
  for (let gx = 5; gx < w - 5; gx += 7) {
    fill(ctx, x + gx, y + 4, 3, h - 8, on ? '#5accde' : '#506077');
    fill(ctx, x + gx, y + 4, 1, h - 8, on ? '#a9ffff' : '#788896');
  }
  for (const gx of [2, w - 4]) for (const gy of [2, h - 4]) fill(ctx, x + gx, y + gy, 2, 2, cream);
  if (on) {
    arc(ctx, x + 3, y + 5, Math.floor((w - 6) / 4), Math.floor(tick / 3), '#57efff', '#fbffff');
    arc(ctx, x + 3, y + h - 5, Math.floor((w - 6) / 4), Math.floor(tick / 3) + 7, '#56c7ff', '#d1ffff');
  } else if (warn) {
    const sx = (Math.floor(tick / 3) * 7) % (w - 10);
    arc(ctx, x + sx, y + (lit ? 1 : h - 2), 2, Math.floor(tick / 3), '#eaa04e', cream);
  }
}

const pitColors = {
  water: ['#142d52', '#225482', '#3f91ae', '#94ddd6'],
  lava: ['#561e36', '#a33937', '#e96b38', '#ffc55d'],
  void: ['#100d25', '#252042', '#514375', '#8277a5'],
};

function pitFloor(ctx, hazard, x, tick) {
  const { y, w, h, style } = hazard;
  const [deep, mid, pale, bright] = pitColors[style];
  fill(ctx, x, y, w, h, '#3e3448');
  fill(ctx, x + 1, y + 1, w - 2, h - 2, ink);
  fill(ctx, x + 3, y + 4, w - 6, h - 6, deep);
  fill(ctx, x + 4, y + h - 5, w - 8, 3, mid);
  for (let i = 0; i < Math.floor((w - 6) / 13); i++) {
    const wave = (Math.floor(tick / 5) + i * 11) % 8;
    fill(ctx, x + 4 + i * 13 + wave, y + h - 6 + wave % 3, 5, 1, pale);
    if (wave < 3) fill(ctx, x + 6 + i * 13, y + h - 6 + wave % 3, 2, 1, bright);
  }
  for (let stripe = 3; stripe < w - 6; stripe += 7) {
    fill(ctx, x + stripe, y + 1, 4, 1, '#ffd078');
    fill(ctx, x + stripe + 1, y + 2, 4, 1, '#b67847');
  }
  fill(ctx, x + 1, y + h - 1, w - 2, 1, '#a58a80');
}

export function drawHazardFloors(ctx, world) {
  for (const hazard of world.hazards ?? []) {
    const { type, x, end, w } = hazard;
    if (!visible(world, x, end ?? x + (w ?? 0))) continue;
    if (type === 'train') rails(ctx, hazard, world.camera, world.tick);
    if (type === 'electric') tile(ctx, hazard, Math.round(x - world.camera), world.tick);
    if (type === 'pit') pitFloor(ctx, hazard, Math.round(x - world.camera), world.tick);
  }
}

function drawBarrel(ctx, hazard, x, tick) {
  const y = hazard.y - 22;
  const flash = hazard.state === 'fuse' && tick % 4 < 2;
  fill(ctx, x - 11, y + 3, 22, 19, ink);
  fill(ctx, x - 9, y + 1, 18, 23, ink);
  fill(ctx, x - 9, y + 4, 18, 16, flash ? '#fbba68' : '#7d223b');
  fill(ctx, x - 7, y + 4, 12, 16, flash ? '#ffe899' : '#cd4047');
  fill(ctx, x - 6, y + 5, 3, 14, flash ? cream : '#ff8070');
  fill(ctx, x - 8, y + 2, 16, 2, '#e7644a');
  fill(ctx, x - 9, y + 19, 18, 3, '#a42f43');
  fill(ctx, x - 9, y + 9, 18, 7, ink);
  for (const stripe of [-8, -2, 4]) {
    for (let row = 0; row < 5; row++) fill(ctx, x + stripe + (row >> 1), y + 10 + row, 3, 1, flash ? cream : '#ffc65b');
  }
  if (hazard.state === 'fuse') arc(ctx, x - 2, y - 2, 2, tick, '#ff7145', cream);
}

function wheel(ctx, x, y, tick) {
  fill(ctx, x - 4, y - 4, 8, 7, ink);
  fill(ctx, x - 3, y - 3, 6, 5, '#625269');
  fill(ctx, x - 2 + tick % 4, y - 2, 2, 2, '#d6bda8');
}

function locomotive(ctx, x, y, tick) {
  fill(ctx, x + 1, y - 15, 48, 15, ink);
  fill(ctx, x + 3, y - 13, 44, 10, '#a33a48');
  fill(ctx, x + 3, y - 13, 44, 2, '#ed765d');
  fill(ctx, x + 4, y - 25, 17, 17, ink);
  fill(ctx, x + 6, y - 23, 13, 13, '#be4850');
  fill(ctx, x + 3, y - 26, 19, 2, '#db987e');
  fill(ctx, x + 8, y - 21, 9, 6, '#6ab7c6');
  fill(ctx, x + 9, y - 20, 7, 1, '#d8f4da');
  fill(ctx, x + 36, y - 21, 5, 8, ink);
  fill(ctx, x + 35, y - 21, 7, 2, '#91697d');
  fill(ctx, x + 45, y - 10, 5, 5, '#ff9c56');
  fill(ctx, x + 47, y - 10, 3, 3, cream);
  fill(ctx, x + 49, y - 9, 5, 1, '#ffe197');
  fill(ctx, x + 46, y - 3, 7, 3, '#e1ab70');
  for (const dx of [8, 24, 40]) wheel(ctx, x + dx, y, tick);
  for (let i = 0; i < 5; i++) {
    const age = (tick + i * 4) % 20;
    fill(ctx, x + 38 - age * 2, y - 22 - age / 3, 2 + Math.floor(age / 5), 2, age < 7 ? '#cba8a7' : '#665777');
  }
}

function car(ctx, x, y, index, tick) {
  fill(ctx, x, y - 19, 49, 18, ink);
  fill(ctx, x + 2, y - 17, 45, 14, index === 1 ? '#686079' : '#4d5e75');
  fill(ctx, x + 2, y - 17, 45, 2, '#b1a0a3');
  fill(ctx, x + 2, y - 6, 45, 2, '#eea85f');
  for (const dx of [5, 19, 33]) {
    fill(ctx, x + dx, y - 14, 11, 7, '#20283e');
    fill(ctx, x + dx + 1, y - 13, 9, 1, '#8ad3d1');
  }
  fill(ctx, x + 47, y - 3, 6, 2, ink);
  if (index === 2) fill(ctx, x + 1, y - 5, 3, 2, '#ff6c5e');
  for (const dx of [8, 40]) wheel(ctx, x + dx, y, tick);
}

export function drawHazardObject(ctx, hazard, world) {
  const { camera, tick } = world;
  if (hazard.type === 'explosiveBarrel') {
    if (hazard.state !== 'spent' && visible(world, hazard.x - 12, hazard.x + 12)) {
      drawBarrel(ctx, hazard, Math.round(hazard.x - camera), tick);
    }
  } else if (hazard.type === 'train' && hazard.state === 'active') {
    const { x, end, trainX, laneHalf, y } = hazard;
    if (!visible(world, Math.max(x, trainX - TRAIN_LENGTH), Math.min(end, trainX))) return;
    const nose = Math.round(trainX - camera), base = y + laneHalf - 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(x - camera), 0, end - x, base + 4);
    ctx.clip();
    car(ctx, nose - TRAIN_LENGTH, base, 2, tick);
    car(ctx, nose - CAR_WIDTH * 2, base, 1, tick);
    locomotive(ctx, nose - CAR_WIDTH, base, tick);
    ctx.restore();
  }
}

export function drawHazardWarnings(ctx, world) {
  for (const hazard of world.hazards ?? []) {
    if (hazard.type !== 'train' || hazard.state !== 'warn' || !visible(world, hazard.x, hazard.end)) continue;
    const red = world.tick % 12 < 6;
    const x = 12, y = hazard.y - 16;
    fill(ctx, x, y, 64, 14, ink);
    fill(ctx, x, y, 64, 1, red ? '#ff6b55' : '#ffbc61');
    fill(ctx, x, y + 13, 64, 1, red ? '#ff6b55' : '#ffbc61');
    pixelText(ctx, '! TRAIN !', x + 32, y + 3, { align: 'center', color: red ? '#ff8c69' : cream });
  }
}

export const isHazardEffect = sprite => ['barrelBlast', 'tileZap', 'pitSplash'].includes(sprite);

export function drawHazardEffect(ctx, particle, x, y) {
  const age = particle.life - particle.ttl;
  if (particle.sprite === 'tileZap') {
    const tick = Math.floor(age / 2);
    arc(ctx, x - 11, y - 12 - age, 5, tick, '#43d4fa', '#f0ffff');
    arc(ctx, x - 7, y - 5 - age / 2, 4, tick + 1, '#6598ff', '#c4fbff');
  } else if (particle.sprite === 'pitSplash') {
    const [, mid, pale, bright] = pitColors[particle.label];
    const step = Math.floor(age / 2);
    for (let i = -3; i <= 3; i++) {
      const bx = x + i * step * .6, by = y - step * (18 - step) / (8 + Math.abs(i)) + Math.abs(i);
      fill(ctx, bx, by, 3, 3, mid);
      fill(ctx, bx, by, 2, 2, i % 2 ? pale : bright);
    }
  } else {
    const rx = Math.min(BLAST_RADIUS, 4 + age * 3), ry = Math.max(2, Math.floor(rx / 3));
    const palette = age < 11 ? ['#bd403b', '#fb8249', '#ffbe63', cream] : ['#37233d', '#704155', '#9d5459', '#e88764'];
    if (age < 20) for (let i = 0; i < 40; i++) {
      const angle = i / 40 * Math.PI * 2;
      const dx = Math.cos(angle) * rx, dy = Math.sin(angle) * ry;
      fill(ctx, x + dx - 2, y + dy, 5, 2, i % 2 ? palette[1] : palette[2]);
    }
    const size = Math.max(2, 9 - Math.floor(Math.abs(7 - age) / 2));
    for (const [dx, dy, mult] of [[0, -2, 2], [-2, -1, 1], [2, -2, 1], [0, -4, 1], [-1, -3, 1], [1, -3, 1]]) {
      const px = x + dx * (size + age / 2), py = y + dy * size - age / 2;
      const s = size * mult;
      fill(ctx, px - s, py - s + 2, s * 2, s * 2 - 4, palette[0]);
      fill(ctx, px - s + 2, py - s, s * 2 - 4, s * 2, palette[0]);
      fill(ctx, px - s + 2, py - s + 2, s * 2 - 4, s * 2 - 4, palette[1]);
      fill(ctx, px - s / 2, py - s / 2, s, s, palette[2]);
      if (age < 11) fill(ctx, px - 2, py - 3, 5, 5, palette[3]);
    }
  }
}

export function pitFallClip(ctx, world, actor) {
  const pit = world.hazards.find(hazard => hazard.type === 'pit' && inRect(hazard, actor.x, actor.y));
  if (!pit) return false;
  ctx.beginPath();
  ctx.rect(Math.round(pit.x - world.camera) + 2, pit.y + 3, pit.w - 4, pit.h - 4);
  ctx.clip();
  return true;
}

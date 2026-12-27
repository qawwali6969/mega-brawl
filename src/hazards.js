import { actorXBounds, clamp, dropWeapon, party, primeBarrel, releaseGrab } from './entities.js';
import { BOTTOM, TOP, VIEW_W } from './levels.js';
import { frame, image, panel, spr, tile } from './art.js';
import { pixelText } from './pixels.js';

const TRAIN_SPEED = 14;
const CAR_WIDTH = 78;
const TRAIN_LENGTH = CAR_WIDTH * 2;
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
  Object.assign(actor, { vx, vy, hitFlash: 6, attack: null, queued: [], telegraph: false, reaction: 'hurt' });
  if (lift || !actor.hp) {
    Object.assign(actor, { vz: lift || 2.2, bounce: true, down: actor.hp ? 23 : 45, pose: 'down' });
    if (vx) actor.facing = -Math.sign(vx);
  } else {
    actor.stun = 12;
    if (!actor.down) actor.pose = 'hurt';
  }
  if (actor.hero) {
    releaseGrab(actor);
    if (actor.down) dropWeapon(world, actor);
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
  // On a long line the train starts at most half a second behind the camera, so it still follows its warning.
  if (!passTick) hazard.entry = Math.max(x, Math.floor(world.camera) - 400);
  const entry = hazard.entry ?? x;
  hazard.state = clock < warnTicks ? 'warn' : passTick < passTicks ? 'active' : 'idle';
  if (!clock) {
    trainHits.set(hazard, new WeakSet());
    if (visible(world, x, end)) world.sound('alarm');
  }
  if (hazard.state !== 'active') return;
  const prev = entry + passTick * TRAIN_SPEED;
  hazard.trainX = prev + TRAIN_SPEED;
  const hit = trainHits.get(hazard) ?? new WeakSet();
  trainHits.set(hazard, hit);
  // The listener, like each actor, gets one hit per pass even if the camera moves.
  if (!hit.has(world) && visible(world, Math.max(x, hazard.trainX - TRAIN_LENGTH), Math.min(end, hazard.trainX))) {
    hit.add(world);
    world.sound('train');
  }
  for (const actor of actors) {
    if (actor.z >= 24 || Math.abs(actor.y - y) > laneHalf || actor.x < Math.max(x, prev - TRAIN_LENGTH)
        || actor.x > Math.min(end, hazard.trainX) || hit.has(actor)) continue;
    if (hurt(world, actor, 48, 8, 0, 4.6)) {
      hit.add(actor);
      world.impact(actor.x, actor.y, actor.z + 14, 'spark', 7, 'heavy', 1, 'crash');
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
  if (activeAge === -warnTicks && visible(world, x, x + w)) world.sound('live');
  if (hazard.state !== 'active' || activeAge % 24) return;
  for (const actor of actors) {
    if (actor.z > 2 || actor.vz > 0 || !inRect(hazard, actor.x, actor.y)) continue;
    const [vx, vy] = pushFrom(actor, { x: x + w / 2, y: y + h / 2 }, 2, 1.5);
    if (hurt(world, actor, 14, vx, vy, 0)) {
      world.impact(actor.x, actor.y, 11, 'block', 3, 'zap', Math.sign(vx));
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
  world.impact(x, y, 10, 'dust', 6, 'explosion', 0);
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
    world.sound(pit.style);
    world.particle('label', x, y, 26, pit.style === 'water' ? 'SPLASH!' : pit.style === 'lava' ? 'SIZZLE!' : 'WHOOSH!');
    if (!actor.hero && !actor.boss) {
      Object.assign(actor, { hp: 0, down: 0, pitFall: PIT_FALL_TICKS, pose: 'down', z: 0 });
      world.defeat(actor, Math.sign(actor.vx) || actor.facing, ledge);
      continue;
    }
    Object.assign(actor, ledge, { vx: 0, vy: 0, vz: 0, z: 0, down: 0, bounce: false,
      attack: null, queued: [], telegraph: false, hitFlash: 6 });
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

function rails(ctx, hazard, camera, tick) {
  const { x, y, end, laneHalf, state } = hazard;
  const left = Math.max(x, Math.floor(camera));
  const right = Math.min(end, Math.ceil(camera + VIEW_W));
  if (right <= left) return;
  const top = y - laneHalf - 5;
  tile(ctx, 'rail', Math.round(left - camera), top, right - left, left);
  if (state !== 'warn') return;
  const phase = Math.floor(tick / 6);
  for (let mark = Math.ceil(left / 32) * 32; mark < right; mark += 32) {
    const lamp = (mark / 32 + phase) % 2 ? 'rail_lamp' : 'rail_lamp2';
    spr(ctx, lamp, mark - camera + 2, y - laneHalf);
    spr(ctx, lamp, mark - camera + 2, y + laneHalf);
  }
}

function electricTile(ctx, hazard, x, tick) {
  const { y, w, h, state } = hazard;
  const lit = Math.floor(tick / 5) % 2;
  const name = state === 'active' ? 'tile_on' : state === 'warn' ? 'tile_warn' : 'tile_off';
  const [sx, sy, size] = frame(name, lit);
  for (let dx = 0; dx < w; dx += size) {
    for (let dy = 0; dy < h; dy += size) {
      const width = Math.min(size, w - dx), height = Math.min(size, h - dy);
      ctx.drawImage(image, sx, sy, width, height, x + dx, y + dy, width, height);
    }
  }
  if (state === 'off') return;
  const step = Math.floor(tick / 3);
  for (let dx = 0; dx < w - 8; dx += 40) {
    const [u, v, width, height] = frame('arc', step + dx / 40);
    const span = Math.min(width, w - dx);
    if (state === 'active') {
      ctx.drawImage(image, u, v, span, height, x + dx, y - 3, span, height);
      ctx.drawImage(image, u, v, span, height, x + dx, y + h - 11, span, height);
    } else if (lit) ctx.drawImage(image, u, v, 12, height, x + (step * 7) % Math.max(1, w - 12), y - 7, 12, height);
  }
}

function pitFloor(ctx, hazard, x, tick) {
  const { y, w, h, style } = hazard;
  const [sx, sy, fw, fh] = frame('pit_' + style, Math.floor(tick / 8));
  for (let dx = 0; dx < w; dx += fw) {
    for (let dy = 0; dy < h; dy += fh) {
      const width = Math.min(fw, w - dx), height = Math.min(fh, h - dy);
      ctx.drawImage(image, sx, sy, width, height, x + dx, y + dy, width, height);
    }
  }
  panel(ctx, 'pit_rim', x, y, w, h);
}

export function drawHazardFloors(ctx, world) {
  for (const hazard of world.hazards ?? []) {
    const { type, x, end, w } = hazard;
    if (!visible(world, x, end ?? x + (w ?? 0))) continue;
    if (type === 'train') rails(ctx, hazard, world.camera, world.tick);
    if (type === 'electric') electricTile(ctx, hazard, Math.round(x - world.camera), world.tick);
    if (type === 'pit') pitFloor(ctx, hazard, Math.round(x - world.camera), world.tick);
  }
}

export function drawHazardObject(ctx, hazard, world) {
  const { camera, tick } = world;
  if (hazard.type === 'explosiveBarrel') {
    if (hazard.state !== 'spent' && visible(world, hazard.x - 12, hazard.x + 12)) {
      const look = hazard.state !== 'fuse' ? 0 : tick % 4 < 2 ? 2 : 1;
      spr(ctx, 'tnt', hazard.x - camera, hazard.y, { index: look });
    }
  } else if (hazard.type === 'train' && hazard.state === 'active') {
    const { x, end, trainX, laneHalf, y } = hazard;
    if (!visible(world, Math.max(x, trainX - TRAIN_LENGTH), Math.min(end, trainX))) return;
    const nose = Math.round(trainX - camera), base = y + laneHalf - 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(x - camera), 0, end - x, base + 4);
    ctx.clip();
    spr(ctx, 'train_car', nose - TRAIN_LENGTH, base, { index: 1 });
    spr(ctx, 'train_loco', nose - CAR_WIDTH, base);
    for (let i = 0; i < 5; i++) {
      const age = (tick + i * 4) % 20;
      spr(ctx, 'smoke', nose - 24 - age * 2, base - 46 - age / 3, { index: Math.floor(age / 5) });
    }
    ctx.restore();
  }
}

export function drawHazardWarnings(ctx, world) {
  for (const hazard of world.hazards ?? []) {
    if (hazard.type !== 'train' || hazard.state !== 'warn' || !visible(world, hazard.x, hazard.end)) continue;
    const red = world.tick % 12 < 6;
    const x = 10, y = hazard.y - 18;
    panel(ctx, 'panel', x, y, 68, 18);
    pixelText(ctx, '! TRAIN !', x + 34, y + 5, { align: 'center', color: red ? '#ff8c69' : '#fff6d4' });
  }
}

export const isHazardEffect = sprite => ['barrelBlast', 'tileZap', 'pitSplash'].includes(sprite);

const splash = { water: 'steel', lava: 'piston', void: 'violet' };

export function drawHazardEffect(ctx, particle, x, y) {
  const age = particle.life - particle.ttl;
  if (particle.sprite === 'tileZap') {
    spr(ctx, 'fx_bolt_cyan', x, y - 14 - age, { index: Math.floor(age / 2) });
  } else if (particle.sprite === 'pitSplash') {
    spr(ctx, 'fx_eruption_' + splash[particle.label], x, y - 16, { index: Math.min(3, Math.floor(age / 4)) });
  } else {
    if (age < 14) spr(ctx, 'ring_gold', x, y, { index: Math.floor(Math.min(BLAST_RADIUS, 8 + age * 4) / 8) - 1 });
    spr(ctx, 'explosion', x, y, { index: Math.min(7, Math.floor(age * 8 / particle.life)) });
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

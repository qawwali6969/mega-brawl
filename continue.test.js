import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { COUNT_FROM, COUNT_TICKS, LOCK_TICKS, MAX_CREDITS, hurryCount, insertCoin, makeCoinSlot, spendCredit, startCountdown, updateCountdown } from './src/continue.js';

const empty = () => {};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => empty }) }) };
const { RESPAWN_TICKS, dropIn, heroes, makeEnemy, makeHero, updateEnemy, updateHero } = await import('./src/entities.js');
const { packWorld, unpackWorld } = await import('./src/coop.js');

function running(ticks = LOCK_TICKS) {
  const slot = makeCoinSlot();
  startCountdown(slot);
  for (let i = 0; i < ticks; i++) updateCountdown(slot);
  return slot;
}

test('the countdown shows every number from nine to zero for a full second, then ends', () => {
  const slot = running(0);
  const seen = [];
  let change;
  while (change !== 'over') {
    if (!slot.tick) seen.push(slot.count);
    change = updateCountdown(slot);
    assert.ok(seen.length <= COUNT_FROM + 1);
  }
  assert.deepEqual(seen, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
});

test('mashing left over from the fight neither pays nor skips', () => {
  const slot = running(LOCK_TICKS - 1);
  assert.equal(insertCoin(slot), false);
  assert.equal(hurryCount(slot), null);
  updateCountdown(slot);
  assert.equal(insertCoin(slot), true);
});

test('a coin adds one credit and restarts the count, and a credit is spent only once', () => {
  const slot = running(COUNT_TICKS * 6);
  assert.equal(slot.count, 3);
  assert.equal(spendCredit(slot), false);
  insertCoin(slot);
  assert.deepEqual([slot.credits, slot.count], [1, COUNT_FROM]);
  assert.equal(spendCredit(slot), true);
  assert.equal(spendCredit(slot), false);
  for (let i = 0; i < 20; i++) insertCoin(slot);
  assert.equal(slot.credits, MAX_CREDITS);
  startCountdown(slot);
  assert.equal(slot.credits, MAX_CREDITS);
});

test('skipping drops one number at a time and gives up after zero', () => {
  const slot = running();
  for (let i = 0; i < COUNT_FROM; i++) assert.equal(hurryCount(slot), 'count');
  assert.equal(hurryCount(slot), 'over');
});

test('guests receive the countdown and the number of continues', () => {
  const hero = makeHero(100, 184);
  const world = { hero, stageIndex: 0, enemies: [], props: [], drops: [], projectiles: [], particles: [], continues: 2, coinSlot: running() };
  const copy = unpackWorld(JSON.parse(JSON.stringify(packWorld(world))));
  assert.deepEqual(copy.coinSlot, world.coinSlot);
  assert.equal(copy.continues, 2);
});

test('continue art covers every digit, coin frame and fighter within the PNG', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const frames = JSON.parse(readFileSync(new URL('manifest.json', root))).continue;
  const png = readFileSync(new URL('continue.png', root));
  const names = ['title', 'door', ...Array.from({ length: 10 }, (_, i) => 'digit_' + i),
    ...Array.from({ length: 6 }, (_, i) => 'coin_' + i), ...Object.keys(heroes).map(name => 'beaten_' + name)];
  for (const name of names) {
    const [x, y, w, h] = frames[name];
    assert.ok(w > 0 && h > 0 && x + w <= png.readUInt32BE(16) && y + h <= png.readUInt32BE(20), name);
  }
});

function dropWorld(enemies) {
  const world = {
    tick: 0, hero: dropIn(makeHero(150, 184)), camera: 0, stage: { length: 900 }, enemies, props: [], projectiles: [], waves: [],
    defeat: empty, particle: empty, resetCombo: empty, sound: empty, impact: empty, registerHit: empty,
    shockwave(...args) { world.waves.push(args); },
  };
  return world;
}
function land(world) {
  let ticks = 0;
  while (world.hero.dropping) {
    assert.ok(++ticks < 90);
    updateHero(world, () => true, () => 1);
  }
  return ticks;
}

test('a new life falls in from above, ignoring input, and floors everyone on screen unharmed', () => {
  const near = makeEnemy('brawler', 170, 184, 0, -1), guard = makeEnemy('blocker', 60, 200, 0, 1);
  const boss = Object.assign(makeEnemy('boss', 250, 184, 1, -1), { mode: 'roar', timer: 20, invuln: 20 });
  const away = makeEnemy('brawler', 700, 184, 0, -1);
  const entering = Object.assign(makeEnemy('brawler', 200, 184, 0, -1), { mode: 'spawn' });
  const world = dropWorld([near, guard, boss, away, entering]);
  assert.ok(world.hero.z > 184);
  assert.ok(land(world) > 20);
  assert.deepEqual([world.hero.x, world.hero.z, world.hero.pose], [150, 0, 'land']);
  for (const enemy of [near, guard, boss]) {
    assert.ok(enemy.down && enemy.vz > 0, enemy.kind);
    assert.deepEqual([enemy.hp, enemy.invuln], [enemy.maxHP, 0]);
  }
  assert.ok(near.vx > 0 && guard.vx < 0);
  assert.equal(away.down, 0);
  assert.equal(entering.mode, 'spawn');
  assert.deepEqual(world.waves, [[150, 184, true]]);
  for (let i = 0; i < 100; i++) updateEnemy(world, near, 0);
  assert.equal(near.down, 0);
});

test('a new life stays untouchable for three seconds after landing', () => {
  const world = dropWorld([]);
  land(world);
  assert.equal(RESPAWN_TICKS, 180);
  for (let i = 1; i < RESPAWN_TICKS; i++) updateHero(world, () => false, () => 0);
  assert.equal(world.hero.invuln, 1);
  updateHero(world, () => false, () => 0);
  assert.equal(world.hero.invuln, 0);
});

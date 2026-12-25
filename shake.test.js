import assert from 'node:assert/strict';
import test from 'node:test';
import { packWorld, unpackWorld } from './src/coop.js';
import { fillShakeGap, impactShake, landingShake, makeShake, startShake, updateShake } from './src/shake.js';

function play(kind) {
  const shake = makeShake(), offsets = [];
  for (startShake(shake, kind); shake.kind; updateShake(shake)) offsets.push(shake.y);
  assert.deepEqual(shake, makeShake());
  return offsets;
}

test('shakes alternate in whole pixels, fade in steps and settle level', () => {
  assert.deepEqual(play('thud'), [2, 2, -2, -2, 1, 1, -1, -1]);
  assert.deepEqual(play('slam'), [3, 3, -3, -3, 2, 2, -2, -2, 1, 1, -1, -1, 1, 1, -1, -1]);
  const quake = play('quake');
  assert.deepEqual(quake.filter((_, i) => i % 4 === 0), [4, 3, 2, 2, 2, 1, 1]);
  assert.equal(quake.reduce((sum, y) => sum + y), 0);
});

test('a weaker blow never interrupts a stronger shake', () => {
  const shake = makeShake();
  startShake(shake, 'quake');
  updateShake(shake);
  startShake(shake, 'thud');
  assert.deepEqual([shake.kind, shake.tick], ['quake', 1]);
  startShake(shake, null);
  assert.equal(shake.kind, 'quake');
});

test('only heavy blows, blasts and landings shake the screen', () => {
  for (const sound of ['punch', 'guard', 'zap', 'cross', 'crate']) assert.equal(impactShake(3, sound), null);
  assert.equal(impactShake(5, 'heavy'), 'thud');
  assert.equal(impactShake(7, 'heavy'), 'slam');
  assert.equal(impactShake(6, 'explosion'), 'quake');
  assert.equal(impactShake(7, 'team'), 'quake');
  assert.equal(impactShake(6, 'throw'), null);
  assert.equal(landingShake({ kind: 'brawler' }), 'thud');
  assert.equal(landingShake({ kind: 'brawler', thrownBy: {} }), 'slam');
  assert.equal(landingShake({ kind: 'boss', boss: true }), 'slam');
});

test('the gap above or below a shifted picture repeats its edge row', () => {
  const calls = [], ctx = { canvas: 'screen', drawImage: (...args) => calls.push(args.slice(1)) };
  for (const y of [0, 3, -3]) fillShakeGap(ctx, y, 320, 224);
  assert.deepEqual(calls, [[0, 3, 320, 1, 0, 0, 320, 3], [0, 220, 320, 1, 0, 221, 320, 3]]);
});

test('guests of a host without shake data get a level picture', () => {
  const world = { stageIndex: 0, heroes: [], enemies: [], props: [], drops: [], projectiles: [], particles: [], bonus: { kind: 'car' } };
  const copy = unpackWorld(JSON.parse(JSON.stringify(packWorld(world))));
  assert.deepEqual([copy.shake, copy.bonus.quake], [makeShake(), makeShake()]);
});

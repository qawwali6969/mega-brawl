import assert from 'node:assert/strict';
import test from 'node:test';
import { createBonus, drawBonus, nextBonusAfterStage, updateBonus } from './src/bonus.js';
import { frame, frameCount } from './src/art.js';

const fighters = [
  { id: 'one', sprite: 'rivet', hp: 70, lives: 2 },
  { id: 'two', sprite: 'nika', hp: 90, lives: 3 },
];
const press = (...keys) => () => ({ held: () => false, tap: key => keys.includes(key) });
const frames = (bonus, count, input) => {
  for (let i = 0; i < count; i++) updateBonus(bonus, input);
};
function start(kind, lineup = fighters.slice(0, 1)) {
  const bonus = createBonus(kind, lineup);
  frames(bonus, bonus.timer);
  assert.equal(bonus.phase, 'play');
  return bonus;
}
function hitCar(bonus, ...keys) {
  updateBonus(bonus, press(...keys));
  frames(bonus, 30);
}
function near(bonus, kind, offset = 3.3, lane = bonus.players[0].lane) {
  bonus.obstacles.push({ kind, lane, x: bonus.players[0].x + offset });
}

test('only the second and fifth completed campaign stages route to bonuses', () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => nextBonusAfterStage(i)),
    [null, 'car', null, null, 'hoverbike', null, null, null]);
  assert.equal(nextBonusAfterStage(-1), null);
});

test('car countdown starts after the intro and stops after the tally', () => {
  const bonus = createBonus('car', fighters);
  frames(bonus, bonus.timer - 1, press('special'));
  assert.deepEqual([bonus.phase, bonus.remaining, bonus.hp], ['intro', 1800, 120]);
  updateBonus(bonus);
  frames(bonus, 1800);
  assert.equal(bonus.phase, 'result');
  frames(bonus, bonus.timer + 5, press('attack'));
  assert.deepEqual([bonus.phase, bonus.hp, bonus.points], ['done', 120, 0]);
});

test('car hits create sparks and progressively detach parts through all five states', () => {
  const bonus = start('car');
  const progress = new Set([bonus.damage]);
  updateBonus(bonus, press('attack'));
  assert.equal(bonus.hp, 112);
  assert.ok(bonus.freeze > 0 && bonus.shake > 0);
  assert.ok(bonus.particles.some(p => p.kind === 'spark'));
  assert.ok(bonus.particles.some(p => p.label === '+80'));
  frames(bonus, 30);
  for (let i = 0; i < 14; i++) {
    hitCar(bonus, 'attack');
    progress.add(bonus.damage);
  }
  assert.deepEqual([...progress], [0, 1, 2, 3, 4]);
  const parts = bonus.particles.filter(p => p.kind === 'debris');
  assert.ok(parts.length >= 5);
  assert.ok(parts.some(p => p.z > 0 && p.x !== 160));
  assert.deepEqual(bonus.tally.map(([name]) => name), ['TIME BONUS', 'PERFECT BONUS']);
  assert.equal(bonus.outcome, 'TOTAL WRECK!');
  assert.equal(bonus.points, 1200 + bonus.tally[0][1] + 3000);
});

test('air attack and special do more damage; an out-of-range swing cannot score', () => {
  const bonus = start('car');
  hitCar(bonus, 'jump', 'attack');
  assert.equal(bonus.hp, 107);
  hitCar(bonus, 'special');
  assert.equal(bonus.hp, 85);
  bonus.players[0].x = 45;
  hitCar(bonus, 'attack');
  assert.equal(bonus.hp, 85);
});

test('car timeout pays for damage rather than time or perfection', () => {
  const bonus = start('car', fighters);
  hitCar(bonus, 'attack');
  assert.equal(bonus.hp, 104);
  frames(bonus, bonus.remaining);
  assert.equal(bonus.outcome, 'TIME UP');
  assert.deepEqual(bonus.tally, [['DAMAGE BONUS', 320]]);
  assert.equal(bonus.points, 480);
  assert.deepEqual(fighters.map(({ hp, lives }) => [hp, lives]), [[70, 2], [90, 3]]);
});

test('hoverbikes can switch lanes independently and steer along the road', () => {
  const bonus = start('hoverbike', fighters);
  updateBonus(bonus, p => p.id === 'one' ? press('down')() : press('up')());
  frames(bonus, 12, () => ({ held: key => key === 'right', tap: () => false }));
  assert.deepEqual(bonus.players.map(p => p.lane), [2, 0]);
  assert.ok(bonus.players[0].y > bonus.players[1].y);
  assert.ok(bonus.players.every(p => p.x > 69));
});

test('a timed jump clears a low barrier but cannot clear a tall one', () => {
  const bonus = start('hoverbike');
  updateBonus(bonus, press('jump'));
  frames(bonus, 5);
  assert.ok(bonus.players[0].z > 13);
  near(bonus, 'low');
  updateBonus(bonus);
  assert.equal(bonus.players[0].shields, 3);
  near(bonus, 'tall');
  updateBonus(bonus);
  assert.equal(bonus.players[0].shields, 2);
});

test('obstacle hits spend a shield and grant temporary i-frames', () => {
  const bonus = start('hoverbike');
  const p = bonus.players[0];
  near(bonus, 'low');
  updateBonus(bonus);
  assert.equal(p.shields, 2);
  assert.ok(p.iframes > 0);
  near(bonus, 'tall');
  updateBonus(bonus);
  assert.equal(p.shields, 2);
  while (p.iframes) updateBonus(bonus);
  near(bonus, 'tall');
  updateBonus(bonus);
  assert.equal(p.shields, 1);
});

test('attacking knocks out a rival and rings score once in co-op', () => {
  const bonus = start('hoverbike', fighters);
  const [one, two] = bonus.players;
  near(bonus, 'rival', 36);
  updateBonus(bonus, press('attack'));
  assert.equal(bonus.points, 500);
  assert.equal(one.shields, 3);
  assert.ok(!bonus.obstacles.some(o => o.kind === 'rival'));
  two.y = one.y;
  two.lane = one.lane;
  near(bonus, 'ring');
  frames(bonus, 4);
  assert.equal(bonus.points, 750);
});

test('dodge and special neither boost nor knock out rivals; zero shields preserves points', () => {
  for (const action of ['dodge', 'special']) {
    const bonus = start('hoverbike');
    const p = bonus.players[0];
    const x = p.x;
    const cues = [];
    bonus.points = 500;
    p.shields = 1;
    near(bonus, 'rival', 36);
    near(bonus, 'tall');
    updateBonus(bonus, press(action), cue => cues.push(cue));
    assert.equal(p.x, x);
    assert.ok(!cues.includes('boost'));
    assert.ok(bonus.obstacles.some(o => o.kind === 'rival'));
    assert.deepEqual([p.shields, bonus.phase, bonus.outcome, bonus.points], [0, 'result', 'BIKE DISABLED', 500]);
  }
  assert.equal(fighters[0].lives, 2);
});

test('the finish line awards a course and surviving shield bonus', () => {
  const bonus = start('hoverbike', fighters);
  const [one, two] = bonus.players;
  one.shields = 0;
  bonus.distance = 3599;
  updateBonus(bonus);
  assert.equal(bonus.distance, 3600);
  assert.equal(bonus.outcome, 'COURSE CLEAR!');
  assert.deepEqual(bonus.tally, [['FINISH BONUS', 3000], ['SHIELD BONUS', two.shields * 300]]);
  assert.equal(bonus.points, 3900);
});

test('four progress quartiles increase speed and call out each wave once', () => {
  const bonus = start('hoverbike');
  const cues = [];
  const speeds = [];
  for (const distance of [0, 900, 1800, 2700]) {
    bonus.distance = distance;
    updateBonus(bonus, undefined, cue => cues.push(cue));
    speeds.push(bonus.speed);
    assert.equal(bonus.wave, speeds.length);
    assert.ok(bonus.waveTimer > 0);
    const timer = bonus.waveTimer;
    updateBonus(bonus, undefined, cue => cues.push(cue));
    assert.equal(bonus.waveTimer, timer - 1);
  }
  assert.ok(speeds.every((speed, i) => i === 0 || speed > speeds[i - 1]));
  assert.equal(cues.filter(cue => cue === 'wave').length, 4);
});

test('offscreen hazards draw distinct warnings at the edge, not in the road', () => {
  const bonus = start('hoverbike');
  bonus.obstacles.push(
    { kind: 'tall', lane: 0, x: 399 }, { kind: 'low', lane: 1, x: 390 },
    { kind: 'ramp', lane: 2, x: 406 }, { kind: 'gap', x: 490 },
  );
  const calls = [];
  const ctx = new Proxy({ drawImage: (...args) => calls.push(args) },
    { get: (target, key) => target[key] ?? (() => {}) });
  const drawn = name => calls.find(args => args.slice(1, 5).join() === frame(name).slice(0, 4).join());
  drawBonus(ctx, bonus);
  for (const [name, y] of [['warn_wall', 115], ['warn_low', 149], ['warn_ramp', 183]]) {
    const [, , , , ax, ay] = frame(name);
    assert.deepEqual(drawn(name).slice(5, 7), [304 - ax, y - 12 - ay]);
  }
  assert.ok(drawn('road_gap'));
  assert.equal(drawn('barrier_tall'), undefined);
  calls.length = 0;
  bonus.obstacles[0].x = 316;
  drawBonus(ctx, bonus);
  assert.equal(drawn('warn_wall'), undefined);
  assert.ok(drawn('barrier_tall'));
});

test('a course ramp launches once and carries the rider across the matching chasm', () => {
  const bonus = start('hoverbike');
  const p = bonus.players[0];
  bonus.distance = 1915;
  p.lane = 2;
  p.y = 183;
  const cues = [];
  while (!p.vz && bonus.distance < 1950) updateBonus(bonus, undefined, cue => cues.push(cue));
  assert.equal(p.vz, 8.4);
  assert.equal(bonus.points, 300);
  while (bonus.distance < 2034) updateBonus(bonus, undefined, cue => cues.push(cue));
  assert.ok(p.z > 75);
  while (bonus.distance < 2070) updateBonus(bonus, undefined, cue => cues.push(cue));
  assert.equal(p.shields, 3);
  assert.deepEqual(cues.filter(cue => cue === 'ramp' || cue === 'armor'), ['ramp']);
});

test('the bridge gap draws at native size below the rider without a shadow on the broken deck', () => {
  const bonus = start('hoverbike');
  const p = bonus.players[0];
  p.z = 80;
  const gap = { kind: 'gap', x: p.x + 34 };
  bonus.obstacles.push(gap);
  const calls = [];
  const ctx = new Proxy({ drawImage: (...args) => calls.push(args) },
    { get: (target, key) => target[key] ?? (() => {}) });
  const drawn = name => calls.findIndex(args => args.slice(1, 5).join() === frame(name).slice(0, 4).join());
  drawBonus(ctx, bonus);
  const bridge = drawn('road_gap');
  const [, , w, h, ax] = frame('road_gap');
  assert.ok(bridge >= 0 && bridge < drawn('rider_rivet'));
  assert.deepEqual(calls[bridge].slice(5), [gap.x - ax, 98, w, h]);
  assert.equal(drawn('shadow'), -1);
  calls.length = 0;
  gap.x = p.x + 40;
  drawBonus(ctx, bonus);
  assert.ok(drawn('shadow') > drawn('road_gap'));
});

test('a grounded chasm hit costs one shield in every lane', () => {
  const bonus = start('hoverbike', [...fighters, { id: 'three', sprite: 'goran' }]);
  bonus.obstacles.push({ kind: 'gap', x: 80 });
  frames(bonus, 1);
  assert.ok(bonus.players.every(p => p.shields === 2 && p.iframes > 0));
  assert.equal(bonus.quake.kind, 'slam');
  frames(bonus, 8);
  assert.ok(bonus.players.every(p => p.shields === 2));
});

test('double walls leave exactly one open lane in the slalom waves', () => {
  const bonus = start('hoverbike', [...fighters, { id: 'three', sprite: 'goran' }]);
  bonus.distance = 966;
  updateBonus(bonus);
  const walls = bonus.obstacles.filter(o => o.kind === 'tall' && Math.abs(o.x - 69) <= 14);
  assert.deepEqual(walls.map(o => o.lane), [0, 1]);
  assert.deepEqual(bonus.players.map(p => p.shields), [2, 2, 3]);
});

test('empty teams and missing sprite assets do not break the bonus interlude', () => {
  const bonus = start('hoverbike', []);
  updateBonus(bonus);
  assert.equal(bonus.outcome, 'BIKE DISABLED');
  const ctx = new Proxy({}, { get: () => () => {} });
  drawBonus(ctx, bonus);
  drawBonus(ctx, start('car'));
});

test('each hero is drawn seated on the riderless hoverbike, through jumps and hit flashes', () => {
  for (const sprite of ['rivet', 'nika', 'goran']) {
    const bonus = start('hoverbike', [{ id: 'one', sprite }]);
    Object.assign(bonus.players[0], { z: 20, iframes: 50 });
    bonus.tick = 108;
    const drawn = [];
    const ctx = new Proxy({ drawImage: (...args) => drawn.push({ args, light: ctx.globalCompositeOperation }) },
      { get: (target, key) => target[key] ?? (() => {}) });
    drawBonus(ctx, bonus);
    const find = name => drawn.findIndex(({ args }) => args.slice(1, 5).join() === frame(name).slice(0, 4).join());
    const bike = drawn.findIndex(({ args }) => Array.from({ length: 4 }, (_, i) => frame('bike', i).slice(0, 4).join())
      .includes(args.slice(1, 5).join()));
    const rider = find('rider_' + sprite);
    assert.ok(bike >= 0 && rider === bike + 1, sprite);
    const origin = ({ args }, [, , , , ax, ay]) => [args[5] + ax, args[6] + ay];
    assert.deepEqual(origin(drawn[rider], frame('rider_' + sprite)), origin(drawn[bike], frame('bike', bonus.tick >> 2 & 3)));
    assert.deepEqual(drawn.slice(bike, bike + 4).map(({ light }) => light), ['source-over', 'source-over', 'lighter', 'lighter']);
  }
});

test('bonus vehicles animate across multiple sprite frames', () => {
  assert.equal(frameCount('car'), 20);
  assert.equal(frameCount('bike'), 13);
  const bikes = new Set(Array.from({ length: 13 }, (_, i) => frame('bike', i).slice(0, 4).join()));
  assert.equal(bikes.size, 13);
});

test('a bonus paused in mid-shake is drawn level', () => {
  const bonus = start('hoverbike');
  bonus.quake.y = 3;
  const offsets = paused => {
    const ys = [];
    drawBonus(new Proxy({ translate: (_, y) => ys.push(y) }, { get: (target, key) => target[key] ?? (() => {}) }), bonus, undefined, paused);
    return ys[0];
  };
  assert.deepEqual([offsets(false), offsets(true)], [3, 0]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const empty = () => {};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => empty }) }) };
const { CHARGE_TICKS, SHOCK_TICKS, SUPER_MAX, canCollectDrop, canCollectFood, comboRank, coordinateEnemies, heroes, makeEnemy, makeHero, scoreBonuses, shockSize, spriteInset, updateEnemy, updateHero, updateProjectile, updateShockwave, weapons } = await import('./src/entities.js');
const { areaAt, stages, GROUND, TOP, BOTTOM, VIEW_W } = await import('./src/levels.js');

const nobody = () => false;
function arena(enemies = []) {
  const impacts = [];
  const world = {
    tick: 0, hero: makeHero(100, 184), camera: 0, stage: { length: 600 }, enemies, impacts, props: [], projectiles: [],
    combo: 0, defeat: empty, particle: empty, resetCombo: empty, shockwave: empty, sound: empty,
    registerHit() { world.combo++; },
    impact(_x, _y, _z, type, freeze, effect, way, sound = effect) {
      impacts.push([type, freeze]);
      world.sound(sound);
    },
  };
  return world;
}
function heroFrames(world, frames, taps = new Map(), held = nobody) {
  for (let tick = 0; tick < frames; tick++) {
    world.tick++;
    updateHero(world, held, key => taps.get(tick) === key);
  }
}

test('buffered light hits flow into a hitstop and knockdown finisher', () => {
  const enemy = makeEnemy('heavy', 121, 184, 0, -1);
  const world = recording(arena([enemy]));
  heroFrames(world, 58, new Map([[0, 'attack'], [9, 'attack'], [25, 'attack'], [42, 'attack']]));
  assert.equal(world.hero.chain, 4);
  assert.equal(enemy.hp, 66 - 9 - 12 - 13 - 23);
  assert.ok(enemy.down && enemy.vx > 0 && enemy.vz > 0);
  assert.deepEqual(world.impacts, [['spark', 4], ['spark', 5], ['spark', 6], ['spark', 8]]);
  assert.deepEqual(world.sounds, ['whoosh', 'punch', 'whoosh', 'cross', 'whoosh', 'cross', 'swing', 'finish']);
});

test('each combo steps into contact without pushing through a standing enemy', () => {
  for (const [kind, { combo }] of Object.entries(heroes)) for (const facing of [-1, 1]) {
    const world = arena();
    world.hero = makeHero(100, 184, kind);
    world.hero.facing = facing;
    for (const move of combo) {
      const from = world.hero.x;
      heroFrames(world, move.duration, new Map([[0, 'attack']]));
      assert.equal(world.hero.x, from + facing * move.step);
    }
    const foe = makeEnemy('heavy', world.hero.x + facing * 13, 184, 0, -facing);
    foe.mode = 'approach';
    world.enemies.push(foe);
    heroFrames(world, combo[0].frame, new Map([[0, 'attack']]));
    assert.equal((foe.x - world.hero.x) * facing, 12);
  }
});

test('a charged step cannot cross a point-blank target in an adjacent lane', () => {
  for (const facing of [1, -1]) {
    const foe = makeEnemy('heavy', 100 + facing * 4, 192, 0, -facing);
    foe.mode = 'approach';
    const world = arena([foe]);
    world.hero.facing = facing;
    const { power } = heroes.rivet;
    world.hero.attack = { move: power, tick: 0, hit: new Set() };
    heroFrames(world, power.frame);
    assert.equal(foe.hp, foe.maxHP - power.damage);
    assert.ok(foe.vx * facing > 0);
  }
});

test('a jumper above the hitbox does not stop a lunge short of a grounded foe', () => {
  const jumper = makeEnemy('jumper', 104, 184, 0, -1);
  Object.assign(jumper, { mode: 'leap', z: 40 });
  const foe = makeEnemy('heavy', 148, 184, 0, -1);
  const world = arena([jumper, foe]);
  const { power } = heroes.rivet;
  world.hero.attack = { move: power, tick: 0, hit: new Set() };
  heroFrames(world, power.frame);
  assert.equal(jumper.hp, jumper.maxHP);
  assert.equal(foe.hp, foe.maxHP - power.damage);
});

test('up launches high and down sweeps a wider lane, with matching contact sparks', () => {
  for (const [kind, { upper, low }] of Object.entries(heroes)) {
    for (const [direction, move, height] of [['up', upper, 38], ['down', low, 8]]) {
      const foe = makeEnemy('heavy', 125, direction === 'down' ? 200 : 184, 0, -1);
      const world = arena([foe]);
      world.hero = makeHero(100, 184, kind);
      world.impact = (...args) => world.impacts.push([args[2], args[8]]);
      heroFrames(world, move.duration, new Map([[0, 'attack']]), key => key === direction);
      assert.equal(foe.hp, foe.maxHP - move.damage);
      assert.equal(foe.vz, move.lift);
      assert.deepEqual(world.impacts, [[height, kind]]);
    }
  }
});

test('holding a jab charges a second strike; releasing early or dodging cancels it', () => {
  for (const [kind, { combo, power }] of Object.entries(heroes)) {
    const hold = ticks => {
      const foe = makeEnemy('heavy', 145, 184, 0, -1);
      const world = recording(arena([foe]));
      world.hero = makeHero(100, 184, kind);
      heroFrames(world, combo[0].duration + ticks, new Map([[0, 'attack']]), key => key === 'attack');
      assert.equal(world.hero.pose, 'charge');
      assert.equal(foe.hp, foe.maxHP);
      return world;
    };
    const early = hold(CHARGE_TICKS - 1);
    heroFrames(early, 1);
    assert.equal(early.hero.attack, null);
    const cancel = hold(CHARGE_TICKS);
    heroFrames(cancel, 1, new Map([[0, 'dodge']]));
    assert.ok(cancel.hero.dodge);
    assert.equal(cancel.hero.attack, null);
    const ready = hold(CHARGE_TICKS + 15);
    assert.equal(ready.sounds.filter(name => name === 'charge').length, 1);
    heroFrames(ready, power.duration);
    assert.equal(ready.enemies[0].hp, ready.enemies[0].maxHP - power.damage);
    assert.equal(ready.impacts.length, 1);
  }
});

test('a weapon pickup cancels an unarmed charge even on its release tick', () => {
  for (const holding of [true, false]) {
    const world = arena();
    const press = new Map([[0, 'attack']]);
    heroFrames(world, heroes.rivet.combo[0].duration + CHARGE_TICKS, press, key => key === 'attack');
    world.hero.weapon = { kind: 'pipe', uses: 8 };
    heroFrames(world, 1, undefined, key => holding && key === 'attack');
    assert.equal(world.hero.attack, null);
    heroFrames(world, 1, press);
    assert.equal(world.hero.attack.move, weapons.pipe);
  }
});

test('swing whiffs on a different lane, high target, and target behind the hitbox', () => {
  const farLane = makeEnemy('brawler', 119, 196, 0, -1);
  const high = makeEnemy('jumper', 119, 184, 0, -1);
  const behind = makeEnemy('brawler', 83, 184, 0, 1);
  high.z = 31;
  const world = arena([farLane, high, behind]);
  heroFrames(world, 10, new Map([[0, 'attack']]));
  assert.deepEqual(world.enemies.map(enemy => enemy.hp), [30, 30, 30]);
  assert.deepEqual(world.impacts, []);
});

test('frontal shield blocks every light hit but breaks on the finisher', () => {
  const shield = makeEnemy('blocker', 122, 184, 0, -1);
  const world = arena([shield]);
  heroFrames(world, 58, new Map([[0, 'attack'], [9, 'attack'], [25, 'attack'], [42, 'attack']]));
  assert.equal(shield.hp, 42 - 23);
  assert.ok(shield.down);
  assert.deepEqual(world.impacts.map(impact => impact[0]), ['block', 'block', 'block', 'spark']);
});

test('dive stays active on descent and connects only once per foe', () => {
  const enemy = makeEnemy('heavy', 146, 184, 0, -1);
  const world = arena([enemy]);
  heroFrames(world, 35, new Map([[0, 'jump'], [13, 'attack']]));
  assert.equal(enemy.hp, 66 - 17);
  assert.equal(world.hero.z, 0);
  assert.ok(enemy.down);
  assert.deepEqual(world.impacts, [['spark', 7]]);
});

test('all three buffered combos interrupt an active strike and keep enemies in hitstun until knockdown', () => {
  for (const kind of roster) {
    const foe = Object.assign(makeEnemy('brawler', 115, 184, 0, -1), {
      hp: 100, mode: 'strike', timer: 25, telegraph: true,
    });
    const world = duel(kind, [foe]);
    let hits = 0;
    for (let tick = 0; tick < 90 && hits < 4; tick++) {
      if (hits) assert.ok(foe.stun > 0, `${kind}: recovered after hit ${hits} at tick ${tick}`);
      world.tick++;
      updateHero(world, nobody, key => key === 'attack' && tick < 4);
      updateEnemy(world, foe, 0);
      if (world.combo !== hits) {
        hits = world.combo;
        assert.equal(foe.mode, 'approach');
        assert.equal(foe.timer, 0);
        assert.equal(foe.telegraph, false);
        assert.ok(foe.cooldown > 0);
      }
      assert.equal(world.hero.hp, world.hero.maxHP);
    }
    assert.equal(hits, 4, kind);
    assert.equal(foe.hp, 100 - heroes[kind].combo.reduce((sum, move) => sum + move.damage, 0));
    assert.ok(foe.down);
  }
});

test('a boss windup is interruptible and the slowest combo reaches its finisher', () => {
  const boss = Object.assign(makeEnemy('boss', 115, 184, 0, -1), {
    mode: 'wind', timer: 6, pattern: 'rush', telegraph: true,
  });
  const world = duel('goran', [boss]);
  for (let tick = 0; tick < 90 && world.combo < 4; tick++) {
    if (world.combo) assert.ok(boss.stun > 0);
    world.tick++;
    updateHero(world, nobody, key => key === 'attack' && tick < 4);
    updateEnemy(world, boss, 0);
    if (world.combo) {
      assert.equal(boss.mode, 'approach');
      assert.equal(boss.timer, 0);
      assert.equal(boss.telegraph, false);
      assert.ok(boss.cooldown > 0);
    }
    assert.equal(world.hero.hp, world.hero.maxHP);
  }
  assert.equal(world.combo, 4);
  assert.ok(boss.down);
  assert.deepEqual(world.impacts.at(-1), ['spark', 9]);
});

test('a boss can act after four consecutive staggers and becomes interruptible again', () => {
  const boss = Object.assign(makeEnemy('boss', 115, 184, 0, -1), { mode: 'approach' });
  const world = duel('goran', [boss]);
  const jab = heroes.goran.combo[0];
  const jabFromNeutral = frames => {
    world.hero.chainTimer = 0;
    for (let tick = 0; tick < frames; tick++) {
      world.tick++;
      updateHero(world, nobody, action => tick === 0 && action === 'attack');
      updateEnemy(world, boss, 0);
    }
  };
  for (let hit = 1; hit <= 4; hit++) {
    jabFromNeutral(jab.duration);
    assert.equal(boss.hp, boss.maxHP - hit * jab.damage);
    assert.equal(boss.pose, 'hurt');
    assert.ok(boss.stun > 0);
  }
  jabFromNeutral(jab.duration);
  assert.equal(boss.hp, boss.maxHP - 5 * jab.damage);
  assert.equal(boss.stun, 0);
  assert.equal(boss.mode, 'wind');
  assert.deepEqual(world.impacts.at(-1), ['block', 4]);

  for (let tick = 0; tick < 48 && boss.mode !== 'rush'; tick++) updateEnemy(world, boss, 0);
  assert.equal(boss.mode, 'rush');
  world.hero.y = TOP;
  for (let tick = 0; tick < 30 && boss.mode === 'rush'; tick++) updateEnemy(world, boss, 0);
  assert.equal(boss.mode, 'recover');
  Object.assign(world.hero, { x: boss.x + 15, y: boss.y, facing: -1 });
  jabFromNeutral(jab.frame);
  assert.equal(boss.hp, boss.maxHP - 6 * jab.damage);
  assert.ok(boss.stun > 0);
  assert.equal(boss.mode, 'approach');
});

test('committed boss attacks and heavy windups retain armor without nullifying damage', () => {
  for (const [kind, mode] of [['boss', 'rush'], ['boss', 'leap'], ['boss', 'dash'], ['boss', 'spin'], ['boss', 'slam'], ['heavy', 'wind']]) {
    const foe = Object.assign(makeEnemy(kind, 115, 184, 0, -1), { mode, timer: 12, telegraph: mode === 'wind' });
    const world = arena([foe]);
    heroFrames(world, heroes.rivet.combo[0].frame, new Map([[0, 'attack']]));
    assert.equal(foe.hp, foe.maxHP - heroes.rivet.combo[0].damage);
    assert.equal(foe.mode, mode);
    assert.equal(foe.timer, 12);
    assert.equal(foe.stun, 0);
    assert.equal(foe.telegraph, mode === 'wind');
    assert.deepEqual(world.impacts, [['block', 4]]);
  }
});

test('boss alternates rush and slam and shortens the windup below half HP', () => {
  const boss = makeEnemy('boss', 126, 184, 0, -1);
  const world = arena([boss]);
  boss.mode = 'approach';
  boss.cooldown = 0;
  updateEnemy(world, boss, 0);
  assert.equal(boss.pattern, 'rush');
  assert.equal(boss.timer, 39);
  assert.ok(boss.telegraph);
  boss.mode = 'approach';
  boss.hp = 60;
  updateEnemy(world, boss, 0);
  assert.equal(boss.pattern, 'leap');
  assert.equal(boss.timer, 23);
});

test('three taps 50ms apart are retained and a queued cross honors held direction', () => {
  const right = makeEnemy('heavy', 121, 184, 0, -1);
  const left = makeEnemy('heavy', 78, 184, 0, 1);
  const world = arena([right, left]);
  heroFrames(world, 9, new Map([[0, 'attack'], [3, 'attack'], [6, 'attack']]));
  heroFrames(world, 34, new Map(), key => key === 'left');
  assert.equal(right.hp, 66 - 9);
  assert.equal(left.hp, 66 - 12 - 13);
  assert.equal(world.hero.chain, 3);
  assert.equal(world.hero.queued.length, 0);
});

test('buffered up and down taps retain their own direction through recovery', () => {
  const world = arena();
  const press = new Map([[0, 'attack']]);
  heroFrames(world, 8, press);
  heroFrames(world, 1, press, key => key === 'up');
  heroFrames(world, 1, press, key => key === 'down');
  heroFrames(world, heroes.rivet.combo[0].duration - 9);
  assert.equal(world.hero.pose, 'upper');
  heroFrames(world, heroes.rivet.upper.duration);
  assert.equal(world.hero.pose, 'low');
});

test('apex crossover misses the body and rear while connecting ahead of either foot', () => {
  for (const facing of [-1, 1]) {
    const rear = makeEnemy('heavy', 100 - facing * 2, 184, 0, facing);
    const front = makeEnemy('heavy', 100 + facing * 27, 184, 0, -facing);
    rear.z = front.z = 37;
    const world = arena([rear, front]);
    Object.assign(world.hero, { facing, z: 43, vz: -.3 });
    heroFrames(world, 4, new Map([[0, 'attack']]));
    assert.equal(rear.hp, 66);
    assert.equal(front.hp, 66 - 17);
  }
});

test('pre-landing jump is buffered; an earlier jump input expires', () => {
  const near = arena();
  Object.assign(near.hero, { z: 10, vz: -2 });
  heroFrames(near, 5, new Map([[0, 'jump']]));
  assert.ok(near.hero.z > 0 && near.hero.vz > 0);
  const high = arena();
  Object.assign(high.hero, { z: 42, vz: -1 });
  heroFrames(high, 24, new Map([[0, 'jump']]));
  assert.equal(high.hero.z, 0);
  assert.equal(high.hero.vz, 0);
});

test('late recovery can turn and jump; diving touchdown plants Axel', () => {
  const world = arena();
  heroFrames(world, 11, new Map([[0, 'attack']]));
  heroFrames(world, 1, new Map([[0, 'jump']]), key => key === 'left');
  assert.equal(world.hero.attack, null);
  assert.equal(world.hero.facing, -1);
  assert.ok(world.hero.vz > 0);
  heroFrames(world, 2, new Map([[0, 'attack']]));
  while (world.hero.z > 0) heroFrames(world, 1);
  assert.equal(world.hero.pose, 'land');
  assert.equal(world.hero.vx, 0);
});

test('healing pickup includes both lane edges but not farther away or airborne', () => {
  const hero = makeHero(100, 184);
  const food = { x: 109, y: 198, age: 13 };
  assert.equal(canCollectFood(hero, food), false);
  hero.hp = 80;
  assert.equal(canCollectFood(hero, food), true);
  food.y = 170;
  assert.equal(canCollectFood(hero, food), true);
  food.y = 169;
  assert.equal(canCollectFood(hero, food), false);
  food.y = 184;
  hero.z = 11;
  assert.equal(canCollectFood(hero, food), false);
});

test('loot respects pickup age, proximity, hero state, and weapon refill rules', () => {
  const hero = makeHero(100, 184);
  const drop = { x: 113, y: 170, age: 13 };
  const collect = sprite => canCollectDrop(hero, { ...drop, sprite });
  for (const food of ['pizza', 'chicken']) {
    hero.hp = hero.maxHP;
    assert.equal(collect(food), false);
    hero.hp--;
    assert.equal(collect(food), true);
  }
  hero.hp = hero.maxHP;
  assert.equal(collect('toString'), false);
  assert.equal(collect('coin'), true);
  assert.equal(collect('gold'), true);
  assert.deepEqual(scoreBonuses, { coin: 250, gold: 500 });
  for (const [kind, move] of Object.entries(weapons)) {
    hero.weapon = null;
    assert.equal(collect(kind), true);
    hero.weapon = { kind, uses: move.uses, maxUses: move.uses };
    assert.equal(collect(kind), false);
    hero.weapon.uses--;
    assert.equal(collect(kind), true);
    assert.equal(collect(kind === 'pipe' ? 'bat' : 'pipe'), false);
  }
  hero.weapon = null;
  for (const [target, key, invalid] of [
    [hero, 'z', 11], [hero, 'down', 1], [hero, 'hp', 0],
    [drop, 'age', 12], [drop, 'x', 114], [drop, 'y', 169],
  ]) {
    const valid = target[key];
    target[key] = invalid;
    assert.equal(collect('pipe'), false, key);
    assert.equal(collect('coin'), false, key);
    target[key] = valid;
  }
});

test('pipe and bat use distinct hitboxes and spend one use per connecting swing', () => {
  for (const kind of ['pipe', 'bat']) {
    const move = weapons[kind];
    const hit = Array.from({ length: 3 }, () => {
      const enemy = makeEnemy('heavy', 100 + move.range, 184 + move.depth, 0, -1);
      enemy.z = move.height;
      return enemy;
    });
    const miss = ['x', 'y', 'z'].map((axis, i) => ({ ...hit[i], [axis]: hit[i][axis] + 1 }));
    const world = recording(arena([...hit, ...miss]));
    const labels = [], broken = [];
    world.particle = (_sprite, _x, _y, _z, label) => labels.push(label);
    world.breakProp = prop => broken.push(prop);
    const attack = new Map([[0, 'attack']]);
    const prop = { x: 126, y: 184, z: 0, sprite: 'crate' };
    world.props.push(prop);
    world.hero.weapon = { kind, uses: move.uses, maxUses: move.uses };
    heroFrames(world, move.frame - 1, attack);
    assert.equal(world.hero.attack.move, move);
    assert.equal(world.hero.pose, kind);
    assert.equal(hit[0].hp, 66);
    heroFrames(world, 1);
    assert.ok(hit.every(enemy => enemy.hp === 66 - move.damage));
    assert.ok(miss.every(enemy => enemy.hp === 66));
    assert.equal(Boolean(hit[0].down), kind === 'bat');
    assert.ok(world.sounds.includes(kind));
    assert.deepEqual(broken, [prop]);
    assert.equal(world.hero.weapon.uses, move.uses - 1);
    heroFrames(world, move.duration - move.frame);
    assert.equal(world.hero.attack, null);
    world.enemies = [];
    heroFrames(world, 40, attack);
    assert.equal(world.hero.weapon.uses, move.uses - 1);
    for (let i = move.uses - 1; i > 0; i--) {
      world.props.push({ ...prop, broken: false });
      heroFrames(world, 40, attack);
      assert.equal(world.hero.weapon?.uses ?? 0, i - 1);
    }
    assert.equal(world.hero.weapon, null);
    assert.equal(labels.at(-1), 'BROKE!');

    const blocker = makeEnemy('blocker', 125, 184, 0, -1);
    const guarded = arena([blocker]);
    guarded.hero.weapon = { kind, uses: move.uses, maxUses: move.uses };
    heroFrames(guarded, move.duration, attack);
    assert.equal(blocker.hp, kind === 'bat' ? 42 - move.damage : 42);
    assert.equal(guarded.hero.weapon.uses, move.uses - 1);
  }
});

test('a second pipe hit in rhythm smashes overhead; a late one starts over', () => {
  const { pipe } = weapons;
  const foe = makeEnemy('heavy', 125, 184, 0, -1);
  const world = arena([foe]);
  world.hero.weapon = { kind: 'pipe', uses: 8, maxUses: 8 };
  heroFrames(world, pipe.duration + pipe.next.frame, new Map([[0, 'attack'], [8, 'attack']]));
  assert.equal(world.hero.attack.move, pipe.next);
  assert.equal(foe.hp, 66 - pipe.damage - pipe.next.damage);
  assert.ok(foe.down);
  assert.equal(world.hero.weapon.uses, 6);
  heroFrames(world, pipe.next.duration);
  heroFrames(world, 1, new Map([[0, 'attack']]));
  assert.equal(world.hero.attack.move, pipe);
  heroFrames(world, 40);
  heroFrames(world, 1, new Map([[0, 'attack']]));
  assert.equal(world.hero.attack.move, pipe);
});

test('a pipe that breaks on its first swing leaves the next punch a jab', () => {
  const world = arena([makeEnemy('heavy', 125, 184, 0, -1)]);
  world.hero.weapon = { kind: 'pipe', uses: 1, maxUses: 8 };
  heroFrames(world, weapons.pipe.duration + 1, new Map([[0, 'attack'], [8, 'attack']]));
  assert.equal(world.hero.weapon, null);
  assert.equal(world.hero.attack.move, heroes.rivet.combo[0]);
});

test('a bat sends its victim bowling, but never a boss', () => {
  const victim = makeEnemy('heavy', 125, 184, 0, -1), boss = makeEnemy('boss', 125, 184, 0, -1);
  const world = arena([victim, boss]);
  world.hero.weapon = { kind: 'bat', uses: 5, maxUses: 5 };
  heroFrames(world, weapons.bat.frame, new Map([[0, 'attack']]));
  assert.equal(victim.thrownBy, world.hero);
  assert.ok(victim.vx > 5);
  assert.ok(boss.hp < boss.maxHP);
  assert.equal(boss.thrownBy, undefined);
});

test('a bat returns shots flying at the hero and leaves the rest alone', () => {
  const world = arena();
  const shot = { sprite: 'shuriken', x: 135, y: 184, z: 20, vx: -2, vy: 1, facing: -1, ttl: 40 };
  const passing = { ...shot, vx: 2 }, wide = { ...shot, y: 201 }, bomb = { ...shot, sprite: 'firebomb' };
  world.projectiles.push(shot, passing, wide, bomb);
  world.hero.weapon = { kind: 'bat', uses: 5, maxUses: 5 };
  heroFrames(world, weapons.bat.frame, new Map([[0, 'attack']]));
  assert.equal(shot.owner, 'hero');
  assert.equal(world.hero.weapon.uses, 4);
  assert.equal(shot.vx, 3);
  assert.ok([passing, wide, bomb].every(other => !other.owner));
  const foe = makeEnemy('heavy', shot.x + 10, 184, 0, -1);
  world.enemies.push(foe);
  assert.equal(updateProjectile(world, shot), false);
  assert.equal(foe.hp, 46);
});

test('a knife stabs a close foe through a guard and flies at a distant one', () => {
  const { knife } = weapons;
  const near = makeEnemy('blocker', 125, 184, 0, -1);
  const world = arena([near]);
  world.hero.weapon = { kind: 'knife', uses: 3, maxUses: 3 };
  heroFrames(world, knife.close.duration, new Map([[0, 'attack']]));
  assert.equal(near.hp, 42 - knife.close.damage);
  assert.equal(world.projectiles.length, 0);
  assert.equal(world.hero.weapon.uses, 2);
  near.x = 180;
  heroFrames(world, knife.frame, new Map([[0, 'attack']]));
  assert.equal(world.projectiles.length, 1);
});

test('a missed knife lands as a pickup worth one throw; a hit one is spent', () => {
  const world = arena();
  const fly = x => ({ owner: 'hero', sprite: 'knife', move: weapons.knife, x, y: 184, z: 22, vx: 5.8, vy: 0, facing: 1, ttl: 2 });
  const missed = fly(150);
  assert.equal(updateProjectile(world, missed), true);
  assert.equal(updateProjectile(world, missed), false);
  assert.equal(world.drops.length, 1);
  assert.equal(world.drops[0].uses, 1);
  world.enemies.push(makeEnemy('heavy', 156, 184, 0, -1));
  assert.equal(updateProjectile(world, fly(150)), false);
  assert.equal(world.drops.length, 1);
});

test('a knockdown shakes the weapon loose with its uses; a light hit does not', () => {
  const world = arena();
  world.hero.weapon = { kind: 'bat', uses: 2, maxUses: 5 };
  const shot = sprite => ({ sprite, x: 100, y: 184, z: 0, vx: 0, facing: 1, ttl: 9 });
  updateProjectile(world, shot('knife'));
  assert.equal(world.hero.weapon.uses, 2);
  world.hero.invuln = 0;
  world.hero.hp = 1;
  updateProjectile(world, shot('knife'));
  assert.equal(world.hero.weapon, null);
  assert.deepEqual([world.drops[0].sprite, world.drops[0].uses], ['bat', 2]);
});

test('every hero has drawn frames for each weapon attack and carried pose', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const hero of Object.keys(heroes)) {
    const frames = manifest[hero + '_armed'];
    const png = readFileSync(new URL(hero + '_armed.png', root));
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    for (const [kind, move] of Object.entries(weapons)) {
      for (const attack of [move, move.next, move.close].filter(Boolean)) {
        assert.equal(frames[attack.pose].length, attack.steps.length + 1, `${hero}/${attack.pose}`);
      }
      for (const [pose, count] of Object.entries({ idle: 2, walk: 6, jump: 3, dodge: 3, land: 1, dive: 1 })) {
        assert.equal(frames[kind + '_' + pose].length, count, `${hero}/${kind}_${pose}`);
      }
    }
    for (const [x, y, w, h, anchor] of Object.values(frames).flat()) {
      assert.ok(x + w <= width && y + h <= height && anchor >= 0 && anchor <= w);
    }
  }
});

test('thrown knives spend a use on release and hit foes or props, never the hero', () => {
  const world = arena();
  const move = weapons.knife;
  const attack = new Map([[0, 'attack']]);
  const broken = [];
  world.breakProp = prop => broken.push(prop);
  world.hero.weapon = { kind: 'knife', uses: 3, maxUses: 3 };
  heroFrames(world, move.frame - 1, attack);
  assert.equal(world.projectiles.length, 0);
  assert.equal(world.hero.weapon.uses, 3);
  heroFrames(world, 1);
  const [knife] = world.projectiles;
  assert.deepEqual(knife, {
    owner: 'hero', sprite: 'knife', move, x: 122, y: 184, z: 34,
    vx: 5.8, vy: 0, facing: 1, ttl: 55,
  });
  assert.equal(world.hero.weapon.uses, 2);
  const edgeX = knife.x + knife.vx + 9.75;
  const enemy = makeEnemy('heavy', edgeX, 192, 0, -1);
  const misses = [
    makeEnemy('heavy', edgeX + 1, 192, 0, -1),
    makeEnemy('heavy', edgeX, 193, 0, -1),
    { ...enemy, z: 26 },
  ];
  world.enemies = [...misses, enemy];
  world.hero.x = edgeX;
  assert.equal(updateProjectile(world, knife), false);
  assert.equal(enemy.hp, 66 - 18);
  assert.ok(misses.every(foe => foe.hp === 66));
  assert.equal(world.hero.hp, 100);

  heroFrames(world, move.duration - move.frame);
  world.enemies = [];
  heroFrames(world, move.duration, attack);
  const prop = { x: world.hero.x + 40, y: 184, z: 0, sprite: 'barrel' };
  world.props.push(prop);
  const second = world.projectiles[1];
  assert.equal(updateProjectile(world, second), true);
  assert.equal(updateProjectile(world, second), false);
  assert.deepEqual(broken, [prop]);
  assert.equal(prop.broken, true);

  heroFrames(world, move.duration, attack);
  assert.equal(world.hero.weapon, null);
  assert.equal(world.projectiles.length, 3);
  const last = world.projectiles[2];
  world.hero.x = last.x + last.vx;
  assert.equal(updateProjectile(world, last), true);
  assert.equal(world.hero.hp, 100);
});

test('hero and bosses stay within sprite bounds; hero idles when movement is blocked', () => {
  const world = arena();
  world.hero.x = 0;
  heroFrames(world, 2, new Map(), key => key === 'left');
  assert.equal(world.hero.x, spriteInset(world.hero));
  assert.ok(['idle', 'breath'].includes(world.hero.pose));
  world.camera = 250;
  world.lock = {};
  world.hero.x = 570;
  heroFrames(world, 2, new Map(), key => key === 'right');
  assert.equal(world.hero.x, 570 - spriteInset(world.hero));
  assert.ok(['idle', 'breath'].includes(world.hero.pose));
  const boss = makeEnemy('boss', 600, 184, 2, 1);
  updateEnemy(world, boss, 0);
  assert.equal(boss.x, 570 - spriteInset(boss));
  Object.assign(boss, { x: 249, stun: 5 });
  updateEnemy(world, boss, 0);
  assert.equal(boss.x, 250 + spriteInset(boss));
});

test('intact props block straight ground movement and allow sidestepping', () => {
  const world = arena();
  world.props.push({ x: 115, y: 184, sprite: 'crate' });
  heroFrames(world, 8, new Map(), key => key === 'right');
  assert.equal(world.hero.x, 103);
  heroFrames(world, 16, new Map(), key => key === 'right' || key === 'down');
  assert.ok(world.hero.x > 112 && world.hero.y > 190);
});

test('shockwave only damages Axel when the visible ring reaches his lane and distance', () => {
  const world = arena();
  const wave = { x: 150, y: 184, facing: 1, z: 0, life: SHOCK_TICKS, ttl: SHOCK_TICKS };
  updateShockwave(world, wave);
  assert.equal(world.hero.hp, 100);
  for (let age = 1; age < SHOCK_TICKS; age++) {
    wave.ttl--;
    updateShockwave(world, wave);
    if (shockSize(age)[0] < 50) assert.equal(world.hero.hp, 100);
  }
  assert.equal(world.hero.hp, 79);
  assert.ok(wave.connected);
});

const roster = Object.keys(heroes);
function duel(kind, enemies) {
  const world = arena(enemies);
  world.hero = makeHero(100, 184, kind);
  world.defeat = enemy => (world.kills ??= []).push(enemy);
  return world;
}
const right = key => key === 'right';

test('three heroes have distinct combos, jump attacks, throws and specials', () => {
  assert.deepEqual(roster, ['rivet', 'nika', 'goran']);
  for (const part of ['combo', 'air', 'blitz', 'knee', 'throw', 'special']) {
    assert.equal(new Set(roster.map(kind => JSON.stringify(heroes[kind][part]))).size, 3, part);
  }
});

test('every hero lands a four-hit combo and jump attack with their own damage', () => {
  for (const kind of roster) {
    const { combo, air } = heroes[kind];
    const foe = Object.assign(makeEnemy('heavy', 122, 184, 0, -1), { hp: 90 });
    const world = duel(kind, [foe]);
    for (let tick = 0; tick < 110; tick++) {
      world.tick++;
      updateHero(world, nobody, key => key === 'attack' && (tick < 3 || tick === 30));
    }
    assert.equal(foe.hp, 90 - combo.reduce((sum, hit) => sum + hit.damage, 0), kind);
    assert.ok(foe.down, kind);

    const target = makeEnemy('heavy', 134, 184, 0, -1);
    const leap = duel(kind, [target]);
    heroFrames(leap, 45, new Map([[0, 'jump'], [13, 'attack']]));
    assert.equal(target.hp, 66 - air.damage, kind);
    assert.equal(leap.hero.z, 0);
  }
});

test('walking into a foe grabs it and attack throws it to the hero-specific side', () => {
  for (const kind of roster) {
    const move = heroes[kind].throw;
    const foe = makeEnemy('blocker', 118, 184, 0, -1);
    foe.mode = 'approach';
    const world = recording(duel(kind, [foe]));
    heroFrames(world, 1, new Map(), right);
    assert.equal(world.hero.pose, 'grab', kind);
    assert.deepEqual(world.sounds, ['grab']);
    assert.ok(foe.held);
    updateEnemy(world, foe, 0);
    assert.equal(foe.pose, 'hurt');
    heroFrames(world, move.frame + 1, new Map([[0, 'attack']]));
    assert.equal(foe.hp, 42 - move.damage, kind);
    assert.deepEqual(world.sounds, ['grab', 'throw']);
    assert.ok(!foe.held && foe.down);
    assert.equal(Math.sign(foe.vx), move.side, kind);
    heroFrames(world, move.duration);
    assert.equal(world.hero.attack, null);
    assert.equal(world.hero.grab, null);
  }
});

test('holding toward a grabbed foe strikes twice in the clinch, then throws', () => {
  for (const kind of roster) {
    const { knee, throw: toss } = heroes[kind];
    const foe = Object.assign(makeEnemy('blocker', 118, 184, 0, -1), { mode: 'approach', hp: 80 });
    const world = duel(kind, [foe]);
    heroFrames(world, 1, new Map(), right);
    for (let hit = 1; hit <= 2; hit++) {
      heroFrames(world, knee.duration, new Map([[0, 'attack']]), right);
      assert.equal(foe.hp, 80 - hit * knee.damage, kind);
      assert.ok(foe.held && world.hero.grab, kind);
    }
    heroFrames(world, toss.frame, new Map([[0, 'attack']]), right);
    assert.equal(foe.hp, 80 - 2 * knee.damage - toss.damage, kind);
    assert.ok(!foe.held && foe.down && foe.z < 6, kind);
  }
});

test('the third combo hit keeps a foe within reach of the finisher', () => {
  for (const kind of roster) {
    for (const gap of [14, 18, 22]) {
      const foe = Object.assign(makeEnemy('heavy', 100 + gap, 184, 0, -1), { hp: 100 });
      const world = duel(kind, [foe]);
      for (let tick = 0; tick < 110; tick++) {
        world.tick++;
        updateHero(world, nobody, key => key === 'attack' && (tick < 3 || tick === 30));
        if (!foe.down) updateEnemy(world, Object.assign(foe, { cooldown: 99, stun: 12 }), 0);
      }
      assert.equal(foe.hp, 100 - heroes[kind].combo.reduce((sum, hit) => sum + hit.damage, 0), `${kind} from ${gap}`);
    }
  }
});

test('hits mashed during the first clinch strike carry on to the throw', () => {
  const { knee, throw: toss } = heroes.rivet;
  const foe = Object.assign(makeEnemy('blocker', 118, 184, 0, -1), { mode: 'approach', hp: 80 });
  const world = duel('rivet', [foe]);
  heroFrames(world, 1, new Map(), right);
  heroFrames(world, 2 * knee.duration + toss.frame + 2, new Map([[0, 'attack'], [3, 'attack'], [6, 'attack']]), right);
  assert.equal(foe.hp, 80 - 2 * knee.damage - toss.damage);
  assert.ok(!foe.held && foe.down);
});

test('a dash attack stops at a boss instead of passing through', () => {
  for (const kind of roster) {
    for (const gap of [17, 24, 40]) {
      const boss = Object.assign(makeEnemy('boss', 100 + gap, 184, 0, -1), { mode: 'recover', timer: 99 });
      const { hp } = boss;
      const world = duel(kind, [boss]);
      Object.assign(world.hero, { dashTimer: 5, tapDir: 1 });
      heroFrames(world, heroes[kind].blitz.duration, new Map([[0, 'attack']]));
      assert.equal(boss.hp, hp - heroes[kind].blitz.damage, `${kind} from ${gap}`);
    }
  }
});

test('a lethal clinch strike drops the foe and frees the hero', () => {
  const foe = Object.assign(makeEnemy('brawler', 116, 184, 0, -1), { mode: 'approach', hp: 3 });
  const world = duel('nika', [foe]);
  heroFrames(world, 1, new Map(), right);
  heroFrames(world, heroes.nika.knee.duration, new Map([[0, 'attack']]), right);
  assert.deepEqual(world.kills, [foe]);
  assert.ok(!foe.held && foe.down);
  assert.equal(world.hero.grab, null);
  assert.equal(world.hero.attack, null);
});

test('a double tap then attack lunges with the dash move; one tap or a slow second tap does not', () => {
  const run = (kind, steps) => {
    const foe = makeEnemy('heavy', 165, 184, 0, -1);
    const world = duel(kind, [foe]);
    for (let tick = 0; tick < 60; tick++) {
      world.tick++;
      updateHero(world, key => key === 'right' && steps.includes(tick), key => key === 'attack' && tick === steps.at(-1) + 1);
      if (tick === steps.at(-1) + 1) world.first = world.hero.attack?.move;
    }
    return { world, foe };
  };
  for (const kind of roster) {
    const { blitz, combo } = heroes[kind];
    const { world, foe } = run(kind, [0, 1, 5, 6]);
    assert.equal(world.first, blitz, kind);
    assert.equal(foe.hp, 66 - blitz.damage, kind);
    assert.ok(foe.down, kind);
    assert.equal(run(kind, [0, 1, 18, 19]).world.first, blitz, kind);
    assert.equal(run(kind, [0, 1]).world.first, combo[0], kind);
    assert.equal(run(kind, [0, 1, 30, 31]).world.first, combo[0], kind);
  }
});

test('a lethal throw counts as a defeat', () => {
  const foe = makeEnemy('brawler', 116, 184, 0, -1);
  foe.mode = 'approach';
  const world = duel('goran', [foe]);
  heroFrames(world, 1, new Map(), right);
  heroFrames(world, heroes.goran.throw.duration, new Map([[0, 'attack']]));
  assert.equal(foe.hp, 0);
  assert.deepEqual(world.kills, [foe]);
});

test('grab lets go when it times out, the hero jumps or is hit; bosses cannot be grabbed', () => {
  const grabbed = () => {
    const foe = makeEnemy('brawler', 116, 184, 0, -1);
    foe.mode = 'approach';
    const world = duel('rivet', [foe]);
    heroFrames(world, 1, new Map(), right);
    assert.ok(foe.held);
    return { world, foe };
  };
  for (const [frames, taps, setup] of [
    [70, new Map(), () => {}],
    [1, new Map([[0, 'jump']]), () => {}],
    [1, new Map(), hero => { hero.stun = 16; }],
  ]) {
    const { world, foe } = grabbed();
    setup(world.hero);
    heroFrames(world, frames, taps);
    assert.ok(!foe.held);
    assert.equal(world.hero.grab, null);
  }
  const boss = makeEnemy('boss', 116, 184, 0, -1);
  boss.mode = 'approach';
  const world = duel('rivet', [boss]);
  heroFrames(world, 1, new Map(), right);
  assert.equal(world.hero.grab, null);
});

test('specials cost HP, hit both sides and cannot be interrupted', () => {
  for (const kind of roster) {
    const { special } = heroes[kind];
    const front = makeEnemy('heavy', 122, 184, 0, -1);
    const back = makeEnemy('heavy', 80, 184, 0, 1);
    const world = duel(kind, [front, back]);
    const attacker = makeEnemy('brawler', 112, 184, 0, -1);
    Object.assign(attacker, { mode: 'strike', timer: 20 });
    heroFrames(world, 1, new Map([[0, 'special']]));
    updateEnemy(world, attacker, 0);
    assert.equal(world.hero.hp, 100 - special.cost, kind);
    heroFrames(world, special.duration);
    assert.ok(front.hp < 66 && back.hp < 66, kind);
    assert.ok(front.down && back.down, kind);
    assert.equal(world.hero.attack, null);
  }
});

test('windmill strikes three times', () => {
  const foe = makeEnemy('heavy', 120, 184, 0, -1);
  const world = duel('nika', [foe]);
  heroFrames(world, 31, new Map([[0, 'special']]));
  assert.equal(foe.hp, 66 - 3 * heroes.nika.special.damage);
});

test('a special is refused when it would use the last HP', () => {
  const world = duel('rivet', []);
  world.hero.hp = heroes.rivet.special.cost;
  heroFrames(world, 2, new Map([[0, 'special']]));
  assert.equal(world.hero.hp, heroes.rivet.special.cost);
  assert.ok(!world.hero.attack);
});

test('heavy knockback rebounds once per launch from both screen edges', () => {
  for (const [camera, facing, edge] of [[75, -1, 87], [75, 1, 383], [0, -1, 12], [280, 1, 588]]) {
    const foe = makeEnemy('heavy', edge - facing, 184, 0, -facing);
    const world = arena([foe]);
    world.camera = camera;
    if (camera === 75) world.lock = {};
    world.hero.x = edge - facing * 23;
    const labels = [];
    world.particle = (_sprite, _x, _y, _z, label) => labels.push(label);
    heroFrames(world, heroes.rivet.special.frame, new Map([[0, 'special']]));
    assert.ok(foe.down > 0 && Math.sign(foe.vx) === facing);
    updateEnemy(world, foe, 0);
    assert.equal(foe.x, edge);
    assert.equal(foe.vx, -facing * heroes.rivet.special.launch * .65);
    assert.ok(foe.vz >= 3.2 && foe.z >= 2 && foe.wallBounced && foe.bounce);
    assert.deepEqual(labels, ['-10 HP', 'WALL BOUNCE']);
    assert.deepEqual(world.impacts, [['spark', 8], ['block', 3]]);

    foe.vx = facing * 4;
    updateEnemy(world, foe, 0);
    assert.equal(Math.sign(foe.vx), facing);
    assert.equal(labels.length, 2);
    while (foe.z || foe.vz) updateEnemy(world, foe, 0);
    assert.equal(foe.wallBounced, false);
    Object.assign(foe, { x: edge, vx: facing * 3, vz: 3 });
    updateEnemy(world, foe, 0);
    assert.equal(labels.at(-1), 'WALL BOUNCE');
    assert.equal(labels.length, 3);
  }
});

test('grounded, weak, and lethal knockback never rebound, nor does the hero', () => {
  for (const state of [{ z: 0, vz: 0 }, { vx: -1.7 }, { hp: 0 }]) {
    const foe = Object.assign(makeEnemy('heavy', 12, 184, 0, 1), { down: 26, z: 5, vx: -3 }, state);
    const world = arena([foe]);
    updateEnemy(world, foe, 0);
    assert.equal(foe.wallBounced, false);
    assert.ok(foe.vx < 0);
    assert.deepEqual(world.impacts, []);
  }
  const world = arena();
  Object.assign(world.hero, { x: 34, down: 26, z: 5, vx: -3 });
  heroFrames(world, 1);
  assert.equal(world.hero.x, 34);
  assert.ok(world.hero.vx < 0);
  assert.deepEqual(world.impacts, []);
});

test('juggling a launched blocker builds combo, diminishes lift, and caps at four hits until landing', () => {
  const foe = Object.assign(makeEnemy('blocker', 120, 184, 0, -1), { hp: 100, down: 26, z: 6 });
  const world = arena([foe]);
  const labels = [];
  world.particle = (_sprite, _x, _y, _z, label) => labels.push(label);
  const jab = heroes.rivet.combo[0];
  let lift = Infinity;
  for (let hit = 1; hit <= 4; hit++) {
    heroFrames(world, 37, new Map([[0, 'attack']]));
    assert.equal(foe.juggleCount, hit);
    assert.equal(foe.hp, 100 - hit * jab.damage);
    assert.equal(foe.vx, 1.1);
    assert.ok(foe.vz <= lift && foe.vz >= 1.8 && foe.bounce);
    lift = foe.vz;
  }
  heroFrames(world, 37, new Map([[0, 'attack']]));
  assert.equal(foe.hp, 100 - 4 * jab.damage);
  assert.equal(world.combo, 4);
  assert.deepEqual(labels, Array(4).fill('JUGGLE!'));
  while (foe.z || foe.vz) updateEnemy(world, foe, 0);
  assert.equal(foe.juggleCount, 0);
  assert.ok(foe.down > 0);
  foe.x = 120;
  heroFrames(world, 37, new Map([[0, 'attack']]));
  assert.equal(foe.hp, 100 - 4 * jab.damage);
  assert.equal(world.combo, 4);
});

test('a thrown knife can juggle a launched foe, but passes through a grounded downed foe', () => {
  const foe = Object.assign(makeEnemy('heavy', 126, 184, 0, -1), { down: 26 });
  const world = arena([foe]);
  world.hero.weapon = { kind: 'knife', uses: 2, maxUses: 3 };
  for (const height of [0, 6]) {
    foe.z = height;
    heroFrames(world, weapons.knife.duration, new Map([[0, 'attack']]));
    assert.equal(updateProjectile(world, world.projectiles.shift()), height === 0);
    assert.equal(foe.hp, 66 - (height ? weapons.knife.damage : 0));
  }
  assert.equal(foe.juggleCount, 1);
  assert.equal(world.combo, 1);
  assert.equal(world.hero.superMeter, 10);
});

test('Super charges from damage and throws with combo scaling, caps, and ignores blocks and misses', () => {
  const foe = makeEnemy('blocker', 120, 184, 0, -1);
  const world = arena([foe]);
  const { hero } = world;
  const attack = new Map([[0, 'attack']]);
  assert.equal(hero.superMeter, 0);
  assert.equal(hero.maxSuper, SUPER_MAX);
  heroFrames(world, 37, attack);
  foe.x = 200;
  heroFrames(world, 37, attack);
  assert.equal(hero.superMeter, 0);
  assert.equal(world.combo, 0);

  Object.assign(foe, { x: 120, facing: 1 });
  heroFrames(world, 37, attack);
  assert.equal(hero.superMeter, 10);
  heroFrames(world, 37, attack);
  assert.equal(hero.superMeter, 22);
  Object.assign(foe, { x: 116, mode: 'approach' });
  hero.superMeter = SUPER_MAX - 5;
  heroFrames(world, 1, new Map(), right);
  assert.equal(hero.grab?.target, foe);
  heroFrames(world, heroes.rivet.throw.frame, attack);
  assert.equal(world.combo, 3);
  assert.equal(hero.superMeter, SUPER_MAX);
});

test('full Super fires at 1 HP and does not recharge itself on any special hit', () => {
  for (const kind of roster) {
    const foe = makeEnemy('heavy', 120, 184, 0, -1);
    const world = duel(kind, [foe]);
    const { hero } = world;
    const labels = [], sounds = [];
    world.particle = (_sprite, _x, _y, _z, label) => labels.push(label);
    world.sound = sound => sounds.push(sound);
    Object.assign(hero, { hp: 1, superMeter: SUPER_MAX });
    heroFrames(world, 1, new Map([[0, 'special']]));
    assert.equal(hero.hp, 1);
    assert.equal(hero.superMeter, 0);
    assert.deepEqual(labels, ['SUPER!']);
    assert.deepEqual(sounds, ['super']);
    const { special } = heroes[kind];
    heroFrames(world, special.duration, new Map([[0, 'special']]));
    assert.equal(foe.hp, 66 - special.damage * (special.frames?.length ?? 1));
    assert.equal(world.combo, special.frames?.length ?? 1);
    assert.equal(hero.superMeter, 0);
    assert.equal(hero.hp, 1);
    assert.deepEqual(labels, ['SUPER!']);
  }
});

test('a partially charged special keeps its HP cost and charges normally on a hit', () => {
  const foe = makeEnemy('heavy', 120, 184, 0, -1);
  const world = arena([foe]);
  world.hero.superMeter = 40;
  const { special } = heroes.rivet;
  heroFrames(world, 1, new Map([[0, 'special']]));
  assert.equal(world.hero.hp, 100 - special.cost);
  assert.equal(world.hero.superMeter, 40);
  heroFrames(world, special.frame - 1);
  assert.equal(world.hero.superMeter, 50);
});

test('each hero sheet has every move frame and a portrait', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  for (const kind of roster) {
    for (const pose of ['idle', 'walk', 'jab', 'cross', 'hook', 'finish', 'blitz', 'knee', 'dive', 'grab', 'throw', 'special', 'hurt', 'down']) {
      assert.ok(manifest[kind][pose], kind + ' ' + pose);
    }
    assert.ok(manifest.portraits[kind] && manifest.portraits[kind + '_hud']);
  }
});

test('dodge bursts in the held direction with lane drift and protects through its last tick', () => {
  const foe = makeEnemy('brawler', 90, 184, 0, 1);
  const world = arena([foe]);
  const { hero } = world;
  heroFrames(world, 1, new Map([[0, 'dodge']]), key => key === 'left' || key === 'down');
  assert.equal(hero.x, 96.2);
  assert.ok(hero.y > 184);
  assert.equal(hero.dodgeDir, -1);
  assert.ok(hero.invuln >= 14);
  assert.equal(hero.dodgeCooldown, 28);
  const strike = () => {
    Object.assign(foe, { x: hero.x - 10, y: hero.y, mode: 'strike', timer: 20 });
    updateEnemy(world, foe, 0);
  };
  strike();
  assert.equal(hero.hp, 100);
  heroFrames(world, 15);
  assert.equal(hero.dodge, 0);
  strike();
  assert.equal(hero.hp, 100);
  heroFrames(world, 1, new Map([[0, 'dodge']]));
  assert.equal(hero.dodge, 0);
  strike();
  assert.equal(hero.hp, 94);
});

test('dodge cannot start in the air and can be used again once its cooldown expires', () => {
  const world = arena();
  const { hero } = world;
  heroFrames(world, 2, new Map([[0, 'jump'], [1, 'dodge']]));
  assert.ok(hero.z > 0);
  assert.equal(hero.dodgeCooldown, 0);
  heroFrames(world, 40);
  hero.facing = -1;
  heroFrames(world, 1, new Map([[0, 'dodge']]));
  assert.equal(hero.dodgeDir, -1);
  heroFrames(world, 27);
  assert.equal(hero.dodgeCooldown, 1);
  heroFrames(world, 1, new Map([[0, 'dodge']]), key => key === 'right');
  assert.equal(hero.dodgeCooldown, 28);
  assert.equal(hero.dodgeDir, 1);
});

test('combo rank rises at each threshold and stays blank below two hits', () => {
  for (const [from, to, rank] of [[0, 1, ''], [2, 3, 'D'], [4, 6, 'C'], [7, 10, 'B'], [11, 15, 'A'], [16, 24, 'S'], [25, 30, 'SS']]) {
    for (let count = from; count <= to; count++) assert.equal(comboRank(count), rank, String(count));
  }
  for (let count = 31; count <= 34; count++) assert.equal(comboRank(count), 'SS', String(count));
  for (const count of [35, 36, 100]) assert.equal(comboRank(count), 'SSS', String(count));
});

test('hit flash lights a damaged actor, expires, and does not light a guarding foe', () => {
  const foe = makeEnemy('heavy', 122, 184, 0, -1);
  const shield = makeEnemy('blocker', 122, 184, 0, -1);
  const world = arena([foe, shield]);
  assert.equal(foe.hitFlash, 0);
  heroFrames(world, 4, new Map([[0, 'attack']]));
  assert.ok(foe.hitFlash > 0);
  assert.equal(shield.hitFlash, 0);
  for (let tick = 0; tick < 5; tick++) updateEnemy(world, foe, 0);
  assert.equal(foe.hitFlash, 0);
});

function activeFoe(kind, x, y = 184) {
  return Object.assign(makeEnemy(kind, x, y, 0, -1), { mode: 'approach', cooldown: 0 });
}

function enemyFrame(world) {
  world.tick++;
  coordinateEnemies(world);
  world.enemies.forEach((enemy, index) => updateEnemy(world, enemy, index));
  world.projectiles = world.projectiles.filter(projectile => updateProjectile(world, projectile));
}

test('holding toward an expired grab cannot recapture until releasing or leaving grab range', () => {
  for (const reset of ['direction', 'range']) {
    const foe = activeFoe('brawler', 116);
    const world = duel('rivet', [foe]);
    heroFrames(world, 1, new Map(), right);
    assert.equal(world.hero.grab?.target, foe);
    heroFrames(world, 70, new Map(), right);
    assert.equal(world.hero.grab, null);
    assert.equal(foe.held, false);
    heroFrames(world, 2, new Map(), right);
    assert.equal(world.hero.grab, null);
    if (reset === 'range') {
      foe.y += 10;
      heroFrames(world, 1, new Map(), right);
      foe.y = world.hero.y;
    } else heroFrames(world, 1);
    heroFrames(world, 1, new Map(), right);
    assert.equal(world.hero.grab?.target, foe, reset);
  }
});

test('Goran lands all four buffered hits from 22px against a moving heavy', () => {
  for (const coordinated of [false, true]) {
    const foe = makeEnemy('heavy', 122, 184, 0, -1);
    Object.assign(foe, { mode: 'approach', hp: 90 });
    const world = duel('goran', [foe]);
    for (let tick = 0; tick < 95; tick++) {
      world.tick++;
      updateHero(world, nobody, key => key === 'attack' && (tick < 3 || tick === 30));
      if (coordinated) coordinateEnemies(world);
      updateEnemy(world, foe, 0);
    }
    assert.equal(foe.hp, 90 - 12 - 15 - 16 - 30, `coordinated=${coordinated}`);
    assert.ok(foe.down);
  }
});

test('only the closest two ready regulars own attack slots, active attacks retain them, and bosses are exempt', () => {
  const [left, right, waiting, distant, boss] = [
    activeFoe('dasher', 79), activeFoe('dasher', 122), activeFoe('spinner', 145),
    activeFoe('dasher', 170), activeFoe('boss', 140),
  ];
  const world = arena([left, right, waiting, distant, boss]);
  enemyFrame(world);
  assert.deepEqual(world.enemies.map(enemy => enemy.mode), ['wind', 'wind', 'approach', 'approach', 'wind']);
  assert.deepEqual(world.enemies.map(enemy => enemy.slot), [true, true, false, false, undefined]);
  waiting.x = 115;
  enemyFrame(world);
  assert.ok(left.slot && right.slot && !waiting.slot);
  left.hp = 0;
  enemyFrame(world);
  assert.ok(!left.slot && right.slot && waiting.slot);
  world.enemies.length = 0;
  assert.doesNotThrow(() => coordinateEnemies(world));
});

test('flank assignment splits a one-sided group and unslotted enemies circle in a changing mid-range lane', () => {
  const enemies = [160, 165, 170, 174].map(x => activeFoe('brawler', x));
  const world = arena(enemies);
  world.hero.x = 80;
  world.hero.invuln = 1000;
  enemyFrame(world);
  assert.equal(enemies.filter(enemy => enemy.flank < 0).length, 2);
  assert.equal(enemies.filter(enemy => enemy.flank > 0).length, 2);
  world.hero.x = 160;
  const idle = enemies.find(enemy => enemy.flank < 0 && !enemy.slot);
  idle.x = 88;
  const ys = [];
  const xs = [];
  for (let tick = 0; tick < 100; tick++) {
    idle.cooldown = 90;
    enemyFrame(world);
    ys.push(idle.y);
    xs.push(world.hero.x - idle.x);
    assert.equal(idle.mode, 'approach');
  }
  assert.ok(xs.every(x => x >= 58 && x <= 86));
  assert.ok(Math.max(...xs) - Math.min(...xs) > 10);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 8);

  const flankers = [activeFoe('brawler', 192), activeFoe('brawler', 200)];
  const flanking = arena(flankers);
  flanking.hero.x = 145;
  flanking.hero.invuln = 1000;
  for (let tick = 0; tick < 120; tick++) enemyFrame(flanking);
  assert.ok(flankers.some(enemy => enemy.x < flanking.hero.x));
  assert.ok(flankers.some(enemy => enemy.x > flanking.hero.x));
});

test('regular attackers retreat after an attack and close throwers kite instead of winding up', () => {
  const fighter = Object.assign(activeFoe('brawler', 118), { mode: 'strike', timer: 1 });
  const thrower = activeFoe('thrower', 65);
  const world = arena([fighter, thrower]);
  enemyFrame(world);
  assert.equal(fighter.mode, 'retreat');
  assert.equal(thrower.mode, 'retreat');
  enemyFrame(world);
  assert.ok(fighter.x > 118 && fighter.facing === -1);
  assert.ok(thrower.x < 65 && thrower.facing === 1);
  assert.equal(world.projectiles.length, 0);
  for (let tick = 0; tick < 40; tick++) enemyFrame(world);
  assert.equal(fighter.mode, 'approach');
  assert.ok(thrower.x <= 100 - 58);
});

test('a solo thrower moved behind Nika by Monkey Flip kites and throws from its new side', () => {
  const thrower = activeFoe('thrower', 216);
  const world = duel('nika', [thrower]);
  world.hero.x = 200;
  coordinateEnemies(world);
  assert.equal(thrower.flank, 1);
  updateHero(world, right, nobody);
  assert.equal(world.hero.grab?.target, thrower);
  const heroX = world.hero.x;
  for (let tick = 0; tick < 300 && !world.projectiles.length; tick++) {
    updateHero(world, nobody, key => tick === 0 && key === 'attack');
    enemyFrame(world);
  }
  assert.equal(world.hero.x, heroX);
  assert.equal(thrower.hp, 26 - heroes.nika.throw.damage);
  assert.equal(thrower.flank, -1);
  assert.ok(thrower.x <= heroX - 58);
  assert.equal(world.projectiles[0]?.vx, 3.6);
});

test('a grouped thrower assigned the opposite flank can detour and attack from that flank', () => {
  const thrower = Object.assign(activeFoe('thrower', 279), { flank: -1 });
  const brawler = Object.assign(activeFoe('brawler', 280), { flank: 1, cooldown: 1000 });
  const world = arena([thrower, brawler]);
  world.hero.x = 200;
  let crossedAt;
  for (let tick = 0; tick < 300 && !world.projectiles.length; tick++) {
    enemyFrame(world);
    if (thrower.x < world.hero.x) crossedAt ??= Math.abs(world.hero.y - thrower.y);
  }
  assert.ok(crossedAt > 11);
  assert.equal(thrower.flank, -1);
  assert.equal(world.projectiles[0]?.vx, 3.6);
});

test('thrower animates its release and knives hit only overlapping x, lane, and height', () => {
  for (const evade of ['none', 'jump', 'sidestep']) {
    const thrower = activeFoe('thrower', 195);
    const world = arena([thrower]);
    enemyFrame(world);
    assert.equal(thrower.pose, 'wind');
    while (thrower.mode === 'wind') enemyFrame(world);
    assert.equal(thrower.pose, 'throw');
    for (let tick = 0; tick < 5; tick++) enemyFrame(world);
    assert.equal(world.projectiles.length, 1);
    const knife = world.projectiles[0];
    assert.equal(knife.vx, -3.6);
    assert.equal(knife.y, thrower.y);
    if (evade === 'jump') world.hero.z = 28;
    if (evade === 'sidestep') world.hero.y += 16;
    for (let tick = 0; tick < 15; tick++) enemyFrame(world);
    assert.equal(thrower.pose, 'follow');
    assert.equal(thrower.mode, 'retreat');
    assert.equal(world.hero.hp, 100);
    const releaseX = thrower.x;
    enemyFrame(world);
    assert.ok(thrower.x > releaseX && thrower.facing === -1);
    for (let tick = 0; tick < 26; tick++) enemyFrame(world);
    assert.equal(world.hero.hp, evade === 'none' ? 91 : 100, evade);
    if (evade === 'none') assert.equal(world.projectiles.length, 0);
    else {
      knife.ttl = 1;
      assert.equal(updateProjectile(world, knife), false);
    }
  }
});

test('grappler lunges forward, launches on contact, and follows through into retreat', () => {
  const grappler = activeFoe('grappler', 141);
  const world = arena([grappler]);
  enemyFrame(world);
  assert.equal(grappler.pose, 'wind');
  while (grappler.mode === 'wind') enemyFrame(world);
  assert.equal(grappler.pose, 'lunge');
  for (let tick = 0; tick < 8; tick++) enemyFrame(world);
  assert.ok(grappler.x < 115);
  assert.equal(grappler.y, 184);
  assert.equal(world.hero.hp, 82);
  assert.ok(world.hero.down && world.hero.vz > 0);
  for (let tick = 0; tick < 3; tick++) enemyFrame(world);
  assert.equal(grappler.pose, 'follow');
  for (let tick = 0; tick < 5; tick++) enemyFrame(world);
  assert.equal(grappler.mode, 'retreat');
});

test('dodge i-frames let knives pass and grappler lunges miss at point-blank range', () => {
  for (const rolling of [false, true]) {
    const withKnife = arena();
    if (rolling) heroFrames(withKnife, 1, new Map([[0, 'dodge']]));
    const knife = { x: withKnife.hero.x - 5, y: withKnife.hero.y, z: 11, facing: 1, vx: 3.6, ttl: 74 };
    assert.equal(updateProjectile(withKnife, knife), rolling);
    assert.equal(withKnife.hero.hp, rolling ? 100 : 91);

    const grappler = activeFoe('grappler', 116);
    const withGrappler = arena([grappler]);
    if (rolling) heroFrames(withGrappler, 1, new Map([[0, 'dodge']]));
    Object.assign(grappler, { mode: 'lunge', timer: 16, facing: -1, connected: false });
    updateEnemy(withGrappler, grappler, 0);
    assert.equal(grappler.connected, !rolling);
    assert.equal(withGrappler.hero.hp, rolling ? 100 : 82);
    assert.equal(Boolean(withGrappler.hero.down), !rolling);
  }
});

test('spinner sweeps diagonally and can hit behind its facing', () => {
  const spinner = activeFoe('spinner', 170);
  const world = arena([spinner]);
  enemyFrame(world);
  assert.equal(spinner.pose, 'wind');
  while (spinner.mode === 'wind') enemyFrame(world);
  assert.equal(spinner.pose, 'spin');
  enemyFrame(world);
  assert.ok(spinner.x < 170 && spinner.y !== 184);
  assert.equal(world.hero.hp, 100);
  world.hero.x = spinner.x + 10;
  world.hero.y = spinner.y;
  enemyFrame(world);
  assert.ok(spinner.facing === -1 && spinner.x < world.hero.x);
  assert.equal(world.hero.hp, 88);
  for (let tick = 0; tick < 22; tick++) enemyFrame(world);
  assert.equal(spinner.pose, 'follow');
  for (let tick = 0; tick < 6; tick++) enemyFrame(world);
  assert.equal(spinner.mode, 'retreat');
});

test('every regular enemy sheet exists and every frame lies inside its sheet', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const [kind, counts] of Object.entries({
    ...Object.fromEntries(['brawler', 'dasher', 'blocker', 'heavy'].map(name => [name, { walk: 6, attack: 4, idle: 2 }])),
    jumper: { walk: 4, air: 3, idle: 2 },
    ...Object.fromEntries(['thrower', 'grappler', 'spinner'].map(name => [name, { walk: 6, attack: 4, idle: 2 }])),
    ...Object.fromEntries(['lasher', 'bomber', 'skater', 'ronin'].map(name => [name, { walk: 8, attack: 7, idle: 2 }])),
  })) {
    const png = readFileSync(new URL(kind + '.png', root));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    for (const [anim, count] of Object.entries({ ...counts, hurt: 1, down: 1 })) {
      assert.equal(manifest[kind]?.[anim]?.length, count, `${kind}/${anim}`);
      for (const [x, y, w, h, anchor] of manifest[kind][anim]) {
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
        assert.ok(anchor >= 0 && anchor <= w);
      }
    }
  }
});

globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const { enemyFaces, enemyNames, frameFor, moveFrame } = await import('./src/actors.js');

test('each hero has dedicated rising, falling, dodge and landing cels', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const sprite of ['rivet', 'nika', 'goran']) {
    const png = readFileSync(new URL(sprite + '.png', root));
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    const frame = (pose, tick, vz) => frameFor({ sprite, pose, vz }, tick);
    assert.deepEqual([frame('air', 0, 3), frame('air', 0, 1), frame('air', 0, -3)],
      [['jump', 0], ['jump', 1], ['jump', 2]]);
    assert.deepEqual([15, 11, 5, 0].map(dodge => frameFor({ sprite, pose: 'dodge', dodge }, 0)[1]), [0, 1, 2, 2]);
    assert.deepEqual(frame('land', 0), ['land', 0]);
    assert.deepEqual(frame('dive', 0), ['dive', 1]);
    assert.deepEqual(frame('breath', 0), ['idle', 1]);
    for (const [animation, count] of Object.entries({ jump: 3, dodge: 3, land: 1, dive: 6, throw: 6, hook: 6, blitz: 6, knee: 6,
      jab: 6, cross: 6, finish: 6, special: 6, upper: 6, low: 6, power: 6 })) {
      const frames = manifest[sprite][animation];
      assert.equal(frames.length, count, `${sprite}/${animation}`);
      assert.equal(new Set(frames.map(([x, y]) => `${x},${y}`)).size, count);
      for (const [x, y, w, h, anchor] of frames) {
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
        assert.ok(anchor >= 0 && anchor < w);
      }
    }
  }
});

test('each regular enemy has three bounded entry cels per spawn type and selects them in order', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const kind of ['brawler', 'dasher', 'blocker', 'jumper', 'heavy', 'thrower', 'grappler', 'spinner', 'lasher', 'bomber', 'skater', 'ronin']) {
    const png = readFileSync(new URL(kind + '.png', root));
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    for (const animKind of ['manhole', 'window', 'door']) {
      const animation = 'spawn_' + animKind;
      assert.equal(manifest[kind][animation].length, 3);
      for (const [x, y, w, h, anchor] of manifest[kind][animation]) {
        assert.ok(x > 0 && y > 0 && w > 0 && h > 0 && x + w < width && y + h < height);
        assert.ok(anchor >= 0 && anchor < w);
      }
      const enemy = makeEnemy(kind, 120, 184, 0, -1, { animKind });
      for (const [spawnTick, frame] of [[0, 0], [9, 0], [10, 1], [18, 1], [19, 2], [27, 2], [28, 2]]) {
        enemy.spawnTick = spawnTick;
        assert.deepEqual(frameFor(enemy, spawnTick), [animation, frame]);
      }
    }
  }
});

test('hatch, window, and door entries follow distinct paths and return to combat after 28 ticks', () => {
  for (const animKind of ['manhole', 'window', 'door']) {
    const startY = animKind === 'manhole' ? 186 : TOP;
    const endY = animKind === 'manhole' ? startY : TOP + 45;
    const facing = animKind === 'window' ? -1 : 1;
    const enemy = makeEnemy('brawler', 172, animKind === 'manhole' ? startY : GROUND, 0, facing, { animKind, targetY: endY });
    const world = arena([enemy]);
    assert.deepEqual([enemy.x, enemy.y, enemy.spawnTick, enemy.spawnDuration, enemy.invuln], [172, startY, 0, 28, 28]);
    let peakZ = 0;
    for (let tick = 1; tick <= 28; tick++) {
      const { x, y } = enemy;
      world.tick++;
      coordinateEnemies(world);
      updateEnemy(world, enemy, 0);
      assert.equal(enemy.spawnTick, tick);
      assert.ok(enemy.y >= y && enemy.y - y < 3);
      assert.ok(enemy.x <= x && x - enemy.x < 1);
      assert.ok(enemy.z >= 0);
      assert.equal(enemy.telegraph, false);
      assert.equal(enemy.slot, false);
      assert.equal(enemy.flank, undefined);
      assert.equal(enemy.invuln, 28 - tick);
      if (tick < 28) assert.deepEqual([enemy.mode, enemy.pose, enemy.spawnType], ['spawn', 'spawn', animKind]);
      if (animKind === 'manhole' && tick <= 18) assert.equal(enemy.z, 0);
      peakZ = Math.max(peakZ, enemy.z);
    }
    assert.deepEqual([enemy.mode, enemy.pose, enemy.spawnType, enemy.z], ['approach', 'idle', null, 0]);
    assert.equal(enemy.y, endY);
    assert.equal(enemy.x, animKind === 'window' ? 160 : 172);
    if (animKind === 'manhole') assert.ok(peakZ > 5 && peakZ <= 6);
    else assert.equal(peakZ, animKind === 'window' ? 26 : 0);
    assert.equal(world.hero.hp, world.hero.maxHP);
    assert.equal(world.projectiles.length, 0);
    world.hero.x = enemy.x + 16;
    world.hero.y = enemy.y;
    for (let tick = 0; tick < 90 && enemy.mode === 'approach'; tick++) {
      world.tick++;
      coordinateEnemies(world);
      updateEnemy(world, enemy, 0);
    }
    assert.equal(enemy.mode, 'wind', animKind);
  }
  assert.equal(makeEnemy('boss', 172, 184, 0, 1, { animKind: 'door' }).mode, 'entry');
  assert.equal(makeEnemy('heavy', 172, 184, 0, 1).mode, 'entry');
});

test('a spawning enemy cannot be grabbed or hit, but can be hit after landing', () => {
  const enemy = makeEnemy('brawler', 116, 184, 0, -1, { animKind: 'manhole' });
  const world = arena([enemy]);
  heroFrames(world, 1, new Map(), key => key === 'right');
  assert.equal(world.hero.grab, null);
  assert.equal(enemy.mode, 'spawn');
  heroFrames(world, 20, new Map([[0, 'attack']]));
  assert.equal(enemy.hp, enemy.maxHP);
  assert.equal(world.combo, 0);
  for (let i = 0; i < 28; i++) updateEnemy(world, enemy, 0);
  heroFrames(world, 20, new Map([[0, 'attack']]));
  assert.ok(enemy.hp < enemy.maxHP);
});

test('every frame the game can ask for exists in its sheet', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  const check = (name, entity, tick = 0) => {
    const [anim, index] = moveFrame(entity, manifest[name], tick);
    assert.ok(manifest[name][anim]?.[index], `${name} ${entity.pose} ${entity.mode ?? ''} -> ${anim}[${index}]`);
  };
  for (const kind of roster) {
    for (const move of [...heroes[kind].combo, heroes[kind].air, heroes[kind].blitz, heroes[kind].knee, heroes[kind].throw, heroes[kind].special]) {
      for (let tick = 0; tick <= move.duration; tick++) {
        check(kind, { hero: true, sprite: kind, pose: move.pose, attack: { move, tick } });
      }
    }
    for (let tick = 0; tick < 48; tick++) {
      for (const pose of ['idle', 'breath', 'run1', 'run2', 'air', 'land', 'grab', 'dodge', 'hurt', 'down', 'jab', 'special']) {
        check(kind, { sprite: kind, pose }, tick);
      }
    }
  }
  const sheets = {
    boss1: 'boss_dock_king', boss2: 'boss_iron_warden', boss3: 'boss_queen_vex', boss4: 'boss_slag_titan',
    boss5: 'boss_kage_viper', boss6: 'boss_rail_crusher', boss7: 'boss_dr_volt', boss8: 'boss_lord_kronos',
  };
  const enemies = [['brawler'], ['dasher'], ['blocker'], ['jumper'], ['heavy'], ['thrower'], ['grappler'], ['spinner'], ['lasher'], ['bomber'], ['skater'], ['ronin'], ...stages.map((_, stage) => ['boss', stage])];
  for (const [kind, stage] of enemies) {
    const enemy = makeEnemy(kind, 0, 0, stage ?? 0, 1);
    const name = sheets[enemy.sprite] ?? enemy.sprite;
    const attack = { dasher: 'rush', jumper: 'leap', thrower: 'throw', grappler: 'lunge', spinner: 'spin', lasher: 'lash', bomber: 'lob', skater: 'skate', ronin: 'slash' }[kind] ?? 'strike';
    const modes = kind === 'boss'
      ? ['wind', 'rush', 'leap', 'dash', 'guard', 'slam', 'throw', 'spin', 'blink', 'roar'] : ['wind', attack, ...(kind === 'lasher' || kind === 'skater' ? ['strike'] : kind === 'ronin' ? ['parry'] : [])];
    for (let timer = 0; timer < 48; timer++) {
      for (const mode of ['approach', 'recover', 'retreat', ...modes]) {
        for (const pose of ['idle', 'breath', 'run1', 'run2', 'hurt', 'down', 'wind', 'air', 'dive', 'follow', 'cross', 'dash', 'guard', 'roar', 'slam', 'throw', 'spin', 'blink', ...(kind === 'boss' ? ['run3', 'run4'] : []), ...(kind === 'thrower' || kind === 'grappler' || kind === 'spinner' ? ['run3', 'run4', attack] : [])]) {
          check(name, { ...enemy, mode, pose, timer }, timer);
        }
      }
    }
  }
});

test('boss attacks animate through their new moves and hold the follow-through on recovery', () => {
  const at = (sprite, mode, pose, timer, pattern = mode) =>
    frameFor({ kind: 'boss', boss: true, sprite, mode, pose, timer, pattern }, 0).join();
  assert.deepEqual([22, 10, 3].map(timer => at('boss3', 'dash', 'dash', timer)), ['attack,1', 'attack,2', 'attack,3']);
  assert.deepEqual([24, 16, 8].map(timer => at('boss2', 'slam', 'slam', timer)), ['air,1', 'air,2', 'attack,3']);
  assert.equal(at('boss1', 'recover', 'follow', 30, 'rush'), 'attack,3');
  assert.equal(at('boss1', 'recover', 'follow', 30, 'leap'), 'air,2');
  assert.deepEqual([28, 19].map(timer => at('boss4', 'throw', 'throw', timer)), ['attack,1', 'attack,2']);
  assert.equal(at('boss4', 'throw', 'follow', 5), 'attack,3');
  assert.deepEqual([22, 10, 3].map(timer => at('boss5', 'dash', 'dash', timer)), ['attack,1', 'attack,2', 'attack,3']);
  assert.deepEqual([27, 18, 4].map(timer => at('boss6', 'rush', 'cross', timer)), ['attack,1', 'attack,2', 'attack,3']);
  assert.deepEqual([32, 24].map(timer => at('boss6', 'spin', 'spin', timer)), ['attack,1', 'attack,2']);
  assert.equal(at('boss6', 'spin', 'follow', 5), 'attack,3');
  assert.deepEqual([19, 11].map(timer => at('boss7', 'blink', 'blink', timer)), ['attack,1', 'attack,2']);
  assert.equal(at('boss7', 'blink', 'follow', 5), 'attack,3');
  assert.deepEqual([24, 16, 8].map(timer => at('boss8', 'slam', 'slam', timer)), ['air,1', 'air,2', 'attack,3']);
  assert.equal(at('boss8', 'roar', 'roar', 30), 'attack,0');
  for (const sprite of ['boss4', 'boss7', 'boss8']) {
    const frames = [['air', 5], ['air', 1], ['dive', -3]].map(([pose, vz]) =>
      frameFor({ kind: 'boss', boss: true, sprite, mode: 'leap', pose, vz }, 0));
    assert.deepEqual(frames, [['air', 0], ['air', 1], ['air', 2]], sprite);
    assert.equal(at(sprite, 'recover', 'follow', 30, 'leap'), 'air,2');
  }
  const volleys = [28, 19, 13, 10].map(timer =>
    frameFor({ kind: 'boss', boss: true, sprite: 'boss8', phase: 2, mode: 'throw', pose: 'throw', timer }, 0)[1]);
  assert.deepEqual(volleys, [1, 2, 1, 2]);
});

test('all upgraded enemies breathe and walk through six frames independent of the run pose', () => {
  for (const sprite of ['thrower', 'grappler', 'spinner', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8']) {
    assert.deepEqual(frameFor({ sprite, pose: 'idle' }, 0), ['idle', 0]);
    assert.deepEqual(frameFor({ sprite, pose: 'breath' }, 20), ['idle', 1]);
    const walk = [];
    for (let tick = 0; tick <= 48; tick++) {
      const pose = 'run' + (1 + tick % 4);
      const [anim, frame] = frameFor({ sprite, pose }, tick);
      assert.equal(anim, 'walk');
      assert.deepEqual(frameFor({ sprite, pose: 'run1' }, tick), [anim, frame]);
      if (frame !== walk.at(-1)) walk.push(frame);
    }
    assert.deepEqual(walk.slice(0, 7), [0, 1, 2, 3, 4, 5, 0], sprite);
  }
});

test('thrower, grappler and spinner step through windup, motion, impact and follow-through', () => {
  for (const [sprite, mode, start, impact] of [
    ['thrower', 'throw', 20, 15], ['grappler', 'lunge', 16, 15], ['spinner', 'spin', 30, 24],
  ]) {
    const at = (phase, pose, timer) => frameFor({ kind: sprite, sprite, mode: phase, pose, timer }, 0);
    assert.deepEqual(at('wind', 'wind', 10), ['attack', 0]);
    assert.deepEqual(at(mode, mode, start), ['attack', 1]);
    assert.deepEqual(at(mode, mode, impact), ['attack', 2]);
    assert.deepEqual(at(mode, 'follow', 5), ['attack', 3]);
    assert.deepEqual(at('retreat', 'follow', 18), ['attack', 3]);
  }
});

test('walk cycles step through every frame and swings land on the impact frame', () => {
  for (const kind of roster) {
    const walk = new Set();
    for (let tick = 0; tick < 48; tick++) walk.add(frameFor({ sprite: kind, pose: 'run1' }, tick)[1]);
    assert.equal(walk.size, 6, kind);
    const { combo, upper, low, power, blitz, knee, special } = heroes[kind];
    for (const move of [...combo, upper, low, power, blitz, knee, special]) {
      const at = tick => frameFor({ hero: true, sprite: kind, pose: move.pose, attack: { move, tick } }, 0)[1];
      assert.deepEqual([at(0), at(move.frame - 1), at(move.frame), at(move.duration - 1)], [0, 1, 2, 5], kind);
      assert.equal(new Set(Array.from({ length: move.duration - 1 }, (_, i) => at(i + 1))).size, 6);
    }
  }
});

test('eight distinct stages have valid props, regular waves, and a final boss zone', () => {
  assert.equal(stages.length, 8);
  for (const key of ['name', 'district', 'boss']) assert.equal(new Set(stages.map(stage => stage[key])).size, 8);
  const kinds = new Set();
  const lootKinds = ['pizza', 'chicken', ...Object.keys(weapons), ...Object.keys(scoreBonuses)];
  const seenLoot = new Set();
  for (const [i, stage] of stages.entries()) {
    assert.ok(stage.length > (stages[i - 1]?.length ?? VIEW_W));
    const stageLoot = new Set();
    for (const [x, y, prop, loot] of stage.props) {
      assert.ok(x > 0 && x < stage.length && y >= TOP && y <= BOTTOM);
      assert.ok(['crate', 'barrel'].includes(prop) && lootKinds.includes(loot));
      stageLoot.add(loot);
      seenLoot.add(loot);
    }
    assert.ok(['pizza', 'chicken'].some(loot => stageLoot.has(loot)));
    assert.ok(Object.keys(weapons).some(loot => stageLoot.has(loot)));
    assert.ok(Object.keys(scoreBonuses).some(loot => stageLoot.has(loot)));
    for (const [j, zone] of stage.zones.entries()) {
      assert.ok(zone.at > (stage.zones[j - 1]?.at ?? 0) && zone.at < stage.length);
      if (j === stage.zones.length - 1) assert.deepEqual(zone.waves, [['boss']]);
      else for (const wave of zone.waves) {
        assert.ok(wave.length > 0 && wave.length <= 3 && !wave.includes('boss'));
        wave.forEach(kind => kinds.add(kind));
      }
    }
    assert.equal(makeEnemy('boss', 100, 184, i, -1).sprite, 'boss' + (i + 1));
  }
  assert.equal(kinds.size, 12);
  assert.deepEqual(seenLoot, new Set(lootKinds));
  assert.ok(Object.hasOwn(weapons, stages[0].props[0][3]));
  assert.ok(Object.hasOwn(scoreBonuses, stages[0].props[1][3]));
});

test('every stage paces six short fights around a named mini-boss, supplies and a quiet stretch before the boss', () => {
  const names = new Set();
  for (const { name, zones, areas, props, rest, hazards, ambushes } of stages) {
    const fights = zones.slice(0, -1), boss = zones.at(-1).at;
    assert.equal(fights.length, 6, name);
    for (const { at, waves } of fights) assert.ok(waves.flat().length >= 3 && waves.flat().length <= 5, `${name} at ${at}`);
    assert.deepEqual(fights.flatMap(({ mini }, i) => mini ? i : []), [3], name);
    names.add(fights[3].mini);
    assert.equal(areas.length, 3);
    assert.deepEqual(areas.map((_, i) => fights.filter(({ at }) => areaAt({ areas }, at) === i).length), [2, 3, 1], name);
    for (const [i, { at }] of fights.entries()) {
      const next = zones[i + 1].at;
      assert.ok(props.some(([x]) => x > at && x < next + 160), `${name} has nothing to break after fight ${i + 1}`);
    }
    // Nothing fights or shocks anyone between the last fight and the boss, and there is food.
    assert.ok(rest > fights[5].at + 100 && boss - rest >= 350, name);
    const supplies = props.filter(([x]) => x > rest && x < boss);
    assert.ok(supplies.some(([, , , loot]) => ['pizza', 'chicken'].includes(loot)), name);
    assert.ok(supplies.some(([, , , loot]) => Object.hasOwn(weapons, loot)), name);
    assert.ok(ambushes.every(({ at }) => at < rest), name);
    assert.ok(hazards.every(({ type, x }) => type === 'train' || x < rest || x > boss), name);
    for (const [x, y] of props) {
      assert.ok(!hazards.some(pit => pit.type === 'pit' && x > pit.x - 12 && x < pit.x + pit.w + 12 && y >= pit.y - 6 && y <= pit.y + pit.h + 6), `${name} prop at ${x} hangs over a pit`);
      assert.ok(!hazards.some(train => train.type === 'train' && Math.abs(train.y - y) <= train.laneHalf + 4), `${name} prop at ${x} stands on the rails`);
    }
  }
  assert.equal(names.size, 8);
});

test('all eight boss PNG sheets are registered and every frame lies inside its sheet', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  const bosses = ['dock_king', 'iron_warden', 'queen_vex', 'slag_titan', 'kage_viper', 'rail_crusher', 'dr_volt', 'lord_kronos'];
  for (const name of bosses) {
    const file = 'boss_' + name;
    const png = readFileSync(new URL(file + '.png', root));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    const counts = { walk: 6, attack: 4, air: 3 };
    for (const [anim, count] of Object.entries({ ...counts, idle: 2, hurt: 1, down: 1 })) {
      assert.equal(manifest[file]?.[anim]?.length, count, `${file}/${anim}`);
      for (const [x, y, w, h, anchor] of manifest[file][anim]) {
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && anchor >= 0 && anchor <= w);
        assert.ok(x + w <= png.readUInt32BE(16) && y + h <= png.readUInt32BE(20));
      }
    }
  }
});

function bossArena(stage, turn = 0) {
  const boss = makeEnemy('boss', 164, 184, stage, -1);
  Object.assign(boss, { mode: 'approach', cooldown: 0, turn });
  const world = arena([boss]);
  const signals = [];
  world.shockwave = (...args) => signals.push(['shock', ...args]);
  world.particle = (...args) => signals.push(args);
  const tick = () => { world.tick++; updateEnemy(world, boss, 0); };
  const wind = () => {
    tick();
    assert.equal(boss.mode, 'wind');
    for (let frame = 0; frame < 50 && boss.mode === 'wind'; frame++) tick();
  };
  return { boss, world, signals, tick, wind };
}

test('each boss selects its own attack sequence through the approach and windup', () => {
  const moves = [
    ['rush', 'leap'], ['rush', 'slam', 'guard'], ['dash', 'leap'], ['leap', 'throw', 'rush'],
    ['throw', 'dash'], ['rush', 'spin'], ['throw', 'blink', 'leap'], ['rush', 'throw'],
  ];
  moves.forEach((sequence, stage) => {
    [...sequence, sequence[0]].forEach((move, turn) => {
      const { boss, wind } = bossArena(stage, turn);
      wind();
      assert.equal(boss.mode, move);
    });
  });
});

test('bosses guard, weave, fire distinct shots, spin and blink', () => {
  const guard = bossArena(1, 2);
  guard.wind();
  guard.boss.x = 122;
  const hp = guard.boss.hp;
  heroFrames(guard.world, 6, new Map([[0, 'attack']]));
  assert.equal(guard.boss.hp, hp);
  assert.ok(guard.signals.some(([kind, , , , value]) => kind === 'label' && value === 'GUARD'));

  const dash = bossArena(2);
  dash.wind();
  const y = dash.boss.y;
  dash.tick();
  assert.ok(dash.boss.y > y);
  for (let i = 0; i < 12; i++) dash.tick();
  assert.ok(dash.boss.y < y);

  for (const [stage, turn, sprite, count] of [[3, 1, 'molten', 1], [4, 0, 'shuriken', 3], [6, 0, 'volt', 3], [7, 1, 'energy', 1]]) {
    const shot = bossArena(stage, turn);
    recording(shot.world);
    shot.wind();
    for (let i = 0; i < 10; i++) shot.tick();
    assert.deepEqual(shot.world.projectiles.map(p => p.sprite), Array(count).fill(sprite));
    assert.deepEqual(shot.world.sounds, ['charge', sprite]);
  }

  const spin = bossArena(5, 1);
  spin.wind();
  spin.world.hero.x = 169;
  spin.tick();
  assert.equal(spin.world.hero.hp, 82);
  assert.notEqual(spin.boss.spinY, 0);

  const blink = bossArena(6, 1);
  blink.wind();
  for (let i = 0; i < 8; i++) blink.tick();
  assert.ok(blink.boss.x < blink.world.hero.x);
  assert.notEqual(blink.boss.y, blink.world.hero.y);
});

test('the final boss roars once per threshold, changes attacks and cannot be hit mid-transition', () => {
  const { boss, world, signals, tick, wind } = bossArena(7, 1);
  assert.equal(boss.phase, 1);
  boss.hp = Math.floor(boss.maxHP * .66) + 1;
  wind();
  assert.equal(boss.mode, 'throw');
  boss.hp--;
  tick();
  assert.equal(boss.phase, 2);
  assert.equal(boss.mode, 'roar');
  assert.ok(boss.invuln);
  boss.x = 121;
  const hp = boss.hp;
  heroFrames(world, 6, new Map([[0, 'attack']]));
  assert.equal(boss.hp, hp);
  for (let i = 0; i < 38; i++) tick();
  assert.equal(boss.invuln, 0);
  Object.assign(boss, { mode: 'approach', cooldown: 0, turn: 1 });
  wind();
  for (let i = 0; i < 20; i++) tick();
  assert.equal(world.projectiles.length, 2);
  boss.hp = Math.floor(boss.maxHP * .33);
  tick();
  assert.equal(boss.phase, 3);
  for (let i = 0; i < 38; i++) tick();
  assert.deepEqual(signals.filter(signal => signal[0] === 'label').map(signal => signal[4]), ['PHASE 2', 'FINAL PHASE']);
  assert.deepEqual(signals.filter(signal => signal[0] === 'shock').map(signal => signal[3]), [true, true]);
  assert.equal(boss.invuln, 0);
  Object.assign(boss, { mode: 'approach', cooldown: 0, turn: 1 });
  wind();
  assert.equal(boss.mode, 'blink');
});

test('enemy accents follow the windup and contact countdown, never covering a hit reaction', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  const at = (kind, mode, timer, pose = mode) => moveFrame({ kind, sprite: kind, mode, timer, pose }, manifest[kind], 0);
  for (const [kind, mode, contact] of [
    ['brawler', 'strike', 7], ['heavy', 'strike', 12], ['blocker', 'strike', 12], ['thrower', 'throw', 15],
    ['lasher', 'lash', 7], ['bomber', 'lob', 35], ['ronin', 'slash', 13],
  ]) {
    assert.notEqual(at(kind, 'wind', 9)[0], 'coil');
    assert.deepEqual(at(kind, 'wind', 8), ['coil', 0]);
    assert.notEqual(at(kind, mode, contact + 1)[0], 'drive');
    assert.deepEqual(at(kind, mode, contact), ['drive', 0]);
    assert.deepEqual(at(kind, mode, contact - 3), ['drive', 0]);
    assert.deepEqual(at(kind, mode, contact - 6), ['brake', 0]);
    assert.deepEqual(at(kind, mode, contact, 'hurt'), ['hurt', 0]);
  }
  assert.notEqual(at('lasher', 'lash', 7, 'follow')[0], 'drive');
  assert.deepEqual(at('skater', 'strike', 12), ['attack', 5]);
  assert.deepEqual(at('skater', 'skate', 54), ['drive', 0]);
  for (let timer = 64; timer > 0; timer--) {
    assert.equal(at('skater', 'skate', timer)[0] === 'brake', timer <= 30 && timer > 26, 'skate ' + timer);
  }
  assert.deepEqual(at('dasher', 'rush', 3), ['drive', 0]);
  assert.deepEqual(at('dasher', 'retreat', 30, 'cross'), ['brake', 0]);
  assert.deepEqual(at('jumper', 'wind', 5), ['coil', 0]);
  const boss = { ...makeEnemy('boss', 100, 184, 0, 1), pose: 'wind', mode: 'wind', pattern: 'leap', timer: 6 };
  assert.deepEqual(moveFrame(boss, manifest.boss_dock_king, 0), ['crouch', 0]);
});

test('Jumper settles into recoil on the landing tick before walking away', () => {
  const { jumper: frames } = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  const jumper = Object.assign(makeEnemy('jumper', 180, 184, 0, -1), {
    mode: 'leap', pose: 'dive', leapX: -1, leapY: 0, z: 1, vz: -4,
  });
  const world = arena([jumper]);
  updateEnemy(world, jumper, 0);
  assert.equal(jumper.mode, 'retreat');
  assert.deepEqual(moveFrame(jumper, frames, 0), ['brake', 0]);
  updateEnemy(world, jumper, 0);
  assert.equal(moveFrame(jumper, frames, 1)[0], 'walk');
});

test('redrawn bosses show their own frames for their signature moves', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  const boss = (sprite, mode, timer, pose = mode) => ({ kind: 'boss', boss: true, sprite, mode, pose, timer });
  for (const [sprite, name, mode] of [
    ['boss2', 'iron_warden', 'guard'], ['boss5', 'kage_viper', 'throw'], ['boss6', 'rail_crusher', 'spin'],
    ['boss8', 'lord_kronos', 'blink'], ['boss8', 'lord_kronos', 'spin'],
    ['boss4', 'slag_titan', 'throw'], ['boss5', 'kage_viper', 'dash'], ['boss7', 'dr_volt', 'throw'],
    ['boss7', 'dr_volt', 'blink'], ['boss8', 'lord_kronos', 'throw'], ['boss8', 'lord_kronos', 'roar'],
  ]) {
    const frames = manifest['boss_' + name];
    const [anim, index] = moveFrame(boss(sprite, mode, 3), frames, 0);
    assert.equal(anim, mode, name);
    assert.ok(frames[anim][index], `${name} ${mode}`);
    assert.equal(moveFrame(boss(sprite, mode, 3, 'hurt'), frames, 0)[0], 'hurt');
  }
  assert.deepEqual(moveFrame(boss('boss1', 'dash', 3), manifest.boss_dock_king, 0), ['attack', 3]);
  assert.equal(manifest.boss_portraits.length, 8);
});

test('lasher whips from range, drags the hero in, then kicks unless the hero dodges', () => {
  for (const dodging of [false, true]) {
    const lasher = activeFoe('lasher', 175);
    const world = arena([lasher]);
    enemyFrame(world);
    assert.equal(lasher.pattern, 'lash');
    while (lasher.mode === 'wind') enemyFrame(world);
    while (!lasher.connected) enemyFrame(world);
    assert.equal(world.hero.hp, 92);
    assert.ok(world.hero.vx > 0 && !world.hero.down);
    while (lasher.mode === 'lash') {
      heroFrames(world, 1, dodging && lasher.timer < 14 ? new Map([[0, 'dodge']]) : undefined);
      enemyFrame(world);
      if (lasher.timer === 15) assert.ok(lasher.x - world.hero.x < 36);
    }
    assert.equal(world.hero.hp, dodging ? 92 : 81);
    assert.equal(lasher.mode, 'retreat');
  }
});

test('lasher whip misses a sidestep and point-blank range, where she kicks instead', () => {
  const sidestep = activeFoe('lasher', 175);
  const world = arena([sidestep]);
  Object.assign(sidestep, { mode: 'lash', timer: 33, connected: false });
  world.hero.y = 194;
  enemyFrame(world);
  assert.equal(world.hero.hp, 100);
  const close = activeFoe('lasher', 124);
  const melee = arena([close]);
  enemyFrame(melee);
  assert.equal(close.pattern, 'strike');
  while (close.mode !== 'retreat') enemyFrame(melee);
  assert.equal(melee.hero.hp, 89);
});

test('bomber lobs onto the marked spot and leaves a fire that burns out and can be jumped', () => {
  const bomber = activeFoe('bomber', 210);
  const world = arena([bomber]);
  while (!world.projectiles.length) enemyFrame(world);
  const [bomb] = world.projectiles;
  const edge = arena();
  edge.hero.x = 117;
  edge.projectiles = [{ ...bomb, ttl: 1 }];
  enemyFrame(edge);
  assert.equal(edge.hero.hp, 100);
  assert.deepEqual([bomb.sprite, bomb.landingX, bomb.landingY], ['firebomb', 100, 184]);
  world.hero.x = 40;
  world.enemies = [];
  let peak = 0;
  while (bomb.sprite === 'firebomb') {
    enemyFrame(world);
    peak = Math.max(peak, bomb.z);
  }
  assert.ok(peak > 70);
  assert.deepEqual([bomb.sprite, bomb.x, bomb.y, bomb.z], ['fire', 100, 184, 0]);
  assert.equal(world.hero.hp, 100);
  for (let tick = 0; tick < 12; tick++) enemyFrame(world);
  Object.assign(world.hero, { x: 100, z: 20 });
  enemyFrame(world);
  assert.equal(world.hero.hp, 100);
  world.hero.z = 0;
  enemyFrame(world);
  enemyFrame(world);
  assert.equal(world.hero.hp, 94);
  for (let tick = 0; tick < 100; tick++) enemyFrame(world);
  assert.equal(world.projectiles.length, 0);
});

test('skater rams past the hero, brakes, and comes back for a second pass on the new lane', () => {
  const skater = activeFoe('skater', 200);
  const world = arena([skater]);
  world.hero.x = 130;
  enemyFrame(world);
  assert.equal(skater.pattern, 'skate');
  while (skater.mode === 'wind') enemyFrame(world);
  world.hero.y = 200;
  while (skater.timer > 38) enemyFrame(world);
  assert.equal(world.hero.hp, 100);
  assert.ok(skater.x < world.hero.x);
  while (skater.timer > 26) enemyFrame(world);
  assert.equal(skater.facing, 1);
  while (skater.mode === 'skate') enemyFrame(world);
  assert.equal(world.hero.hp, 90);
});

test('ronin parry counters a light hit but breaks on a finisher or a grab', () => {
  const parrying = () => Object.assign(activeFoe('ronin', 122), { mode: 'parry', pose: 'parry', timer: 40 });
  const ronin = parrying();
  const world = arena([ronin]);
  heroFrames(world, 5, new Map([[0, 'attack']]));
  assert.equal(ronin.hp, 48);
  assert.equal(ronin.mode, 'slash');
  while (ronin.mode === 'slash') enemyFrame(world);
  assert.equal(world.hero.hp, 83);

  const broken = parrying();
  const finisher = arena([broken]);
  finisher.hero.attack = { move: heroes.rivet.combo[3], tick: 6, hit: new Set() };
  heroFrames(finisher, 1);
  assert.equal(broken.hp, 48 - 23);
  assert.ok(broken.down);

  const seized = parrying();
  const grab = arena([seized]);
  seized.x = 114;
  heroFrames(grab, 1, undefined, key => key === 'right');
  assert.ok(seized.held);
});

test('ronin slashes on his own when nobody tests the parry', () => {
  const ronin = activeFoe('ronin', 135);
  const world = arena([ronin]);
  const seen = [];
  for (let tick = 0; tick < 110; tick++) {
    enemyFrame(world);
    if (ronin.mode !== seen.at(-1)) seen.push(ronin.mode);
  }
  assert.deepEqual(seen.slice(0, 4), ['wind', 'parry', 'slash', 'retreat']);
  assert.equal(world.hero.hp, 83);
});

test('the newer enemies walk through eight frames and use at least six attack frames', () => {
  const modes = { lasher: ['lash', 'strike'], bomber: ['wind', 'lob'], skater: ['wind', 'skate', 'strike'], ronin: ['parry', 'slash'] };
  for (const [kind, list] of Object.entries(modes)) {
    const walk = new Set(), attack = new Set();
    for (let tick = 0; tick < 64; tick++) walk.add(frameFor({ kind, sprite: kind, pose: 'run1' }, tick)[1]);
    for (const mode of [...list, 'wind']) {
      for (let timer = 0; timer < 64; timer++) attack.add(frameFor({ kind, sprite: kind, mode, pose: mode, timer }, 0)[1]);
    }
    assert.equal(walk.size, 8, kind);
    assert.ok(attack.size >= 6, `${kind} ${[...attack]}`);
  }
});

test('every hero can dodge the counter their own jab provoked, and sidestep then roll through the skater', () => {
  for (const kind of ['rivet', 'nika', 'goran']) {
    const ronin = Object.assign(activeFoe('ronin', 122), { mode: 'parry', pose: 'parry', timer: 40 });
    const world = arena([ronin]);
    world.hero = makeHero(100, 184, kind);
    heroFrames(world, 1, new Map([[0, 'attack']]));
    for (let tick = 0; tick < 40; tick++) {
      heroFrames(world, 1, ronin.mode === 'slash' && ronin.timer < 20 ? new Map([[0, 'dodge']]) : undefined);
      enemyFrame(world);
    }
    assert.equal(ronin.hp, 48, kind);
    assert.equal(world.hero.hp, 100, kind);
  }
  const skater = activeFoe('skater', 200);
  const world = arena([skater]);
  world.hero.x = 130;
  enemyFrame(world);
  let rolled = false;
  while (['wind', 'skate'].includes(skater.mode)) {
    const returning = skater.mode === 'skate' && skater.timer <= 26;
    const roll = returning && !rolled && world.hero.x - skater.x < 24;
    rolled ||= roll;
    heroFrames(world, 1, roll ? new Map([[0, 'dodge']]) : undefined, key => !returning && key === 'down');
    enemyFrame(world);
  }
  assert.ok(rolled);
  assert.equal(world.hero.hp, 100);
});

function recording(world) {
  world.labels = [];
  world.sounds = [];
  world.particle = (_sprite, _x, _y, _z, label) => { if (label) world.labels.push(label); };
  world.sound = name => world.sounds.push(name);
  return world;
}

test('slipping a hit early in a dodge charges super and slows time once', () => {
  for (const [delay, perfect, invuln = 0] of [[2, true], [13, false], [2, false, 40]]) {
    const enemy = makeEnemy('brawler', 118, 184, 0, -1);
    const world = recording(arena([enemy]));
    const { hero } = world;
    hero.invuln = invuln;
    updateHero(world, nobody, key => key === 'dodge');
    for (let i = 0; i < delay; i++) updateHero(world, nobody, () => false);
    for (let i = 0; i < 2; i++) {
      Object.assign(enemy, { x: hero.x + 18, y: hero.y, mode: 'strike', timer: 20 });
      updateEnemy(world, enemy, 0);
    }
    assert.equal(hero.hp, 100);
    assert.equal(hero.superMeter, perfect ? 20 : 0);
    assert.equal(world.labels.filter(label => label === 'PERFECT!').length, perfect ? 1 : 0);
    assert.equal(world.slowMo > 0, perfect);
  }
});

test('a thrown body bowls over the foes behind it but spares held and distant ones', () => {
  const thrown = makeEnemy('brawler', 115, 184, 0, -1);
  const behind = makeEnemy('brawler', 145, 186, 0, -1);
  const farLane = makeEnemy('brawler', 145, 205, 0, -1);
  for (const enemy of [thrown, behind, farLane]) enemy.mode = 'approach';
  const world = recording(arena([thrown, behind, farLane]));
  const { hero } = world;
  hero.grab = { target: thrown, timer: 70 };
  thrown.held = true;
  updateHero(world, nobody, key => key === 'attack');
  let knocked = false;
  for (let i = 0; i < 60; i++) {
    updateHero(world, nobody, () => false);
    updateEnemy(world, thrown, 0);
    if (behind.down) knocked = true;
    updateEnemy(world, behind, 1);
  }
  assert.ok(knocked);
  assert.equal(behind.hp, 20);
  assert.equal(farLane.hp, 30);
  assert.equal(world.combo, 2);
  assert.ok(world.labels.includes('STRIKE!'));
});

test('knockdowns fly, thud on the floor, lie flat and rise facing the blow', () => {
  const enemy = makeEnemy('brawler', 121, 184, 0, 1);
  enemy.mode = 'approach';
  enemy.hp = 60;
  const world = recording(arena([enemy]));
  let thuds = 0;
  world.thud = () => { thuds++; };
  heroFrames(world, 58, new Map([[0, 'attack'], [9, 'attack'], [25, 'attack'], [42, 'attack']]));
  assert.ok(enemy.down);
  assert.equal(enemy.facing, -1);
  const seen = [];
  while (enemy.down) {
    updateEnemy(world, enemy, 0);
    const [anim] = frameFor(enemy, 0);
    if (enemy.down && seen.at(-1) !== anim) seen.push(anim);
  }
  assert.deepEqual(seen, ['fly', 'down', 'rise']);
  assert.equal(thuds, 1);
  assert.equal(frameFor({ ...enemy, pose: 'down', z: 0, vz: 0, hp: 0, down: 5 }, 0)[0], 'down');
});

test('body blows and head hits use different recoil poses, and dangerous windups are audible', () => {
  const enemy = makeEnemy('heavy', 121, 184, 0, -1);
  const world = recording(arena([enemy]));
  const poses = [];
  world.impact = () => poses.push(enemy.reaction);
  heroFrames(world, 24, new Map([[0, 'attack'], [9, 'attack']]));
  assert.deepEqual(poses, ['hurt', 'gut']);
  assert.ok(world.sounds.includes('whoosh'));
  for (const [kind, cue] of [['heavy', 'charge'], ['dasher', 'tell'], ['brawler', undefined]]) {
    const foe = makeEnemy(kind, 118, 184, 0, -1);
    Object.assign(foe, { mode: 'approach', cooldown: 0 });
    const scene = recording(arena([foe]));
    updateEnemy(scene, foe, 0);
    assert.equal(foe.mode, 'wind');
    assert.equal(scene.sounds[0], cue);
  }
});

test('every fighter has hand-posed reaction frames inside its sheet', () => {
  const root = new URL('./assets/sprites/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const [name, frames] of Object.entries(manifest)) {
    if (!frames.walk) continue;
    const png = readFileSync(new URL(name + '.png', root));
    for (const pose of ['gut', 'fly', 'down', 'rise']) {
      const [x, y, w, h, anchor] = frames[pose][0];
      assert.ok(x >= 0 && y >= 0 && x + w <= png.readUInt32BE(16) && y + h <= png.readUInt32BE(20), `${name}/${pose}`);
      assert.ok(anchor > 0 && anchor < w, `${name}/${pose}`);
    }
    const [, , w, h] = frames.down[0];
    assert.ok(w > h * 1.8, `${name} lies flat`);
    assert.ok(frames.rise[0][3] < frames.idle[0][3], `${name} rises from a knee`);
  }
});

test('every enemy in the waves has a name and a face for the health panel', () => {
  for (const kind of new Set(stages.flatMap(stage => stage.zones.flatMap(zone => zone.waves.flat())))) {
    if (kind !== 'boss') assert.ok(enemyNames[kind] && enemyFaces[kind], kind);
  }
});

test('walking into a foe from above or below grabs it, but a foe on another lane is passed', () => {
  for (const [key, y, grabs] of [['down', 160, true], ['up', 206, true], ['right', 175, false]]) {
    const foe = makeEnemy('brawler', key === 'right' ? 130 : 105, 184, 0, -1);
    foe.mode = 'approach';
    const world = arena([foe]);
    world.hero.y = y;
    for (let tick = 0; tick < 30 && !world.hero.grab; tick++) heroFrames(world, 1, undefined, held => held === key);
    assert.equal(world.hero.grab?.target, grabs ? foe : undefined, key);
    if (grabs) assert.equal(world.hero.facing, 1, 'the hero turns to the foe');
    else assert.ok(world.hero.x > foe.x + 12);
  }
});

test('bosses and just-released foes block a walking hero, but not a dodge or a jump', () => {
  const walk = (foe, frames, key, taps) => {
    const world = arena([foe]);
    heroFrames(world, frames, taps, held => held === key);
    return world.hero;
  };
  const boss = () => Object.assign(makeEnemy('boss', 150, 184, 0, -1), { mode: 'recover' });
  assert.equal(walk(boss(), 90, 'right').x, 134);
  assert.ok(walk(boss(), 30, 'right', new Map([[12, 'dodge']])).x > 166);
  assert.ok(walk(boss(), 40, 'right', new Map([[8, 'jump']])).x > 166);
  const released = Object.assign(makeEnemy('brawler', 119, 184, 0, -1), { mode: 'approach' });
  const hero = walk(released, 160, 'right');
  assert.equal(hero.grab, null);
  assert.equal(hero.x, released.x - 12);
  const above = arena([boss()]);
  Object.assign(above.hero, { x: 150, y: 160 });
  heroFrames(above, 60, undefined, held => held === 'down');
  assert.equal(above.hero.y, 178);
});

test('a charging foe still passes through a hero, and one that stops on top of the hero eases off', () => {
  const rusher = Object.assign(makeEnemy('dasher', 130, 184, 0, -1), { mode: 'rush', timer: 27, connected: true });
  const world = arena([rusher]);
  for (let tick = 0; tick < 14; tick++) updateEnemy(world, rusher, 0);
  assert.ok(rusher.x < world.hero.x);
  const boss = Object.assign(makeEnemy('boss', 103, 184, 0, -1), { mode: 'recover', timer: 60 });
  const crowded = arena([boss]);
  for (let tick = 0; tick < 20; tick++) updateEnemy(crowded, boss, 0);
  assert.equal(boss.x, 116);
  assert.equal(crowded.hero.x, 100);
});

test('a hero overlapped by a boss is held in place, never pushed back', () => {
  const boss = Object.assign(makeEnemy('boss', 250, 191.5, 0, -1), { mode: 'recover' });
  for (const key of ['up', 'right']) {
    const world = arena([boss]);
    Object.assign(world.hero, { x: 244, y: 193.5 });
    heroFrames(world, 20, undefined, held => held === key);
    assert.deepEqual([world.hero.x, world.hero.y], [244, 193.5], key);
    heroFrames(world, 10, undefined, held => held === 'left');
    assert.ok(world.hero.x < 234, 'the hero can still walk out');
  }
});

test("a held foe hangs from the hero's fists until the heave", async () => {
  const { frameFor } = await import('./src/actors.js');
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  for (const [kind, { hold, throw: toss }] of Object.entries(heroes)) {
    const [[, , width, , anchor]] = manifest[kind].grab;
    assert.ok(Math.abs(width - anchor - hold) <= 2, `${kind}'s fists reach the foe`);
    const foe = Object.assign(makeEnemy('brawler', 116, 184, 0, -1), { mode: 'approach' });
    const world = arena([foe]);
    world.hero = makeHero(100, 184, kind);
    heroFrames(world, 1, undefined, key => key === 'right');
    assert.equal(foe.x - world.hero.x, hold);
    assert.ok(foe.y < world.hero.y, 'the fists are drawn over the foe');
    heroFrames(world, Math.floor(toss.frame / 3), new Map([[0, 'attack']]));
    assert.deepEqual(frameFor(world.hero, 0), ['grab', 0]);
    heroFrames(world, Math.floor(toss.frame / 2) - Math.floor(toss.frame / 3));
    assert.deepEqual(frameFor(world.hero, 0), ['throw', 0]);
    heroFrames(world, toss.frame - 1 - Math.floor(toss.frame / 2));
    assert.deepEqual(frameFor(world.hero, 0), ['throw', 1]);
  }
});

test('a suplexed body still bowls over a foe standing close behind the hero', () => {
  for (const kind of ['nika', 'goran']) for (const gap of [4, 8, 17, 30]) {
    const thrown = makeEnemy('brawler', 116, 184, 0, -1);
    const behind = makeEnemy('heavy', 100 - gap, 184, 0, 1);
    for (const enemy of [thrown, behind]) enemy.mode = 'approach';
    const world = arena([thrown, behind]);
    world.hero = makeHero(100, 184, kind);
    thrown.held = true;
    world.hero.grab = { target: thrown, timer: 70 };
    heroFrames(world, 1, new Map([[0, 'attack']]));
    for (let tick = 0; tick < 60; tick++) {
      heroFrames(world, 1);
      updateEnemy(world, thrown, 0);
    }
    assert.ok(behind.hp < behind.maxHP, `${kind} hits a foe ${gap} px behind`);
  }
});

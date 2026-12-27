import assert from 'node:assert/strict';
import test from 'node:test';
import { packWorld, unpackWorld } from './src/coop.js';
import { REVIVE_HOLD, REVIVE_TICKS, makeEnemy, makeHero, primeBarrel, updateEnemy, updateHero, updateProjectile, updateRevives, weapons } from './src/entities.js';
import { PIT_FALL_TICKS, makeStageHazards, updateHazards } from './src/hazards.js';
import { BOTTOM, TOP, stages } from './src/levels.js';

const empty = () => {};
const nobody = () => false;
const barrel = (x, y = 184) => ({ type: 'explosiveBarrel', x, y });
const pit = { type: 'pit', x: 135, y: BOTTOM - 16, w: 30, h: 16, style: 'water' };

function arena(hazards, enemies = [], hero = makeHero(100, 184)) {
  const stage = { length: 600, hazards };
  const world = {
    tick: 0, camera: 0, stageIndex: 0, stage, hero, enemies, hazards: makeStageHazards(stage), props: [],
    drops: [], particles: [], projectiles: [], defeats: [], impacts: [], sounds: [], callouts: [], lost: [],
    resetCombo: empty, registerHit: empty,
    sound(name) { world.sounds.push(name); },
    defeat(actor, way, lootSpot) { world.defeats.push({ actor, way, lootSpot }); },
    impact(...impact) { world.impacts.push(impact); },
    callout(label) { world.callouts.push(label); },
    particle(sprite, x, y, z, label) { world.particles.push({ sprite, x, y, z, label }); },
    loseLife(actor) { world.lost.push({ x: actor.x, y: actor.y }); },
  };
  return world;
}

function updateAt(world, tick) {
  world.tick = tick;
  updateHazards(world);
}

test('every stage has hazards within bounds, with all four types and fresh runtime copies', () => {
  assert.equal(stages.length, 8);
  const types = new Set();
  for (const stage of stages) {
    assert.ok(stage.hazards.length >= 2, stage.name);
    const live = makeStageHazards(stage);
    for (const [index, hazard] of live.entries()) {
      const { type, x, y, end, w, h, laneHalf } = hazard;
      types.add(type);
      assert.notEqual(stage.hazards[index], hazard);
      assert.ok(x >= 0 && x < stage.length && (end ?? x + (w ?? 0)) <= stage.length, stage.name);
      assert.ok(y - (laneHalf ?? 0) >= TOP && y + (h ?? laneHalf ?? 0) <= BOTTOM, stage.name);
      if (type === 'train') assert.ok(end > x && laneHalf > 0);
      if (type === 'electric' || type === 'pit') assert.ok(w > 0 && h > 0);
      if (type === 'pit') assert.ok(['water', 'lava', 'void'].includes(hazard.style));
    }
  }
  assert.deepEqual([...types].sort(), ['electric', 'explosiveBarrel', 'pit', 'train']);
  assert.deepEqual(makeStageHazards({}), []);
});

test('hazards never leave less than 28px of clear walkway, even with the power on and a train passing', () => {
  for (const stage of stages) {
    const hazards = stage.hazards.filter(({ type }) => type !== 'explosiveBarrel');
    for (let x = 0; x < stage.length; x++) {
      let clear = 0, widest = 0;
      for (let y = TOP; y <= BOTTOM; y++) {
        const blocked = hazards.some(hazard => hazard.type === 'train'
          ? x >= hazard.x && x <= hazard.end && Math.abs(y - hazard.y) <= hazard.laneHalf
          : x >= hazard.x && x < hazard.x + hazard.w && y >= hazard.y && y <= hazard.y + hazard.h - (hazard.y + hazard.h < BOTTOM));
        clear = blocked ? 0 : clear + 1;
        widest = Math.max(widest, clear);
      }
      assert.ok(widest >= 28, `${stage.name} leaves ${widest}px at x=${x}`);
    }
  }
});

test('train telegraphs, sweeps low actors only once, then cools down for another pass', () => {
  const victim = makeEnemy('brawler', 96, 184, 0, -1);
  const high = Object.assign(makeHero(100, 184), { z: 24 });
  const dodging = Object.assign(makeHero(101, 184), { dodge: 10 });
  const immune = Object.assign(makeHero(104, 184), { invuln: 10 });
  const offRail = makeEnemy('brawler', 96, 193, 0, -1);
  const world = arena([{ type: 'train', x: 90, end: 180, y: 184, laneHalf: 8, startDelay: 3 }], [victim, offRail]);
  world.heroes = [world.hero, high, dodging, immune];
  const [train] = world.hazards;
  updateAt(world, 2);
  assert.equal(train.state, 'idle');
  updateAt(world, 3);
  assert.equal(train.state, 'warn');
  assert.deepEqual(world.sounds, ['alarm']);
  updateAt(world, 77);
  assert.equal(world.hero.hp, 100);
  assert.equal(victim.hp, victim.maxHP);
  updateAt(world, 78);
  assert.equal(train.state, 'active');
  assert.deepEqual(world.sounds, ['alarm', 'train']);
  assert.ok(world.hero.hp < 100 && world.hero.vx > 0 && world.hero.vz > 0 && world.hero.down);
  assert.equal(victim.hp, 0);
  assert.deepEqual(world.defeats.map(({ actor }) => actor), [victim]);
  assert.ok(world.impacts.some(impact => impact[4] >= 5));
  assert.deepEqual([high.hp, dodging.hp, immune.hp, offRail.hp], [100, 100, 100, offRail.maxHP]);
  const after = world.hero.hp;
  world.hero.invuln = 0;
  updateAt(world, 79);
  assert.equal(world.hero.hp, after);
  updateAt(world, 96);
  assert.equal(train.state, 'idle');
  updateAt(world, 331);
  assert.equal(train.state, 'warn');
  updateAt(world, 406);
  assert.ok(world.hero.hp < after);
});

test('the train rolls past once when it reaches the camera, not while offscreen', () => {
  const world = arena([{ type: 'train', x: 0, end: 580, y: 160, laneHalf: 8, startDelay: 1, warnTicks: 2 }]);
  world.camera = 140;
  for (let tick = 1; tick <= 11; tick++) updateAt(world, tick);
  assert.deepEqual(world.sounds, ['alarm']);
  for (let tick = 12; tick <= 18; tick++) updateAt(world, tick);
  assert.deepEqual(world.sounds, ['alarm', 'train']);
});

test('far down the line the train still arrives right after its warning', () => {
  const world = arena([{ type: 'train', x: 0, end: 3000, y: 160, laneHalf: 8, startDelay: 1, warnTicks: 2 }]);
  world.camera = 2400;
  for (let tick = 1; tick <= 35; tick++) updateAt(world, tick);
  assert.deepEqual(world.sounds, ['alarm', 'train']);
});

test('backtracking across the train nose between ticks still sounds the pass once', () => {
  const world = arena([{ type: 'train', x: 0, end: 580, y: 160, laneHalf: 8, startDelay: 1, warnTicks: 2 }]);
  world.camera = 141;
  for (let tick = 1; tick <= 12; tick++) updateAt(world, tick);
  assert.deepEqual(world.sounds, ['alarm']);
  world.camera = 139;
  for (let tick = 13; tick <= 18; tick++) updateAt(world, tick);
  assert.deepEqual(world.sounds, ['alarm', 'train']);
});

test('electric tiles cycle off, warn and pulse against grounded actors only', () => {
  const grounded = makeEnemy('heavy', 102, 183, 0, 1);
  const airborne = Object.assign(makeEnemy('jumper', 106, 184, 0, 1), { z: 3 });
  const immune = Object.assign(makeHero(104, 182), { invuln: 7 });
  const dodge = Object.assign(makeHero(105, 182), { dodge: 7 });
  const world = arena([{ type: 'electric', x: 90, y: 176, w: 32, h: 20, period: 80, warnTicks: 10, activeTicks: 32, phase: 2 }],
    [grounded, airborne]);
  world.heroes = [world.hero, immune, dodge];
  const [tile] = world.hazards;
  updateAt(world, 35);
  assert.equal(tile.state, 'off');
  updateAt(world, 36);
  assert.equal(tile.state, 'warn');
  assert.deepEqual(world.sounds, ['live']);
  assert.equal(world.hero.hp, 100);
  updateAt(world, 46);
  assert.equal(tile.state, 'active');
  assert.equal(world.impacts[0][5], 'zap');
  assert.ok(world.hero.hp < 100 && world.hero.stun && world.hero.vx < 0);
  assert.ok(grounded.hp < grounded.maxHP && grounded.stun);
  assert.deepEqual([airborne.hp, immune.hp, dodge.hp], [airborne.maxHP, 100, 100]);
  assert.ok(world.particles.some(particle => particle.sprite === 'tileZap'));
  const first = grounded.hp;
  updateAt(world, 47);
  assert.equal(grounded.hp, first);
  updateAt(world, 70);
  assert.ok(grounded.hp < first);
  updateAt(world, 78);
  assert.equal(tile.state, 'off');
});

test('hero melee primes a barrel, blasting both teams and cascading only to nearby barrels', () => {
  const foe = makeEnemy('heavy', 132, 186, 0, -1);
  const outside = makeEnemy('heavy', 230, 184, 0, -1);
  const protectedHero = Object.assign(makeHero(123, 184), { invuln: 100 });
  const world = arena([barrel(119), barrel(159), barrel(220)], [foe, outside]);
  world.heroes = [world.hero, protectedHero];
  const [first, second, isolated] = world.hazards;
  for (let tick = 1; tick <= 8; tick++) {
    world.tick = tick;
    updateHero(world, nobody, key => tick === 1 && key === 'attack');
  }
  assert.equal(first.state, 'fuse');
  assert.equal(second.state, 'intact');
  assert.equal(primeBarrel(world, first), false);
  assert.equal(world.sounds.filter(name => name === 'fuse').length, 1);
  updateAt(world, first.detonateAt - 1);
  assert.equal(world.hero.hp, 100);
  updateAt(world, first.detonateAt);
  assert.equal(first.state, 'spent');
  assert.equal(world.impacts[0][5], 'explosion');
  assert.ok(foe.hp < foe.maxHP && foe.vx > 0 && foe.vy > 0 && foe.down);
  assert.ok(world.hero.hp < 100 && world.hero.vx < 0 && world.hero.down);
  assert.equal(protectedHero.hp, 100);
  assert.equal(outside.hp, outside.maxHP);
  assert.equal(second.state, 'fuse');
  assert.ok(second.detonateAt - first.detonateAt < 10);
  updateAt(world, second.detonateAt);
  assert.equal(second.state, 'spent');
  assert.equal(isolated.state, 'intact');
  assert.equal(foe.hp, 0);
  assert.equal(world.defeats.length, 1);
  assert.deepEqual(world.callouts, ['BOOM!', 'BOOM!']);
  assert.equal(world.particles.filter(particle => particle.sprite === 'barrelBlast').length, 2);
});

test('low projectiles from either side prime barrels; a high projectile misses', () => {
  const world = arena([barrel(119), barrel(160)]);
  const projectile = { owner: 'hero', sprite: 'knife', move: weapons.knife, facing: 1, vx: 5, ttl: 8, y: 184 };
  assert.equal(updateProjectile(world, { ...projectile, x: 114, z: 70 }), true);
  assert.equal(world.hazards[0].state, 'intact');
  assert.equal(updateProjectile(world, { ...projectile, x: 114, z: 22 }), false);
  assert.equal(world.hazards[0].state, 'fuse');
  assert.equal(updateProjectile(world, { ...projectile, owner: 'enemy', x: 155, z: 20 }), false);
  assert.equal(world.hazards[1].state, 'fuse');
});

test('pits swallow launched enemies on descent and preserve safe loot placement', () => {
  const launched = Object.assign(makeEnemy('heavy', 150, 208, 0, 1), { z: 4, vz: -3, vx: 1.5, down: 20 });
  const walker = makeEnemy('brawler', 150, 210, 0, 1);
  const world = arena([pit], [launched, walker]);
  updateAt(world, 1);
  assert.equal(launched.hp, launched.maxHP);
  assert.equal(walker.hp, walker.maxHP);
  assert.ok(walker.y < pit.y);
  updateEnemy(world, launched, 0);
  updateAt(world, 2);
  assert.equal(launched.hp, 0);
  assert.equal(launched.pitFall, PIT_FALL_TICKS);
  assert.deepEqual(world.defeats.map(({ actor }) => actor), [launched]);
  assert.ok(world.defeats[0].lootSpot.y < pit.y);
  const start = launched.x;
  for (let tick = 3; tick <= 2 + PIT_FALL_TICKS; tick++) {
    updateEnemy(world, launched, 0);
    updateAt(world, tick);
  }
  assert.equal(launched.x, start);
  assert.equal(launched.pitFall, 0);
  assert.deepEqual(world.sounds, ['water']);
  assert.equal(world.defeats.length, 1);
});

test('pit rescue cancels boss attacks inside camera bounds and lets normal AI recover', () => {
  const boss = Object.assign(makeEnemy('boss', 150, 208, 0, 1), { vx: 4, down: 15, mode: 'rush', telegraph: true });
  const world = arena([pit], [boss]);
  world.lock = {};
  world.camera = 108;
  updateAt(world, 1);
  assert.ok(boss.hp < boss.maxHP && boss.hp > 0);
  assert.ok(boss.x >= world.camera + 40 && boss.y < pit.y && boss.vz > 0);
  assert.equal(boss.telegraph, false);
  assert.equal(boss.mode, 'approach');
  const after = boss.hp;
  for (let tick = 2; tick < 26; tick++) {
    updateEnemy(world, boss, 0);
    updateAt(world, tick);
  }
  assert.equal(boss.hp, after);
  assert.equal(boss.stun, 0);
  Object.assign(boss, { hp: 5, x: 151, y: 208, z: 0, vz: 0, stun: 1 });
  updateAt(world, 26);
  assert.equal(boss.hp, 0);
  assert.deepEqual(world.defeats.map(({ actor }) => actor), [boss]);
});

test('heroes clear pits in the air, then take damage and move to a safe ledge on landing', () => {
  const hero = Object.assign(makeHero(150, 208), { z: 3, vz: -2 });
  const world = arena([pit], [], hero);
  updateAt(world, 1);
  assert.equal(hero.hp, 100);
  hero.z = 0;
  updateAt(world, 2);
  assert.ok(hero.hp < 100 && hero.hp > 0);
  assert.ok(hero.y < pit.y && hero.invuln > 0);
  const previous = hero.hp;
  updateAt(world, 3);
  assert.equal(hero.hp, previous);
  Object.assign(hero, { hp: 1, x: pit.x + 10, y: BOTTOM });
  updateAt(world, 4);
  assert.equal(hero.hp, 0);
  assert.deepEqual(world.lost, [{ x: hero.x, y: hero.y }]);
  assert.equal(hero.x, pit.x - 5);
});

test('no hazards can be simulated and old guest snapshots without hazards load safely', () => {
  const world = arena([]);
  delete world.hazards;
  updateAt(world, 5);
  assert.equal(world.hero.hp, 100);
  const packed = packWorld(world);
  assert.deepEqual(packed.hazards, []);
  delete packed.hazards;
  assert.deepEqual(unpackWorld(packed).hazards, []);
});

test('a lethal pit fall in co-op opens a revive window on the safe ledge instead of taking a life', () => {
  const hero = Object.assign(makeHero(150, 208), { hp: 1, lives: 3 });
  const ally = makeHero(152, 185);
  const world = arena([pit], [], hero);
  world.heroes = [hero, ally];
  updateAt(world, 1);
  assert.equal(hero.hp, 0);
  assert.ok(hero.y < pit.y);
  assert.deepEqual(world.lost, []);
  updateRevives(world);
  assert.equal(hero.reviveTimer, REVIVE_TICKS);
  for (let tick = 0; tick < REVIVE_HOLD; tick++) updateRevives(world);
  assert.deepEqual([hero.hp, hero.lives, hero.reviveTimer, hero.stun], [50, 3, 0, 0]);
  assert.deepEqual(world.lost, []);
});

test('an explosion that knocks a hero down shakes the weapon loose', () => {
  const world = arena([barrel(110)]);
  world.hero.weapon = { kind: 'bat', uses: 3, maxUses: 5 };
  primeBarrel(world, world.hazards[0], 1);
  updateAt(world, 1);
  assert.ok(world.hero.down);
  assert.equal(world.hero.weapon, null);
  assert.deepEqual([world.drops[0].sprite, world.drops[0].uses], ['bat', 3]);
});

test('co-op snapshots preserve live hazard, pit fall, and explosion effect states', () => {
  const falling = Object.assign(makeEnemy('heavy', 151, 208, 0, -1), { pitFall: 8, hp: 0 });
  const world = arena([...stages[1].hazards, pit, barrel(50), barrel(63)], [falling]);
  primeBarrel(world, world.hazards.at(-2));
  updateAt(world, 185);
  assert.equal(world.hazards[0].state, 'active');
  assert.equal(world.hazards.at(-2).state, 'spent');
  assert.equal(world.hazards.at(-1).state, 'fuse');
  const copy = unpackWorld(JSON.parse(JSON.stringify(packWorld(world))));
  assert.deepEqual(copy.hazards, world.hazards);
  assert.equal(copy.enemies[0].pitFall, falling.pitFall);
  assert.equal(copy.particles[0].sprite, 'barrelBlast');
  assert.notEqual(packWorld(world).hazards[0], world.hazards[0]);
});

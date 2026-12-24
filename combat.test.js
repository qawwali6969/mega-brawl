import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const empty = () => {};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => empty }) }) };
const { SHOCK_TICKS, canCollectFood, heroes, makeEnemy, makeHero, shockSize, spriteInset, updateEnemy, updateHero, updateShockwave } = await import('./src/entities.js');

const nobody = () => false;
function arena(enemies = []) {
  const impacts = [];
  const world = {
    tick: 0, hero: makeHero(100, 184), camera: 0, stage: { length: 600 }, enemies, impacts, props: [],
    defeat: empty, particle: empty, resetCombo: empty, registerHit: empty, shockwave: empty, sound: empty,
    impact(_x, _y, _z, type, freeze) { impacts.push([type, freeze]); },
  };
  return world;
}
function heroFrames(world, frames, taps = new Map(), held = nobody) {
  for (let tick = 0; tick < frames; tick++) {
    world.tick++;
    updateHero(world, held, key => taps.get(tick) === key);
  }
}

test('buffered jab and cross flow into a hitstop and knockdown finisher', () => {
  const enemy = makeEnemy('heavy', 121, 184, 0, -1);
  const world = arena([enemy]);
  heroFrames(world, 41, new Map([[0, 'attack'], [9, 'attack'], [25, 'attack']]));
  assert.equal(world.hero.chain, 3);
  assert.equal(enemy.hp, 66 - 9 - 12 - 23);
  assert.ok(enemy.down && enemy.vx > 0 && enemy.vz > 0);
  assert.deepEqual(world.impacts, [['spark', 3], ['spark', 3], ['spark', 5]]);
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

test('frontal shield blocks both light hits but breaks on the finisher', () => {
  const shield = makeEnemy('blocker', 122, 184, 0, -1);
  const world = arena([shield]);
  heroFrames(world, 41, new Map([[0, 'attack'], [9, 'attack'], [25, 'attack']]));
  assert.equal(shield.hp, 42 - 23);
  assert.ok(shield.down);
  assert.deepEqual(world.impacts.map(impact => impact[0]), ['block', 'block', 'spark']);
});

test('dive stays active on descent and connects only once per foe', () => {
  const enemy = makeEnemy('heavy', 146, 184, 0, -1);
  const world = arena([enemy]);
  heroFrames(world, 35, new Map([[0, 'jump'], [13, 'attack']]));
  assert.equal(enemy.hp, 66 - 17);
  assert.equal(world.hero.z, 0);
  assert.ok(enemy.down);
  assert.deepEqual(world.impacts, [['spark', 5]]);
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
  assert.equal(left.hp, 66 - 12 - 23);
  assert.equal(world.hero.chain, 3);
  assert.equal(world.hero.queued, 0);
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
  for (const part of ['combo', 'air', 'throw', 'special']) {
    assert.equal(new Set(roster.map(kind => JSON.stringify(heroes[kind][part]))).size, 3, part);
  }
});

test('every hero lands a three-hit combo and jump attack with their own damage', () => {
  for (const kind of roster) {
    const { combo, air } = heroes[kind];
    const foe = makeEnemy('heavy', 122, 184, 0, -1);
    const world = duel(kind, [foe]);
    for (let tick = 0; tick < 90; tick++) {
      world.tick++;
      updateHero(world, nobody, key => key === 'attack' && tick < 3);
    }
    assert.equal(foe.hp, 66 - combo.reduce((sum, hit) => sum + hit.damage, 0), kind);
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
    const world = duel(kind, [foe]);
    heroFrames(world, 1, new Map(), right);
    assert.equal(world.hero.pose, 'grab', kind);
    assert.ok(foe.held);
    updateEnemy(world, foe, 0);
    assert.equal(foe.pose, 'hurt');
    heroFrames(world, move.frame + 1, new Map([[0, 'attack']]));
    assert.equal(foe.hp, 42 - move.damage, kind);
    assert.ok(!foe.held && foe.down);
    assert.equal(Math.sign(foe.vx), move.side, kind);
    heroFrames(world, move.duration);
    assert.equal(world.hero.attack, null);
    assert.equal(world.hero.grab, null);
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

test('each hero sheet has every move frame and a portrait', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  for (const kind of roster) {
    for (const pose of ['idle', 'walk', 'jab', 'cross', 'finish', 'dive', 'grab', 'throw', 'special', 'hurt', 'down']) {
      assert.ok(manifest[kind][pose], kind + ' ' + pose);
    }
    assert.ok(manifest.portraits[kind] && manifest.portraits[kind + '_hud']);
  }
});

globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const { frameFor } = await import('./src/actors.js');

test('every frame the game can ask for exists in its sheet', () => {
  const manifest = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url)));
  const check = (name, entity, tick = 0) => {
    const [anim, index] = frameFor(entity, tick);
    assert.ok(manifest[name][anim]?.[index], `${name} ${entity.pose} ${entity.mode ?? ''} -> ${anim}[${index}]`);
  };
  for (const kind of roster) {
    for (const move of [...heroes[kind].combo, heroes[kind].air, heroes[kind].throw, heroes[kind].special]) {
      for (let tick = 0; tick <= move.duration; tick++) {
        check(kind, { hero: true, sprite: kind, pose: move.pose, attack: { move, tick } });
      }
    }
    for (let tick = 0; tick < 48; tick++) {
      for (const pose of ['idle', 'breath', 'run1', 'run2', 'air', 'land', 'grab', 'hurt', 'down', 'jab', 'special']) {
        check(kind, { sprite: kind, pose }, tick);
      }
    }
  }
  const sheets = { boss1: 'boss_dock_king', boss2: 'boss_iron_warden', boss3: 'boss_queen_vex' };
  const enemies = [['brawler'], ['dasher'], ['blocker'], ['jumper'], ['heavy'], ['boss', 0], ['boss', 1], ['boss', 2]];
  for (const [kind, stage] of enemies) {
    const enemy = makeEnemy(kind, 0, 0, stage ?? 0, 1);
    const name = sheets[enemy.sprite] ?? enemy.sprite;
    const modes = kind === 'boss' ? ['wind', 'rush', 'leap'] : ['wind', { dasher: 'rush', jumper: 'leap' }[kind] ?? 'strike'];
    for (let timer = 0; timer < 48; timer++) {
      for (const mode of ['approach', 'recover', ...modes]) {
        for (const pose of ['idle', 'run1', 'hurt', 'down', 'wind', 'air', 'dive']) {
          check(name, { ...enemy, mode, pose, timer }, timer);
        }
      }
    }
  }
});

test('walk cycles step through every frame and swings land on the impact frame', () => {
  for (const kind of roster) {
    const walk = new Set();
    for (let tick = 0; tick < 48; tick++) walk.add(frameFor({ sprite: kind, pose: 'run1' }, tick)[1]);
    assert.equal(walk.size, 6, kind);
    for (const move of heroes[kind].combo) {
      const at = tick => frameFor({ hero: true, sprite: kind, pose: move.pose, attack: { move, tick } }, 0)[1];
      assert.deepEqual([at(0), at(move.frame - 1), at(move.frame), at(move.duration - 1)], [0, 1, 2, 3], kind);
    }
  }
});

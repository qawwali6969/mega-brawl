import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinateEnemies, makeEnemy, makeHero, updateEnemy, updateProjectile, updateShockwave } from './src/entities.js';
import { advanceArena, arenaFight, difficultyFor, survivalWave } from './src/modes.js';
import { isSurvivalHighScore, loadBest, loadScores, loadSurvivalBest, loadSurvivalScores, recordScore, recordSurvivalScore } from './src/scores.js';

function combat(difficulty) {
  return {
    difficulty, hero: makeHero(100, 184), stage: { length: 320 }, camera: 0, tick: 0,
    enemies: [], props: [], impact() {}, resetCombo() {},
  };
}

test('difficulty adjusts enemy attack slots, approach speed, windup, recovery, and strike damage', () => {
  const results = [undefined, 'normal', 'hard', 'mania'].map(level => {
    const world = combat(level);
    world.enemies = Array.from({ length: 5 }, (_, i) =>
      Object.assign(makeEnemy('brawler', 160 + i, 184, 0, -1, undefined, level), { mode: 'approach' }));
    const [enemy] = world.enemies;
    const entryCooldown = enemy.cooldown;
    world.enemies.forEach(foe => { foe.cooldown = 0; });
    coordinateEnemies(world);
    const slots = world.enemies.filter(foe => foe.slot).length;
    enemy.flank = 0;
    updateEnemy(world, enemy, 0);
    const dx = 160 - enemy.x;
    enemy.x = 117;
    enemy.y = 184;
    enemy.slot = true;
    updateEnemy(world, enemy, 0);
    assert.equal(enemy.mode, 'wind');
    const tell = enemy.timer;
    enemy.timer = 1;
    updateEnemy(world, enemy, 0);
    enemy.timer = 20;
    updateEnemy(world, enemy, 0);
    const damage = 100 - world.hero.hp;
    enemy.timer = 1;
    updateEnemy(world, enemy, 0);
    assert.equal(enemy.mode, 'retreat');
    return { entryCooldown, slots, dx, tell, damage, recovery: enemy.timer };
  });
  assert.deepEqual(results[0], results[1]);
  assert.equal(results[1].slots, 2);
  assert.equal(results[1].damage, 6);
  for (const [previous, next] of [[results[1], results[2]], [results[2], results[3]]]) {
    for (const key of ['slots', 'dx', 'damage']) assert.ok(next[key] > previous[key], key);
    for (const key of ['entryCooldown', 'tell', 'recovery']) assert.ok(next[key] < previous[key], key);
  }
  assert.equal(difficultyFor('unknown'), difficultyFor('normal'));
});

test('difficulty affects enemy projectiles and shockwave damage without speeding up player weapons', () => {
  const world = combat('mania');
  const knife = { sprite: 'knife', x: 87, y: 184, z: 11, vx: 10, facing: 1, ttl: 40 };
  assert.equal(updateProjectile(world, knife), false);
  assert.equal(knife.x, 100);
  assert.equal(world.hero.hp, 86);
  const ownKnife = { ...knife, x: 87, owner: 'hero' };
  assert.equal(updateProjectile(world, ownKnife), true);
  assert.equal(ownKnife.x, 97);
  world.hero.invuln = 0;
  updateShockwave(world, { x: 100, y: 184, z: 0, life: 19, ttl: 19, facing: 1 });
  assert.equal(world.hero.hp, 54);
});

test('Boss Rush visits all eight bosses, drops healing between fights, and ends after boss eight', () => {
  let fight = arenaFight('bossRush', 1);
  for (let round = 1; round <= 8; round++) {
    assert.equal(fight.stage, round - 1);
    assert.deepEqual(fight.kinds, ['boss']);
    const next = advanceArena('bossRush', round, 286, 184, 0);
    if (round === 8) assert.equal(next, null);
    else {
      assert.equal(next.round, round + 1);
      assert.deepEqual(next.drop, { x: 262, y: 184, sprite: 'chicken' });
      fight = next.fight;
    }
  }
  assert.equal(arenaFight('story', 1), null);
});

test('Survival escalates enemy counts, types, boss appearances, and late-wave health without ending', () => {
  const first = survivalWave(1);
  assert.deepEqual(first.kinds, ['brawler', 'dasher', 'jumper']);
  assert.ok(survivalWave(7).kinds.length > first.kinds.length);
  assert.ok(survivalWave(7).kinds.some(kind => !first.kinds.includes(kind)));
  assert.equal(survivalWave(5).kinds.at(-1), 'boss');
  assert.equal(survivalWave(40).stage, 7);
  assert.equal(survivalWave(45).stage, 0);
  const next = advanceArena('survival', 1000, 34, 184, 0);
  assert.equal(next.round, 1001);
  assert.ok(next.fight.health > survivalWave(1000).health);
  assert.deepEqual(next.drop, { x: 58, y: 184, sprite: 'pizza' });
});

test('Survival high scores are ranked, retain wave and difficulty, and leave Story scores untouched', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  assert.deepEqual(loadSurvivalScores(storage), []);
  assert.equal(loadSurvivalBest(storage), 0);
  recordScore(storage, { hero: 'nika', score: 250, stage: 2, victory: false });
  const entry = { hero: 'rivet', score: 180, wave: 3, difficulty: 'hard', initials: 'abc' };
  for (const score of [150, 90, 60, 180, 120, 30]) recordSurvivalScore(storage, { ...entry, score });
  assert.deepEqual(loadSurvivalScores(storage).map(row => row.score), [180, 150, 120, 90, 60]);
  assert.deepEqual(loadSurvivalScores(storage)[0], { ...entry, initials: 'ABC' });
  assert.equal(isSurvivalHighScore(loadSurvivalScores(storage), 60), false);
  assert.equal(isSurvivalHighScore(loadSurvivalScores(storage), 61), true);
  assert.equal(loadSurvivalBest(storage), 180);
  assert.equal(loadBest(storage), 250);
  assert.equal(loadScores(storage).length, 1);
  assert.equal(recordSurvivalScore(storage, { ...entry, score: 1000, difficulty: 'invalid' })[0].score, 180);
  data.set('mega-brawl-survival-scores', '{broken');
  assert.deepEqual(loadSurvivalScores(storage), []);
  assert.equal(loadSurvivalBest(storage), 180);
});

import assert from 'node:assert/strict';
import test from 'node:test';

const empty = () => {};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => empty }) }) };
const levels = await import('./src/levels.js');
const { makeEnemy, makeHero, heroes } = await import('./src/entities.js');
const { noteSwing, readsCombo } = await import('./src/variety.js');
const { voiceCues } = await import('./src/voices.js');
const { voicebank } = await import('./src/voicebank.js');
const { LAYOUTS, loadLayout, nextLayout, saveLayout } = await import('./src/layout.js');

test('the view takes the shape of the screen and keeps the arena clear of notch and thumbs', () => {
  levels.setView({ width: 844 * 224 / 390, safeLeft: 27, safeRight: 27, thumbs: 84 });
  assert.equal(levels.VIEW_W, 484);
  assert.deepEqual([levels.ARENA_L, levels.ARENA_R], [27, 111]);
  levels.setView({ width: 900 });
  assert.equal(levels.VIEW_W, levels.MAX_VIEW_W);
  levels.setView({ width: 299, safeLeft: 20, thumbs: 84 });
  assert.deepEqual([levels.VIEW_W, levels.ARENA_L, levels.ARENA_R], [320, 0, 0]);
  levels.setView({ width: 484, safeLeft: 5, arena: [27, 111] });
  assert.deepEqual([levels.SAFE_L, levels.ARENA_L, levels.ARENA_R], [5, 27, 111], 'a guest keeps its own notch but takes the host arena');
  levels.setView();
});

test('foes block a repeated plain combo until another attack lands', () => {
  const hero = makeHero(100, 184), enemy = makeEnemy('brawler', 120, 184, 0, -1);
  enemy.mode = 'approach';
  const jab = heroes[hero.sprite].combo[0], world = {};
  const swing = plain => { hero.attack = { move: jab }; noteSwing(hero, jab, plain); };
  for (let i = 0; i < 4; i++) swing(true);
  assert.equal(readsCombo(world, hero, enemy), false);
  assert.equal(readsCombo(world, hero, { ...enemy, elite: true }), true);
  for (let i = 0; i < 6; i++) swing(true);
  assert.equal(readsCombo(world, hero, enemy), true);
  assert.equal(readsCombo(world, hero, { ...enemy, boss: true }), true);
  assert.equal(readsCombo(world, hero, { ...enemy, facing: 1 }), false, 'not from behind');
  assert.equal(readsCombo(world, hero, { ...enemy, stun: 10 }), false);
  swing(false);
  assert.equal(readsCombo(world, hero, enemy), false);
});

test('repeating one directional strike is read, alternating it is not', () => {
  const hero = makeHero(100, 184), enemy = makeEnemy('brawler', 120, 184, 0, -1);
  enemy.mode = 'approach';
  const { low, combo } = heroes[hero.sprite];
  const land = (move, plain) => { hero.attack = { move }; noteSwing(hero, move, plain); };
  for (let i = 0; i < 6; i++) { land(low, false); land(combo[0], true); }
  assert.equal(readsCombo({}, hero, enemy, false), false);
  for (let i = 0; i < 3; i++) land(low, false);
  assert.equal(readsCombo({}, hero, enemy, false), true);
  land(combo[0], true);
  assert.equal(hero.mash, 1, 'the plain combo starts its own count');
});

test('one swing through a crowd counts once', () => {
  const hero = makeHero(100, 184), jab = heroes[hero.sprite].combo[0];
  hero.attack = { move: jab };
  for (let i = 0; i < 5; i++) noteSwing(hero, jab, true);
  assert.equal(hero.mash, 1);
});

test('every encounter uses real foes, and captains appear in the last wave', () => {
  for (const { name, ambushes, zones, length } of levels.stages) {
    for (const { at, kinds } of ambushes) {
      assert.ok(at > 0 && at < length, name);
      for (const kind of kinds) assert.ok(makeEnemy(kind, 0, 180, 0, 1).hp > 0, kind);
    }
    for (const { waves, elite } of zones) if (elite) assert.ok(waves.at(-1).includes(elite), `${name} ${elite}`);
  }
});

test('every voice a fighter can ask for is recorded', () => {
  const asked = new Set();
  const fighters = [...['rivet', 'nika', 'goran'].map(sprite => ({ hero: true, sprite })),
    { kind: 'heavy' }, { kind: 'lasher' }, { boss: true, stage: 0 }, { boss: true, stage: 2 }];
  for (const fighter of fighters) {
    Object.assign(fighter, { hp: 10, hitFlash: 0, mode: 'wind', attack: null });
    const hear = change => { Object.assign(fighter, change); voiceCues([fighter], () => 0).forEach(cue => asked.add(cue)); };
    hear({});
    hear({ mode: 'swing', attack: { move: {} } });
    hear({ attack: { move: { launch: 1 } } });
    hear({ attack: { move: { cost: 1 } } });
    hear({ hitFlash: 5 });
    hear({ hp: 0 });
  }
  assert.ok(asked.size > 20);
  for (const cue of asked) assert.ok(voicebank[cue.split(':')[1]]?.length, cue);
});

test('the button layout is remembered', () => {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const layout = loadLayout(storage);
  assert.deepEqual(layout, { name: 'arc', swapped: false });
  nextLayout(layout);
  layout.swapped = true;
  saveLayout(storage, layout);
  assert.deepEqual(loadLayout(storage), { name: LAYOUTS[1], swapped: true });
  assert.equal(layout.name, 'retro');
  nextLayout(layout);
  assert.deepEqual(layout, { name: 'diamond', swapped: true });
  nextLayout(layout);
  assert.deepEqual(layout, { name: 'classic', swapped: true });
  nextLayout(layout);
  assert.deepEqual(layout, { name: 'arc', swapped: true });
});

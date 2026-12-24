import assert from 'node:assert/strict';
import test from 'node:test';
import { stages } from './src/levels.js';
import { canStartStage, loadUnlockedStages, moveStagePick, unlockNextStage } from './src/progress.js';

const key = 'mega-brawl-unlocked';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('stage progress defaults to the first stage and clamps valid integers', () => {
  const store = storage();
  assert.equal(loadUnlockedStages(store), 1);
  for (const value of ['', 'invalid', '3.5', '2junk', '0', '-1']) {
    store.setItem(key, value);
    assert.equal(loadUnlockedStages(store), 1, value);
  }
  store.setItem(key, '3');
  assert.equal(loadUnlockedStages(store), 3);
  store.setItem(key, '99');
  assert.equal(loadUnlockedStages(store), stages.length);
});

test('clearing a stage persists the next unlock without regressing or exceeding the final stage', () => {
  const store = storage();
  assert.equal(unlockNextStage(store, 0), 2);
  assert.equal(store.getItem(key), '2');
  const otherTab = { ...store };
  assert.equal(loadUnlockedStages(otherTab), 2);
  assert.equal(unlockNextStage(otherTab, 1), 3);
  assert.equal(unlockNextStage(store, 0), 3);
  for (const index of [-1, .5, stages.length, undefined]) {
    assert.equal(unlockNextStage(store, index), 3);
  }
  assert.equal(unlockNextStage(store, stages.length - 1), stages.length);
  assert.equal(loadUnlockedStages(store), stages.length);
});

test('stage unlocks tolerate absent, unreadable, or read-only storage', () => {
  const fail = () => { throw new Error('storage denied'); };
  const unavailable = { getItem: fail, setItem: fail };
  assert.equal(loadUnlockedStages(undefined), 1);
  assert.equal(loadUnlockedStages(unavailable), 1);
  assert.equal(unlockNextStage(unavailable, 0), 2);
  assert.equal(unlockNextStage({ getItem: () => '3', setItem: fail }, 2), 4);
});

test('stage cursor moves through the grid, including locked cards, and wraps each axis', () => {
  assert.equal(moveStagePick(0, 1, 0), 1);
  assert.equal(moveStagePick(1, 1, 0), 0);
  assert.equal(moveStagePick(0, 0, 1), 2);
  assert.equal(moveStagePick(0, 0, -1), 6);
  assert.equal(moveStagePick(7, 0, 1), 1);
  assert.equal(moveStagePick(4, 0, 0), 4);
  assert.ok(canStartStage(0, 1));
  assert.ok(canStartStage(2, 3));
  assert.ok(!canStartStage(3, 3));
  assert.ok(!canStartStage(-1, 3));
  assert.ok(!canStartStage(0.5, 3));
  assert.ok(!canStartStage(stages.length, 99));
});

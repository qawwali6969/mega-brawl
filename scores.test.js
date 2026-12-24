import assert from 'node:assert/strict';
import test from 'node:test';
import { isHighScore, loadBest, loadScores, recordScore } from './src/scores.js';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const entry = (score, victory = false) => ({ hero: 'rivet', score, stage: victory ? 8 : 2, victory });

test('records sort by score, cap the table at five, and persist the full entry', () => {
  const store = storage();
  assert.deepEqual(loadScores(store), []);
  [100, 20, 80, 30, 60, 90, 15].forEach(score => recordScore(store, entry(score)));
  const winner = { hero: 'nika', score: 200, stage: 8, victory: true };
  assert.deepEqual(recordScore(store, winner), [winner, ...[100, 90, 80, 60].map(score => entry(score))]);
  assert.deepEqual(loadScores(store)[0], winner);
  assert.equal(store.getItem('mega-brawl-best'), '200');
});

test('high-score qualification handles an empty table, a full table and cutoff ties', () => {
  const full = [100, 90, 80, 70, 60].map(score => entry(score));
  assert.ok(isHighScore([], 0));
  assert.ok(isHighScore(full.slice(0, 4), 0));
  assert.ok(isHighScore(full, 61));
  assert.ok(!isHighScore(full, 60));
  assert.ok(!isHighScore(full, 45));
  assert.ok(!isHighScore([], NaN));
});

test('an older tab recording after a newer tab preserves both scores', () => {
  const store = storage();
  const olderTab = { ...store };
  const newerTab = { ...store };
  const olderView = loadScores(olderTab);
  const winner = { hero: 'nika', score: 200, stage: 8, victory: true };
  recordScore(newerTab, winner);
  assert.deepEqual(olderView, []);
  assert.deepEqual(recordScore(olderTab, entry(100), olderView), [winner, entry(100)]);
  assert.deepEqual(loadScores(newerTab), [winner, entry(100)]);
  assert.equal(store.getItem('mega-brawl-best'), '200');
});

test('malformed data and unavailable storage are safe and legacy best is retained', () => {
  const store = storage();
  store.setItem('mega-brawl-best', '800');
  store.setItem('mega-brawl-scores', 'not JSON');
  assert.deepEqual(loadScores(store), []);
  assert.deepEqual(recordScore(store, entry(30)), [entry(30)]);
  assert.equal(loadBest(store), 800);
  assert.equal(store.getItem('mega-brawl-best'), '800');
  assert.deepEqual(recordScore(store, { score: -1 }), [entry(30)]);
  assert.deepEqual(loadScores(undefined), []);
  assert.deepEqual(recordScore(undefined, entry(20)), [entry(20)]);
});

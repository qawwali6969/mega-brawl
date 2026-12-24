import assert from 'node:assert/strict';
import test from 'node:test';
import { cycleInitial, isHighScore, loadBest, loadScores, moveInitialSlot, normalizeInitials, recordScore } from './src/scores.js';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const entry = (score, victory = false) => ({ hero: 'rivet', score, stage: victory ? 8 : 2, victory, initials: 'AAA' });

test('records sort by score, cap the table at five, and persist the full entry', () => {
  const store = storage();
  assert.deepEqual(loadScores(store), []);
  [100, 20, 80, 30, 60, 90, 15].forEach(score => recordScore(store, entry(score)));
  const winner = { hero: 'nika', score: 200, stage: 8, victory: true, initials: 'RIV' };
  assert.deepEqual(recordScore(store, winner), [winner, ...[100, 90, 80, 60].map(score => entry(score))]);
  assert.deepEqual(loadScores(store)[0], winner);
  assert.deepEqual(JSON.parse(store.getItem('mega-brawl-scores'))[0], winner);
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
  const winner = { hero: 'nika', score: 200, stage: 8, victory: true, initials: 'NIK' };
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

test('missing or malformed initials do not invalidate legacy score entries', () => {
  const store = storage();
  const { initials, ...legacy } = entry(30);
  const mixed = { ...entry(20), initials: 'rIv' };
  const malformed = { ...entry(10), initials: 123 };
  store.setItem('mega-brawl-scores', JSON.stringify([mixed, malformed, legacy]));
  assert.deepEqual(loadScores(store), [entry(30), { ...entry(20), initials: 'RIV' }, entry(10)]);
  assert.deepEqual(recordScore(store, { ...legacy, score: 40 })[0], entry(40));
  assert.deepEqual(recordScore(store, { ...entry(50), initials: ' nyx ' })[0], { ...entry(50), initials: 'NYX' });
});

test('initials accept exactly three ASCII letters and reject empty or malformed values', () => {
  assert.equal(normalizeInitials(' bAz '), 'BAZ');
  for (const input of [undefined, null, '', 'A', 'ABCD', 'A B', 'A1B', 'ßAb', 123]) {
    assert.equal(normalizeInitials(input), 'AAA');
  }
});

test('initials editing wraps A to Z and limits the cursor to three slots', () => {
  assert.equal(cycleInitial('ABC', 0, -1), 'ZBC');
  assert.equal(cycleInitial('AZC', 1, 1), 'AAC');
  assert.equal(cycleInitial('ABC', 2, 1), 'ABD');
  assert.equal(cycleInitial('', 1, 1), 'ABA');
  assert.equal(moveInitialSlot(0, -1), 0);
  assert.equal(moveInitialSlot(0, 1), 1);
  assert.equal(moveInitialSlot(2, -1), 1);
  assert.equal(moveInitialSlot(2, 1), 2);
});

const scoreKey = 'mega-brawl-scores';
const bestKey = 'mega-brawl-best';
const limit = 5;

const validScore = score => Number.isSafeInteger(score) && score >= 0;
const validEntry = entry => entry && typeof entry.hero === 'string' && !!entry.hero &&
  validScore(entry.score) && Number.isInteger(entry.stage) && entry.stage > 0 && typeof entry.victory === 'boolean';
const ranked = entries => entries.sort((a, b) => b.score - a.score).slice(0, limit);

export function loadScores(storage) {
  try {
    const entries = JSON.parse(storage.getItem(scoreKey));
    return Array.isArray(entries) ? ranked(entries.filter(validEntry)) : [];
  } catch {
    return [];
  }
}

export function loadBest(storage, scores = loadScores(storage)) {
  let previous = 0;
  try { previous = Number(storage.getItem(bestKey)); } catch {}
  return Math.max(validScore(previous) ? previous : 0, scores[0]?.score ?? 0);
}

export function isHighScore(scores, score) {
  return validScore(score) && (scores.length < limit || score > scores[limit - 1].score);
}

export function recordScore(storage, entry) {
  const scores = loadScores(storage);
  if (!validEntry(entry)) return scores;
  const { hero, score, stage, victory } = entry;
  const updated = ranked([...scores, { hero, score, stage, victory }]);
  try {
    storage.setItem(scoreKey, JSON.stringify(updated));
    storage.setItem(bestKey, String(loadBest(storage, updated)));
  } catch {}
  return updated;
}

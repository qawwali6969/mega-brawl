import { DIFFICULTIES } from './modes.js';

const scoreKey = 'mega-brawl-scores';
const bestKey = 'mega-brawl-best';
const survivalScoreKey = 'mega-brawl-survival-scores';
const survivalBestKey = 'mega-brawl-survival-best';
const limit = 5;

const validScore = score => Number.isSafeInteger(score) && score >= 0;
const validEntry = entry => entry && typeof entry.hero === 'string' && !!entry.hero &&
  validScore(entry.score) && Number.isInteger(entry.stage) && entry.stage > 0 && typeof entry.victory === 'boolean';
const ranked = entries => entries.sort((a, b) => b.score - a.score).slice(0, limit);
export const defaultInitials = 'AAA';

export function normalizeInitials(value) {
  const initials = typeof value === 'string' ? value.trim() : '';
  return /^[A-Za-z]{3}$/.test(initials) ? initials.toUpperCase() : defaultInitials;
}

export function cycleInitial(initials, slot, direction) {
  initials = normalizeInitials(initials);
  const letter = (initials.charCodeAt(slot) - 65 + direction + 26) % 26;
  return initials.slice(0, slot) + String.fromCharCode(65 + letter) + initials.slice(slot + 1);
}

export const moveInitialSlot = (slot, direction) => Math.max(0, Math.min(defaultInitials.length - 1, slot + direction));

function scoreEntry({ hero, score, stage, victory, initials }) {
  return { hero, score, stage, victory, initials: normalizeInitials(initials) };
}

export function loadScores(storage) {
  try {
    const entries = JSON.parse(storage.getItem(scoreKey));
    return Array.isArray(entries) ? ranked(entries.filter(validEntry).map(scoreEntry)) : [];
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
  const updated = ranked([...scores, scoreEntry(entry)]);
  try {
    storage.setItem(scoreKey, JSON.stringify(updated));
    storage.setItem(bestKey, String(loadBest(storage, updated)));
  } catch {}
  return updated;
}

const validSurvivalEntry = entry => entry && typeof entry.hero === 'string' && !!entry.hero &&
  validScore(entry.score) && Number.isSafeInteger(entry.wave) && entry.wave > 0 &&
  Object.hasOwn(DIFFICULTIES, entry.difficulty);

function survivalEntry({ hero, score, wave, difficulty, initials }) {
  return { hero, score, wave, difficulty, initials: normalizeInitials(initials) };
}

export function loadSurvivalScores(storage) {
  try {
    const entries = JSON.parse(storage.getItem(survivalScoreKey));
    return Array.isArray(entries) ? ranked(entries.filter(validSurvivalEntry).map(survivalEntry)) : [];
  } catch {
    return [];
  }
}

export function loadSurvivalBest(storage, scores = loadSurvivalScores(storage)) {
  let previous = 0;
  try { previous = Number(storage.getItem(survivalBestKey)); } catch {}
  return Math.max(validScore(previous) ? previous : 0, scores[0]?.score ?? 0);
}

export const isSurvivalHighScore = isHighScore;

export function recordSurvivalScore(storage, entry) {
  const scores = loadSurvivalScores(storage);
  if (!validSurvivalEntry(entry)) return scores;
  const updated = ranked([...scores, survivalEntry(entry)]);
  try {
    storage.setItem(survivalScoreKey, JSON.stringify(updated));
    storage.setItem(survivalBestKey, String(loadSurvivalBest(storage, updated)));
  } catch {}
  return updated;
}

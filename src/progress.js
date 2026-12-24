import { stages } from './levels.js';

const progressKey = 'mega-brawl-unlocked';
export const stageColumns = 2;

export function loadUnlockedStages(storage) {
  try {
    const value = storage.getItem(progressKey);
    const count = /^-?\d+$/.test(value) ? Number(value) : NaN;
    if (Number.isInteger(count)) return Math.max(1, Math.min(stages.length, count));
  } catch {}
  return 1;
}

export function unlockNextStage(storage, stageIndex) {
  const current = loadUnlockedStages(storage);
  if (!Number.isInteger(stageIndex) || stageIndex < 0 || stageIndex >= stages.length) return current;
  const count = Math.max(current, Math.min(stages.length, stageIndex + 2));
  if (count > current) {
    try { storage.setItem(progressKey, String(count)); } catch {}
  }
  return count;
}

export function moveStagePick(index, dx, dy) {
  const rows = Math.ceil(stages.length / stageColumns);
  const col = (index % stageColumns + dx + stageColumns) % stageColumns;
  const row = (Math.floor(index / stageColumns) + dy + rows) % rows;
  return Math.min(stages.length - 1, row * stageColumns + col);
}

export const canStartStage = (index, unlocked) =>
  Number.isInteger(index) && index >= 0 && index < Math.min(unlocked, stages.length);

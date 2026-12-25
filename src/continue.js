export const COUNT_FROM = 9;
export const COUNT_TICKS = 66;
export const MAX_CREDITS = 9;
export const COIN_TICKS = 26;
// Hits still being mashed from the lost fight must not spend a coin.
export const LOCK_TICKS = 45;

// Credits outlive a countdown, as they do on a cabinet.
export const makeCoinSlot = () => ({ credits: 0, count: COUNT_FROM, tick: 0, lock: 0, coin: 0 });

export function startCountdown(slot) {
  Object.assign(slot, { count: COUNT_FROM, tick: 0, lock: LOCK_TICKS, coin: 0 });
}

// Returns 'count' when the number drops and 'over' once zero has had its full second.
export function updateCountdown(slot) {
  if (slot.lock) slot.lock--;
  if (slot.coin) slot.coin--;
  if (++slot.tick < COUNT_TICKS) return null;
  return dropCount(slot);
}

function dropCount(slot) {
  slot.tick = 0;
  if (!slot.count) return 'over';
  slot.count--;
  return 'count';
}

export const hurryCount = slot => slot.lock ? null : dropCount(slot);

// A coin restarts the countdown, leaving time to press start.
export function insertCoin(slot) {
  if (slot.lock || slot.credits >= MAX_CREDITS) return false;
  slot.credits++;
  Object.assign(slot, { count: COUNT_FROM, tick: 0, coin: COIN_TICKS });
  return true;
}

export function spendCredit(slot) {
  if (slot.lock || !slot.credits) return false;
  slot.credits--;
  return true;
}

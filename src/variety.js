import { difficultyFor } from './modes.js';

// Swings of the plain combo in a row before ordinary foes, and captains, start to block it.
const PATIENCE = 6, CAPTAIN_PATIENCE = 4;
// Directional strikes hit harder, so repeating one is read sooner.
const STRIKE_PATIENCE = 2;

// Whether a hit repeats itself: the plain combo, or the same directional strike as last time.
export const isRepeat = (hero, move, plain) => plain || Boolean(move.step) && move.pose === hero.lastStrike;

// Any other attack that lands makes the hero hard to read again. One swing counts once however often it connects.
export function noteSwing(hero, move, plain) {
  // Going back to the plain combo starts its count afresh.
  if (!isRepeat(hero, move, plain) || plain && hero.lastStrike) hero.mash = Number(plain);
  else if (hero.mashSwing !== hero.attack) hero.mash = (hero.mash ?? 0) + 1;
  hero.lastStrike = plain ? undefined : move.pose;
  hero.mashSwing = hero.attack;
}

export function readsCombo(world, hero, enemy, plain = true) {
  const patience = !plain ? STRIKE_PATIENCE : enemy.elite ? CAPTAIN_PATIENCE : Math.round(PATIENCE / difficultyFor(world.difficulty).aggression);
  return (hero.mash ?? 0) >= patience && !enemy.stun && !enemy.held
    && ['approach', 'retreat', 'wind'].includes(enemy.mode) && (hero.x - enemy.x) * enemy.facing >= 0;
}

import { difficultyFor } from './modes.js';

// Swings of the plain combo in a row before ordinary foes, and captains, start to block it.
const PATIENCE = 6, CAPTAIN_PATIENCE = 4;

// Any other attack that lands makes the hero hard to read again. One swing counts once however often it connects.
export function noteSwing(hero, move, plain) {
  if (!plain) hero.mash = 0;
  else if (hero.mashSwing !== hero.attack) hero.mash = (hero.mash ?? 0) + 1;
  hero.mashSwing = hero.attack;
}

export function readsCombo(world, hero, enemy) {
  const patience = enemy.elite ? CAPTAIN_PATIENCE : Math.round(PATIENCE / difficultyFor(world.difficulty).aggression);
  return (hero.mash ?? 0) >= patience && !enemy.stun && !enemy.held
    && ['approach', 'retreat', 'wind'].includes(enemy.mode) && (hero.x - enemy.x) * enemy.facing >= 0;
}

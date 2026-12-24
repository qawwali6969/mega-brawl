import { stages, VIEW_W } from './levels.js';

export const GAME_MODES = Object.freeze({ story: 'STORY', bossRush: 'BOSS RUSH', survival: 'SURVIVAL' });
export const DIFFICULTIES = Object.freeze({
  normal: Object.freeze({ aggression: 1, speed: 1, damage: 1, attackSlots: 2 }),
  hard: Object.freeze({ aggression: 1.25, speed: 1.15, damage: 1.25, attackSlots: 3 }),
  mania: Object.freeze({ aggression: 1.55, speed: 1.3, damage: 1.5, attackSlots: 4 }),
});

export const difficultyFor = difficulty => Object.hasOwn(DIFFICULTIES, difficulty) ? DIFFICULTIES[difficulty] : DIFFICULTIES.normal;
export const enemyTicks = (ticks, { aggression }) => Math.max(1, Math.round(ticks / aggression));

export const BOSS_RUSH_STAGES = Object.freeze(stages.map((_, stage) => stage));

export function bossRushFight(index) {
  const stage = BOSS_RUSH_STAGES[index];
  return stage === undefined ? null : { stage, kinds: ['boss'], health: 1 };
}

const early = ['brawler', 'dasher', 'jumper'];
const advanced = ['blocker', 'thrower', 'grappler', 'spinner', 'heavy', 'skater', 'lasher', 'bomber', 'ronin'];

export function survivalWave(wave) {
  const boss = wave % 5 === 0;
  const stage = boss ? BOSS_RUSH_STAGES[(wave / 5 - 1) % BOSS_RUSH_STAGES.length] : 0;
  const count = Math.min(10, 3 + Math.floor((wave - 1) / 2));
  const kinds = Array.from({ length: count }, (_, i) => {
    const pool = i < Math.min(count, Math.floor((wave - 1) / 2)) ? advanced : early;
    return pool[(wave - 1 + i) % pool.length];
  });
  if (boss) kinds.push('boss');
  return { stage, kinds, health: 1 + Math.max(0, wave - 10) * .045 };
}

export function arenaFight(mode, round) {
  return mode === 'bossRush' ? bossRushFight(round - 1) : mode === 'survival' ? survivalWave(round) : null;
}

export function advanceArena(mode, round, x, y, camera) {
  const next = arenaFight(mode, round + 1);
  if (!next) return null;
  const center = camera + VIEW_W / 2;
  return {
    round: round + 1, fight: next,
    drop: { x: x + (x <= center ? 24 : -24), y, sprite: mode === 'bossRush' ? 'chicken' : 'pizza' },
  };
}

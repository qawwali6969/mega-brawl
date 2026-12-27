import { heroes, weaponMoves } from './entities.js';
import { stages } from './levels.js';
import { makeShake } from './shake.js';

export const MAX_PLAYERS = 3;
export const MIN_PLAYERS = 2;
export const CODE_LENGTH = 5;
export const ACTIONS = ['left', 'right', 'up', 'down', 'attack', 'jump', 'dodge', 'special'];
// No 0/O or 1/I, so codes survive being read aloud.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roster = Object.keys(heroes);

export function makeCode(random = Math.random) {
  return Array.from({ length: CODE_LENGTH }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');
}

export function normalizeCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === CODE_LENGTH && [...code].every(char => alphabet.includes(char)) ? code : '';
}

export function inviteLink(href, code) {
  const url = new URL(href);
  url.search = '?room=' + code;
  url.hash = '';
  return url.href;
}

// Every player in a team fights as a different hero.
function freeHero(players, from, step) {
  for (let i = 0; i < roster.length; i++) {
    const pick = (from + step * i + roster.length * roster.length) % roster.length;
    if (!players.some(player => player.pick === pick)) return pick;
  }
}

export function addPlayer(players, id) {
  if (players.length >= MAX_PLAYERS || players.some(player => player.id === id)) return false;
  players.push({ id, pick: freeHero(players, 0, 1) });
  return true;
}

export function removePlayer(players, id) {
  const index = players.findIndex(player => player.id === id);
  if (index >= 0) players.splice(index, 1);
  return index >= 0;
}

export function cycleHero(players, id, step) {
  const player = players.find(other => other.id === id);
  if (!player || (step !== 1 && step !== -1)) return false;
  const pick = freeHero(players, player.pick + step, step);
  if (pick === undefined) return false;
  player.pick = pick;
  return true;
}

export function remoteInput() {
  let pressed = new Set();
  const taps = new Map();
  return {
    held: action => pressed.has(action),
    tap: action => taps.get(action) ?? 0,
    clearTaps: () => taps.clear(),
    receive(message) {
      const down = Array.isArray(message.held) ? message.held : [];
      pressed = new Set(ACTIONS.filter(action => down.includes(action)));
      for (const action of ACTIONS) {
        const count = Math.floor(Number(message.taps?.[action])) || 0;
        if (count > 0) taps.set(action, Math.min(3, (taps.get(action) ?? 0) + count));
      }
    },
  };
}

// Returns a message only when a guest's controls changed since the last one.
export function inputSender() {
  let last = '';
  return (held, tap) => {
    const down = ACTIONS.filter(held);
    const taps = Object.fromEntries(ACTIONS.filter(tap).map(action => [action, tap(action)]));
    const state = down.join();
    if (state === last && !Object.keys(taps).length) return null;
    last = state;
    return { t: 'input', held: down, taps };
  };
}

const heroFields = [
  'x', 'y', 'z', 'vz', 'facing', 'pose', 'sprite', 'hero', 'hp', 'maxHP', 'invuln', 'hitFlash', 'stun', 'down',
  'superMeter', 'maxSuper', 'weapon', 'dodge', 'dodgeDir', 'id', 'slot', 'lives', 'out', 'ghost',
  'reviveTimer', 'reviveProgress', 'reaction', 'dropping',
];
const enemyFields = [
  'x', 'y', 'z', 'vz', 'facing', 'pose', 'sprite', 'kind', 'boss', 'hp', 'maxHP', 'invuln', 'hitFlash', 'stun',
  'mode', 'timer', 'pattern', 'telegraph', 'stage', 'phase', 'landingX', 'landingY', 'spinX', 'spinY',
  'spawnType', 'spawnTick', 'spawnDuration', 'pitFall', 'reaction', 'elite', 'title',
];
const itemFields = ['x', 'y', 'z', 'sprite', 'facing', 'age', 'ttl', 'landingX', 'landingY'];
const particleFields = ['x', 'y', 'z', 'sprite', 'facing', 'ttl', 'life', 'label', 'color', 'size', 'harmless'];
const worldFields = [
  'stageIndex', 'tick', 'camera', 'score', 'combo', 'comboTimer', 'comboSlot', 'maxCombo', 'totalDefeated', 'intro', 'bossIntro',
  'flash', 'shake', 'goFrom', 'newHigh', 'best', 'dialogue', 'ghostHP', 'ghostBoss', 'ghostMini', 'spawnPoints', 'freeze', 'focus',
  'continues', 'coinSlot', 'hint', 'banner', 'area',
];

function pluck(source, fields) {
  const copy = {};
  for (const field of fields) {
    const value = source[field];
    if (value !== undefined) copy[field] = typeof value === 'number' ? Math.round(value * 100) / 100 : value;
  }
  return copy;
}

function packActor(actor, fields) {
  const copy = pluck(actor, fields);
  if (actor.attack) {
    const { move, tick } = actor.attack;
    const { pose, frame, frames, duration, drift, cost, superFree } = move;
    const weapon = Object.keys(weaponMoves).find(pose => weaponMoves[pose] === move);
    copy.attack = { tick, weapon, move: { pose, frame, frames, duration, drift, cost, superFree } };
  }
  return copy;
}

function unpackActor(actor) {
  // Weapon swings are recognized by identity with the weapon move table.
  if (actor.attack?.weapon) actor.attack.move = weaponMoves[actor.attack.weapon];
  return actor;
}

export function packWorld(world) {
  const { lock } = world;
  return {
    ...pluck(world, worldFields),
    heroes: (world.heroes ?? [world.hero]).map(hero => packActor(hero, heroFields)),
    enemies: world.enemies.map(enemy => packActor(enemy, enemyFields)),
    ...(world.bonus && { bonus: world.bonus }),
    props: world.props.map(prop => pluck(prop, itemFields)),
    hazards: (world.hazards ?? []).map(hazard => ({ ...hazard })),
    drops: world.drops.map(drop => pluck(drop, itemFields)),
    projectiles: world.projectiles.map(projectile => pluck(projectile, itemFields)),
    particles: world.particles.slice(-120).map(particle => pluck(particle, particleFields)),
    lock: lock && { wave: lock.wave, delay: lock.delay, rush: lock.rush, waves: lock.zone.waves.length },
  };
}

export function unpackWorld(packed) {
  const { lock } = packed;
  const list = packed.heroes.map(unpackActor);
  return {
    ...packed,
    stage: stages[packed.stageIndex],
    hero: list[0],
    heroes: list,
    enemies: packed.enemies.map(unpackActor),
    hazards: packed.hazards ?? [],
    shake: packed.shake ?? makeShake(),
    ...(packed.bonus && { bonus: { ...packed.bonus, quake: packed.bonus.quake ?? makeShake() } }),
    lock: lock && { wave: lock.wave, delay: lock.delay, rush: lock.rush, zone: { waves: { length: lock.waves } } },
  };
}

import { TOP, BOTTOM, VIEW_W, ARENA_L, ARENA_R } from './levels.js';
import { difficultyFor, enemyTicks } from './modes.js';
import { isRepeat, noteSwing, readsCombo } from './variety.js';

const stats = {
  brawler: { hp: 30, speed: .88, range: 19, tell: 18 },
  dasher: { hp: 24, speed: 1.18, range: 96, tell: 26 },
  blocker: { hp: 42, speed: .67, range: 23, tell: 21 },
  jumper: { hp: 30, speed: 1.01, range: 71, tell: 24 },
  heavy: { hp: 66, speed: .56, range: 28, tell: 38 },
  thrower: { hp: 26, speed: 1.05, range: 135, tell: 22, attack: 'throw', duration: 20, space: 58 },
  grappler: { hp: 50, speed: .78, range: 44, tell: 22, attack: 'lunge', duration: 16 },
  spinner: { hp: 34, speed: 1.12, range: 86, tell: 20, attack: 'spin', duration: 30 },
  // `close` picks a melee strike inside that distance; `space` is the gap a ranged enemy keeps.
  lasher: { hp: 36, speed: .98, range: 84, tell: 26, attack: 'lash', duration: 44, close: 30, stop: 62 },
  bomber: { hp: 44, speed: .76, range: 142, tell: 30, attack: 'lob', duration: 54, space: 62 },
  skater: { hp: 28, speed: 1.36, range: 128, tell: 24, attack: 'skate', duration: 64, close: 30 },
  ronin: { hp: 48, speed: .82, range: 42, tell: 14, attack: 'parry', duration: 48 },
};
const strikes = {
  punk1: { damage: 6, range: 23, depth: 9, height: 12 },
  punk2: { damage: 8, range: 25, depth: 10, height: 12, gut: true },
  shield: { damage: 10, range: 25, depth: 10, height: 14, gut: true },
  rush: { damage: 11, range: 21, depth: 10, height: 14, launch: 2.6 },
  jump: { damage: 13, range: 23, depth: 12, height: 17, launch: 2.7 },
  slam: { damage: 16, range: 35, depth: 15, height: 15, launch: 3.4 },
  bossRush: { damage: 17, range: 28, depth: 13, height: 17, launch: 3.7 },
  bossDash: { damage: 17, range: 28, depth: 13, height: 17, launch: 3.7, bothSides: true },
  shock: { damage: 21, range: 58, depth: 22, height: 11, launch: 4.2, bothSides: true },
  knife: { damage: 9, range: 8, depth: 5, height: 12, bothSides: true },
  grapple: { damage: 18, range: 18, depth: 10, height: 10, launch: 4.5 },
  cyclone: { damage: 12, range: 23, depth: 13, height: 14, launch: 2.9, bothSides: true },
  lash: { damage: 8, range: 90, reach: 20, depth: 6, height: 16, push: 0 },
  kick: { damage: 11, range: 31, depth: 10, height: 16, launch: 2.8 },
  skate: { damage: 10, range: 20, depth: 9, height: 14, launch: 2.6 },
  slash: { damage: 17, range: 45, depth: 11, height: 16, launch: 3.6 },
  firebomb: { damage: 13, range: 16, depth: 8, height: 16, launch: 2.6, bothSides: true },
  fire: { damage: 6, range: 19, depth: 6, height: 7, push: 1.4, bothSides: true },
  bossSpin: { damage: 18, range: 31, depth: 16, height: 16, launch: 3.5, bothSides: true },
  molten: { damage: 17, range: 12, depth: 9, height: 14, bothSides: true },
  shuriken: { damage: 11, range: 8, depth: 5, height: 12, bothSides: true },
  volt: { damage: 13, range: 10, depth: 7, height: 13, bothSides: true },
  energy: { damage: 15, range: 10, depth: 8, height: 14, bothSides: true },
  body: { damage: 10, range: 18, depth: 11, height: 26, launch: 2.6, bothSides: true },
};
const bossProfiles = [
  { moves: ['rush', 'leap'], tell: 39, fastTell: 23, rush: 4.4, fastRush: 5.6, speed: 1.18 },
  { moves: ['rush', 'slam', 'guard'], tell: 36, rush: 3.7, speed: 1.02 },
  { moves: ['dash', 'leap'], tell: 26, speed: 1.55, dash: 6.4, weave: 2.6, leap: 4.8 },
  { moves: ['leap', 'throw', 'rush'], tell: 40, rush: 4.9, speed: 1.05, shot: 'molten' },
  { moves: ['throw', 'dash'], tell: 27, speed: 1.72, dash: 7.7, weave: .55, shot: 'shuriken' },
  { moves: ['rush', 'spin'], tell: 32, rush: 7.3, speed: 1.25 },
  { moves: ['throw', 'blink', 'leap'], tell: 29, speed: 1.35, shot: 'volt' },
  [
    { moves: ['rush', 'throw'], tell: 34, rush: 5.7, speed: 1.32, shot: 'energy' },
    { moves: ['leap', 'throw', 'dash'], tell: 26, speed: 1.62, leap: 5.8, dash: 7.1, weave: 1.3, shot: 'energy' },
    { moves: ['rush', 'blink', 'spin', 'leap'], tell: 19, rush: 8.2, speed: 1.92, leap: 6.2 },
  ],
];
const bossProfile = enemy => enemy.stage === 7 ? bossProfiles[7][enemy.phase - 1] : bossProfiles[enemy.stage];
// `hold` is how far a hero's fists reach in the grab pose, so a held foe hangs from them.
export const heroes = {
  rivet: {
    name: 'RIVET',
    hold: 20,
    moves: ['JAB · STEEL · PISTON · HAMMER', 'GAUNTLET RAM / STEEL DIVE', 'RIB PISTON / PISTON SHOVE', 'ROCKET UPPERCUT'],
    combo: [
      { damage: 9, range: 25, depth: 10, height: 12, frame: 4, duration: 15, pose: 'jab', step: 3 },
      { damage: 12, range: 27, depth: 11, height: 13, frame: 5, duration: 17, pose: 'cross', step: 5 },
      { damage: 13, range: 32, depth: 11, height: 20, frame: 5, duration: 17, pose: 'hook', step: 4, push: 0 },
      { damage: 23, range: 32, depth: 13, height: 17, frame: 7, duration: 25, pose: 'finish', step: 5, launch: 3.4 },
    ],
    upper: { damage: 15, range: 27, depth: 11, height: 35, frame: 6, duration: 24, pose: 'upper', step: 4, launch: 1.3, lift: 4.8 },
    low: { damage: 13, range: 30, depth: 17, height: 7, frame: 7, duration: 24, pose: 'low', step: 3, launch: 2.3, lift: 1.7 },
    power: { damage: 29, range: 37, depth: 15, height: 20, frame: 6, duration: 30, pose: 'power', step: 12, launch: 4.6, lift: 3.8 },
    air: { damage: 17, reach: 18, range: 33, depth: 13, height: 19, frame: 2, duration: 26, pose: 'dive', launch: 2.7, air: true, vz: -1.65, vx: 2.55 },
    blitz: { damage: 20, range: 34, depth: 12, height: 15, frame: 7, active: 5, duration: 27, pose: 'blitz', launch: 3.6, dash: 5.2 },
    knee: { damage: 7, frame: 6, duration: 15, pose: 'knee', hold: true },
    throw: { damage: 22, frame: 12, duration: 26, pose: 'throw', side: 1, toss: 4.6, lift: 3 },
    special: { damage: 24, range: 38, depth: 18, height: 26, frame: 8, duration: 30, pose: 'special', launch: 3.8, bothSides: true, immune: true, cost: 10 },
  },
  nika: {
    name: 'NIKA',
    hold: 19,
    moves: ['SNAP · KICK · SWEEP · FLIP', 'CARTWHEEL / FLYING HEEL', 'SPRING KNEE / MONKEY FLIP', 'WINDMILL'],
    combo: [
      { damage: 7, range: 29, depth: 9, height: 12, frame: 3, duration: 12, pose: 'jab', step: 4 },
      { damage: 10, range: 31, depth: 14, height: 13, frame: 4, duration: 15, pose: 'cross', step: 5 },
      { damage: 13, range: 34, depth: 15, height: 12, frame: 4, duration: 16, pose: 'hook', step: 6, gut: true, push: 0 },
      { damage: 20, range: 33, depth: 14, height: 26, frame: 8, duration: 27, pose: 'finish', step: 5, launch: 2.8 },
    ],
    upper: { damage: 12, range: 30, depth: 11, height: 35, frame: 5, duration: 21, pose: 'upper', step: 4, launch: 1.1, lift: 4.8 },
    low: { damage: 11, range: 37, depth: 17, height: 7, frame: 5, duration: 21, pose: 'low', step: 3, launch: 2, lift: 1.7 },
    power: { damage: 25, range: 36, depth: 15, height: 20, frame: 5, duration: 26, pose: 'power', step: 15, launch: 4, lift: 3.8 },
    air: { damage: 13, reach: 8, range: 36, depth: 12, height: 19, frame: 2, duration: 30, pose: 'dive', launch: 2.5, air: true, vz: -.9, vx: 3.7 },
    blitz: { damage: 16, range: 36, depth: 14, height: 24, frame: 8, active: 5, duration: 27, pose: 'blitz', launch: 3, dash: 6 },
    knee: { damage: 6, frame: 5, duration: 12, pose: 'knee', hold: true },
    throw: { damage: 18, frame: 9, duration: 21, pose: 'throw', side: -1, toss: 3.6, lift: 4.6 },
    special: { damage: 9, range: 34, depth: 22, height: 20, frame: 6, frames: [6, 14, 22], duration: 30, pose: 'special', finalLaunch: 3.2, bothSides: true, immune: true, cost: 8 },
  },
  goran: {
    name: 'GORAN',
    hold: 26,
    moves: ['JAB · CROSS · HEADBUTT · SLAM', 'BELLY BUMP / BODY SPLASH', 'BEAR HUG / SUPLEX', 'SPINNING LARIAT'],
    combo: [
      { damage: 12, range: 27, depth: 10, height: 13, frame: 6, duration: 19, pose: 'jab', step: 3, push: 0 },
      { damage: 15, range: 27, depth: 11, height: 14, frame: 7, duration: 21, pose: 'cross', step: 4, push: .45 },
      { damage: 16, range: 30, depth: 14, height: 15, frame: 7, duration: 20, pose: 'hook', step: 4, push: 0 },
      { damage: 30, range: 33, depth: 16, height: 18, frame: 11, duration: 33, pose: 'finish', step: 6, launch: 4 },
    ],
    upper: { damage: 19, range: 30, depth: 11, height: 35, frame: 8, duration: 28, pose: 'upper', step: 4, launch: 1.5, lift: 4.8 },
    low: { damage: 17, range: 28, depth: 17, height: 7, frame: 9, duration: 28, pose: 'low', step: 3, launch: 2.6, lift: 1.7 },
    power: { damage: 36, range: 35, depth: 15, height: 20, frame: 8, duration: 34, pose: 'power', step: 14, launch: 5.2, lift: 3.8 },
    air: { damage: 24, reach: -10, range: 34, depth: 18, height: 21, frame: 2, duration: 30, pose: 'dive', launch: 3, air: true, vz: -2.6, vx: 1.7 },
    blitz: { damage: 26, range: 29, depth: 15, height: 18, frame: 9, active: 5, duration: 33, pose: 'blitz', launch: 4.4, dash: 4.6 },
    knee: { damage: 10, frame: 8, duration: 20, pose: 'knee', hold: true },
    throw: { damage: 34, frame: 18, duration: 36, pose: 'throw', side: -1, toss: 3, lift: 4 },
    special: { damage: 30, range: 43, depth: 20, height: 26, frame: 12, duration: 38, pose: 'special', launch: 4.4, bothSides: true, immune: true, cost: 14, drift: 1.1 },
  },
};
export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
export const weapons = {
  pipe: {
    name: 'Lead Pipe', kind: 'melee', damage: 14, range: 42, depth: 13, height: 15, frame: 4, duration: 15, pose: 'pipe', steps: [4, 9], uses: 8,
    next: { name: 'Pipe Smash', kind: 'melee', damage: 22, range: 40, depth: 12, height: 22, launch: 3, frame: 6, duration: 21, pose: 'pipe_smash', steps: [6] },
  },
  bat: {
    name: 'Baseball Bat', kind: 'melee', damage: 28, range: 40, depth: 16, height: 18, launch: 6.2, frame: 9, duration: 29, pose: 'bat', steps: [6, 9, 15, 22],
    reflect: 5, homeRun: true, uses: 5,
  },
  knife: {
    name: 'Throwing Knife', kind: 'throw', damage: 18, range: 10, depth: 8, height: 14, speed: 5.8, ttl: 55, frame: 4, duration: 15, pose: 'knife', steps: [4, 9], uses: 3,
    close: { name: 'Knife Stab', kind: 'melee', damage: 24, range: 32, depth: 9, height: 14, gut: true, pierce: true, frame: 4, duration: 17, pose: 'knife_stab', steps: [3] },
  },
};
// Every weapon attack by name, so a co-op guest can look its host's swings up again.
export const weaponMoves = Object.fromEntries(Object.values(weapons)
  .flatMap(move => [move, move.next, move.close]).filter(Boolean).map(move => [move.pose, move]));
export const scoreBonuses = { coin: 250, gold: 500 };
export const COMBO_TICKS = 110;
export const SUPER_MAX = 100;
export function comboRank(count) {
  if (count >= 35) return 'SSS';
  if (count >= 25) return 'SS';
  if (count >= 16) return 'S';
  if (count >= 11) return 'A';
  if (count >= 7) return 'B';
  if (count >= 4) return 'C';
  if (count >= 2) return 'D';
  return '';
}

const DODGE_TICKS = 16;
// Slipping a hit this soon after starting a dodge counts as perfect.
const PERFECT_TICKS = 10;
const PERFECT_CHARGE = 20;
export const REVIVE_TICKS = 360;
export const REVIVE_HOLD = 90;
export const TEAM_SPECIAL_WINDOW = 25;
const TEAM_SUPER_TICKS = 34;
const dir = n => Math.sign(n) || 1;
const base = (x, y) => ({ x, y, z: 0, vz: 0, vx: 0, facing: 1, pose: 'idle', invuln: 0, hitFlash: 0, stun: 0, down: 0, bounce: false });
const running = tick => tick % 16 < 8 ? 'run1' : 'run2';
const breathing = tick => tick % 40 < 20 ? 'idle' : 'breath';

export function makeHero(x, y, kind = 'rivet') {
  return {
    ...base(x, y), hero: true, sprite: kind, hp: 100, maxHP: 100, chain: 0, chainTimer: 0, queued: [],
    jumpBuffer: 0, landing: 0, airUsed: false, grab: null, expiredGrabs: new Set(),
    dodge: 0, dodgeCooldown: 0, dodgeDir: 1, steer: 0, tapDir: 0, tapTimer: 0, dashTimer: 0, weapon: null, superMeter: 0, maxSuper: SUPER_MAX,
    reviveTimer: 0, reviveProgress: 0,
  };
}

export function makeEnemy(kind, x, y, stage, facing, spawn, difficulty) {
  const boss = kind === 'boss';
  const hp = boss ? 144 + stage * 26 : stats[kind].hp;
  const spawnType = !boss && spawn?.animKind;
  const spawnY = spawnType && spawnType !== 'manhole' ? TOP : y;
  return {
    ...base(x, spawnY), kind, boss, sprite: boss ? 'boss' + (stage + 1) : kind, hp, maxHP: hp, facing,
    mode: 'entry', timer: 0, cooldown: enemyTicks(18, difficultyFor(difficulty)), turn: 0, telegraph: false, wallBounced: false, juggleCount: 0,
    ...(boss ? { stage, ...(stage === 7 ? { phase: 1 } : {}) } : {}),
    ...(spawnType ? {
      mode: 'spawn', pose: 'spawn', spawnType, spawnTick: 0, spawnDuration: 28, invuln: 28,
      spawnStartX: x, spawnStartY: spawnY, spawnTargetY: spawnType === 'manhole' ? y : clamp(spawn.targetY ?? y, TOP, BOTTOM),
    } : {}),
  };
}

export const spriteInset = actor => actor.boss ? 40 : actor.hero ? 34 : 12;
export const party = world => world.heroes ?? [world.hero];
const living = hero => !hero.out && hero.hp > 0;
export function targetFor(world, enemy) {
  if (!world.heroes) return world.hero;
  const standing = world.heroes.filter(living);
  if (!standing.length) return null;
  const gap = hero => Math.hypot(hero.x - enemy.x, (hero.y - enemy.y) * 2);
  const nearest = standing.reduce((best, hero) => gap(hero) < gap(best) ? hero : best);
  const current = enemy.target;
  if (!standing.includes(current) || (enemy.mode === 'approach' && gap(current) - gap(nearest) > 24)) {
    enemy.target = nearest;
    if (current) enemy.flank = undefined;
  }
  return enemy.target;
}
export function actorXBounds(world, actor) {
  const margin = spriteInset(actor);
  // Co-op heroes share one screen, so nobody can walk out of view.
  return world.lock || (actor.hero && world.heroes?.length > 1) ? [world.camera + ARENA_L + margin, world.camera + VIEW_W - ARENA_R - margin]
    : [margin, world.stage.length - margin];
}
function limitX(world, actor, x) {
  return clamp(x, ...actorXBounds(world, actor));
}
function bounds(world, actor) {
  actor.x = limitX(world, actor, actor.x);
  actor.y = clamp(actor.y, TOP, BOTTOM);
}

function inPickupRange(hero, drop) {
  return hero.hp > 0 && !hero.down && hero.z <= 10 && drop.age >= 13
    && Math.abs(drop.x - hero.x) <= 13 && Math.abs(drop.y - hero.y) <= 14;
}

export function canCollectFood(hero, food) {
  return hero.hp < hero.maxHP && inPickupRange(hero, food);
}

export function canCollectDrop(hero, drop) {
  const { sprite } = drop;
  if (sprite === 'pizza' || sprite === 'chicken') return canCollectFood(hero, drop);
  if (!inPickupRange(hero, drop)) return false;
  if (Object.hasOwn(scoreBonuses, sprite)) return true;
  return Object.hasOwn(weapons, sprite)
    && (!hero.weapon || (hero.weapon.kind === sprite && hero.weapon.uses < hero.weapon.maxUses));
}

// Stops an actor coming from (x, y) at the edge of a body. One already inside it is held, never moved back, but can walk out.
function slidePast(actor, x, y, body, half) {
  const spanX = Math.abs(x - body.x), spanY = Math.abs(y - body.y);
  if (spanY < 6 && Math.abs(actor.x - body.x) < Math.min(half, spanX)) {
    actor.x = body.x + dir(x - body.x) * Math.min(half, spanX);
  }
  if (Math.abs(actor.x - body.x) < half && Math.abs(actor.y - body.y) < Math.min(6, spanY)) {
    actor.y = body.y + dir(y - body.y) * Math.min(6, spanY);
  }
}

function slidePastProps(world, hero, x, y) {
  if (hero.z < 12) {
    for (const prop of world.props) {
      if (!prop.broken) slidePast(hero, x, y, prop, prop.sprite === 'barrel' ? 10 : 12);
    }
  }
  bounds(world, hero);
}

// Charging attacks and entrances carry an enemy through a hero, so nobody can hold or block one.
const passing = new Set(['entry', 'spawn', 'rush', 'leap', 'lunge', 'spin', 'skate', 'dash', 'blink']);
const bodyHalf = enemy => enemy.boss ? 16 : 12;
const grounded = actor => actor.hp > 0 && !actor.down && !actor.z && !actor.vz;

function slidePastEnemies(world, hero, x, y, stepMove) {
  for (const enemy of world.enemies) {
    // A lunge can reach the next lane. Don't step beyond the target before contact.
    if (stepMove && enemy.hp && !enemy.down && !enemy.invuln && enemy.mode !== 'spawn' && !enemy.pitFall
        && intersects({ x, y, z: hero.z, facing: hero.facing }, enemy, stepMove) && (enemy.x - x) * hero.facing >= 0
        && (hero.x - enemy.x) * hero.facing >= 0) {
      hero.x = x + hero.facing * Math.max(0, Math.abs(x - enemy.x) - bodyHalf(enemy));
    }
    if (grounded(enemy) && !enemy.held && !enemy.pitFall && !passing.has(enemy.mode)) slidePast(hero, x, y, enemy, bodyHalf(enemy));
  }
}

const walking = new Set(['approach', 'wind', 'retreat', 'recover']);
// An enemy that walks into a hero, or ends a charge on top of one, eases out to its own side.
function slidePastHeroes(world, enemy, x, y) {
  const half = bodyHalf(enemy);
  for (const hero of party(world)) {
    if (hero.out || !grounded(hero) || hero.dodge) continue;
    if (Math.abs(enemy.x - hero.x) >= half || Math.abs(enemy.y - hero.y) >= 6) continue;
    slidePast(enemy, x, y, hero, half);
    const side = dir(x - hero.x);
    if ((enemy.x - hero.x) * side < half) enemy.x += side * Math.min(1.5, half - (enemy.x - hero.x) * side);
  }
}

function motion(actor) {
  if (actor.vx) {
    actor.x += actor.vx;
    // Thrown bodies keep their speed until they land, so a toss carries into the crowd.
    actor.vx *= actor.thrownBy && actor.z ? .97 : .89;
    if (Math.abs(actor.vx) < .15) actor.vx = 0;
  }
  if (actor.vy) {
    actor.y += actor.vy;
    actor.vy *= .89;
    if (Math.abs(actor.vy) < .15) actor.vy = 0;
  }
  if (!actor.z && !actor.vz) return false;
  actor.z += actor.vz;
  actor.vz -= .36;
  if (actor.z > 0) return false;
  actor.z = 0;
  if (actor.bounce && actor.vz < -2.3) {
    actor.vz = Math.abs(actor.vz) * .29;
    actor.bounce = false;
    return false;
  }
  actor.vz = 0;
  actor.bounce = false;
  return true;
}

function intersects(attacker, target, move) {
  const span = (target.x - attacker.x) * attacker.facing;
  return (move.bothSides ? Math.abs(span) <= move.range : span >= (move.reach ?? -7) && span <= move.range)
    && Math.abs(attacker.y - target.y) <= move.depth
    && Math.abs(attacker.z - target.z) <= move.height;
}

function chargeSuper(world, hero) {
  hero.superMeter = Math.min(hero.maxSuper, hero.superMeter + 8 + Math.min(12, (world.combo || 0) * 2));
}

const SLASH_TICKS = 26;
function counter(world, enemy) {
  enemy.mode = enemy.pose = 'slash';
  enemy.timer = SLASH_TICKS;
  enemy.telegraph = true;
  world.particle('label', enemy.x, enemy.y, 50, 'COUNTER');
}

function slipHit(world, attacker, target, move) {
  // Standing flames are not a timed hit, so rolling through them earns nothing.
  if (move === strikes.fire || !target.dodge || target.perfect || DODGE_TICKS - target.dodge > PERFECT_TICKS || !intersects(attacker, target, move)) return;
  target.perfect = true;
  target.mash = 0;
  target.superMeter = Math.min(target.maxSuper, target.superMeter + PERFECT_CHARGE);
  world.slowMo = Math.max(world.slowMo ?? 0, 18);
  world.particle('label', target.x, target.y, 54, 'PERFECT!');
  world.sound('perfect');
}

// A knockdown shakes the weapon loose; it keeps its remaining uses.
export function dropWeapon(world, hero) {
  if (!hero.weapon) return;
  const { kind, uses } = hero.weapon;
  hero.weapon = null;
  world.sound('drop');
  (world.drops ??= []).push({ x: limitX(world, hero, hero.x - hero.facing * 16), y: hero.y, sprite: kind, age: 0, uses });
}

const hitSounds = { cross: 'cross', hook: 'cross', finish: 'finish', pipe: 'pipe', pipe_smash: 'pipeSmash', bat: 'bat', knife: 'blade', knife_stab: 'blade' };
const bossArmoredMoves = new Set(['rush', 'leap', 'dash', 'spin', 'slam']);
const BOSS_STAGGER_LIMIT = 4, BOSS_BREAKOUT_TICKS = 48;

function hitstop(move, target) {
  if (target.hero) return move.launch ? 5 : 3;
  if (move.damage >= 26) return 9;
  if (move.pose === 'finish' || move.cost) return 8;
  if (move.launch) return 7;
  if (move.pose === 'hook' || move.damage >= 18) return 6;
  return move.pose !== 'jab' && move.damage >= 10 ? 5 : 4;
}

function hitSound(move, target) {
  if (move === strikes.body) return 'crash';
  if (move === strikes.knife || move === strikes.shuriken) return 'blade';
  if (move === strikes.volt) return 'zap';
  if (move === strikes.fire || move === strikes.molten) return 'lava';
  if (move === strikes.grapple) return 'throw';
  if (target.hero) return move.launch ? 'heavy' : 'hurt';
  return hitSounds[move.pose] ?? (move.launch ? 'heavy' : 'punch');
}

function damage(world, attacker, target, move) {
  if (target.hero && target.hp > 0) slipHit(world, attacker, target, move);
  const juggle = !move.team && !target.hero && target.down > 0 && target.z > 0 && target.juggleCount < 4;
  if (target.hp <= 0 || target.invuln || target.attack?.move.immune
    || (!move.team && ((target.down && !juggle) || !intersects(attacker, target, move)))) return false;
  const way = move.bothSides ? dir(target.x - attacker.x) : attacker.facing;
  const plain = attacker.hero && heroes[attacker.sprite].combo.includes(move);
  const read = !juggle && attacker.hero && isRepeat(attacker, move, plain) && readsCombo(world, attacker, target, plain);
  const guarding = read || !juggle && (target.kind === 'blocker' || target.mode === 'guard' || target.mode === 'parry') &&
    (attacker.x - target.x) * target.facing >= 0 && !target.stun;
  if (guarding && (read || !move.launch && !move.pierce)) {
    world.particle('label', target.x, target.y, target.z + 39, 'GUARD');
    world.impact(target.x, target.y, target.z + 23, 'block', 3, 'guard', way);
    if (target.mode === 'parry' && attacker.hero) counter(world, target);
    else if (read) riposte(world, target, attacker);
    return true;
  }
  const amount = target.hero ? Math.round(move.damage * difficultyFor(world.difficulty).damage) : move.damage;
  target.hp = Math.max(0, target.hp - amount);
  target.hitFlash = 5;
  target.reaction = move.gut || move.pose === 'cross' ? 'gut' : 'hurt';
  if (!target.hero) world.focusOn?.(target);
  const armor = !move.team && target.hp > 0 && ((target.kind === 'heavy' && target.mode === 'wind') ||
    (target.boss && (target.breakout || bossArmoredMoves.has(target.mode))));
  const freeze = hitstop(move, target);
  if (!armor) {
    target.attack = null;
    target.queued = [];
    target.vy = 0;
    target.telegraph = false;
    if (!target.hero) {
      target.mode = 'approach';
      target.timer = 0;
      target.cooldown = enemyTicks(25, difficultyFor(world.difficulty));
      if (target.boss && target.hp && !target.breakout) {
        target.staggers = (target.staggers ?? 0) + 1;
        if (target.staggers >= BOSS_STAGGER_LIMIT) target.breakout = BOSS_BREAKOUT_TICKS;
      }
    }
    if (juggle) {
      target.juggleCount++;
      target.down = target.hp ? 26 : 45;
      target.vx = way * (move.launch ? move.launch * .85 : 1.1);
      target.vz = move.launch ? Math.max(2.4, 3.2 - target.juggleCount * .3)
        : Math.max(1.8, 2.7 - target.juggleCount * .3);
      target.facing = -dir(target.vx);
      target.bounce = true;
      world.particle('label', target.x, target.y, target.z + 42, 'JUGGLE!');
    } else if (move.launch || !target.hp) {
      target.down = target.hp ? 26 : 45;
      target.vx = dir(target.x - attacker.x) * (move.launch || 2.4);
      target.vz = move.lift ?? (move.launch ? 3.5 : 2.2);
      target.facing = -dir(target.vx);
      target.bounce = true;
      if (move.homeRun && !target.boss) {
        // The struck foe bowls over everyone in its path, like a thrown one.
        Object.assign(target, { thrownBy: attacker, bowled: new Set() });
        world.callout?.('HOME RUN!', target.x, target.y, 48);
      }
    } else {
      target.stun = target.hero ? 16
        : target.boss ? freeze <= 4 ? 23 : freeze === 5 ? 24 : 26
          : freeze <= 4 ? 24 : freeze === 5 ? 27 : 30;
      target.vx = dir(target.x - attacker.x) * (move.push ?? .65);
    }
    if (!target.hero) target.pose = target.down ? 'down' : 'hurt';
  }
  if (target.hero) {
    if (target.down) dropWeapon(world, target);
    if (!target.hp) target.specialTick = undefined;
    target.chain = target.chainTimer = 0;
    target.jumpBuffer = target.landing = 0;
    target.invuln = target.hp ? 66 : 0;
    world.resetCombo();
  } else {
    const hero = attacker.hero ? attacker : attacker.by ?? world.hero;
    world.registerHit(hero);
    if (!move.superFree) chargeSuper(world, hero);
    if (!target.hp) world.defeat(target, way);
  }
  if (guarding || armor) world.particle('label', target.x, target.y, target.z + 42, armor ? 'ARMOR' : 'GUARD BREAK');
  if (!move.team) {
    const effect = armor ? 'armor' : guarding ? 'break' : move.launch || move.cost ? 'heavy' : 'punch';
    const strike = attacker.hero && !armor && !guarding && (move.step || move.dash || move.air);
    const contact = move.pose === 'low' ? 8 : move.pose === 'upper' ? 38 : move.gut ? 18 : 31;
    world.impact(target.x, target.y, target.z + (strike ? contact : 20), armor ? 'block' : 'spark',
      freeze, effect, way, armor || guarding ? effect : hitSound(move, target), strike ? attacker.sprite : undefined);
  }
  return true;
}

export const SHOCK_TICKS = 19;
export function shockSize(age) {
  const progress = clamp(age / (SHOCK_TICKS - 1), 0, 1);
  return [Math.round(5 + (strikes.shock.range - 5) * progress), Math.round(3 + (strikes.shock.depth - 3) * progress)];
}

export function updateShockwave(world, wave) {
  if (wave.connected || wave.harmless) return;
  const [rx, ry] = shockSize(wave.life - wave.ttl);
  const struck = wave.struck ??= new Set();
  for (const hero of party(world)) {
    const x = hero.x - wave.x, y = hero.y - wave.y;
    const inside = (w, h) => (x / w) ** 2 + (y / h) ** 2 <= 1;
    if (!struck.has(hero) && inside(rx, ry) && (ry <= 5 || !inside(Math.max(1, rx - 10), ry - 5))
        && damage(world, wave, hero, strikes.shock)) struck.add(hero);
  }
  wave.connected = party(world).every(hero => struck.has(hero));
}

function strikeHeroes(world, attacker, move) {
  let connected = false;
  for (const hero of party(world)) {
    if (damage(world, attacker, hero, move)) connected = true;
  }
  return connected;
}

const LOB_TICKS = 38, LOB_GRAVITY = .3;
const FIRE_TICKS = 100;
function lob(world, enemy, hero) {
  const x = enemy.x + enemy.facing * 18, z = 52;
  const landingX = limitX(world, enemy, hero.x), landingY = clamp(hero.y, TOP, BOTTOM);
  (world.projectiles ??= []).push({
    sprite: 'firebomb', x, y: enemy.y, z, facing: enemy.facing, ttl: LOB_TICKS, landingX, landingY,
    vx: (landingX - x) / LOB_TICKS, vy: (landingY - enemy.y) / LOB_TICKS, vz: LOB_GRAVITY * (LOB_TICKS + 1) / 2 - z / LOB_TICKS,
  });
}

// A firebomb always lands on its marker, then burns there; the flames can be jumped.
function updateFire(world, projectile) {
  const burning = projectile.sprite === 'fire';
  if (burning) {
    projectile.age++;
    if (projectile.age > 8 && projectile.ttl > 16) strikeHeroes(world, projectile, strikes.fire);
    return --projectile.ttl > 0;
  }
  projectile.x += projectile.vx;
  projectile.y += projectile.vy;
  projectile.z += projectile.vz -= LOB_GRAVITY;
  if (--projectile.ttl > 0) return true;
  Object.assign(projectile, { sprite: 'fire', x: projectile.landingX, y: projectile.landingY, z: 0, facing: 1, age: 0, ttl: FIRE_TICKS });
  strikeHeroes(world, projectile, strikes.firebomb);
  hitExplosiveBarrel(world, projectile, strikes.firebomb);
  world.impact(projectile.x, projectile.y, 8, 'dust', 2, 'heavy', 0, 'fire');
  return true;
}

export function updateProjectile(world, projectile) {
  if (projectile.sprite === 'firebomb' || projectile.sprite === 'fire') return updateFire(world, projectile);
  const speed = projectile.owner === 'hero' ? 1 : difficultyFor(world.difficulty).speed;
  projectile.x += projectile.vx * speed;
  projectile.y += (projectile.vy ?? 0) * speed;
  const { owner, sprite, x, y } = projectile;
  // A knife that hits nobody drops to the floor, where it can be picked up again.
  const miss = () => {
    if (owner === 'hero' && sprite === 'knife' && projectile.move === weapons.knife) {
      world.sound('drop');
      (world.drops ??= []).push({ x: clamp(x, ...(world.lock ? [world.camera + ARENA_L + 34, world.camera + VIEW_W - ARENA_R - 34] : [34, world.stage.length - 34])), y, sprite, age: 0, uses: 1 });
    }
    return false;
  };
  if (--projectile.ttl <= 0 || projectile.x < 0 || projectile.x > world.stage.length) return miss();
  if (world.lock && (projectile.x < world.camera || projectile.x > world.camera + VIEW_W)) return miss();
  if (projectile.owner === 'hero') {
    // Actor and prop collision heights start at their feet, below the drawn knife.
    const attacker = { ...projectile, z: projectile.z - 23 };
    const { move } = projectile;
    const struck = world.enemies.some(enemy => damage(world, attacker, enemy, move));
    if (struck) noteSwing(projectile.by ?? world.hero, move, false);
    return !struck
      && !world.props.some(prop => hitProp(world, attacker, prop, move))
      && !hitExplosiveBarrel(world, attacker, move);
  }
  const move = strikes[projectile.sprite] ?? strikes.knife;
  return !party(world).some(hero => damage(world, projectile, hero, move))
    && !hitExplosiveBarrel(world, projectile, move);
}

export function primeBarrel(world, barrel, fuseTicks = 10) {
  if (barrel.state !== 'intact') return false;
  barrel.state = 'fuse';
  barrel.detonateAt = world.tick + fuseTicks;
  world.sound('fuse');
  return true;
}

function hitExplosiveBarrel(world, attacker, move) {
  return (world.hazards ?? []).some(hazard => hazard.type === 'explosiveBarrel'
    && connectsBarrel(attacker, hazard, move) && primeBarrel(world, hazard));
}

function connectsBarrel(attacker, barrel, move) {
  return intersects(attacker, { ...barrel, z: clamp(attacker.z, 0, 22) }, move);
}

function hitProp(world, attacker, prop, move) {
  if (prop.broken || !intersects(attacker, prop, move)) return false;
  prop.broken = true;
  world.breakProp(prop, attacker.facing);
  return true;
}

function heroAttack(world, hero, move, hit) {
  let connected = false;
  for (const enemy of world.enemies) {
    if (!hit.has(enemy) && damage(world, hero, enemy, move)) {
      hit.add(enemy);
      connected = true;
    }
  }
  for (const prop of world.props) {
    if (hitProp(world, hero, prop, move)) connected = true;
  }
  for (const hazard of world.hazards ?? []) {
    if (hazard.type === 'explosiveBarrel' && connectsBarrel(hero, hazard, move) && primeBarrel(world, hazard)) connected = true;
  }
  if (connected) noteSwing(hero, move, heroes[hero.sprite].combo.includes(move));
  if (connected && move.cost) world.callout?.('BOOM!', hero.x + hero.facing * 26, hero.y, 46);
  return connected;
}

function useWeapon(world, hero, move) {
  if (hero.weapon && --hero.weapon.uses <= 0) {
    hero.weapon = null;
    hero.chain = hero.chainTimer = 0;
    if (move.kind === 'melee') {
      world.particle('label', hero.x, hero.y, 42, 'BROKE!');
      world.sound('break');
    }
  }
}

// A swing costs one use however many foes, props and shots it connects with.
function spendSwing(world, hero, attack) {
  if (attack.spent) return;
  attack.spent = true;
  useWeapon(world, hero, attack.move);
}

// A bat sends anything thrown at it straight back.
function reflectShots(world, hero, move) {
  let returned = false;
  for (const shot of world.projectiles ?? []) {
    if (shot.owner === 'hero' || shot.sprite === 'fire' || shot.sprite === 'firebomb') continue;
    const span = (shot.x - hero.x) * hero.facing;
    if (span < -10 || span > move.range + 8 || Math.abs(shot.y - hero.y) > move.depth || shot.vx * hero.facing > 0) continue;
    Object.assign(shot, {
      owner: 'hero', by: hero, facing: hero.facing, vx: hero.facing * Math.abs(shot.vx) * 1.5, vy: 0, z: 34, ttl: 60,
      move: { damage: 20, range: 14, depth: 11, height: 18, launch: 2.8 },
    });
    world.impact(shot.x, shot.y, shot.z ?? 22, 'spark', 4, 'heavy', hero.facing, 'ricochet');
    world.callout?.('HOME RUN!', hero.x, hero.y, 48);
    returned = true;
  }
  return returned;
}

function weaponMove(world, hero) {
  const move = weapons[hero.weapon.kind];
  if (move.next && hero.chainTimer && hero.chain === 1) return move.next;
  const near = enemy => enemy.hp && !enemy.down && enemy.mode !== 'spawn' && intersects(hero, enemy, move.close);
  return move.close && world.enemies.some(near) ? move.close : move;
}

function throwKnife(world, hero, move) {
  world.sound('knife');
  world.projectiles.push({
    owner: 'hero', sprite: 'knife', move, x: hero.x + hero.facing * 22, y: hero.y, z: 34,
    vx: hero.facing * move.speed, vy: 0, facing: hero.facing, ttl: move.ttl,
    ...(world.heroes ? { by: hero } : {}),
  });
  useWeapon(world, hero, move);
}

export const CHARGE_TICKS = 16;
const charge = { pose: 'charge' };

function startAttack(world, hero, vertical) {
  const { combo, air, blitz, upper, low } = heroes[hero.sprite];
  if (hero.z > 0 || hero.vz > 0) {
    if (hero.airUsed) return;
    hero.airUsed = true;
    hero.attack = { move: air, tick: 0, hit: new Set() };
    hero.vz = Math.min(hero.vz, air.vz);
    hero.vx = hero.facing * air.vx;
    hero.chain = hero.chainTimer = 0;
  } else if (hero.weapon) {
    const move = weaponMove(world, hero);
    hero.chain = Number(Boolean(move.next));
    hero.chainTimer = hero.chain * 30;
    hero.attack = { move, tick: 0, hit: new Set() };
  } else if (hero.dashTimer && hero.facing === hero.tapDir) {
    hero.chain = hero.chainTimer = hero.dashTimer = 0;
    hero.vx = hero.facing * blitz.dash;
    hero.attack = { move: blitz, tick: 0, hit: new Set() };
    world.particle('dust', hero.x, hero.y, 1);
  } else if (vertical) {
    hero.chain = hero.chainTimer = 0;
    hero.attack = { move: vertical < 0 ? upper : low, tick: 0, hit: new Set() };
  } else {
    hero.chain = hero.chainTimer ? hero.chain % combo.length + 1 : 1;
    hero.chainTimer = 36;
    hero.attack = { move: combo[hero.chain - 1], tick: 0, hit: new Set(), canCharge: true };
  }
}

function startSpecial(world, hero) {
  const { special } = heroes[hero.sprite];
  if (hero.z || hero.vz || hero.attack?.move.cost) return;
  const superFree = hero.superMeter >= hero.maxSuper;
  if (!superFree && hero.hp <= special.cost) {
    world.particle('label', hero.x, hero.y, 42, 'LOW HP');
    return;
  }
  releaseGrab(hero);
  if (superFree) hero.superMeter = 0;
  else hero.hp -= special.cost;
  hero.queued.length = 0;
  hero.chain = hero.chainTimer = hero.landing = hero.jumpBuffer = 0;
  hero.attack = { move: superFree ? { ...special, superFree } : special, tick: 0, hit: new Set() };
  if (world.heroes?.length > 1) hero.specialTick = world.tick;
  world.particle('label', hero.x, hero.y, 42, superFree ? 'SUPER!' : '-' + special.cost + ' HP');
  world.sound(superFree ? 'super' : 'special');
}

const nearby = (a, b, width, depth) => Math.abs(a.x - b.x) <= width && Math.abs(a.y - b.y) <= depth;

export function updateTeamSpecial(world) {
  if (!(world.heroes?.length > 1)) return;
  const ready = world.heroes.filter(hero => living(hero) && !hero.down && !hero.stun && !hero.z && !hero.vz
    && world.tick - hero.specialTick <= TEAM_SPECIAL_WINDOW);
  for (const starter of ready) {
    if (starter.specialTick !== world.tick) continue;
    const group = [starter];
    for (const hero of ready) {
      if (hero !== starter && group.every(ally => nearby(hero, ally, 76, 28))) group.push(hero);
    }
    if (group.length < 2) continue;
    const x = group.reduce((sum, hero) => sum + hero.x, 0) / group.length;
    const y = group.reduce((sum, hero) => sum + hero.y, 0) / group.length;
    for (const hero of group) {
      releaseGrab(hero);
      hero.specialTick = undefined;
      hero.invuln = Math.max(hero.invuln, 90);
      hero.queued.length = 0;
      hero.chain = hero.chainTimer = hero.landing = hero.jumpBuffer = 0;
      hero.pose = 'special';
      hero.attack = { move: { pose: 'special', duration: 20, cost: heroes[hero.sprite].special.cost }, tick: 0, hit: new Set() };
    }
    const move = { damage: 44 + (group.length - 2) * 12, launch: 5.4, bothSides: true, superFree: true, team: true };
    for (const enemy of world.enemies) {
      if (enemy.x >= world.camera && enemy.x <= world.camera + VIEW_W && enemy.mode !== 'spawn') {
        damage(world, { x, by: starter }, enemy, move);
      }
    }
    world.impact(x, y, 12, 'spark', 7, 'heavy', 1, 'team');
    world.flash = Math.max(world.flash ?? 0, 9);
    world.particles.push({ sprite: 'teamSuper', x, y, z: 0, ttl: TEAM_SUPER_TICKS, life: TEAM_SUPER_TICKS });
    world.callout?.('TEAM SUPER!', world.camera + VIEW_W / 2, y, 65);
    return;
  }
}

export function updateRevives(world) {
  if (!(world.heroes?.length > 1)) return;
  const fallen = world.heroes.filter(hero => !hero.out && !hero.hp);
  const allies = world.heroes.filter(living);
  if (!allies.length) {
    // Settle a wipe before any respawn can count as a surviving teammate.
    if (fallen.some(hero => !hero.down || hero.reviveTimer)) {
      for (const hero of fallen) {
        hero.reviveTimer = hero.reviveProgress = 0;
        hero.pose = 'down';
        world.loseLife(hero);
      }
    }
    return;
  }
  for (const hero of fallen) {
    if (hero.down) continue;
    if (!hero.reviveTimer) {
      hero.reviveTimer = REVIVE_TICKS;
      hero.vx = hero.vz = 0;
      continue;
    }
    const helping = allies.some(ally => !ally.down && !ally.stun && !ally.z && !ally.vz
      && nearby(hero, ally, 28, 14));
    hero.reviveProgress = helping ? hero.reviveProgress + 1 : 0;
    hero.reviveTimer--;
    if (hero.reviveProgress >= REVIVE_HOLD) {
      hero.hp = Math.ceil(hero.maxHP / 2);
      hero.invuln = 120;
      hero.reviveTimer = hero.reviveProgress = 0;
      hero.pose = 'idle';
      world.particle('dust', hero.x, hero.y, 1);
      world.callout?.('REVIVED!', hero.x, hero.y, 54);
      world.sound('revive');
    } else if (!hero.reviveTimer) {
      hero.reviveProgress = 0;
      world.loseLife(hero);
    }
  }
}

const GRAB_RANGE = 17, GRAB_DEPTH = 7;
function inGrabRange(hero, enemy, facing, range = GRAB_RANGE) {
  const span = (enemy.x - hero.x) * facing;
  return span >= 0 && span <= range && Math.abs(enemy.y - hero.y) <= GRAB_DEPTH;
}

// Whether a hero walking along (x, y) is pushing into the enemy, from the side or from above or below.
function walksInto(hero, enemy, x, y, range) {
  if (x && inGrabRange(hero, enemy, x, range)) return true;
  const rise = (enemy.y - hero.y) * y;
  return rise > 0 && rise <= GRAB_DEPTH && Math.abs(enemy.x - hero.x) < bodyHalf(enemy);
}

function tryGrab(world, hero, x, y) {
  const target = world.enemies.find(enemy => enemy.hp && !enemy.boss && !enemy.down && !enemy.z && !enemy.held
    && !passing.has(enemy.mode) && !hero.expiredGrabs.has(enemy) && walksInto(hero, enemy, x, y));
  if (!target) return;
  hero.facing = Math.sign(target.x - hero.x) || hero.facing;
  Object.assign(target, { held: true, telegraph: false, mode: 'approach', stun: 0, vx: 0, pose: 'hurt', reaction: 'hurt' });
  hero.grab = { target, timer: 70, hits: 0 };
  hero.chain = hero.chainTimer = 0;
  hero.pose = 'grab';
  holdTarget(world, hero);
  world.sound('grab');
}

function holdTarget(world, hero) {
  const { target } = hero.grab;
  target.x = limitX(world, target, hero.x + hero.facing * heroes[hero.sprite].hold);
  target.y = hero.y - .1;
  target.facing = -hero.facing;
}

// A throw that ends behind the hero carries its victim over in an arc.
function liftTarget(hero, move, tick) {
  if (move.side > 0) return;
  const { target } = hero.grab;
  const swing = clamp((tick / move.frame - .55) / .45, 0, 1) * Math.PI;
  const across = Math.cos(swing);
  target.x = hero.x + hero.facing * across * (across > 0 ? heroes[hero.sprite].hold : GRAB_RANGE);
  target.z = 34 * Math.sin(swing);
}

const GRAB_HITS = 2;
// Struck in the clinch: the foe stays held unless the blow finishes them.
function strikeHeld(world, hero, move) {
  const { target } = hero.grab;
  target.hp = Math.max(0, target.hp - move.damage);
  Object.assign(target, { hitFlash: 5, reaction: 'gut' });
  hero.grab.hits++;
  noteSwing(hero, move, false);
  hero.grab.timer = Math.max(hero.grab.timer, 45);
  world.focusOn?.(target);
  world.registerHit(hero);
  chargeSuper(world, hero);
  world.impact(target.x, target.y, 25, 'spark', 5, 'punch', hero.facing, 'cross', hero.sprite);
  if (target.hp) return;
  releaseGrab(hero);
  Object.assign(target, { down: 45, vx: hero.facing * 2.4, vz: 2.2, facing: -hero.facing, bounce: true, pose: 'down' });
  world.defeat(target, hero.facing);
}

export function releaseGrab(hero) {
  if (!hero.grab) return;
  Object.assign(hero.grab.target, { held: false, cooldown: 30, reaction: 'hurt' });
  hero.grab = null;
}

function throwTarget(world, hero, move) {
  const { target } = hero.grab;
  const way = hero.facing * move.side;
  releaseGrab(hero);
  noteSwing(hero, move, false);
  // A suplex lands the body close behind the hero, so it can't skip a foe standing there.
  target.x = limitX(world, target, hero.x + way * (move.side < 0 ? GRAB_RANGE : heroes[hero.sprite].hold));
  target.z = 0;
  target.hp = Math.max(0, target.hp - move.damage);
  Object.assign(target, { hitFlash: 5, down: target.hp ? 34 : 45, vx: way * move.toss, vz: move.lift, facing: -way, bounce: true, pose: 'down', thrownBy: hero, bowled: new Set() });
  world.focusOn?.(target);
  world.registerHit(hero);
  chargeSuper(world, hero);
  if (!target.hp) world.defeat(target, way);
  world.impact(target.x, target.y, 16, 'spark', 8, 'heavy', way, 'throw');
}

// A thrown body knocks over everyone it flies through.
function bowl(world, enemy) {
  const { thrownBy: by, bowled } = enemy;
  const body = { x: enemy.x, y: enemy.y, z: enemy.z, facing: dir(enemy.vx), by };
  for (const other of world.enemies) {
    if (other === enemy || bowled.has(other) || other.held || other.mode === 'spawn' || other.pitFall) continue;
    if (!damage(world, body, other, strikes.body)) continue;
    bowled.add(other);
    world.particle('label', other.x, other.y, 58, 'STRIKE!');
  }
}

// Moves an actor, reporting the moment a knocked-down body hits the floor.
function fall(world, actor) {
  const falling = actor.down && actor.bounce;
  const landed = motion(actor);
  if (falling && !actor.bounce) world.thud?.(actor);
  return landed;
}

function startDodge(world, hero, direction) {
  hero.dodge = DODGE_TICKS;
  hero.dodgeCooldown = 28;
  // Already untouchable, so there is nothing to slip.
  hero.perfect = hero.invuln > 0;
  hero.dodgeDir = hero.facing = direction || hero.facing;
  hero.invuln = Math.max(hero.invuln, DODGE_TICKS);
  hero.attack = null;
  hero.vy = 0;
  hero.queued.length = 0;
  hero.vx = hero.landing = hero.jumpBuffer = 0;
  world.particle('dust', hero.x, hero.y, 1);
  world.particle('label', hero.x, hero.y, 38, 'DODGE');
  world.sound('dodge');
}

export const RESPAWN_TICKS = 180;
// A fighter's next life falls in from above the screen.
export function dropIn(hero) {
  return Object.assign(hero, { dropping: true, z: 210, vz: -1, pose: 'air', invuln: RESPAWN_TICKS });
}

function updateDrop(world, hero) {
  hero.invuln = RESPAWN_TICKS;
  hero.pose = 'air';
  if (!fall(world, hero)) return;
  hero.dropping = false;
  hero.landing = 14;
  hero.pose = 'land';
  bounds(world, hero);
  world.shockwave(hero.x, hero.y, true);
  // The landing floors everyone in view but wounds nobody.
  for (const enemy of world.enemies) {
    if (!enemy.hp || enemy.mode === 'spawn' || enemy.pitFall
      || enemy.x < world.camera || enemy.x > world.camera + VIEW_W) continue;
    const way = dir(enemy.x - hero.x);
    Object.assign(enemy, {
      mode: 'approach', cooldown: enemyTicks(25, difficultyFor(world.difficulty)), telegraph: false, held: false,
      invuln: 0, stun: 0, down: 40, vx: way * 3.4, vz: 3.8, facing: -way, bounce: true, pose: 'down',
    });
  }
}

// Wide enough for two thumb flicks on the touch stick, which are slower than key presses.
const DOUBLE_TAP_TICKS = 22, DASH_TICKS = 22;
// Two quick taps in one direction arm the dash attack.
function readDoubleTap(hero, x) {
  if (hero.tapTimer) hero.tapTimer--;
  if (hero.dashTimer) hero.dashTimer--;
  if (x && x !== hero.steer) {
    hero.dashTimer = hero.tapTimer && x === hero.tapDir ? DASH_TICKS : 0;
    hero.tapDir = x;
    hero.tapTimer = DOUBLE_TAP_TICKS;
  }
  hero.steer = x;
}

export function updateHero(world, held, tap, hero = world.hero) {
  if (hero.dropping) return updateDrop(world, hero);
  const startX = hero.x, startY = hero.y;
  const x = Number(held('right')) - Number(held('left'));
  const y = Number(held('down')) - Number(held('up'));
  let freeMovement = false;
  readDoubleTap(hero, x);
  if (hero.invuln) hero.invuln--;
  if (hero.hitFlash) hero.hitFlash--;
  if (hero.dodgeCooldown) hero.dodgeCooldown--;
  if (hero.chainTimer) hero.chainTimer--;
  if (hero.landing) hero.landing--;
  const landed = fall(world, hero);
  if (landed) {
    hero.airUsed = false;
    if (!hero.down) world.sound('land');
    if (hero.attack?.move.air) {
      hero.attack = null;
      hero.vx = 0;
      hero.landing = 6;
    }
    world.particle('dust', hero.x, hero.y, 1);
  }
  const caught = hero.grab?.target;
  // A teammate's hit knocks a held foe out of the grab.
  if (caught && (hero.down || hero.stun || !caught.hp || caught.down || caught.stun)) releaseGrab(hero);
  if (hero.down) {
    if (!hero.z) hero.down--;
    hero.pose = 'down';
    if (!hero.hp && !hero.down && !(world.heroes?.length > 1)) world.loseLife(hero);
  } else if (!hero.hp) {
    hero.pose = 'down';
  } else if (hero.stun) {
    hero.stun--;
    hero.pose = 'hurt';
  } else {
    const current = hero.attack?.move;
    const lateRecovery = current === charge || current && !current.air && !current.cost && !current.toss && !current.hold
      && current.duration - hero.attack.tick <= 5;
    if (tap('dodge') && !hero.dodge && !hero.dodgeCooldown && !hero.grab && !hero.z && !hero.vz && (!hero.attack || lateRecovery)) {
      startDodge(world, hero, x);
    }
    if (hero.dodge) {
      hero.pose = 'dodge';
      hero.x += hero.dodgeDir * (2.6 + 1.2 * hero.dodge / DODGE_TICKS);
      hero.y += y * .8;
      hero.dodge--;
      slidePastProps(world, hero, startX, startY);
      return;
    }
    if (tap('special')) startSpecial(world, hero);
    const late = lateRecovery && !hero.attack.move.cost;
    if (tap('jump')) hero.jumpBuffer = 6;
    // Preserve each tap's vertical move, but allow turning around until the strike begins.
    const presses = Number(tap('attack'));
    for (let i = 0; i < presses && hero.queued.length < 3; i++) hero.queued.push(y);
    if (hero.grab && !hero.attack) {
      if (hero.jumpBuffer) releaseGrab(hero);
      else if (hero.queued.length) {
        // Holding toward the foe strikes in the clinch; otherwise, or after two strikes, throw.
        const { knee, throw: toss } = heroes[hero.sprite];
        const move = x === hero.facing && hero.grab.hits < GRAB_HITS ? knee : toss;
        if (move === knee) hero.queued.shift();
        else hero.queued.length = 0;
        hero.attack = { move, tick: 0, hit: new Set() };
      } else if (!--hero.grab.timer) {
        hero.expiredGrabs.add(hero.grab.target);
        releaseGrab(hero);
      }
    }
    if (x && !hero.grab && (!hero.attack || late)) hero.facing = x;
    if (hero.jumpBuffer && !hero.grab && !hero.z && !hero.vz && (!hero.attack || late)) {
      hero.jumpBuffer = 0;
      hero.attack = null;
      hero.landing = 0;
      hero.vz = 5.65;
      world.sound('jump');
    }
    if (hero.queued.length && !hero.grab && !hero.attack && !hero.landing && !hero.airUsed) {
      startAttack(world, hero, hero.queued.shift());
    }
    if (hero.jumpBuffer) hero.jumpBuffer--;
    if (hero.attack?.move === charge && hero.weapon) {
      hero.attack = null;
      hero.chain = hero.chainTimer = 0;
    }
    if (hero.attack?.move === charge) {
      if (held('attack')) {
        if (++hero.attack.tick === CHARGE_TICKS) world.sound('charge');
        return;
      }
      hero.attack = hero.attack.tick >= CHARGE_TICKS ?
        { move: heroes[hero.sprite].power, tick: 0, hit: new Set() } : null;
    }
    if (hero.attack) {
      const attack = hero.attack;
      const { move } = attack;
      hero.pose = move.pose;
      attack.tick++;
      if (attack.canCharge && (!held('attack') || hero.queued.length || hero.weapon)) attack.canCharge = false;
      // Plant the foot before checking contact. Even a charged lunge stops at a body or prop.
      if (move.step && attack.tick <= move.frame && attack.tick > move.frame - 2) {
        hero.x += hero.facing * move.step / 2;
        slidePastEnemies(world, hero, startX, startY, move);
        slidePastProps(world, hero, startX, startY);
      }
      if (attack.tick === Math.max(1, move.frame - 2) && !move.toss && move.kind !== 'throw') {
        world.sound(move.launch || move.cost ? 'swing' : 'whoosh');
      }
      if (move.toss) {
        if (hero.grab) {
          if (attack.tick === move.frame) throwTarget(world, hero, move);
          else {
            holdTarget(world, hero);
            liftTarget(hero, move, attack.tick);
          }
        }
      } else if (move.hold) {
        if (hero.grab) {
          holdTarget(world, hero);
          if (attack.tick === move.frame) strikeHeld(world, hero, move);
          else if (attack.tick > move.frame + 6) hero.grab.target.reaction = 'hurt';
        }
      } else if (move.kind === 'throw') {
        if (attack.tick === move.frame) throwKnife(world, hero, move);
      } else if (move.frames) {
        if (move.frames.includes(attack.tick)) {
          attack.hit.clear();
          heroAttack(world, hero, attack.tick === move.frames.at(-1) ? { ...move, launch: move.finalLaunch } : move, attack.hit);
        }
      } else if (attack.tick === move.frame || (move.air && attack.tick > move.frame && hero.z)
        || (attack.tick > move.frame && attack.tick <= move.frame + move.active)) {
        if (heroAttack(world, hero, move, attack.hit) && move.kind === 'melee') spendSwing(world, hero, attack);
      }
      if (move.reflect && Math.abs(attack.tick - move.frame) <= move.reflect && reflectShots(world, hero, move)) spendSwing(world, hero, attack);
      if (move.drift) hero.x += hero.facing * move.drift;
      if (attack.tick >= move.duration) {
        hero.attack = attack.canCharge ? { move: charge, tick: 0 } : null;
        if (hero.attack) hero.pose = charge.pose;
      }
      if (hero.z) hero.y += y * .5;
    } else if (hero.grab) {
      hero.pose = 'grab';
      holdTarget(world, hero);
    } else if (hero.landing) {
      hero.pose = 'land';
    } else {
      freeMovement = true;
      hero.x += x * (y ? 1.52 : 1.9);
      hero.y += y * (x ? .94 : 1.27);
    }
  }
  if ((freeMovement || hero.attack?.move.dash) && !hero.z && !hero.vz) slidePastEnemies(world, hero, startX, startY);
  slidePastProps(world, hero, startX, startY);
  for (const target of hero.expiredGrabs) {
    if (!target.hp || !walksInto(hero, target, x, y, heroes[hero.sprite].hold + 1)) hero.expiredGrabs.delete(target);
  }
  if (freeMovement) {
    const moving = Math.abs(hero.x - startX) > .01 || Math.abs(hero.y - startY) > .01;
    hero.pose = hero.z || hero.vz ? 'air' : moving ? running(world.tick) : breathing(world.tick);
    if ((x || y) && !hero.z && !hero.vz) tryGrab(world, hero, x, y);
  }
}

function approach(enemy, hero, speed, lane, stop) {
  const dx = hero.x - enemy.x, dy = lane - enemy.y;
  if (Math.abs(dx) > stop) enemy.x += dir(dx) * speed;
  if (Math.abs(dy) > 1) enemy.y += clamp(dy, -speed * .74, speed * .74);
}

const activeAttacks = new Set(['wind', 'rush', 'leap', 'strike', 'throw', 'lunge', 'spin', 'lash', 'lob', 'skate', 'parry', 'slash']);
const spaceOf = enemy => stats[enemy.kind]?.space ?? 0;

function canAttack(enemy, hero) {
  return Math.abs(hero.x - enemy.x) <= (enemy.boss ? 112 : stats[enemy.kind].range)
    && Math.abs(hero.y - enemy.y) <= (enemy.boss ? 14 : 8);
}

export function coordinateEnemies(world) {
  const group = world.enemies.filter(enemy => {
    if (enemy.boss) return false;
    enemy.slot = false;
    return enemy.hp && !enemy.held && !enemy.down && !enemy.stun && enemy.mode !== 'entry' && enemy.mode !== 'spawn';
  });
  const squads = new Map();
  for (const enemy of group) {
    const hero = targetFor(world, enemy);
    if (!hero) continue;
    if (!squads.has(hero)) squads.set(hero, []);
    squads.get(hero).push(enemy);
  }
  const { attackSlots } = difficultyFor(world.difficulty);
  for (const [hero, squad] of squads) coordinate(hero, squad, attackSlots);
}

function coordinate(hero, group, attackSlots) {
  const [solo] = group;
  if (group.length === 1 && spaceOf(solo) && solo.mode === 'approach') {
    solo.flank = dir(solo.x - hero.x);
  }
  const left = group.filter(enemy => enemy.flank === -1);
  const right = group.filter(enemy => enemy.flank === 1);
  for (const enemy of group) {
    if (enemy.flank) continue;
    const side = left.length === right.length ? dir(enemy.x - hero.x) : left.length < right.length ? -1 : 1;
    enemy.flank = side;
    (side < 0 ? left : right).push(enemy);
  }
  for (const [crowded, spare] of [[left, right], [right, left]]) {
    while (crowded.length > spare.length + 1) {
      const candidate = crowded.filter(enemy => !activeAttacks.has(enemy.mode))
        .sort((a, b) => Math.abs(b.x - hero.x) - Math.abs(a.x - hero.x))[0];
      if (!candidate) break;
      candidate.flank *= -1;
      crowded.splice(crowded.indexOf(candidate), 1);
      spare.push(candidate);
    }
  }
  const busy = group.filter(enemy => activeAttacks.has(enemy.mode));
  for (const enemy of busy) enemy.slot = true;
  if (!hero.hp) return;
  const distance = enemy => Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
  const available = group.filter(enemy => enemy.mode === 'approach' && enemy.cooldown <= 1
    && Math.abs(enemy.x - hero.x) >= spaceOf(enemy));
  available.sort((a, b) => Number(canAttack(b, hero)) - Number(canAttack(a, hero)) || distance(a) - distance(b));
  for (const enemy of available.slice(0, Math.max(0, attackSlots - busy.length))) enemy.slot = true;
}

function pace(world, enemy, hero, speed, beat, closing) {
  const flank = enemy.flank;
  const crossing = (enemy.x - hero.x) * flank < 0;
  const range = closing ? 26 : 72 + 14 * Math.cos(beat / 35);
  const laneOffset = Math.sin(beat / 28) * 12;
  const detour = hero.y < (TOP + BOTTOM) / 2 ? 18 : -18;
  const lane = clamp(hero.y + (crossing ? detour : closing ? 0 : laneOffset), TOP, BOTTOM);
  const target = limitX(world, enemy, hero.x + flank * range);
  const stride = closing || crossing ? speed : speed * (Math.abs(hero.x - enemy.x) < 34 ? .35 : .72);
  if (!crossing || Math.abs(enemy.y - hero.y) > 11 || Math.abs(enemy.x - hero.x) > 24) {
    enemy.x += clamp(target - enemy.x, -stride, stride);
  }
  enemy.y += clamp(lane - enemy.y, -stride * .74, stride * .74);
}

function recover(enemy, duration, difficulty) {
  enemy.mode = enemy.boss ? 'recover' : 'retreat';
  enemy.timer = enemyTicks(duration, difficulty);
  if (enemy.boss) enemy.pose = 'follow';
}

function windup(world, enemy, hero, dx) {
  enemy.facing = dir(dx);
  enemy.mode = 'wind';
  const profile = enemy.boss && bossProfile(enemy);
  enemy.enraged = enemy.boss && (enemy.phase ? enemy.phase === 3 : enemy.hp <= enemy.maxHP / 2);
  enemy.pattern = enemy.boss
    ? profile.moves[enemy.turn++ % profile.moves.length]
    : Math.abs(dx) <= stats[enemy.kind].close ? 'strike' : (stats[enemy.kind].attack ?? { dasher: 'rush', jumper: 'leap' }[enemy.kind] ?? 'strike');
  const tell = enemy.boss ? (enemy.enraged ? profile.fastTell ?? profile.tell : profile.tell) : stats[enemy.kind].tell;
  enemy.timer = enemyTicks(tell, difficultyFor(world.difficulty));
  enemy.telegraph = true;
  enemy.pose = 'wind';
  if (enemy.boss || enemy.kind === 'heavy') world.sound('charge');
  else if (enemy.pattern !== 'strike') world.sound('tell');
  if (enemy.boss && enemy.pattern === 'leap') {
    enemy.landingX = limitX(world, enemy, enemy.x + clamp(dx, -112, 112));
    enemy.landingY = clamp(hero.y, TOP, BOTTOM);
  }
}

const attacks = { rush: 'rush', dash: 'rush', spin: 'spin', leap: 'jump', skate: 'rush', lunge: 'swing', slam: 'swing' };

const RIPOSTE_TICKS = 13;
// A foe that has read the hero's combo answers it instead of waiting for a turn.
function riposte(world, enemy, hero) {
  world.readCombo?.();
  if (enemy.mode !== 'approach' && enemy.mode !== 'retreat') return;
  windup(world, enemy, hero, hero.x - enemy.x);
  enemy.timer = Math.min(enemy.timer, RIPOSTE_TICKS);
}

function execute(world, enemy, hero) {
  enemy.mode = enemy.pattern;
  if (attacks[enemy.mode]) world.sound(attacks[enemy.mode]);
  enemy.telegraph = false;
  enemy.connected = false;
  const info = stats[enemy.kind];
  if (enemy.mode === 'leap') {
    enemy.vz = enemy.stage === 7 ? 5.6 : enemy.boss ? 6.6 : 5.1;
    enemy.leapX = clamp((hero.x - enemy.x) / 24, -3.4, 3.4);
    enemy.leapY = clamp((hero.y - enemy.y) / 24, -1.1, 1.1);
  } else {
    const bossDuration = { slam: 24, dash: 22, guard: 34, throw: 28, spin: 32, blink: 19 };
    enemy.timer = (enemy.mode !== 'strike' && info?.duration) || (enemy.mode === 'rush' ? (enemy.enraged ? 31 : 27) :
      enemy.boss ? bossDuration[enemy.mode] : enemy.kind === 'brawler' ? 23 : 17);
    if (info?.attack) enemy.pose = enemy.mode;
    if (enemy.mode === 'spin') {
      enemy.spinWay = Math.abs(hero.y - enemy.y) > 3 ? dir(hero.y - enemy.y) : enemy.y < (TOP + BOTTOM) / 2 ? 1 : -1;
    }
  }
}

function phaseTransition(world, enemy) {
  enemy.phase++;
  enemy.turn = 0;
  enemy.mode = 'roar';
  enemy.pose = 'roar';
  enemy.telegraph = true;
  enemy.timer = enemy.invuln = 38;
  enemy.stun = enemy.down = enemy.z = enemy.vz = enemy.vx = 0;
  enemy.wallBounced = false;
  enemy.juggleCount = 0;
  enemy.staggers = enemy.breakout = 0;
  world.shockwave(enemy.x, enemy.y, true);
  world.particle('label', enemy.x, enemy.y, 85, enemy.phase === 2 ? 'PHASE 2' : 'FINAL PHASE');
  world.sound('roar');
}

function bossVolley(world, enemy, sprite) {
  const speed = { molten: 3.1, shuriken: 5.4, volt: 4.15, energy: 5.1 }[sprite];
  const spread = sprite === 'shuriken' || sprite === 'volt' ? [-.48, 0, .48] : [0];
  for (const vy of spread) {
    (world.projectiles ??= []).push({
      sprite, x: enemy.x + enemy.facing * 15, y: enemy.y + vy * 6, z: 11,
      facing: enemy.facing, vx: enemy.facing * speed, vy, ttl: 80,
    });
  }
  world.sound(sprite);
}

function wallBounce(world, enemy, vx) {
  const margin = spriteInset(enemy);
  const left = Math.max(margin, world.camera + ARENA_L + margin);
  const right = Math.min(world.stage.length - margin, world.camera + VIEW_W - ARENA_R - margin);
  const edge = vx < 0 ? left : right;
  const way = -Math.sign(vx);
  if ((enemy.x - edge) * way > 0) return;
  enemy.x = edge;
  enemy.vx = way * Math.max(1.8, Math.abs(vx) * .65);
  enemy.vz = Math.max(enemy.vz, 3.2);
  enemy.z = Math.max(enemy.z, 2);
  enemy.wallBounced = enemy.bounce = true;
  world.impact(enemy.x, enemy.y, enemy.z + 18, 'block', 3, 'heavy', way, 'crash');
  world.particle('label', enemy.x, enemy.y, enemy.z + 40, 'WALL BOUNCE');
}

// The chain only bites at a distance: it drags the hero in, and a kick follows once the stun wears off.
function lash(world, enemy, difficulty) {
  if (enemy.timer === 32) {
    for (const hero of party(world)) {
      if (!damage(world, enemy, hero, strikes.lash)) continue;
      enemy.connected = true;
      if (!hero.hp) continue;
      // Speed decays by .89 a tick, so this covers the gap down to kicking distance.
      hero.vx = -enemy.facing * Math.max(0, Math.abs(hero.x - enemy.x) - 24) * .11;
      hero.invuln = 12;
    }
    world.sound('chain');
  }
  if (enemy.timer === 8 && enemy.connected) strikeHeroes(world, enemy, strikes.kick);
  if (!enemy.connected && enemy.timer < 20) enemy.pose = 'follow';
  if (!--enemy.timer) recover(enemy, 24, difficulty);
}

const SKATE_BRAKE = 38, SKATE_TURN = 26;
// Two passes with a braking turn between them, when the skater lines up with the hero again.
function skate(world, enemy, hero, pace, difficulty) {
  if (enemy.timer > SKATE_BRAKE || enemy.timer <= SKATE_TURN) {
    const x = enemy.x;
    enemy.x += enemy.facing * 5 * pace;
    bounds(world, enemy);
    if (!enemy.connected) enemy.connected = strikeHeroes(world, enemy, strikes.skate);
    if (Math.abs(enemy.x - x) < .5) enemy.timer = enemy.timer > SKATE_BRAKE ? SKATE_BRAKE + 1 : 1;
  } else {
    enemy.x += enemy.facing * 2.4 * pace * (enemy.timer - SKATE_TURN) / (SKATE_BRAKE - SKATE_TURN);
    enemy.y += clamp(hero.y - enemy.y, -1.5 * pace, 1.5 * pace);
    if (enemy.timer === SKATE_BRAKE) {
      world.particle('dust', enemy.x, enemy.y, 1);
      world.sound('brake');
    }
    if (enemy.timer === SKATE_TURN + 1) {
      world.sound('rush');
      enemy.facing = dir(hero.x - enemy.x);
      enemy.connected = false;
    }
  }
  if (!--enemy.timer) recover(enemy, 24, difficulty);
}

function updateEnemySpawn(enemy) {
  const t = Math.min(1, ++enemy.spawnTick / enemy.spawnDuration);
  enemy.pose = 'spawn';
  enemy.telegraph = false;
  enemy.invuln = enemy.spawnDuration - enemy.spawnTick;
  enemy.x = enemy.spawnStartX;
  if (enemy.spawnType === 'manhole') {
    enemy.y = enemy.spawnStartY;
    const vault = Math.max(0, t * 3 - 2);
    enemy.z = 24 * vault * (1 - vault);
  } else {
    const step = t * t * (3 - 2 * t);
    enemy.y = enemy.spawnStartY + (enemy.spawnTargetY - enemy.spawnStartY) * step;
    enemy.z = enemy.spawnType === 'window' ? 104 * t * (1 - t) : 0;
    if (enemy.spawnType === 'window') enemy.x += enemy.facing * 12 * step;
  }
  if (t === 1) Object.assign(enemy, { mode: 'approach', pose: 'idle', z: 0, invuln: 0, spawnType: null });
}

export function updateEnemy(world, enemy, index) {
  if (enemy.pitFall) return;
  const difficulty = difficultyFor(world.difficulty);
  const paceScale = difficulty.speed;
  if (enemy.mode === 'spawn') {
    updateEnemySpawn(enemy);
    return;
  }
  const hero = targetFor(world, enemy);
  if (enemy.hitFlash) enemy.hitFlash--;
  if (enemy.held && enemy.hp) return;
  const { vx } = enemy;
  const canWallBounce = enemy.hp > 0 && enemy.down && (enemy.z > 0 || enemy.vz > 0)
    && !enemy.wallBounced && Math.abs(vx) >= 1.8;
  const landed = fall(world, enemy);
  if (enemy.thrownBy) {
    if (landed || !enemy.down) enemy.thrownBy = null;
    else if (enemy.z > 0 && Math.abs(enemy.vx) >= 1) bowl(world, enemy);
  }
  if (!enemy.z) enemy.juggleCount = 0;
  if (landed || !enemy.down) enemy.wallBounced = false;
  if (!enemy.hp) {
    if (!enemy.z && enemy.down) enemy.down--;
    enemy.pose = 'down';
    bounds(world, enemy);
    return;
  }
  if (enemy.mode === 'roar') {
    if (!--enemy.timer) {
      recover(enemy, 10, difficulty);
      enemy.telegraph = false;
    }
    enemy.invuln--;
    bounds(world, enemy);
    return;
  }
  if (enemy.phase && enemy.phase < 3 && enemy.hp * 100 <= enemy.maxHP * (enemy.phase === 1 ? 66 : 33)) {
    phaseTransition(world, enemy);
    return;
  }
  if (enemy.down || enemy.stun) {
    if (canWallBounce) wallBounce(world, enemy, vx);
    enemy.pose = enemy.down ? 'down' : 'hurt';
    if (enemy.down && !enemy.z) enemy.down--;
    if (enemy.stun) enemy.stun--;
    bounds(world, enemy);
    return;
  }
  if (!hero) return;
  if (enemy.boss) {
    enemy.staggers = 0;
    if (enemy.breakout) {
      // Give the boss a turn only after the fourth hit's reaction has played out.
      if (enemy.breakout === BOSS_BREAKOUT_TICKS) enemy.cooldown = 0;
      enemy.breakout--;
    }
  }
  const dx = hero.x - enemy.x;
  const dy = hero.y - enemy.y;
  const info = stats[enemy.kind];
  const profile = enemy.boss && bossProfile(enemy);
  const baseSpeed = enemy.boss ? (enemy.stage === 0 && enemy.hp <= enemy.maxHP / 2 ? 1.57 : profile.speed) : info.speed;
  const speed = baseSpeed * paceScale;
  const beat = world.tick + index * 5;
  const { x: startX, y: startY, mode: startMode } = enemy;
  const walk = info?.attack || enemy.boss ? 'run' + (1 + (Math.floor(beat / 6) % 4)) : running(beat);
  if (enemy.mode === 'entry') {
    enemy.x += enemy.facing * 2 * paceScale;
    enemy.pose = walk;
    if (enemy.boss || (enemy.x > world.camera + ARENA_L + 18 && enemy.x < world.camera + VIEW_W - ARENA_R - 18)) enemy.mode = 'approach';
    if (enemy.boss) bounds(world, enemy);
    return;
  }
  if (enemy.mode === 'approach') {
    enemy.cooldown = Math.max(0, enemy.cooldown - 1);
    enemy.facing = dir(dx);
    const range = enemy.boss ? 112 : info.range;
    const wrongSide = enemy.flank && dx * enemy.flank > 0;
    const slotted = enemy.slot !== false && !enemy.cooldown;
    if (!wrongSide && Math.abs(dx) < spaceOf(enemy)) {
      recover(enemy, 16, difficulty);
    } else if (slotted && !wrongSide && canAttack(enemy, hero) && hero.hp) windup(world, enemy, hero, dx);
    else {
      const oldX = enemy.x, oldY = enemy.y;
      if (enemy.flank && (!slotted || wrongSide)) pace(world, enemy, hero, speed, beat, slotted);
      else {
        const lane = hero.y + (enemy.cooldown ? (index % 2 ? 7 : -7) : 0);
        approach(enemy, hero, speed, lane, spaceOf(enemy) || (info?.stop ?? Math.min(range - 3, 28)));
      }
      enemy.pose = oldX === enemy.x && oldY === enemy.y ? breathing(beat) : walk;
    }
  } else if (enemy.mode === 'wind') {
    if (enemy.timer > 10 && enemy.pattern !== 'strike') {
      enemy.facing = dir(dx);
      enemy.y += clamp(dy, -.55 * paceScale, .55 * paceScale);
    }
    if (!--enemy.timer) execute(world, enemy, hero);
  } else if (enemy.mode === 'rush') {
    enemy.pose = 'cross';
    const stride = enemy.boss ? (enemy.enraged ? profile.fastRush ?? profile.rush : profile.rush) : 4.7;
    enemy.x += enemy.facing * stride * paceScale;
    bounds(world, enemy);
    if (!enemy.connected) enemy.connected = strikeHeroes(world, enemy, enemy.boss ? strikes.bossRush : strikes.rush);
    if (!--enemy.timer) recover(enemy, enemy.enraged ? 17 : 30, difficulty);
  } else if (enemy.mode === 'leap') {
    enemy.pose = enemy.vz < 0 ? 'dive' : 'air';
    const stride = (profile.leap ?? 3.4) * paceScale;
    enemy.x += enemy.boss ? clamp(enemy.landingX - enemy.x, -stride, stride) : enemy.leapX * paceScale;
    const laneSpeed = (enemy.stage === 0 ? 1.1 : 1.65) * paceScale;
    enemy.y += enemy.boss ? clamp(enemy.landingY - enemy.y, -laneSpeed, laneSpeed) : enemy.leapY * paceScale;
    if ((!enemy.boss || enemy.stage === 2) && !enemy.connected && enemy.vz < 0) {
      enemy.connected = strikeHeroes(world, enemy, enemy.boss ? strikes.slam : strikes.jump);
    }
    if (landed) {
      if (enemy.boss && enemy.stage !== 2) world.shockwave(enemy.x, enemy.y);
      else world.particle('dust', enemy.x, enemy.y, 1);
      recover(enemy, enemy.enraged ? 16 : 32, difficulty);
    }
  } else if (enemy.mode === 'dash') {
    enemy.pose = 'dash';
    enemy.x += enemy.facing * profile.dash * paceScale;
    enemy.y += profile.weave * Math.cos((22 - enemy.timer) * Math.PI / 9) * paceScale;
    bounds(world, enemy);
    if (!enemy.connected) enemy.connected = strikeHeroes(world, enemy, strikes.bossDash);
    if (!--enemy.timer) recover(enemy, 17, difficulty);
  } else if (enemy.mode === 'guard') {
    enemy.pose = 'guard';
    enemy.facing = dir(dx);
    if (!--enemy.timer) recover(enemy, 12, difficulty);
  } else if (enemy.mode === 'slam') {
    enemy.pose = enemy.timer > 12 ? 'slam' : 'follow';
    if (enemy.timer === 19) world.shockwave(enemy.x + enemy.facing * 17, enemy.y);
    if (!--enemy.timer) recover(enemy, 24, difficulty);
  } else if (enemy.mode === 'blink') {
    enemy.pose = enemy.timer > 8 ? 'blink' : 'follow';
    if (enemy.timer === 12) {
      world.particle('dust', enemy.x, enemy.y, 9);
      const across = limitX(world, enemy, hero.x + dir(dx) * 31);
      enemy.x = Math.abs(across - hero.x) >= 22 ? across : limitX(world, enemy, hero.x - dir(dx) * 31);
      enemy.y = clamp(hero.y + (enemy.stage === 6 ? (hero.y > (TOP + BOTTOM) / 2 ? -12 : 12) : 0), TOP, BOTTOM);
      enemy.facing = dir(hero.x - enemy.x);
      world.particle('dust', enemy.x, enemy.y, 9);
      world.sound('blink');
    }
    if (enemy.timer === 9 && enemy.stage === 7) strikeHeroes(world, enemy, strikes.slam);
    if (!--enemy.timer) recover(enemy, 14, difficulty);
  } else if (enemy.mode === 'strike') {
    enemy.pose = enemy.kind === 'heavy' ? 'heavy' : enemy.timer > 12 ? 'jab' : 'cross';
    if (enemy.kind === 'brawler' ? enemy.timer === 22 || enemy.timer === 10 : enemy.timer === 15) {
      world.sound(enemy.kind === 'heavy' ? 'swing' : 'whoosh');
    }
    if (enemy.kind === 'brawler') {
      if (enemy.timer === 20) strikeHeroes(world, enemy, strikes.punk1);
      if (enemy.timer === 8) strikeHeroes(world, enemy, strikes.punk2);
    } else if (enemy.timer === 13) strikeHeroes(world, enemy, enemy.kind === 'heavy' ? strikes.slam : info.close ? strikes.kick : strikes.shield);
    if (!--enemy.timer) recover(enemy, 26, difficulty);
  } else if (enemy.mode === 'throw') {
    enemy.pose = enemy.timer > (enemy.phase === 2 ? 8 : 9) ? 'throw' : 'follow';
    if (enemy.boss) {
      if (enemy.stage === 4 && enemy.timer > 20) enemy.x -= enemy.facing * 2.65 * paceScale;
      if (enemy.timer === 20 || (enemy.phase === 2 && enemy.timer === 11)) {
        if (enemy.phase === 2) enemy.y += clamp(dy, -8, 8);
        bossVolley(world, enemy, profile.shot);
      }
    } else if (enemy.timer === 16) {
      (world.projectiles ??= []).push({
        sprite: 'knife', x: enemy.x + enemy.facing * 15, y: enemy.y, z: 11,
        facing: enemy.facing, vx: enemy.facing * 3.6, ttl: 74,
      });
      world.sound('knife');
    }
    if (!--enemy.timer) recover(enemy, 18, difficulty);
  } else if (enemy.mode === 'lunge') {
    enemy.pose = enemy.timer > 6 ? 'lunge' : 'follow';
    if (enemy.timer > 6) enemy.x += enemy.facing * 3.65 * paceScale;
    bounds(world, enemy);
    if (!enemy.connected && enemy.timer > 6) enemy.connected = strikeHeroes(world, enemy, strikes.grapple);
    if (!--enemy.timer) recover(enemy, 21, difficulty);
  } else if (enemy.mode === 'spin') {
    enemy.pose = enemy.timer > 7 ? 'spin' : 'follow';
    const oldX = enemy.x, oldY = enemy.y;
    const elapsed = (info?.duration ?? 32) - enemy.timer;
    enemy.x += enemy.facing * (enemy.timer > 7 ? (enemy.boss ? 3.8 : 3.05) : 1) * paceScale;
    enemy.y += enemy.spinWay * 1.14 * Math.cos(elapsed * Math.PI / 13) * paceScale;
    bounds(world, enemy);
    enemy.spinX = enemy.x - oldX;
    enemy.spinY = enemy.y - oldY;
    if (!enemy.connected && enemy.timer > 7) enemy.connected = strikeHeroes(world, enemy, enemy.boss ? strikes.bossSpin : strikes.cyclone);
    if (!--enemy.timer) recover(enemy, 22, difficulty);
  } else if (enemy.mode === 'lash') {
    lash(world, enemy, difficulty);
  } else if (enemy.mode === 'lob') {
    // The bomber gloats after a throw, which is the opening to rush him.
    if (enemy.timer === 36) {
      lob(world, enemy, hero);
      world.sound('lob');
    }
    if (!--enemy.timer) recover(enemy, 26, difficulty);
  } else if (enemy.mode === 'skate') {
    skate(world, enemy, hero, paceScale, difficulty);
  } else if (enemy.mode === 'parry') {
    enemy.facing = dir(dx);
    if (!--enemy.timer) {
      enemy.mode = enemy.pose = 'slash';
      enemy.timer = SLASH_TICKS;
      enemy.telegraph = true;
    }
  } else if (enemy.mode === 'slash') {
    if (enemy.timer <= 18) enemy.telegraph = false;
    if (enemy.timer <= 18 && enemy.timer > 13) enemy.x += enemy.facing * 3 * paceScale;
    if (enemy.timer === 14) {
      bounds(world, enemy);
      strikeHeroes(world, enemy, strikes.slash);
      world.sound('slash');
    }
    if (!--enemy.timer) recover(enemy, 30, difficulty);
  } else if (enemy.mode === 'retreat') {
    enemy.facing = dir(dx);
    const next = limitX(world, enemy, enemy.x - enemy.facing * speed * 1.25);
    const sidestep = Math.abs(dx) < spaceOf(enemy) && next === enemy.x;
    if (sidestep) enemy.y += (hero.y < (TOP + BOTTOM) / 2 ? 1 : -1) * speed;
    enemy.pose = next !== enemy.x || sidestep ? walk : 'idle';
    enemy.x = next;
    if (!--enemy.timer) {
      enemy.mode = 'approach';
      enemy.cooldown = enemyTicks(16, difficulty);
    }
  } else if (enemy.mode === 'recover' && !--enemy.timer) {
    enemy.mode = 'approach';
    enemy.cooldown = enemyTicks(enemy.enraged ? 15 : 29, difficulty);
    enemy.pose = 'idle';
  }
  if (walking.has(startMode)) slidePastHeroes(world, enemy, startX, startY);
  bounds(world, enemy);
}

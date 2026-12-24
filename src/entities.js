import { TOP, BOTTOM, VIEW_W } from './levels.js';

const stats = {
  brawler: { hp: 30, speed: .88, range: 19, tell: 18 },
  dasher: { hp: 24, speed: 1.18, range: 96, tell: 26 },
  blocker: { hp: 42, speed: .67, range: 23, tell: 21 },
  jumper: { hp: 30, speed: 1.01, range: 71, tell: 24 },
  heavy: { hp: 66, speed: .56, range: 28, tell: 38 },
};
const strikes = {
  jab: { damage: 9, range: 25, depth: 10, height: 12, frame: 4, duration: 15, pose: 'jab' },
  cross: { damage: 12, range: 27, depth: 11, height: 13, frame: 5, duration: 17, pose: 'cross' },
  finish: { damage: 23, range: 32, depth: 13, height: 17, frame: 7, duration: 25, pose: 'heavy', launch: 3.4 },
  dive: { damage: 17, reach: 18, range: 33, depth: 13, height: 19, frame: 2, duration: 26, pose: 'dive', launch: 2.7 },
  punk1: { damage: 6, range: 23, depth: 9, height: 12 },
  punk2: { damage: 8, range: 25, depth: 10, height: 12 },
  shield: { damage: 10, range: 25, depth: 10, height: 14 },
  rush: { damage: 11, range: 21, depth: 10, height: 14, launch: 2.6 },
  jump: { damage: 13, range: 23, depth: 12, height: 17, launch: 2.7 },
  slam: { damage: 16, range: 35, depth: 15, height: 15, launch: 3.4 },
  bossRush: { damage: 17, range: 28, depth: 13, height: 17, launch: 3.7 },
  shock: { damage: 21, range: 58, depth: 22, height: 11, launch: 4.2, bothSides: true },
};
export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const dir = n => Math.sign(n) || 1;
const base = (x, y) => ({ x, y, z: 0, vz: 0, vx: 0, facing: 1, pose: 'idle', invuln: 0, stun: 0, down: 0, bounce: false });
const running = tick => tick % 16 < 8 ? 'run1' : 'run2';
const breathing = tick => tick % 40 < 20 ? 'idle' : 'breath';

export function makeHero(x, y) {
  return { ...base(x, y), sprite: 'hero', hp: 100, maxHP: 100, chain: 0, chainTimer: 0, queued: 0, jumpBuffer: 0, landing: 0, airUsed: false };
}

export function makeEnemy(kind, x, y, stage, facing) {
  const boss = kind === 'boss';
  const hp = boss ? 144 + stage * 26 : stats[kind].hp;
  return {
    ...base(x, y), kind, boss, sprite: boss ? 'boss' + (stage + 1) : kind, hp, maxHP: hp, facing,
    mode: 'entry', timer: 0, cooldown: 18, turn: 0, telegraph: false,
  };
}

export const spriteInset = actor => actor.boss ? 40 : actor.sprite === 'hero' ? 34 : 12;
function limitX(world, actor, x) {
  const margin = spriteInset(actor);
  return world.lock ? clamp(x, world.camera + margin, world.camera + VIEW_W - margin)
    : clamp(x, margin, world.stage.length - margin);
}
function bounds(world, actor) {
  actor.x = limitX(world, actor, actor.x);
  actor.y = clamp(actor.y, TOP, BOTTOM);
}

export function canCollectFood(hero, food) {
  return hero.hp > 0 && !hero.down && hero.z <= 10 && hero.hp < hero.maxHP && food.age >= 13
    && Math.abs(food.x - hero.x) <= 13 && Math.abs(food.y - hero.y) <= 14;
}

function slidePastProps(world, hero, x, y) {
  if (hero.z < 12) {
    for (const prop of world.props) {
      if (prop.broken) continue;
      const half = prop.sprite === 'barrel' ? 10 : 12;
      if (Math.abs(y - prop.y) < 6 && Math.abs(hero.x - prop.x) < half && Math.abs(hero.x - prop.x) < Math.abs(x - prop.x)) {
        hero.x = prop.x + dir(x - prop.x) * half;
      }
      if (Math.abs(hero.x - prop.x) < half && Math.abs(hero.y - prop.y) < 6 && Math.abs(hero.y - prop.y) < Math.abs(y - prop.y)) {
        hero.y = prop.y + dir(y - prop.y) * 6;
      }
    }
  }
  bounds(world, hero);
}

function motion(actor) {
  if (actor.vx) {
    actor.x += actor.vx;
    actor.vx *= .89;
    if (Math.abs(actor.vx) < .15) actor.vx = 0;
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

function damage(world, attacker, target, move) {
  if (target.hp <= 0 || target.invuln || target.down || !intersects(attacker, target, move)) return false;
  const guarding = target.kind === 'blocker' && (attacker.x - target.x) * target.facing >= 0 && !target.stun;
  if (guarding && !move.launch) {
    world.particle('label', target.x, target.y, target.z + 39, 'GUARD');
    world.impact(target.x, target.y, target.z + 23, 'block', 3, 'clang');
    return true;
  }
  target.hp = Math.max(0, target.hp - move.damage);
  const armor = target.hp > 0 && ((target.kind === 'heavy' && target.mode === 'wind') ||
    (target.boss && ['wind', 'rush', 'leap'].includes(target.mode)));
  if (!armor) {
    target.attack = null;
    target.queued = 0;
    target.telegraph = false;
    if (target.kind) { target.mode = 'approach'; target.cooldown = 25; }
    if (move.launch || !target.hp) {
      target.down = target.hp ? 26 : 45;
      target.vx = dir(target.x - attacker.x) * (move.launch || 2.4);
      target.vz = move.launch ? 3.5 : 2.2;
      target.bounce = true;
    } else {
      target.stun = target.kind ? 12 : 16;
      target.vx = dir(target.x - attacker.x) * .65;
    }
  }
  if (target === world.hero) {
    target.chain = target.chainTimer = 0;
    target.jumpBuffer = target.landing = 0;
    target.invuln = target.hp ? 66 : 0;
    world.resetCombo();
  } else {
    world.registerHit();
    if (!target.hp) world.defeat(target);
  }
  const heavyArmor = armor && target.kind === 'heavy';
  if (guarding || heavyArmor) world.particle('label', target.x, target.y, target.z + 42, guarding ? 'GUARD BREAK' : 'ARMOR');
  world.impact(target.x, target.y, target.z + 20, heavyArmor ? 'block' : 'spark',
    move.launch ? 5 : 3, heavyArmor ? 'armor' : guarding ? 'break' : move.launch ? 'heavy' : 'punch');
  return true;
}

export const SHOCK_TICKS = 19;
export function shockSize(age) {
  const progress = clamp(age / (SHOCK_TICKS - 1), 0, 1);
  return [Math.round(5 + (strikes.shock.range - 5) * progress), Math.round(3 + (strikes.shock.depth - 3) * progress)];
}

export function updateShockwave(world, wave) {
  if (wave.connected) return;
  const [rx, ry] = shockSize(wave.life - wave.ttl);
  const x = world.hero.x - wave.x, y = world.hero.y - wave.y;
  const inside = (w, h) => (x / w) ** 2 + (y / h) ** 2 <= 1;
  if (inside(rx, ry) && (ry <= 5 || !inside(Math.max(1, rx - 10), ry - 5))) {
    wave.connected = damage(world, wave, world.hero, strikes.shock);
  }
}

function heroAttack(world, hero, move, hit) {
  for (const enemy of world.enemies) {
    if (!hit.has(enemy) && damage(world, hero, enemy, move)) hit.add(enemy);
  }
  for (const prop of world.props) {
    if (prop.broken || !intersects(hero, prop, move)) continue;
    prop.broken = true;
    world.breakProp(prop);
  }
}

function startAttack(hero) {
  if (hero.z > 0 || hero.vz > 0) {
    if (hero.airUsed) return;
    hero.airUsed = true;
    hero.attack = { move: strikes.dive, tick: 0, hit: new Set() };
    hero.vz = Math.min(hero.vz, -1.65);
    hero.vx = hero.facing * 2.55;
    hero.chain = hero.chainTimer = 0;
  } else {
    hero.chain = hero.chainTimer ? hero.chain % 3 + 1 : 1;
    hero.chainTimer = 36;
    hero.attack = { move: [strikes.jab, strikes.cross, strikes.finish][hero.chain - 1], tick: 0, hit: new Set() };
  }
}

export function updateHero(world, held, tap) {
  const hero = world.hero;
  const startX = hero.x, startY = hero.y;
  let freeMovement = false;
  if (hero.invuln) hero.invuln--;
  if (hero.chainTimer) hero.chainTimer--;
  if (hero.landing) hero.landing--;
  const landed = motion(hero);
  if (landed) {
    hero.airUsed = false;
    if (hero.attack?.move === strikes.dive) {
      hero.attack = null;
      hero.vx = 0;
      hero.landing = 6;
    }
    world.particle('dust', hero.x, hero.y, 1);
  }
  if (hero.down) {
    if (!hero.z) hero.down--;
    hero.pose = 'down';
    if (!hero.hp && !hero.down) world.loseLife();
  } else if (hero.stun) {
    hero.stun--;
    hero.pose = 'hurt';
  } else {
    const x = Number(held('right')) - Number(held('left'));
    const y = Number(held('down')) - Number(held('up'));
    const late = hero.attack && hero.attack.move !== strikes.dive && hero.attack.move.duration - hero.attack.tick <= 5;
    if (tap('jump')) hero.jumpBuffer = 6;
    hero.queued = Math.min(3, hero.queued + Number(tap('attack')));
    if (x && (!hero.attack || late)) hero.facing = x;
    if (hero.jumpBuffer && !hero.z && !hero.vz && (!hero.attack || late)) {
      hero.jumpBuffer = 0;
      hero.attack = null;
      hero.landing = 0;
      hero.vz = 5.65;
      world.sound('jump');
    }
    if (hero.queued && !hero.attack && !hero.landing && !hero.airUsed) {
      hero.queued--;
      startAttack(hero);
    }
    if (hero.jumpBuffer) hero.jumpBuffer--;
    if (hero.attack) {
      const attack = hero.attack;
      hero.pose = attack.move.pose;
      attack.tick++;
      if (attack.tick === attack.move.frame || (attack.move === strikes.dive && attack.tick > attack.move.frame && hero.z)) {
        heroAttack(world, hero, attack.move, attack.hit);
      }
      if (attack.tick >= attack.move.duration) hero.attack = null;
      if (hero.z) hero.y += y * .5;
    } else if (hero.landing) {
      hero.pose = 'land';
    } else {
      freeMovement = true;
      hero.x += x * (y ? 1.52 : 1.9);
      hero.y += y * (x ? .94 : 1.27);
    }
  }
  slidePastProps(world, hero, startX, startY);
  if (freeMovement) {
    const moving = Math.abs(hero.x - startX) > .01 || Math.abs(hero.y - startY) > .01;
    hero.pose = hero.z || hero.vz ? 'air' : moving ? running(world.tick) : breathing(world.tick);
  }
}

function approach(enemy, hero, speed, lane, stop) {
  const dx = hero.x - enemy.x, dy = lane - enemy.y;
  if (Math.abs(dx) > stop) enemy.x += dir(dx) * speed;
  if (Math.abs(dy) > 1) enemy.y += clamp(dy, -speed * .74, speed * .74);
}

function recover(enemy, duration) {
  enemy.mode = 'recover';
  enemy.timer = duration;
  enemy.pose = 'hurt';
}

function windup(world, enemy, dx) {
  enemy.facing = dir(dx);
  enemy.mode = 'wind';
  enemy.enraged = enemy.boss && enemy.hp <= enemy.maxHP / 2;
  enemy.pattern = enemy.boss
    ? (enemy.turn++ % 2 ? 'leap' : 'rush')
    : ({ dasher: 'rush', jumper: 'leap' }[enemy.kind] ?? 'strike');
  enemy.timer = enemy.boss ? (enemy.enraged ? 23 : 39) : stats[enemy.kind].tell;
  enemy.telegraph = true;
  enemy.pose = 'wind';
  if (enemy.boss && enemy.pattern === 'leap') {
    enemy.landingX = limitX(world, enemy, enemy.x + clamp(dx, -112, 112));
    enemy.landingY = clamp(world.hero.y, TOP, BOTTOM);
  }
}

function execute(enemy, hero) {
  enemy.mode = enemy.pattern;
  enemy.telegraph = false;
  enemy.connected = false;
  if (enemy.mode === 'leap') {
    enemy.vz = enemy.boss ? 6.6 : 5.1;
    enemy.leapX = clamp((hero.x - enemy.x) / 24, -3.4, 3.4);
    enemy.leapY = clamp((hero.y - enemy.y) / 24, -1.1, 1.1);
  } else enemy.timer = enemy.mode === 'rush' ? (enemy.enraged ? 31 : 27) : enemy.kind === 'brawler' ? 23 : 17;
}

export function updateEnemy(world, enemy, index) {
  const hero = world.hero;
  const landed = motion(enemy);
  if (!enemy.hp) {
    if (!enemy.z && enemy.down) enemy.down--;
    enemy.pose = 'down';
    bounds(world, enemy);
    return;
  }
  if (enemy.down || enemy.stun) {
    enemy.pose = enemy.down ? 'down' : 'hurt';
    if (enemy.down && !enemy.z) enemy.down--;
    if (enemy.stun) enemy.stun--;
    bounds(world, enemy);
    return;
  }
  const dx = hero.x - enemy.x;
  const dy = hero.y - enemy.y;
  const info = stats[enemy.kind];
  const speed = enemy.boss ? (enemy.hp <= enemy.maxHP / 2 ? 1.57 : 1.18) : info.speed;
  const beat = world.tick + index * 5;
  if (enemy.mode === 'entry') {
    enemy.x += enemy.facing * 2;
    enemy.pose = running(beat);
    if (enemy.boss || (enemy.x > world.camera + 18 && enemy.x < world.camera + VIEW_W - 18)) enemy.mode = 'approach';
    if (enemy.boss) bounds(world, enemy);
    return;
  }
  if (enemy.mode === 'approach') {
    enemy.cooldown = Math.max(0, enemy.cooldown - 1);
    enemy.facing = dir(dx);
    const range = enemy.boss ? 112 : info.range;
    const ready = Math.abs(dx) <= range && Math.abs(dy) <= (enemy.boss ? 14 : 8);
    if (!enemy.cooldown && ready && hero.hp) windup(world, enemy, dx);
    else {
      const lane = hero.y + (enemy.cooldown ? (index % 2 ? 7 : -7) : 0);
      const oldX = enemy.x, oldY = enemy.y;
      approach(enemy, hero, speed, lane, Math.min(range - 3, 28));
      enemy.pose = oldX === enemy.x && oldY === enemy.y ? breathing(beat) : running(beat);
    }
  } else if (enemy.mode === 'wind') {
    if (enemy.timer > 10 && enemy.pattern !== 'strike') {
      enemy.facing = dir(dx);
      enemy.y += clamp(dy, -.55, .55);
    }
    if (!--enemy.timer) execute(enemy, hero);
  } else if (enemy.mode === 'rush') {
    enemy.pose = 'cross';
    enemy.x += enemy.facing * (enemy.boss ? (enemy.enraged ? 5.6 : 4.4) : 4.7);
    bounds(world, enemy);
    if (!enemy.connected) enemy.connected = damage(world, enemy, hero, enemy.boss ? strikes.bossRush : strikes.rush);
    if (!--enemy.timer) recover(enemy, enemy.enraged ? 17 : 30);
  } else if (enemy.mode === 'leap') {
    enemy.pose = enemy.vz < 0 ? 'dive' : 'air';
    enemy.x += enemy.boss ? clamp(enemy.landingX - enemy.x, -3.4, 3.4) : enemy.leapX;
    enemy.y += enemy.boss ? clamp(enemy.landingY - enemy.y, -1.1, 1.1) : enemy.leapY;
    if (!enemy.boss && !enemy.connected && enemy.vz < 0) enemy.connected = damage(world, enemy, hero, strikes.jump);
    if (landed) {
      if (enemy.boss) world.shockwave(enemy.x, enemy.y);
      else world.particle('dust', enemy.x, enemy.y, 1);
      recover(enemy, enemy.enraged ? 16 : 32);
    }
  } else if (enemy.mode === 'strike') {
    enemy.pose = enemy.kind === 'heavy' ? 'heavy' : enemy.timer > 12 ? 'jab' : 'cross';
    if (enemy.kind === 'brawler') {
      if (enemy.timer === 20) damage(world, enemy, hero, strikes.punk1);
      if (enemy.timer === 8) damage(world, enemy, hero, strikes.punk2);
    } else if (enemy.timer === 13) damage(world, enemy, hero, enemy.kind === 'heavy' ? strikes.slam : strikes.shield);
    if (!--enemy.timer) recover(enemy, 26);
  } else if (enemy.mode === 'recover' && !--enemy.timer) {
    enemy.mode = 'approach';
    enemy.cooldown = enemy.enraged ? 15 : 29;
    enemy.pose = 'idle';
  }
  bounds(world, enemy);
}

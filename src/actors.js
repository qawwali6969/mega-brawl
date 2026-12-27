import { heroes, weaponMoves } from './entities.js';
import { accentFrame, TELL_FLASH } from './enemy-motion.js';

const spriteRoot = new URL('../assets/sprites/', import.meta.url);
const sheets = new Map();

const sheetNames = {
  boss1: 'boss_dock_king', boss2: 'boss_iron_warden', boss3: 'boss_queen_vex', boss4: 'boss_slag_titan',
  boss5: 'boss_kage_viper', boss6: 'boss_rail_crusher', boss7: 'boss_dr_volt', boss8: 'boss_lord_kronos',
};
// Game ticks per walk frame.
const stride = {
  rivet: 5, nika: 4, goran: 6, brawler: 6, dasher: 5, blocker: 7, jumper: 6, heavy: 8,
  thrower: 6, grappler: 8, spinner: 5, lasher: 5, bomber: 6, skater: 4, ronin: 6,
  boss1: 4, boss2: 6, boss3: 4, boss4: 7, boss5: 4, boss6: 6, boss7: 5, boss8: 5,
};
export const enemyNames = {
  brawler: 'SPIKE', dasher: 'RAZOR', blocker: 'RIOT', jumper: 'SHADE',
  heavy: 'BRUTUS', thrower: 'JINX', grappler: 'MAULER', spinner: 'ZEPHYR',
  lasher: 'SCARLET', bomber: 'PYRO', skater: 'TURBO', ronin: 'KENJI',
};
// Top-left of the 16px face crop in each idle frame.
export const enemyFaces = {
  brawler: [10, 0], dasher: [10, 0], blocker: [10, 0], jumper: [22, 0],
  heavy: [12, 0], thrower: [10, 0], grappler: [12, 0], spinner: [12, 0],
  lasher: [12, 0], bomber: [15, 0], skater: [18, 0], ronin: [29, 1],
};
const swings = ['jab', 'cross', 'hook', 'finish', 'blitz', 'throw', 'special', 'upper', 'low', 'power', 'knee', 'dive'];

// Snap to cel 2 on contact; hold it through hit-stop, then overshoot, recoil and reset.
function swingFrame(move, tick) {
  if (!move.frame) return Math.min(5, Math.floor(tick * 6 / move.duration)); // Team super
  if (tick < move.frame) return tick <= move.frame / 2 ? 0 : 1;
  if (move.frames && tick < move.frames.at(-1)) {
    const spin = (tick - move.frame) % 8;
    return [2, 2, 3, 3, 4, 4, 0, 1][spin];
  }
  const contact = move.frames?.at(-1) ?? move.frame;
  const recovery = (tick - contact) / (move.duration - contact);
  if (move.drift && recovery < .75) return 2 + Math.floor((tick - contact) / 4) % 3;
  return recovery < .24 ? 2 : recovery < .48 ? 3 : recovery < .73 ? 4 : 5;
}

function heroFrame(entity, tick) {
  const { pose } = entity;
  if (pose === 'charge') return ['power', 0];
  const move = entity.attack?.move.pose === pose ? entity.attack.move : null;
  if (pose in weaponMoves) {
    return [pose, weaponMoves[pose].steps.filter(step => (entity.attack?.tick ?? 0) >= step).length];
  }
  if (pose === 'throw' && move && entity.attack.tick < move.frame) {
    // The fists stay on the foe until the heave.
    const wound = entity.attack.tick / move.frame;
    return wound < .35 ? ['grab', 0] : [pose, wound < .65 ? 0 : 1];
  }
  if (swings.includes(pose)) {
    // Menu previews have no attack state, so they play the swing on the clock.
    if (move) return [pose, swingFrame(move, entity.attack.tick)];
    if (entity.swing) return [pose, 2 + Math.floor((12 - entity.swing) / 3)];
    if (pose === 'dive') return [pose, 1];
    return [pose, entity.hero ? 5 : Math.floor(tick / 4) % 6];
  }
  if (pose === 'air') return ['jump', entity.vz > 2 ? 0 : entity.vz > -2 ? 1 : 2];
  if (pose === 'dodge') return ['dodge', entity.dodge === undefined ? Math.floor(tick / 5) % 3 : entity.dodge > 11 ? 0 : entity.dodge > 5 ? 1 : 2];
  if (pose === 'land') return ['land', 0];
  if (pose === 'grab') return [pose, 0];
  return ['idle', pose === 'breath' ? 1 : 0];
}

// Strike timers count down; brawlers punch twice in one strike.
function strikeFrame(kind, timer) {
  if (kind !== 'brawler') return timer >= 13 ? 1 : timer >= 6 ? 2 : 3;
  if (timer >= 12) return timer >= 22 ? 0 : timer >= 20 ? 1 : timer >= 14 ? 2 : 3;
  return timer >= 10 ? 0 : timer >= 8 ? 1 : timer >= 3 ? 2 : 3;
}

// Attack frames of the newer enemies as [timer above which it shows, frame], by mode.
const attackFrames = {
  lasher: {
    wind: [[0, 0]], lash: [[38, 1], [32, 2], [24, 3], [12, 4], [2, 5], [0, 6]], strike: [[13, 4], [4, 5], [0, 6]],
  },
  bomber: { wind: [[12, 0], [0, 1]], lob: [[46, 1], [36, 2], [30, 3], [24, 4], [0, 6]] },
  skater: {
    wind: [[0, 0]], skate: [[58, 1], [38, 2], [26, 4], [20, 1], [0, 3]], strike: [[13, 6], [4, 5], [0, 6]],
  },
  ronin: { wind: [[0, 0]], parry: [[36, 0], [24, 1], [12, 0], [0, 1]], slash: [[17, 2], [14, 3], [8, 4], [3, 5], [0, 6]] },
};

function enemyFrame(entity) {
  const { kind, mode, timer, pose, spawnType, spawnTick, spawnDuration } = entity;
  if (mode === 'spawn' && spawnType) {
    return ['spawn_' + spawnType, Math.min(2, Math.floor(spawnTick / Math.max(1, spawnDuration) * 3))];
  }
  const steps = attackFrames[kind]?.[mode];
  if (steps) return ['attack', pose === 'follow' ? 6 : steps.find(([above]) => timer > above)?.[1] ?? steps.at(-1)[1]];
  const hops = kind === 'jumper';
  if (entity.boss && mode === 'recover' && pose === 'follow') {
    if (entity.pattern === 'guard') return ['idle', 0];
    return entity.pattern === 'leap' ? ['air', 2] : ['attack', 3];
  }
  if (mode === 'guard' || mode === 'roar') return ['attack', 0];
  if (mode === 'dash') return ['attack', timer > 16 ? 1 : timer > 5 ? 2 : 3];
  if (mode === 'slam') return timer > 12 ? ['air', timer > 19 ? 1 : 2] : ['attack', 3];
  if (mode === 'wind') return hops ? ['walk', 0] : ['attack', 0];
  if (mode === 'strike') return ['attack', strikeFrame(kind, timer)];
  if (mode === 'rush') return ['attack', timer > 22 ? 1 : timer > 6 ? 2 : 3];
  if (mode === 'leap') return ['air', pose === 'dive' ? 2 : entity.vz > 3 ? 0 : 1];
  const following = pose === 'follow';
  if (mode === 'retreat' && following && ['thrower', 'grappler', 'spinner'].includes(kind)) return ['attack', 3];
  if (mode === 'throw') {
    // The renderer sees the timer after the release tick has decremented it.
    const beforeRelease = timer > (entity.boss ? 19 : 15);
    const betweenVolleys = entity.phase === 2 && timer <= 13 && timer > 10;
    return ['attack', following ? 3 : beforeRelease || betweenVolleys ? 1 : 2];
  }
  if (mode === 'lunge') return ['attack', following ? 3 : timer >= 16 ? 1 : 2];
  if (mode === 'spin') return ['attack', following ? 3 : timer > 24 ? 1 : 2];
  if (mode === 'blink') return ['attack', following ? 3 : timer > 11 ? 1 : 2];
  return ['idle', pose === 'breath' ? 1 : 0];
}

const RISE_TICKS = 10;
const DEFEAT_BLINK = 20;

export function frameFor(entity, tick) {
  const { pose } = entity;
  if (pose === 'hurt') return [entity.reaction ?? 'hurt', 0];
  if (pose === 'down') {
    if (entity.z > 6 || entity.vz > 2) return ['fly', 0];
    return [entity.hp > 0 && entity.down > 0 && entity.down <= RISE_TICKS ? 'rise' : 'down', 0];
  }
  if (pose.startsWith('run')) {
    const length = entity.sprite === 'jumper' ? 4 : entity.sprite in attackFrames ? 8 : 6;
    return ['walk', Math.floor(tick / stride[entity.sprite]) % length];
  }
  return entity.sprite in heroes ? heroFrame(entity, tick) : enemyFrame(entity);
}

async function loadSheet(name, frames) {
  const image = new Image();
  image.src = new URL(name + '.png', spriteRoot).href;
  await image.decode();
  sheets.set(name, { image, frames });
}

export const spritesReady = (async () => {
  const response = await fetch(new URL('manifest.json', spriteRoot));
  if (!response.ok) throw new Error(`Sprite manifest: HTTP ${response.status}`);
  const manifest = await response.json();
  const { combo, ...required } = manifest;
  if (combo) loadSheet('combo', combo).catch(error => console.warn('Combo sprites unavailable', error));
  await Promise.all(Object.entries(required).map(([name, frames]) => loadSheet(name, frames)));
})();

export function comboSheet() {
  return sheets.get('combo');
}

export function drawPortrait(ctx, name, x, y) {
  const { image, frames } = sheets.get('portraits');
  const [sx, sy, w, h] = frames[name];
  ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
}

// Centred on x and resting on y; `below` hides everything under that line.
export function drawContinueArt(ctx, name, x, y, { below = Infinity } = {}) {
  const { image, frames } = sheets.get('continue');
  const [sx, sy, w, h] = frames[name];
  const shown = Math.min(h, below - (y - h));
  if (shown > 0) ctx.drawImage(image, sx, sy, w, shown, Math.round(x - w / 2), y - h, w, shown);
}

export function drawBossPortrait(ctx, stage, x, y) {
  const { image, frames } = sheets.get('boss_portraits');
  const [sx, sy, w, h] = frames[stage];
  ctx.drawImage(image, sx, sy, w, h, x - w / 2, y - h, w, h);
}

// A boss sheet may draw a move of its own, keyed by the enemy mode, in place of the shared attack.
export function moveFrame(entity, frames, tick) {
  const [anim, index] = frameFor(entity, tick);
  if (entity.kind && (anim === 'attack' || anim === 'air' || anim === 'idle' || anim === 'walk')) {
    const accent = accentFrame(entity, frames);
    if (accent) return [accent, 0];
  }
  const own = anim === 'attack' && frames[entity.mode];
  if (!own) return [anim, index];
  if (entity.mode === 'spin') return ['spin', Math.floor(entity.timer / 4) % own.length];
  if (entity.mode === 'guard') return ['guard', Math.floor(entity.timer / 8) % own.length];
  const step = entity.mode === 'roar' ? Math.floor(tick / 6) % own.length : Number(index >= 2);
  return [entity.mode, step];
}

// While a hero holds a weapon, a second sheet draws it in their hands.
function armedFrame(entity, anim, index) {
  if (!entity.hero) return null;
  const sheet = sheets.get(entity.sprite + '_armed');
  const name = anim in weaponMoves ? anim : entity.weapon && `${entity.weapon.kind}_${anim}`;
  return sheet?.frames[name] ? { image: sheet.image, rect: sheet.frames[name][Math.min(index, sheet.frames[name].length - 1)] } : null;
}

export function drawSheetFrame(ctx, sprite, anim, index, x, y) {
  const { image, frames } = sheets.get(sheetNames[sprite] ?? sprite);
  const [sx, sy, w, h] = frames[anim][index];
  ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
}

// Chain and fire frames carry their own anchor point.
export function drawEnemyFx(ctx, anim, index, x, y, facing = 1) {
  const { image, frames } = sheets.get('enemy_fx');
  const [sx, sy, w, h, ax, ay] = frames[anim][index];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.drawImage(image, sx, sy, w, h, -ax, -ay, w, h);
  ctx.restore();
}

const silhouettes = new Map();
// One frame's shape filled with a colour, for outlines, afterimages and flashes.
function silhouette(image, [sx, sy, w, h], color) {
  const key = `${image.src}:${sx}:${sy}:${color}`;
  let shape = silhouettes.get(key);
  if (!shape) {
    shape = document.createElement('canvas');
    shape.width = w;
    shape.height = h;
    const paint = shape.getContext('2d');
    paint.drawImage(image, sx, sy, w, h, 0, 0, w, h);
    paint.globalCompositeOperation = 'source-in';
    paint.fillStyle = color;
    paint.fillRect(0, 0, w, h);
    if (silhouettes.size >= 256) silhouettes.delete(silhouettes.keys().next().value);
    silhouettes.set(key, shape);
  }
  return shape;
}

export function drawActor(ctx, entity, x, y, tick, tint) {
  if (entity.invuln > 0 && !entity.dropping && tick % 6 >= 3 && !entity.boss && !entity.hitFlash
      && entity.pose !== 'dodge' && entity.mode !== 'spawn') return;
  if (entity.kind && entity.hp === 0 && !entity.z && entity.down < DEFEAT_BLINK && tick % 4 >= 2) return;
  const sheet = sheets.get(sheetNames[entity.sprite] ?? entity.sprite);
  const { pose } = entity;
  const [anim, index] = moveFrame(entity, sheet.frames, tick);
  const { image, rect } = armedFrame(entity, anim, index) ?? { image: sheet.image, rect: sheet.frames[anim][index] };
  const [sx, sy, w, h, anchor] = rect;
  const draw = (dx, dy) => ctx.drawImage(image, sx, sy, w, h, dx - anchor, dy - h + 1, w, h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y - entity.z));
  ctx.scale(entity.facing, 1);
  const outline = color => {
    const shape = silhouette(image, rect, color);
    return (dx, dy) => ctx.drawImage(shape, dx - anchor, dy - h + 1, w, h);
  };
  const locked = entity.mode === 'wind' && entity.timer <= TELL_FLASH;
  if ((entity.boss && entity.telegraph) || locked) {
    const alpha = ctx.globalAlpha, edge = outline(locked ? '#ffed9a' : '#ff933c');
    ctx.globalAlpha = alpha * (locked ? .9 : .5);
    const r = entity.boss ? 2 : 1;
    edge(r, 0); edge(-r, 0); edge(0, -r); edge(0, r);
    ctx.globalAlpha = alpha;
  }
  if (tint) outline(tint)(0, 0);
  else {
    draw(0, 0);
    let glow = 0;
    if (entity.hitFlash > 0) glow = 1.4;
    else if (locked) glow = .65 * (1 - entity.timer / TELL_FLASH);
    else if ((entity.telegraph || (pose === 'hurt' && entity.stun)) && tick % 8 < 3) glow = .35;
    // Safari has no canvas filters, so light is added by drawing the frame over itself.
    ctx.globalCompositeOperation = 'lighter';
    for (; glow > 0; glow--) {
      ctx.globalAlpha = Math.min(1, glow);
      draw(0, 0);
    }
    if (entity.hitFlash > 2) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = .45;
      outline('#fff8e0')(0, 0);
    }
  }
  ctx.restore();
}

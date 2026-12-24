import { heroes } from './entities.js';

const spriteRoot = new URL('../assets/sprites/', import.meta.url);
const sheets = new Map();

const sheetNames = {
  boss1: 'boss_dock_king', boss2: 'boss_iron_warden', boss3: 'boss_queen_vex', boss4: 'boss_slag_titan',
  boss5: 'boss_kage_viper', boss6: 'boss_rail_crusher', boss7: 'boss_dr_volt', boss8: 'boss_lord_kronos',
};
// Game ticks per walk frame.
const stride = { rivet: 5, nika: 4, goran: 6, brawler: 6, dasher: 5, blocker: 7, jumper: 6, heavy: 8, boss1: 4, boss2: 6, boss3: 4 };
// These are walked by their pose number (run1-run4) and swing in three frames.
const posed = ['thrower', 'grappler', 'spinner', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8'];
const swings = ['jab', 'cross', 'finish', 'special'];

// Swing sheets hold windup, mid-swing, impact and follow-through.
function swingFrame(move, tick) {
  if (move.frames) return tick > move.frames.at(-1) + 2 ? 3 : Math.floor((tick + 1) % 8 * 3 / 8);
  if (tick < move.frame / 2) return 0;
  if (tick < move.frame && !move.drift) return 1;
  const tail = (move.duration - move.frame) / 2;
  if (move.drift) return tick < move.frame + tail ? 2 - Math.floor(Math.abs(tick - move.frame) / 4) % 2 : 3;
  return tick < move.frame + tail ? 2 : 3;
}

function heroFrame(entity, tick) {
  const { pose } = entity;
  const move = entity.attack?.move.pose === pose ? entity.attack.move : null;
  if (swings.includes(pose)) {
    // Menu previews have no attack state, so they play the swing on the clock.
    if (move) return [pose, swingFrame(move, entity.attack.tick)];
    return [pose, entity.hero ? 3 : Math.floor(tick / 6) % 4];
  }
  if (pose === 'throw') return [pose, move && entity.attack.tick < move.frame ? 0 : 1];
  if (pose === 'air') return ['walk', 2];
  if (pose === 'dive' || pose === 'dodge') return ['dive', 0];
  if (pose === 'grab') return [pose, 0];
  return ['idle', pose === 'breath' || pose === 'land' ? 1 : 0];
}

// Strike timers count down; brawlers punch twice in one strike.
function strikeFrame(kind, timer) {
  if (kind !== 'brawler') return timer >= 13 ? 1 : timer >= 6 ? 2 : 3;
  if (timer >= 12) return timer >= 22 ? 0 : timer >= 20 ? 1 : timer >= 14 ? 2 : 3;
  return timer >= 10 ? 0 : timer >= 8 ? 1 : timer >= 3 ? 2 : 3;
}

function enemyFrame(entity) {
  const { kind, mode, timer, pose } = entity;
  const hops = kind === 'jumper';
  if (posed.includes(entity.sprite)) {
    if (['wind', 'guard', 'roar'].includes(mode) || pose === 'air') return ['attack', 0];
    if (pose === 'follow') return ['attack', 2];
    if (['rush', 'leap', 'dash', 'slam', 'blink', 'throw', 'lunge', 'spin'].includes(mode)) return ['attack', 1];
    return ['idle', 0];
  }
  if (entity.boss && mode === 'recover' && pose === 'follow') {
    if (entity.pattern === 'guard') return ['idle', 0];
    return entity.pattern === 'leap' ? ['air', 2] : ['attack', 3];
  }
  if (mode === 'guard') return ['attack', 0];
  if (mode === 'dash') return ['attack', timer > 16 ? 1 : timer > 5 ? 2 : 3];
  if (mode === 'slam') return timer > 12 ? ['air', timer > 19 ? 1 : 2] : ['attack', 3];
  if (mode === 'wind') return hops ? ['walk', 0] : ['attack', 0];
  if (mode === 'strike') return ['attack', strikeFrame(kind, timer)];
  if (mode === 'rush') return ['attack', timer > 22 ? 1 : timer > 6 ? 2 : 3];
  if (mode === 'leap') return ['air', pose === 'dive' ? 2 : entity.vz > 3 ? 0 : 1];
  return ['idle', pose === 'breath' ? 1 : 0];
}

export function frameFor(entity, tick) {
  const { pose, mode } = entity;
  if (pose === 'hurt' || pose === 'down') return [pose, 0];
  if (pose.startsWith('run')) {
    if (posed.includes(entity.sprite)) return ['walk', pose.slice(3) - 1];
    const length = entity.sprite === 'jumper' ? 4 : 6;
    return ['walk', Math.floor(tick / stride[entity.sprite]) % length];
  }
  return entity.sprite in heroes ? heroFrame(entity, tick) : enemyFrame(entity);
}

export const spritesReady = (async () => {
  const response = await fetch(new URL('manifest.json', spriteRoot));
  if (!response.ok) throw new Error(`Sprite manifest: HTTP ${response.status}`);
  const manifest = await response.json();
  await Promise.all(Object.entries(manifest).map(async ([name, frames]) => {
    const image = new Image();
    image.src = new URL(name + '.png', spriteRoot).href;
    await image.decode();
    sheets.set(name, { image, frames });
  }));
})();

export function drawPortrait(ctx, name, x, y) {
  const { image, frames } = sheets.get('portraits');
  const [sx, sy, w, h] = frames[name];
  ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
}

export function drawActor(ctx, entity, x, y, tick, tint) {
  if (entity.invuln > 0 && tick % 6 >= 3 && !entity.boss && !entity.hitFlash && entity.pose !== 'dodge') return;
  const { image, frames } = sheets.get(sheetNames[entity.sprite] ?? entity.sprite);
  const { pose } = entity;
  const [anim, index] = frameFor(entity, tick);
  const [sx, sy, w, h, anchor] = frames[anim][index];
  const draw = (dx, dy) => ctx.drawImage(image, sx, sy, w, h, dx - anchor, dy - h + 1, w, h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y - entity.z));
  ctx.scale(entity.facing, 1);
  if (entity.boss && entity.telegraph) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * (tick % 8 < 4 ? .55 : .3);
    ctx.filter = 'brightness(0) saturate(100%) invert(78%) sepia(98%) saturate(1448%) hue-rotate(336deg)';
    draw(2, 0);
    draw(-2, 0);
    draw(0, -2);
    draw(0, 2);
    ctx.globalAlpha = alpha;
    ctx.filter = 'none';
  }
  if (tint) ctx.filter = tint;
  else if (entity.hitFlash > 0) ctx.filter = 'brightness(2.4) contrast(1.2)';
  else if ((entity.telegraph || (pose === 'hurt' && entity.stun)) && tick % 8 < 3) ctx.filter = 'brightness(1.35)';
  draw(0, 0);
  ctx.restore();
}

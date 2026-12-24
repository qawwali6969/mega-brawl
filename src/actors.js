const spriteRoot = new URL('../assets/sprites/', import.meta.url);
const sheets = new Map();

const poses = {
  hero: {
    file: 'axel', idle: 'idle', run1: 'walk', jab: 'jab', cross: 'jab', heavy: 'uppercut',
    air: 'walk', dive: 'jump_kick', land: 'idle', wind: 'idle',
  },
  brawler: {
    file: 'brawler', idle: 'idle', run1: 'walk', wind: 'idle', jab: 'attack', cross: 'attack',
  },
  dasher: {
    file: 'dasher', idle: 'idle', run1: 'dash', wind: 'windup', cross: 'dash',
  },
  blocker: {
    file: 'blocker', idle: 'guard', run1: 'walk', wind: 'guard', jab: 'bash', cross: 'bash',
  },
  jumper: {
    file: 'jumper', idle: 'idle', run1: 'leap', wind: 'idle', air: 'leap', dive: 'dive',
  },
  heavy: {
    file: 'heavy', idle: 'idle', run1: 'walk', wind: 'slam', heavy: 'slam',
  },
  boss1: {
    file: 'boss_dock_king', idle: 'idle', run1: 'charge', wind: 'idle', cross: 'charge', air: 'slam', dive: 'slam',
  },
  boss2: {
    file: 'boss_iron_warden', idle: 'idle', run1: 'charge', wind: 'idle', cross: 'charge', air: 'charge', dive: 'slam',
  },
  boss3: {
    file: 'boss_queen_vex', idle: 'idle', run1: 'dash', wind: 'idle', cross: 'dash', air: 'dive', dive: 'dive',
  },
};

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

export function drawPortrait(ctx, x, y) {
  const { image, frames } = sheets.get('axel');
  const [sx, sy] = frames.idle;
  ctx.drawImage(image, sx + 12, sy, 20, 20, x, y, 20, 20);
}

export function drawActor(ctx, entity, x, y, tick) {
  if (entity.invuln > 0 && tick % 6 >= 3 && !entity.boss) return;
  const map = poses[entity.sprite];
  const { image, frames } = sheets.get(map.file);
  const pose = entity.pose;
  const frame = pose === 'hurt' || pose === 'down' ? pose : map[pose] ?? map.idle;
  const [sx, sy, w, h, anchor] = frames[frame];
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
  if ((entity.telegraph || (pose === 'hurt' && entity.stun)) && tick % 8 < 3) ctx.filter = 'brightness(1.35)';
  draw(0, 0);
  ctx.restore();
}

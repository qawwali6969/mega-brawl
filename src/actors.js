const spriteRoot = new URL('../assets/sprites/', import.meta.url);
const sheets = new Map();

const heroPoses = file => ({
  file, idle: 'idle', run1: 'walk', jab: 'jab', cross: 'cross', finish: 'finish', air: 'walk', dive: 'dive',
  grab: 'grab', throw: 'throw', special: 'special', land: 'idle', wind: 'idle', dodge: 'dive',
});

const enemyPoses = (file, attack) => ({
  file, idle: 'walk1', run1: 'walk1', run2: 'walk2', run3: 'walk3', run4: 'walk4',
  wind: 'windup', [attack]: 'attack', follow: 'follow',
});

const bossPoses = file => ({
  ...enemyPoses(file, 'attack'), air: 'windup', guard: 'windup', roar: 'windup',
  cross: 'attack', slam: 'attack', dash: 'attack', dive: 'attack',
  throw: 'attack', spin: 'attack', blink: 'attack',
});

const poses = {
  rivet: heroPoses('rivet'),
  nika: heroPoses('nika'),
  goran: heroPoses('goran'),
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
  thrower: enemyPoses('thrower', 'throw'),
  grappler: enemyPoses('grappler', 'lunge'),
  spinner: enemyPoses('spinner', 'spin'),
  boss1: {
    ...bossPoses('boss_dock_king'), idle: 'idle', cross: 'charge', air: 'slam',
  },
  boss2: {
    ...bossPoses('boss_iron_warden'), idle: 'idle', cross: 'charge',
  },
  boss3: {
    ...bossPoses('boss_queen_vex'), idle: 'idle', dash: 'dash', air: 'dive',
  },
  boss4: bossPoses('boss_slag_titan'),
  boss5: bossPoses('boss_kage_viper'),
  boss6: bossPoses('boss_rail_crusher'),
  boss7: bossPoses('boss_dr_volt'),
  boss8: bossPoses('boss_lord_kronos'),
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

export function drawPortrait(ctx, name, x, y) {
  const { image, frames } = sheets.get('portraits');
  const [sx, sy, w, h] = frames[name];
  ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
}

export function drawActor(ctx, entity, x, y, tick, tint) {
  if (entity.invuln > 0 && tick % 6 >= 3 && !entity.boss && !entity.hitFlash && entity.pose !== 'dodge') return;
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
  if (tint) ctx.filter = tint;
  else if (entity.hitFlash > 0) ctx.filter = 'brightness(2.4) contrast(1.2)';
  else if ((entity.telegraph || (pose === 'hurt' && entity.stun)) && tick % 8 < 3) ctx.filter = 'brightness(1.35)';
  draw(0, 0);
  ctx.restore();
}

// Vertical playfield shakes, as in Final Fight and Streets of Rage 2: whole pixels, fading in steps.
// The quake uses Final Fight's own fade: 4 pixels, then 3, 2, 2, 2, 1, 1, for four frames each.
const STEP = 4;
// Final Fight flips direction every frame. Two is steadier on a modern display and survives
// online play, where guests only see every second frame.
const FLIP = 2;
export const SHAKES = {
  thud: [2, 1],
  slam: [3, 2, 1, 1],
  quake: [4, 3, 2, 2, 2, 1, 1],
};

const offset = ({ kind, tick }) => {
  const size = SHAKES[kind][Math.floor(tick / STEP)];
  return Math.floor(tick / FLIP) % 2 ? -size : size;
};

export const makeShake = () => ({ kind: null, tick: 0, y: 0 });

// A weaker blow never cuts a stronger shake short.
export function startShake(shake, kind) {
  if (!kind || Math.abs(shake.y) > SHAKES[kind][0]) return;
  Object.assign(shake, { kind, tick: 0 });
  shake.y = offset(shake);
}

export function updateShake(shake) {
  if (!shake.kind) return;
  if (++shake.tick >= SHAKES[shake.kind].length * STEP) Object.assign(shake, makeShake());
  else shake.y = offset(shake);
}

// Light hits (3 ticks of hit-stop) stay still, and a throw waits for the body to land.
export function impactShake(freeze, sound) {
  if (sound === 'explosion' || sound === 'team') return 'quake';
  if (sound === 'throw') return null;
  if (sound === 'fire') return 'thud';
  return freeze >= 7 ? 'slam' : freeze >= 5 ? 'thud' : null;
}

export const landingShake = actor => actor.thrownBy || actor.boss || actor.kind === 'heavy' ? 'slam' : 'thud';

// Repeats the outermost row over the gap a shifted picture leaves.
export function fillShakeGap(ctx, y, width, height) {
  if (y > 0) ctx.drawImage(ctx.canvas, 0, y, width, 1, 0, 0, width, y);
  else if (y < 0) ctx.drawImage(ctx.canvas, 0, height + y - 1, width, 1, 0, height + y, width, -y);
}

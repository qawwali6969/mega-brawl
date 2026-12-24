import { VIEW_H, VIEW_W } from './levels.js';
import { spr, veil } from './art.js';
import { pixelText } from './pixels.js';

export const SEGA_TICKS = 105;
export const BOOT_TICKS = SEGA_TICKS + 142;
const frameWidth = 64, frameHeight = 88, frameCount = 8;
export async function loadBootLogo() {
  const image = new Image();
  image.src = new URL('../assets/sprites/qawwali_logo.png', import.meta.url).href;
  await image.decode();
  return image;
}

function drawSega(ctx, tick) {
  spr(ctx, 'sega', 82, 92, { index: Math.min(26, Math.floor(tick / 4)) });
}

function drawQawwali(ctx, tick, logo) {
  const center = VIEW_W / 2;
  spr(ctx, 'boot_floor', center, 177);
  if (logo) {
    const frame = Math.floor(tick / 7) % frameCount;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(logo, frame * frameWidth, 0, frameWidth, frameHeight,
      center - frameWidth, 8, frameWidth * 2, frameHeight * 2);
  } else {
    pixelText(ctx, 'QAWWALI', center, 96, { color: '#ffc45c', scale: 3, align: 'center' });
  }
  pixelText(ctx, 'PRESENTS', center, 192, { color: '#f9d6a0', align: 'center' });
}

export function drawBoot(ctx, tick, logo) {
  const sega = tick < SEGA_TICKS;
  const age = sega ? tick : tick - SEGA_TICKS;
  const remaining = (sega ? SEGA_TICKS : BOOT_TICKS) - tick;
  const fade = Math.max(0, Math.min(1, age / 14, remaining / 18));
  ctx.save();
  veil(ctx, 0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = fade;
  if (sega) {
    veil(ctx, 0, 0, VIEW_W, VIEW_H, 'white');
    drawSega(ctx, age);
  } else {
    drawQawwali(ctx, age, logo);
  }
  ctx.restore();
}

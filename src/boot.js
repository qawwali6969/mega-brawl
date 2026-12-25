import { VIEW_H, VIEW_W } from './levels.js';
import { spr, veil } from './art.js';
import { pixelText } from './pixels.js';

export const SEGA_TICKS = 156;
export const BOOT_TICKS = SEGA_TICKS + 142;
const frameWidth = 64, frameHeight = 88, frameCount = 8;
const segaWidth = 184, segaHeight = 48, segaFrames = 24;
async function load(file) {
  const image = new Image();
  image.src = new URL('../assets/sprites/' + file, import.meta.url).href;
  await image.decode();
  return image;
}
export async function loadBootArt() {
  const [sega, qawwali, logo, keyart] = await Promise.all(
    ['title/sega.png', 'qawwali_logo.png', 'title/logo.png', 'title/keyart.png'].map(load));
  return { sega, qawwali, logo, keyart };
}

function drawSega(ctx, tick, image) {
  if (!image) return;
  const index = Math.max(0, Math.min(segaFrames - 1, Math.floor((tick - 16) / 4)));
  ctx.drawImage(image, index * segaWidth, 0, segaWidth, segaHeight, (VIEW_W - segaWidth) >> 1, 88, segaWidth, segaHeight);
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

export function drawBoot(ctx, tick, art) {
  const sega = tick < SEGA_TICKS;
  const age = sega ? tick : tick - SEGA_TICKS;
  const remaining = (sega ? SEGA_TICKS : BOOT_TICKS) - tick;
  const fade = Math.max(0, Math.min(1, age / 14, remaining / 18));
  ctx.save();
  veil(ctx, 0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = fade;
  if (sega) {
    veil(ctx, 0, 0, VIEW_W, VIEW_H, 'white');
    drawSega(ctx, age, art?.sega);
  } else {
    drawQawwali(ctx, age, art?.qawwali);
  }
  ctx.restore();
}

import { VIEW_H, VIEW_W } from './levels.js';
import { spr, veil } from './art.js';
import { pixelText } from './pixels.js';

export const SEGA_TICKS = 156;
export const BOOT_TICKS = SEGA_TICKS + 142;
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

// Tick, pose, horizontal offset, height of the cup's center. Move between
// keys at 60 Hz, but hold the drawn poses, especially the punch at tick 30.
const boxer = [
  [0, 0, 0, 190], [9, 0, 0, 114], [14, 0, 0, 105],
  [20, 1, -3, 108], [27, 1, -10, 116], [28, 2, -7, 111],
  [30, 3, 5, 94], [33, 3, 2, 90], [39, 3, 0, 81],
  [40, 4, 0, 77], [46, 4, 0, 62], [51, 0, 0, 61],
  [59, 0, 0, 66], [74, 0, 0, 64], [88, 0, 0, 66],
  [94, 5, 0, 63], [107, 5, 0, 65], [110, 0, 0, 66],
  [126, 0, 0, 64], [Infinity, 0, 0, 64],
];

function drawBoxer(ctx, tick, logo, center) {
  if (tick >= 30 && tick < 42) {
    const burst = Math.floor((tick - 30) / 4);
    ctx.drawImage(logo, burst * 240, 120, 240, 144, center - 120, 24, 240, 144);
  }
  const next = boxer.findIndex(([start]) => start > tick);
  const [start, pose, x, y] = boxer[next - 1];
  const [end, , toX, toY] = boxer[next];
  const t = (tick - start) / (end - start);
  const left = center - 80 + Math.round(x + (toX - x) * t);
  const top = Math.round(y + (toY - y) * t) - 60;
  ctx.drawImage(logo, pose * 160, 0, 160, 120, left, top, 160, 120);
  if (tick >= 94 && tick < 106) {
    spr(ctx, 'twinkle', center + 72, 45, { index: Math.floor((tick - 94) / 3) });
  }
}

function drawQawwali(ctx, tick, logo) {
  const center = VIEW_W / 2;
  if (!logo) {
    pixelText(ctx, 'QAWWALI', center, 96, { color: '#ffc45c', scale: 3, align: 'center' });
  } else {
    ctx.imageSmoothingEnabled = false;
    drawBoxer(ctx, tick, logo, center);
    if (tick < 42) return;
    const left = center - 120;
    const top = 113 + Math.round(112 * Math.max(0, (55 - tick) / 13) ** 2);
    ctx.drawImage(logo, 720, 120, 240, 72, left, top, 240, 72);
    // Sweep a narrow slice of the highlighted lettering across the word.
    const shine = (tick - 61) * 8;
    if (shine >= 0 && shine <= 224) {
      ctx.drawImage(logo, 720 + shine, 192, 16, 72, left + shine, top, 16, 72);
    }
    if (tick < 55) return;
  }
  pixelText(ctx, 'PRESENTS', center, 195, { color: '#f9d6a0', align: 'center', gap: 4 });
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

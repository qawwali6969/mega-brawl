import { VIEW_H, VIEW_W } from './levels.js';
import { spr, veil } from './art.js';
import { pixelText } from './pixels.js';

export const SEGA_TICKS = 105;
export const BOOT_TICKS = SEGA_TICKS + 142;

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
  if (!logo) {
    pixelText(ctx, 'QAWWALI', center, 96, { color: '#ffc45c', scale: 3, align: 'center' });
  } else {
    const width = 120, height = 166, left = center - width / 2, top = 18;
    ctx.imageSmoothingEnabled = false;
    if (tick < 30) {
      // Interlace the reveal from opposite sides without moving the sleeve lettering.
      for (let y = 0; y < height; y += 2) {
        const progress = Math.max(0, Math.min(1, (tick - y / 20) / 21));
        const visible = Math.round(width * progress * (2 - progress));
        if (!visible) continue;
        const x = y % 4 ? width - visible : 0;
        ctx.drawImage(logo, x, y, visible, 2, left + x, top + y, visible, 2);
      }
      return;
    }
    // Frame zero is the original cup. Play the foil reflection just once.
    const frame = tick >= 44 && tick < 84 ? tick - 43 : 0;
    ctx.drawImage(logo, frame * width, 0, width, height, left, top, width, height);
    if (tick >= 71 && tick < 87) {
      spr(ctx, 'twinkle', center + 54, top + 66, { index: Math.floor((tick - 71) / 4) });
    }
    ctx.globalAlpha *= Math.min(1, (tick - 30) / 12);
  }
  pixelText(ctx, 'PRESENTS', center, 195, { color: '#f9d6a0', align: 'center', gap: 4 });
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

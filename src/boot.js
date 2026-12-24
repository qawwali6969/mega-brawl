import { VIEW_H, VIEW_W } from './levels.js';
import { pixelText } from './pixels.js';

export const SEGA_TICKS = 105;
export const BOOT_TICKS = SEGA_TICKS + 142;
const frameWidth = 64, frameHeight = 88, frameCount = 8;
const sega = [
  [[[30, 0], [5, 0], [0, 5], [0, 12], [5, 17], [25, 17], [30, 22], [30, 29], [25, 34], [0, 34]]],
  [[[30, 0], [5, 0], [0, 5], [0, 29], [5, 34], [30, 34]], [[0, 17], [26, 17]]],
  [[[30, 0], [6, 0], [0, 6], [0, 28], [6, 34], [25, 34], [30, 29], [30, 17], [16, 17]]],
  [[[0, 34], [0, 7], [7, 0], [23, 0], [30, 7], [30, 34]], [[0, 22], [30, 22]]],
];

export async function loadBootLogo() {
  const image = new Image();
  image.src = new URL('../assets/sprites/qawwali_logo.png', import.meta.url).href;
  await image.decode();
  return image;
}

function drawSega(ctx, tick) {
  const x = 82, y = 92, stride = 42;
  const sweep = x - 32 + tick * 3.4;
  const blue = ctx.createLinearGradient(sweep - 17, y, sweep + 21, y + 18);
  blue.addColorStop(0, '#1c60b9');
  blue.addColorStop(.38, '#3081db');
  blue.addColorStop(.5, '#8fe3ff');
  blue.addColorStop(.68, '#397ed4');
  blue.addColorStop(1, '#1c60b9');
  ctx.lineJoin = 'bevel';
  ctx.lineCap = 'square';
  const ink = (width, color, offset = 0) => {
    ctx.beginPath();
    sega.forEach((letter, i) => {
      for (const [first, ...points] of letter) {
        const left = x + i * stride;
        ctx.moveTo(left + first[0], y + first[1] + offset);
        for (const [px, py] of points) ctx.lineTo(left + px, y + py + offset);
      }
    });
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ink(10, '#9aafcf', 2);
  ink(10, '#163771');
  ink(8, blue);
  ink(2, '#f1f8ff');
}

function drawQawwali(ctx, tick, logo) {
  const center = VIEW_W / 2;
  ctx.fillStyle = '#23162a';
  ctx.fillRect(center - 64, 177, 128, 2);
  ctx.fillStyle = '#433044';
  ctx.fillRect(center - 52, 177, 104, 1);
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
  ctx.fillStyle = '#100c17';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = fade;
  if (sega) {
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawSega(ctx, age);
  } else {
    drawQawwali(ctx, age, logo);
  }
  ctx.restore();
}

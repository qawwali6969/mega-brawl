import { meter, panel, tinted } from './art.js';
import { COMBO_TICKS, comboRank } from './entities.js';
import { pixelText, pixelWidth } from './pixels.js';

const colors = {
  D: '#a4c1d4', C: '#70ddd6', B: '#6ee26d', A: '#8de9ff',
  S: '#ffc449', SS: '#ff7852', SSS: '#ff9bf0',
};
const timerWidth = 64;
const center = 48;
const y = 87;
export function drawCombo(ctx, sheet, count, timer, playerColor, left = 0) {
  const rank = comboRank(count);
  if (!rank) return;

  const elapsed = COMBO_TICKS - timer;
  const pop = elapsed < 4 ? 2 : elapsed < 9 ? 1 : 0;
  const { image, frames } = sheet ?? {};
  const badge = frames?.['rank_' + rank];
  const digits = Array.from(String(count), digit => frames?.['digit_' + digit]);
  const label = frames?.label_HITS;
  ctx.save();
  if (left) ctx.translate(left, 0);
  if (image && badge && label && digits.every(Boolean)) {
    ctx.imageSmoothingEnabled = false;
    const art = playerColor ? tinted(playerColor, image) : image;
    const draw = ([sx, sy, w, h], dx, dy, dw = w, dh = h) =>
      ctx.drawImage(art, sx, sy, w, h, dx, dy, dw, dh);
    const digitWidth = digits[0][2];
    const width = badge[2] + 3 + digits.length * digitWidth + 2 + label[2];
    const x = center - Math.floor(width / 2);
    draw(badge, x, y + 2 - pop, badge[2] + pop, badge[3] + pop);
    const digitX = x + badge[2] + 3;
    digits.forEach((digit, i) => {
      draw(digit, digitX + i * digitWidth, y + 3 - pop, digitWidth, digit[3] + pop);
    });
    draw(label, digitX + digits.length * digitWidth + 2, y + 4);
  } else {
    const color = playerColor ?? (pop ? '#fff4cf' : colors[rank]);
    const hits = count + ' HITS';
    const hitsX = pixelWidth(rank) + 5;
    const x = center - Math.floor((hitsX + pixelWidth(hits)) / 2);
    pixelText(ctx, rank, x, y + 5 - pop, { color });
    pixelText(ctx, hits, x + hitsX, y + 5 - pop, { color });
  }
  const x = center - timerWidth / 2;
  panel(ctx, 'gauge', x - 2, y + 18, timerWidth + 4, 7);
  meter(ctx, x, y + 20, timerWidth, timer / COMBO_TICKS, playerColor ?? colors[rank], 3);
  ctx.restore();
}

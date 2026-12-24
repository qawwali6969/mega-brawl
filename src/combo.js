import { COMBO_TICKS, comboRank } from './entities.js';
import { pixelText } from './pixels.js';

const colors = {
  D: '#a4c1d4', C: '#70ddd6', B: '#6ee26d', A: '#8de9ff',
  S: '#ffc449', SS: '#ff7852', SSS: '#ff9bf0',
};
const panelWidth = 84;

export function drawCombo(ctx, sheet, count, timer, x, y) {
  const rank = comboRank(count);
  if (!rank) return;

  const elapsed = COMBO_TICKS - timer;
  const pop = elapsed < 4 ? 2 : elapsed < 9 ? 1 : 0;
  const { image, frames } = sheet ?? {};
  const badge = frames?.['rank_' + rank];
  const digits = Array.from(String(count), digit => frames?.['digit_' + digit]);
  const label = frames?.label_HITS;
  ctx.save();
  ctx.fillStyle = '#160f2ce8';
  ctx.fillRect(x, y, panelWidth, 22);
  if (image && badge && label && digits.every(Boolean)) {
    ctx.imageSmoothingEnabled = false;
    const draw = ([sx, sy, w, h], dx, dy, dw = w, dh = h) =>
      ctx.drawImage(image, sx, sy, w, h, dx, dy, dw, dh);
    draw(badge, x + 2, y + 2 - pop, badge[2] + pop, badge[3] + pop);
    const digitX = x + 35;
    const digitWidth = Math.min(digits[0][2], Math.floor((panelWidth - 39 - label[2]) / digits.length));
    digits.forEach((digit, i) => {
      draw(digit, digitX + i * digitWidth, y + 3 - pop, digitWidth, digit[3] + pop);
    });
    draw(label, digitX + digits.length * digitWidth + 2, y + 4);
  } else {
    const color = pop ? '#fff4cf' : colors[rank];
    pixelText(ctx, rank, x + 17, y + 5 - pop, { color, align: 'center' });
    pixelText(ctx, count + ' HITS', x + 33, y + 6 - pop, { color });
  }
  ctx.fillStyle = colors[rank];
  ctx.fillRect(x, y + 20, Math.ceil(panelWidth * timer / COMBO_TICKS), 2);
  ctx.restore();
}

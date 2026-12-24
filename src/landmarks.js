import { spr } from './art.js';
import data from './landmarks-data.js';
import { pixelText } from './pixels.js';

// Two set pieces per stage on the near parallax layer (ground line y = 148), as baked animation frames.
export const landmarks = Array.from({ length: 8 }, (_, stage) => [0, 1].map(index => {
  const name = `landmark_${stage}_${index}`;
  const { width, labels } = data.pieces[name];
  return {
    width,
    draw(ctx, x, tick) {
      const step = Math.floor(tick / data.step) % labels.length;
      spr(ctx, name, x, 0, { index: step });
      for (const [label, dx, y, color] of labels[step]) pixelText(ctx, label, x + dx, y, { color, align: 'center' });
    },
  };
}));

import { cut, frame, image } from './art.js';

export const items = Object.fromEntries([
  'crate', 'barrel', 'pizza', 'chicken', 'spark', 'block', 'dust', 'knife', 'pipe', 'bat', 'coin', 'gold', 'molten', 'shuriken', 'volt', 'energy',
].map(name => [name, cut('item_' + name)]));

export function shadow(ctx, x, y, z, wide = 11, contrast = 0) {
  const [sx, sy, w, h] = frame('shadow');
  const half = Math.max(4, Math.round(wide - z / 8));
  ctx.drawImage(image, sx, sy, w, h, Math.round(x) - half, Math.round(y) - 4, half * 2, 8 + Math.round(contrast * 2));
}

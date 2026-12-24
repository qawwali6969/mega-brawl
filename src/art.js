import { atlas, ATLAS_HEIGHT, ATLAS_WIDTH } from './atlas.js';

const browser = typeof Image !== 'undefined';
export const image = browser ? new Image() : { width: ATLAS_WIDTH, height: ATLAS_HEIGHT };

// Large scenery frames live on a second sheet, flagged by a seventh value in the atlas.
const scenery = browser ? new Image() : image;
export const artReady = (async () => {
  if (!browser) return;
  image.src = new URL('../assets/art/atlas.png', import.meta.url).href;
  scenery.src = new URL('../assets/art/scenery.png', import.meta.url).href;
  await Promise.all([image.decode(), scenery.decode()]);
})();

export function frame(name, index = 0) {
  const frames = atlas[name];
  return frames[((index % frames.length) + frames.length) % frames.length];
}
export const frameCount = name => atlas[name].length;

// Draws a frame with its anchor point at (x, y).
export function spr(ctx, name, x, y, { index = 0, flip = false, tint } = {}) {
  let [sx, sy, w, h, ax, ay, second] = frame(name, index);
  let source = second ? scenery : image;
  if (tint && browser && image.complete && image.width) {
    source = tintedFrame(name, index, tint);
    sx = sy = 0;
  }
  x = Math.round(x);
  y = Math.round(y);
  if (!flip) return ctx.drawImage(source, sx, sy, w, h, x - ax, y - ay, w, h);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-1, 1);
  ctx.drawImage(source, sx, sy, w, h, -ax, -ay, w, h);
  ctx.restore();
}

// Repeats a frame horizontally to cover `width`, scrolled by `offset`.
export function tile(ctx, name, x, y, width, offset = 0) {
  const [sx, sy, w, h] = frame(name);
  let at = ((Math.floor(offset) % w) + w) % w;
  for (let drawn = 0; drawn < width; at = 0) {
    const part = Math.min(w - at, width - drawn);
    ctx.drawImage(image, sx + at, sy, part, h, x + drawn, y, part, h);
    drawn += part;
  }
}

function drawPanel(ctx, name, x, y, width, height) {
  const [sx, sy, w, h] = frame(name);
  const c = Math.floor((Math.min(w, h) - 1) / 2);
  const spans = (from, total, size) => {
    const inner = total - c * 2, out = [[from, 0, c], [from, inner + c, c]];
    const step = size - c * 2;
    for (let d = 0; d < inner; d += step) out.push([from + c, c + d, Math.min(step, inner - d)]);
    out[1][0] = from + size - c;
    return out;
  };
  const rows = spans(sy, height, h);
  for (const [u, dx, dw] of spans(sx, width, w)) {
    for (const [v, dy, dh] of rows) ctx.drawImage(image, u, v, dw, dh, x + dx, y + dy, dw, dh);
  }
}

const panels = new Map();
// Cache the nine-slice tiles together; position doesn't affect the artwork.
export function panel(ctx, name, x, y, width, height) {
  if (width <= 0 || height <= 0) return;
  if (!browser || !image.complete || !image.naturalWidth || ctx.globalAlpha !== 1
      || !Number.isInteger(width) || !Number.isInteger(height)) {
    return drawPanel(ctx, name, x, y, width, height);
  }
  const key = `${name}:${width}x${height}`;
  let art = panels.get(key);
  if (!art) {
    art = document.createElement('canvas');
    art.width = width;
    art.height = height;
    const paint = art.getContext('2d');
    paint.imageSmoothingEnabled = false;
    drawPanel(paint, name, 0, 0, width, height);
    if (panels.size >= 128) panels.delete(panels.keys().next().value);
  } else panels.delete(key);
  panels.set(key, art);
  ctx.drawImage(art, x, y);
}

const tints = new Map();
// A recoloured copy of a sheet; shading in the source art survives the multiply.
export function tinted(color, source = image) {
  if (typeof document === 'undefined' || source.complete === false || !source.width) return source;
  if (!tints.has(source)) tints.set(source, new Map());
  const variants = tints.get(source);
  if (!variants.has(color)) {
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const paint = canvas.getContext('2d');
    paint.drawImage(source, 0, 0);
    paint.globalCompositeOperation = 'multiply';
    paint.fillStyle = color;
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.globalCompositeOperation = 'destination-in';
    paint.drawImage(source, 0, 0);
    variants.set(color, canvas);
  }
  return variants.get(color);
}

// A canvas holding one atlas frame, for code that wants a standalone image.
export function cut(name, index = 0) {
  const [sx, sy, w, h] = frame(name, index);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const paint = () => canvas.getContext('2d')?.drawImage(image, sx, sy, w, h, 0, 0, w, h);
  if (browser) artReady.then(paint, () => {});
  return canvas;
}

// A tinted gauge fill, `width` pixels long when full.
export function meter(ctx, x, y, width, amount, color, height = 6) {
  const [sx, sy] = frame('meter', height - 1);
  const w = Math.round(Math.max(0, Math.min(1, amount)) * Math.min(320, width));
  if (!w) return;
  if (!browser || !image.complete || !image.width) return ctx.drawImage(image, sx, sy, w, height, Math.round(x), Math.round(y), w, height);
  ctx.drawImage(tintedFrame('meter', height - 1, color), 0, 0, w, height, Math.round(x), Math.round(y), w, height);
}

// A full-strength or see-through black wash.
export function veil(ctx, x, y, width, height, name = 'black') {
  const [sx, sy, w, h, , , second] = frame(name);
  ctx.drawImage(second ? scenery : image, sx, sy, w, h, x, y, width, height);
}

const pieces = new Map();
function tintedFrame(name, index, color) {
  const key = name + index + color;
  if (!pieces.has(key)) {
    const [sx, sy, w, h] = frame(name, index);
    const piece = document.createElement('canvas');
    piece.width = w;
    piece.height = h;
    piece.getContext('2d').drawImage(image, sx, sy, w, h, 0, 0, w, h);
    pieces.set(key, tinted(color, piece));
  }
  return pieces.get(key);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url));
const size = path => {
  const png = read(path);
  assert.equal(png.toString('latin1', 1, 4), 'PNG', path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const html = read('./index.html').toString();
const manifest = JSON.parse(read('./manifest.webmanifest'));

test('each combat touch button has a labelled and distinct vector icon', () => {
  const buttons = [...html.matchAll(/<button type="button" data-action="([^"]+)" aria-label="([^"]+)">([\s\S]*?)<\/button>/g)];
  assert.deepEqual(Object.fromEntries(buttons.map(([, action, label]) => [action, label])),
    { attack: 'Attack', dodge: 'Dodge', jump: 'Jump', special: 'Special' });
  assert.equal(buttons.length, 4);
  const icons = buttons.map(([, action, , body]) => {
    assert.match(body, /<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">/, action);
    const path = body.match(/<path [^>]* d="([^"]+)"/);
    assert.ok(path, action);
    return path[1];
  });
  assert.equal(new Set(icons).size, 4);
});

test('the page links a manifest and icons whose files match their declared sizes', () => {
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  const icons = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*sizes="(\S+)" href="(\S+\.png)">/g)];
  assert.deepEqual(icons.map(([, sizes]) => sizes), ['32x32', '16x16', '180x180']);
  for (const [, sizes, href] of icons) assert.equal(size(href), sizes);
});

test('favicon.ico holds 16, 32 and 48 pixel images', () => {
  const ico = read('./favicon.ico');
  const widths = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16]);
  assert.deepEqual(widths.sort((a, b) => a - b), [16, 32, 48]);
});

test('the manifest offers 192 and 512 pixel icons, plain and maskable', () => {
  assert.deepEqual(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`),
    ['192x192 any', '512x512 any', '192x192 maskable', '512x512 maskable']);
  for (const { src, sizes } of manifest.icons) assert.equal(size(src), sizes);
});

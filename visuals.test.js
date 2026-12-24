import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { drawCombo } from './src/combo.js';

const empty = () => {};
const context = () => new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : empty, set: () => true });
globalThis.document = { createElement: () => ({ getContext: context }) };
const { INPUT_GUARD, LINE_WIDTH, bossDialogues, startDialogue, typedLength, updateDialogue, wrap } = await import('./src/dialogue.js');
const { CALLOUT_TICKS, actorVfx, addCallout, drawCallout, drawEffect } = await import('./src/vfx.js');
const { drawStage, landmarkPositions } = await import('./src/scenery.js');
const { COMBO_TICKS, heroes, makeEnemy, makeHero } = await import('./src/entities.js');
const { stages, VIEW_W } = await import('./src/levels.js');

const comboFrames = JSON.parse(readFileSync(new URL('./assets/sprites/manifest.json', import.meta.url), 'utf8')).combo;

test('combo atlas contains distinct PNG frames for all ranks, digits and HITS', () => {
  const png = readFileSync(new URL('./assets/sprites/combo.png', import.meta.url));
  assert.equal(png.toString('ascii', 12, 16), 'IHDR');
  const ranks = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].map(rank => 'rank_' + rank);
  const digits = Array.from('0123456789', digit => 'digit_' + digit);
  assert.deepEqual(Object.keys(comboFrames).sort(), [...ranks, ...digits, 'label_HITS'].sort());
  const occupied = new Set();
  for (const [x, y, w, h] of Object.values(comboFrames)) {
    assert.ok([x, y, w, h].every(Number.isInteger));
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0);
    assert.ok(x + w <= png.readUInt32BE(16) && y + h <= png.readUInt32BE(20));
    for (let px = x; px < x + w; px++) for (let py = y; py < y + h; py++) {
      const position = px + ',' + py;
      assert.ok(!occupied.has(position), position);
      occupied.add(position);
    }
  }
});

test('combo HUD draws crisp SSS, each digit, and HITS with a hit pulse and timer', () => {
  const image = {};
  const render = timer => {
    const sprites = [];
    const rects = [];
    const ctx = {
      save: empty, restore: empty,
      fillRect(...args) { rects.push(args); },
      drawImage(source, ...args) {
        assert.equal(source, image);
        assert.equal(this.imageSmoothingEnabled, false);
        sprites.push(args);
      },
    };
    drawCombo(ctx, { image, frames: comboFrames }, 35, timer, 6, 39);
    return { sprites, rects };
  };
  const hit = render(COMBO_TICKS);
  const rest = render(COMBO_TICKS / 2);
  assert.deepEqual(hit.sprites.map(args => args.slice(0, 4)),
    ['rank_SSS', 'digit_3', 'digit_5', 'label_HITS'].map(key => comboFrames[key]));
  for (let i = 0; i < 3; i++) {
    assert.ok(hit.sprites[i][5] < rest.sprites[i][5]);
    assert.ok(hit.sprites[i][7] > rest.sprites[i][7]);
  }
  assert.deepEqual(hit.sprites[3], rest.sprites[3]);
  for (const [, , , , x, y, w, h] of hit.sprites) {
    assert.ok(x >= 6 && y >= 39 && x + w <= 90 && y + h <= 59);
  }
  assert.deepEqual(hit.rects, [[6, 39, 84, 22], [6, 59, 84, 2]]);
  assert.deepEqual(rest.rects.at(-1), [6, 59, 42, 2]);
});

test('combo HUD is hidden below two hits and falls back to text without a loaded atlas', () => {
  const rects = [];
  const ctx = {
    save: empty, restore: empty,
    fillRect(...args) { rects.push(args); },
    drawImage() { assert.fail('should not draw a sprite'); },
  };
  drawCombo(ctx, undefined, 1, COMBO_TICKS, 6, 39);
  assert.deepEqual(rects, []);
  drawCombo(ctx, undefined, 2, COMBO_TICKS, 6, 39);
  assert.ok(rects.some(([, , w, h]) => w === 1 && h === 1));
  assert.deepEqual(rects.at(-1), [6, 59, 84, 2]);
});

test('every boss has a short exchange that fits the dialogue box in the pixel font', () => {
  assert.equal(bossDialogues.length, stages.length);
  for (const lines of bossDialogues) {
    assert.deepEqual(lines.map(([speaker]) => speaker), ['boss', 'hero', 'boss']);
    for (const [, text] of lines) {
      assert.match(text, /^[A-Z0-9 .,'!?-]+$/);
      const rows = wrap(text);
      assert.ok(rows.length <= 3 && rows.every(row => row.length <= LINE_WIDTH));
      assert.equal(rows.join(' '), text);
    }
  }
});

test('dialogue ignores early mashing, completes a line before advancing and ends after the last', () => {
  const dialogue = startDialogue(0);
  assert.equal(updateDialogue(dialogue, true), false);
  assert.equal(dialogue.index, 0);
  assert.ok(typedLength(dialogue) < dialogue.lines[0][1].length);
  for (let tick = 0; tick < INPUT_GUARD; tick++) updateDialogue(dialogue, false);
  let presses = 0, done = false;
  while (!done && presses < 10) {
    done = updateDialogue(dialogue, true);
    presses++;
  }
  assert.ok(done);
  assert.equal(dialogue.index, 2);
});

test('nearby callouts keep only the strongest word', () => {
  const particles = [];
  assert.ok(addCallout(particles, 'POW!', 100, 184, 30));
  assert.ok(addCallout(particles, 'KO!', 110, 186, 30));
  assert.equal(addCallout(particles, 'BAM!', 105, 184, 30), false);
  assert.ok(addCallout(particles, 'BAM!', 260, 184, 30));
  assert.deepEqual(particles.map(particle => particle.label), ['KO!', 'BAM!']);
  assert.equal(particles[0].ttl, CALLOUT_TICKS);
  for (const word of ['POW!', 'BAM!', 'BOOM!', 'KO!', 'K.O.!']) {
    drawCallout(context(), { label: word, ttl: CALLOUT_TICKS - 8, life: CALLOUT_TICKS }, 0, 0, VIEW_W);
  }
});

test('hero specials and every enemy and boss attack have a VFX sprite', () => {
  const count = actor => {
    const { back, front } = actorVfx(actor, 12);
    for (const effect of [...back, ...front]) drawEffect(context(), effect, 100, 100);
    return back.length + front.length;
  };
  for (const [name, { special }] of Object.entries(heroes)) {
    const hero = makeHero(0, 184, name);
    assert.equal(count(hero), 0);
    hero.attack = { move: special, tick: special.frame };
    const normal = count(hero);
    assert.ok(normal);
    hero.attack.move = { ...special, superFree: true };
    assert.equal(count(hero), normal + 1);
  }
  const attacks = [['dasher', 'rush', 10], ['jumper', 'leap', 0], ['grappler', 'lunge', 12], ['spinner', 'spin', 20],
    ['thrower', 'throw', 14], ['heavy', 'strike', 10], ['blocker', 'strike', 12], ['brawler', 'strike', 18]];
  for (const [kind, mode, timer] of attacks) {
    assert.ok(count({ ...makeEnemy(kind, 0, 184, 0, 1), mode, timer }), `${kind} ${mode}`);
  }
  for (let stage = 0; stage < stages.length; stage++) {
    for (const [mode, timer] of [['wind', 20], ['rush', 10], ['dash', 10], ['leap', 0], ['guard', 10], ['slam', 12], ['spin', 20], ['blink', 10], ['roar', 10], ['throw', 17]]) {
      assert.ok(count({ ...makeEnemy('boss', 0, 184, stage, 1), mode, timer }), `boss ${stage} ${mode}`);
    }
  }
});

test('each stage renders its two landmarks, one at the start and one in the boss arena', () => {
  for (const [stage, { length, zones }] of stages.entries()) {
    const [first, second] = landmarkPositions(stage);
    assert.ok(first < VIEW_W);
    const arena = Math.min(length - VIEW_W, zones.at(-1).at - 106) * .68;
    assert.ok(second - arena > 0 && second - arena < VIEW_W, `stage ${stage}`);
    for (let tick = 0; tick < 640; tick += 7) drawStage(context(), stage, tick % (length - VIEW_W), tick);
  }
});

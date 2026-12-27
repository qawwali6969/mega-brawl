import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { BOOT_TICKS, SEGA_TICKS, drawBoot } from './src/boot.js';
import { drawCombo } from './src/combo.js';

const empty = () => {};
const context = () => new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : empty, set: () => true });
globalThis.document = { createElement: () => ({ getContext: context }) };
const { INPUT_GUARD, LINE_WIDTH, advanceBossIntro, bossDialogues, startDialogue, typedLength, updateDialogue, wrap } = await import('./src/dialogue.js');
const { CALLOUT_TICKS, actorVfx, addCallout, drawAttackLane, drawCallout, drawEffect } = await import('./src/vfx.js');
const { availableSpawnPoints, drawStage, landmarkPositions, stageSpawnLayout, stagesReady, triggerSpawnPoint, updateSpawnPoints } = await import('./src/scenery.js');
const { COMBO_TICKS, heroes, makeEnemy, makeHero } = await import('./src/entities.js');
const { atlas, ATLAS_WIDTH } = await import('./src/atlas.js');
const { landmarks } = await import('./src/landmarks.js');
const { BOTTOM, stages, GROUND, TOP, VIEW_H, VIEW_W } = await import('./src/levels.js');

const spriteRoot = new URL('./assets/sprites/', import.meta.url);
const spriteManifest = JSON.parse(readFileSync(new URL('manifest.json', spriteRoot), 'utf8'));
const comboFrames = spriteManifest.combo;

function paeth(left, above, corner) {
  const prediction = left + above - corner;
  const l = Math.abs(prediction - left), a = Math.abs(prediction - above), c = Math.abs(prediction - corner);
  return l <= a && l <= c ? left : a <= c ? above : corner;
}

function spriteOpacity(name) {
  const png = readFileSync(new URL(name + '.png', spriteRoot));
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', name);
  assert.deepEqual([...png.subarray(24, 29)], [8, 6, 0, 0, 0], name); // Non-interlaced 8-bit RGBA.
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), chunks = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at), start = at + 8;
    if (png.toString('ascii', at + 4, start) === 'IDAT') chunks.push(png.subarray(start, start + length));
    at = start + length + 4;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = 4 * width + 1;
  assert.equal(raw.length, stride * height, name);
  const opaque = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const start = y * stride, filter = raw[start];
    assert.ok(filter <= 4, name);
    for (let x = 0; x < width; x++) {
      const at = start + 4 * x + 4;
      const left = x ? raw[at - 4] : 0, above = y ? raw[at - stride] : 0;
      const corner = x && y ? raw[at - stride - 4] : 0;
      raw[at] += filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? above
        : filter === 3 ? (left + above) >> 1 : paeth(left, above, corner);
      opaque[y * width + x] = Number(raw[at] !== 0);
    }
  }
  return { width, height, opaque };
}

function mainSilhouette(cel, width, height) {
  let total = 0, largest = 0, bottom = -1;
  for (let start = 0; start < cel.length; start++) {
    if (!cel[start]) continue;
    const pixels = [start];
    cel[start] = 0;
    let lowest = -1;
    for (const index of pixels) {
      const x = index % width, y = Math.floor(index / width);
      lowest = Math.max(lowest, y);
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
        for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
          const next = yy * width + xx;
          if (cel[next]) {
            cel[next] = 0;
            pixels.push(next);
          }
        }
      }
    }
    total += pixels.length;
    if (pixels.length > largest) {
      largest = pixels.length;
      bottom = lowest;
    }
  }
  return { total, largest, bottom };
}

function stanceCenter({ width, opaque }, [x, y, w, h, ax]) {
  let left = w, right = -1;
  for (let row = h - 6; row < h; row++) {
    for (let col = 0; col < w; col++) {
      if (!opaque[(y + row) * width + x + col]) continue;
      left = Math.min(left, col);
      right = Math.max(right, col);
    }
  }
  return (left + right) / 2 - ax;
}

test('armed cels are bounded, isolated, intact and planted outside aerial and dodge poses', () => {
  const nika = spriteOpacity('nika');
  for (const hero of Object.keys(heroes)) {
    const sheet = spriteOpacity(hero + '_armed');
    const { width, height, opaque } = sheet;
    const occupied = new Uint8Array(opaque.length);
    for (const [pose, frames] of Object.entries(spriteManifest[hero + '_armed'])) {
      for (const [index, rect] of frames.entries()) {
        const label = `${hero}/${pose}/${index}`;
        const [x, y, w, h, ax] = rect;
        assert.ok(rect.every(Number.isInteger) && x > 0 && y > 0 && w > 0 && h > 0
          && x + w < width && y + h < height && ax >= 0 && ax < w, label);
        const cel = new Uint8Array(w * h);
        for (let row = -1; row <= h; row++) for (let col = -1; col <= w; col++) {
          const at = (y + row) * width + x + col;
          if (row < 0 || row >= h || col < 0 || col >= w) {
            assert.equal(opaque[at], 0, `${label} has no transparent gutter`);
          } else {
            assert.equal(occupied[at], 0, `${label} overlaps another cel`);
            occupied[at] = 1;
            cel[row * w + col] = opaque[at];
          }
        }
        const { total, largest, bottom } = mainSilhouette(cel, w, h);
        assert.ok(total > 0, `${label} is empty`);
        assert.ok(largest >= total * .9, `${label} contains a split silhouette`);
        if (!/_(jump|dive|dodge)$/.test(pose)) {
          assert.equal(bottom, h - 1, `${label} does not reach its ground baseline`);
        }
        if (hero === 'nika' && pose.endsWith('_idle')) {
          assert.ok(Math.abs(stanceCenter(sheet, rect) - stanceCenter(nika, spriteManifest.nika.idle[index])) <= 1,
            `${label} shifts from the unarmed stance`);
        }
      }
    }
    assert.ok(opaque.every((pixel, at) => !pixel || occupied[at]), `${hero} has stray pixels between cels`);
  }
});

test('boot sweeps the SEGA wordmark, then animates the QAWWALI splash and fades out', () => {
  const sheets = { sega: [184 * 24, 48], logo: [166 * 12, 103], keyart: [320, 224] };
  for (const [name, size] of Object.entries(sheets)) {
    const png = readFileSync(new URL(`./assets/sprites/title/${name}.png`, import.meta.url));
    assert.equal(png.toString('ascii', 12, 16), 'IHDR');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size, name);
  }
  const png = readFileSync(new URL('./assets/sprites/qawwali_logo.png', import.meta.url));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const art = { sega: {}, qawwali: {} };
  const sprites = [], sweep = [], frames = [];
  const ctx = {
    save: empty, restore: empty, fillRect: empty,
    drawImage(source, ...args) {
      if (source === art.sega) return sweep.push(args);
      if (source !== art.qawwali) return sprites.push(args);
      assert.equal(this.imageSmoothingEnabled, false);
      const [x, y, w, h, , , dw, dh] = args;
      assert.ok(args.every(Number.isInteger));
      assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
      assert.deepEqual([dw, dh], [w, h]);
      frames.push(args);
    },
  };
  drawBoot(ctx, 0, art);
  assert.equal(ctx.globalAlpha, 0);
  drawBoot(ctx, 60, art);
  assert.equal(ctx.globalAlpha, 1);
  assert.deepEqual(sweep, [[0, 0, 184, 48, 68, 88, 184, 48], [11 * 184, 0, 184, 48, 68, 88, 184, 48]]);
  assert.deepEqual(frames, []);
  const reflections = new Set();
  for (let age = 0; age < BOOT_TICKS - SEGA_TICKS; age++) {
    frames.length = 0;
    drawBoot(ctx, SEGA_TICKS + age, art);
    if (age < 30) {
      for (const [x, y, , h, dx, dy] of frames) {
        assert.equal(h, 2);
        assert.equal(dx - x, 100);
        assert.equal(dy - y, 18);
      }
      if (age === 15) assert.ok(frames.length > 1);
    } else {
      assert.equal(frames.length, 1);
      assert.deepEqual(frames[0].slice(1), [0, 120, 166, 100, 18, 120, 166]);
      reflections.add(frames[0][0]);
    }
  }
  assert.equal(reflections.size, 41);
  assert.equal(frames[0][0], 0);
  frames.length = 0;
  const before = sprites.length;
  drawBoot(ctx, SEGA_TICKS + 28, undefined);
  assert.equal(frames.length, 0);
  assert.ok(sprites.slice(before).some(([, , , , , y, w, h]) => y >= 96 && w === 16 && h === 22));
  drawBoot(ctx, BOOT_TICKS - 1, art);
  assert.ok(ctx.globalAlpha > 0 && ctx.globalAlpha < .1);
});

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
      drawImage(source, ...args) {
        if (source !== image) return rects.push(args.slice(4));
        assert.equal(this.imageSmoothingEnabled, false);
        sprites.push(args);
      },
    };
    drawCombo(ctx, { image, frames: comboFrames }, 35, timer);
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
    assert.ok(x >= 10 && y >= 87 && x + w <= 87 && y + h <= 107);
  }
  assert.equal(hit.sprites[0][4] + hit.sprites[3][4] + hit.sprites[3][6], 97);
  assert.deepEqual(hit.rects.at(-1), [16, 107, 64, 3]);
  assert.deepEqual(rest.rects.at(-1), [16, 107, 32, 3]);
});

test('combo HUD is hidden below two hits and falls back to text without a loaded atlas', () => {
  const rects = [];
  const ctx = {
    save: empty, restore: empty,
    drawImage(source, ...args) {
      assert.notEqual(source.width, 131, 'should not draw the combo sheet');
      rects.push(args.slice(4));
    },
  };
  drawCombo(ctx, undefined, 1, COMBO_TICKS);
  assert.deepEqual(rects, []);
  drawCombo(ctx, undefined, 2, COMBO_TICKS);
  assert.ok(rects.some(([, , w, h]) => w === 6 && h === 8));
  assert.deepEqual(rects.at(-1), [16, 107, 64, 3]);
});

test('co-op combo tints the atlas once per player and matches the timer and text fallback', () => {
  const image = { width: 131, height: 29 };
  const sheet = { image, frames: comboFrames };
  const sprites = [];
  const mixes = [];
  const ctx = {
    save: empty, restore: empty,
    drawImage(source) { if (source.width !== ATLAS_WIDTH) sprites.push(source); },
  };
  const createElement = document.createElement;
  document.createElement = () => ({
    getContext: () => ({
      drawImage(source) {
        if (this.globalCompositeOperation) mixes.push([this.globalCompositeOperation]);
      },
      fillRect() { mixes.push([this.globalCompositeOperation, this.fillStyle]); },
    }),
  });
  try {
    for (const color of ['#ffd272', '#8cf1bb', '#ff9aad']) {
      sprites.length = 0;
      drawCombo(ctx, sheet, 2, COMBO_TICKS, color);
      assert.equal(sprites.length, 3);
      const variant = sprites[0];
      assert.notEqual(variant, image);
      assert.deepEqual(mixes.slice(-2), [['multiply', color], ['destination-in']]);
      drawCombo(ctx, sheet, 3, COMBO_TICKS, color);
      assert.ok(sprites.every(sprite => sprite === variant));
      sprites.length = 0;
      drawCombo(ctx, undefined, 2, COMBO_TICKS, color);
      assert.ok(sprites.length && sprites.every(sprite => sprite !== image));
      assert.ok(mixes.some(([mode, fill]) => mode === 'multiply' && fill === color));
    }
  } finally {
    document.createElement = createElement;
  }
});

test('boss intro holds dialogue until the last tick and hands off exactly once', () => {
  for (const [stageIndex, lines] of bossDialogues.entries()) {
    const world = { stageIndex, bossIntro: 0, dialogue: null };
    assert.equal(advanceBossIntro(world), false);
    assert.equal(world.dialogue, null);
    world.bossIntro = 2;
    assert.equal(advanceBossIntro(world), true);
    assert.equal(world.bossIntro, 1);
    assert.equal(world.dialogue, null);
    assert.equal(advanceBossIntro(world), true);
    assert.equal(world.bossIntro, 0);
    assert.deepEqual(world.dialogue, { lines, index: 0, tick: 0 });
    assert.equal(advanceBossIntro(world), false);
    assert.equal(world.dialogue.lines, lines);
  }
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

test('strike ribbons mirror at contact, clear on recovery and leave charge tells visible', () => {
  for (const [kind, { combo, upper, low, power, air, blitz, knee }] of Object.entries(heroes)) {
    const actor = makeHero(0, 184, kind);
    for (const move of [...combo, upper, low, power, air, blitz, knee]) {
      actor.attack = { move, tick: move.frame };
      actor.facing = -1;
      const [impact] = actorVfx(actor, 0).front;
      assert.equal(impact.facing, -1);
      actor.facing = 1;
      assert.equal(actorVfx(actor, 0).front[0].art, impact.art);
      actor.attack.tick += 7;
      assert.equal(actorVfx(actor, 0).front.length, 0);
    }
    actor.attack = { move: { pose: 'charge' }, tick: 1 };
    assert.ok(actorVfx(actor, 0).front[0].art);
    actor.attack.tick = 32;
    assert.ok(actorVfx(actor, 0).back[0].art);
  }
});

test('Nika’s windmill follows the kick through both layers, not the world clock', () => {
  const hero = makeHero(0, 184, 'nika');
  const move = heroes.nika.special;
  const at = (tick, clock = 0, special = move) => {
    hero.attack = { move: special, tick };
    return actorVfx(hero, clock);
  };
  const cycle = new Set();
  assert.deepEqual(at(move.frame - 3), { front: [], back: [] });
  for (let tick = 4; tick < 12; tick++) {
    const { back, front } = at(tick);
    assert.equal(back.length, 1);
    assert.equal(front.length, tick >= 5 && tick <= 8 ? 2 : 1);
    assert.equal(back[0].art, at(tick + 4).front[0].art);
    cycle.add(front[0].art);
  }
  assert.equal(cycle.size, 8);
  for (const tick of move.frames) {
    const [kick, flash] = at(tick).front;
    assert.equal(kick.art, at(move.frame, 123).front[0].art);
    assert.equal(flash.x, 38);
    assert.ok(at(tick + 2).back[0].y < kick.y);
    assert.equal(at(tick + 4).front.length, 1);
  }
  const [normal] = at(move.frame).front;
  const [gold] = at(move.frame, 0, { ...move, superFree: true }).front;
  assert.ok(gold.art.width > normal.art.width);
  const team = { pose: 'special', duration: 20, cost: move.cost };
  assert.equal(at(7, 0, team).front[0].art, normal.art);
  assert.deepEqual(at(19, 0, team), { front: [], back: [] });
  hero.facing = -1;
  const [mirrored, flash] = at(move.frame).front;
  assert.equal(mirrored.facing, -1);
  assert.equal(mirrored.x, -normal.x);
  assert.equal(flash.x, -38);
  assert.deepEqual(at(move.duration - 1), { front: [], back: [] });
});

test('enemy tells resolve their stamped art and point down the attack lane only for directional moves', () => {
  const lanes = [];
  const ctx = { save: empty, restore: empty, translate: empty, fillRect: empty, drawImage: empty,
    scale: (x, y) => lanes.push([x, y]) };
  for (const [kind, pattern] of Object.entries({
    brawler: 'strike', heavy: 'strike', blocker: 'strike', dasher: 'rush', lasher: 'lash', skater: 'skate',
    jumper: 'leap', ronin: 'parry', grappler: 'lunge', spinner: 'spin', bomber: 'lob', thrower: 'throw',
  })) {
    const actor = { ...makeEnemy(kind, 0, 184, 0, -1), mode: 'wind', pattern, timer: 5 };
    assert.ok(actorVfx(actor, 0).back[0].art, kind);
    lanes.length = 0;
    drawAttackLane(ctx, actor, 100, 184);
    assert.deepEqual(lanes, ['parry', 'lob', 'leap'].includes(pattern) ? [] : [[-1, 1]], kind);
  }
  for (const [stage, pattern] of ['rush', 'guard', 'dash', 'throw', 'throw', 'spin', 'blink', 'blink'].entries()) {
    const actor = { ...makeEnemy('boss', 0, 184, stage, 1), mode: 'wind', pattern, timer: 4 };
    assert.ok(actorVfx(actor, 0).back[1].art, pattern);
  }
});

test('ribbons follow both volleys and mirror with the fighter, not the global clock', () => {
  const boss = { ...makeEnemy('boss', 0, 184, 7, 1), mode: 'throw', phase: 2, timer: 19 };
  const impact = actorVfx(boss, 1).front;
  assert.equal(impact.length, 2);
  const second = actorVfx({ ...boss, timer: 10, facing: -1 }, 27).front;
  assert.equal(second[0].art, impact[0].art);
  assert.equal(second[0].facing, -1);
  assert.equal(second[1].x, -impact[1].x);
  assert.equal(actorVfx({ ...boss, timer: 2 }, 28).front.length, 0);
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
    ['thrower', 'throw', 14], ['heavy', 'strike', 10], ['blocker', 'strike', 12], ['brawler', 'strike', 18],
    ['lasher', 'strike', 12], ['bomber', 'lob', 32], ['skater', 'skate', 50], ['ronin', 'parry', 20], ['ronin', 'slash', 12]];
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

test('landmarks stand on the ground line and animate through every frame', () => {
  const names = Object.keys(atlas).filter(name => name.startsWith('landmark_'));
  const unseen = new Set(names.flatMap(name => atlas[name].map(([sx, sy]) => `${sx},${sy}`)));
  for (const [stage, pair] of landmarks.entries()) {
    for (const [i, piece] of pair.entries()) {
      const [sx, sy, , h] = atlas[`landmark_${stage}_${i}`][0];
      let bottom;
      const ctx = new Proxy({ drawImage: (_, u, v, w, height, x, y) => {
        unseen.delete(`${u},${v}`);
        if (u === sx && v === sy) bottom = y + h;
      } }, { get: (target, key) => target[key] ?? (() => {}) });
      for (let tick = 0; tick < 900; tick++) piece.draw(ctx, 100, tick);
      assert.equal(bottom, GROUND, `landmark_${stage}_${i}`);
    }
  }
  assert.deepEqual([...unseen], []);
});

const stageRoot = new URL('./assets/stages/', import.meta.url);
const themedKinds = [
  ['manhole', 'door_industrial', 'window'], ['manhole', 'door_industrial', 'grate'],
  ['door_industrial', 'window'], ['grate', 'door_industrial'], ['manhole', 'door_shop', 'window'],
  ['door_train', 'grate'], ['door_lab', 'grate'], ['door_elevator', 'window'],
];
const spawnFrames = JSON.parse(readFileSync(new URL('spawns.json', stageRoot)));
const layerSizes = { sky: [320, 152], far: [512, 152], near: [512, 152], near1: [512, 152], near2: [512, 152], street: [512, VIEW_H - GROUND] };
function pngSize(path) {
  const png = readFileSync(new URL(path, stageRoot));
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

test('each regular arena has fresh themed entrances and every stage layer and entrance cel exists', () => {
  const [atlasW, atlasH] = pngSize('spawns.png');
  const ids = new Set();
  for (const [i, { zones, length }] of stages.entries()) {
    for (const [name, size] of Object.entries(layerSizes)) assert.deepEqual(pngSize(`stage${i}/${name}.png`), size);
    const layout = stageSpawnLayout(i);
    assert.equal(layout.length, (zones.length - 1) * themedKinds[i].length);
    for (const zone of zones.slice(0, -1)) {
      const points = layout.filter(({ x }) => x >= zone.at - 60 && x <= zone.at + 200);
      assert.deepEqual(points.map(sp => sp.kind), themedKinds[i]);
      const camera = Math.max(0, Math.min(length - VIEW_W, zone.at - 106));
      for (const sp of points) {
        assert.ok(sp.x >= Math.max(60, camera + 24) && sp.x <= Math.min(length - 80, camera + VIEW_W - 24));
        assert.equal(sp.state, 'closed');
        assert.equal(sp.timer, 0);
        assert.ok(!ids.has(sp.id));
        ids.add(sp.id);
        if (sp.kind.startsWith('door_')) assert.deepEqual([sp.animKind, sp.y], ['door', GROUND]);
        else if (sp.kind === 'window') assert.deepEqual([sp.animKind, sp.y], ['window', GROUND - 12]);
        else assert.ok(sp.animKind === 'manhole' && sp.y >= TOP && sp.y <= BOTTOM);
        assert.equal(spawnFrames[sp.kind].length, 4);
        for (const [x, y, w, h, ax, ay] of spawnFrames[sp.kind]) {
          assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= atlasW && y + h <= atlasH);
          assert.ok(ax >= 0 && ax < w && ay >= 0 && ay < h);
        }
      }
    }
    triggerSpawnPoint(layout[0]);
    assert.equal(stageSpawnLayout(i)[0].state, 'closed');
  }
});

function advance(points, ticks, onShatter) {
  for (let i = 0; i < ticks; i++) updateSpawnPoints(points, onShatter);
}

test('hatches and doors open, hold, and reclose on schedule without restarting mid-cycle', () => {
  const points = stageSpawnLayout(1).slice(0, 3);
  const check = (state, timer) => assert.ok(points.every(sp => sp.state === state && sp.timer === timer));
  check('closed', 0);
  for (const sp of points) assert.equal(triggerSpawnPoint(sp), true);
  check('opening', 10);
  advance(points, 9);
  check('opening', 1);
  advance(points, 1);
  check('open', 26);
  advance(points, 25);
  for (const sp of points) assert.equal(triggerSpawnPoint(sp), false);
  check('open', 1);
  advance(points, 1);
  check('closing', 10);
  advance(points, 10);
  check('closed', 0);
  advance([]);
  assert.equal(triggerSpawnPoint(points[0]), true);
});

test('windows crack, shatter once, and remain permanently broken', () => {
  const sp = stageSpawnLayout(0).find(point => point.kind === 'window');
  const breaks = [];
  const shatter = point => breaks.push(point.id);
  triggerSpawnPoint(sp);
  advance([sp], 4, shatter);
  assert.deepEqual([sp.state, sp.timer, breaks.length], ['opening', 9, 0]);
  advance([sp], 1, shatter);
  assert.deepEqual([sp.state, sp.timer, breaks], ['opening', 8, [sp.id]]);
  advance([sp], 7, shatter);
  assert.deepEqual([sp.state, sp.timer], ['opening', 1]);
  advance([sp], 1, shatter);
  assert.deepEqual([sp.state, sp.timer], ['broken', 0]);
  assert.equal(triggerSpawnPoint(sp), false);
  advance([sp], 50, shatter);
  assert.deepEqual([sp.state, sp.timer, breaks], ['broken', 0, [sp.id]]);
});

test('loaded textures scroll at separate rates and draw animated wall and floor entrances in order', async () => {
  const saved = { fetch: globalThis.fetch, Image: globalThis.Image };
  const decoded = new Set();
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  class FakeImage {
    async decode() {
      this.path = new URL(this.src).pathname.split('/').slice(-2).join('/');
      this.width = this.path === 'stages/spawns.png' ? 168 : layerSizes[this.path.split('/')[1].split('.')[0]][0];
      if (this.path.startsWith('stage7/')) await delayed;
      decoded.add(this.path);
      if (this.path === 'stage1/far.png') throw new Error('Fixture decode failure');
    }
  }
  globalThis.Image = FakeImage;
  globalThis.fetch = async url => {
    assert.ok(url.href.endsWith('/stages/spawns.json'));
    return { ok: true, json: async () => spawnFrames };
  };
  try {
    const loaded = await import('./src/scenery.js?mock-stage-assets');
    await loaded.initialStageReady;
    assert.equal([...decoded].filter(path => path.startsWith('stage0/')).length, 6);
    assert.ok(decoded.has('stages/spawns.png'));
    assert.ok(!decoded.has('stage7/sky.png'));
    release();
    await loaded.stagesReady;
    assert.equal(decoded.size, 49);
    await stagesReady;
    const points = stageSpawnLayout(0).slice(0, 3);
    const [hatch, door, window] = points;
    assert.deepEqual(availableSpawnPoints(points, 80), []);
    assert.deepEqual(loaded.availableSpawnPoints(points, 80), points);
    assert.deepEqual(loaded.availableSpawnPoints(points, window.x - 24), [window]);
    assert.deepEqual(loaded.availableSpawnPoints(points, window.x - 23), []);
    assert.deepEqual(loaded.availableSpawnPoints(points, window.x - VIEW_W + 24), points);
    assert.deepEqual(loaded.availableSpawnPoints(points, window.x - VIEW_W + 23), [hatch, door]);
    triggerSpawnPoint(hatch);
    triggerSpawnPoint(window);
    advance(points, 5);
    assert.deepEqual(loaded.availableSpawnPoints(points, 80), [door]);
    const ctx = context();
    const calls = [];
    let transform = [];
    const overrides = {
      translate: (...args) => transform.push(...args),
      scale: (...args) => transform.push(...args),
      restore: () => { transform = []; },
      drawImage(image, ...args) { calls.push([image.path, ...args, ...(image.path?.endsWith('/sky.png') ? transform : [])]); },
    };
    const renderer = new Proxy(ctx, { get: (target, key) => overrides[key] ?? target[key] });
    loaded.drawStage(renderer, 0, 80, 0, points);
    const cel = (point, frame) => {
      const [sx, sy, w, h, ax, ay] = spawnFrames[point.kind][frame];
      return ['stages/spawns.png', sx, sy, w, h, point.x - 80 - ax, point.y - ay, w, h];
    };
    assert.deepEqual(calls.filter(([path]) => path), [
      ['stage0/sky.png', -4, 0], ['stage0/sky.png', 0, 0, 636, 0, -1, 1],
      ['stage0/far.png', -22, GROUND - 148], ['stage0/near.png', -54, GROUND - 148],
      cel(door, 0), cel(window, 2), ['stage0/street.png', -80, GROUND], cel(hatch, 1),
    ]);
    advance(points, 8);
    assert.deepEqual(loaded.availableSpawnPoints(points, 80), [door, window]);
    calls.length = 0;
    loaded.drawStage(renderer, 0, 80, 0, points);
    assert.deepEqual(calls.filter(([path]) => path === 'stages/spawns.png'), [cel(door, 0), cel(window, 3), cel(hatch, 2)]);
    calls.length = 0;
    loaded.drawStage(renderer, 1, 80, 0);
    assert.ok(calls.length === 1 && calls.every(([path]) => !path), 'a failed stage is blanked, not drawn procedurally');
    const [, yard, pier] = loaded.areaStarts(0);
    const wallsAt = camera => {
      calls.length = 0;
      loaded.drawStage(renderer, 0, camera, 0);
      return calls.filter(([path]) => path?.startsWith('stage0/near')).map(([path, x]) => [path, x]);
    };
    // Each area's wall starts at its own left edge and takes over from the last one.
    const crossing = Math.ceil((yard - 100) / .68);
    assert.deepEqual(wallsAt(crossing).at(-1), ['stage0/near1.png', yard - Math.floor(crossing * .68)]);
    assert.ok(wallsAt(crossing).some(([path]) => path === 'stage0/near.png'));
    assert.ok(wallsAt(Math.ceil((pier + 10) / .68)).every(([path]) => path === 'stage0/near2.png'));
    for (const stage of [0, 2, 3, 4, 5, 6, 7]) {
      const path = `stage${stage}/sky.png`;
      const skyDraws = (camera, tick) => {
        calls.length = 0;
        loaded.drawStage(renderer, stage, camera, tick);
        return calls.filter(([src]) => src === path).map(([, ...args]) => args);
      };
      assert.deepEqual(skyDraws(0, 0), [[0, 0]]);
      assert.deepEqual(skyDraws(.5, 11), [[0, 0]]);
      assert.deepEqual(skyDraws(0, 12), [[-1, 0], [0, 0, 639, 0, -1, 1]]);
      assert.deepEqual(skyDraws(17, 0), skyDraws(0, 12));
      assert.deepEqual(skyDraws(0, 320 * 12), [[0, 0, 320, 0, -1, 1]]);
      assert.deepEqual(skyDraws(-1, 0), [[0, 0, 1, 0, -1, 1], [1, 0]]);
      assert.deepEqual(skyDraws(0, 639 * 12), skyDraws(-1, 0));
      assert.deepEqual(skyDraws(0, 640 * 12), skyDraws(0, 0));
    }
  } finally {
    release();
    globalThis.fetch = saved.fetch;
    if (saved.Image === undefined) delete globalThis.Image;
    else globalThis.Image = saved.Image;
  }
});

test('nine-slice panels reuse the same raster at different positions after the atlas decodes', async () => {
  const saved = { Image: globalThis.Image, document: globalThis.document };
  const rasters = [];
  globalThis.Image = class {
    complete = false;
    naturalWidth = 0;
    async decode() {}
  };
  globalThis.document = {
    createElement() {
      const tiles = [];
      const canvas = { tiles, getContext: () => ({ drawImage: (...args) => tiles.push(args) }) };
      rasters.push(canvas);
      return canvas;
    },
  };
  try {
    const { artReady, image, panel } = await import('./src/art.js?mock-panel-assets');
    await artReady;
    const draws = [];
    const ctx = { globalAlpha: 1, drawImage: (...args) => draws.push(args) };
    panel(ctx, 'panel', 5, 8, 24, 16);
    assert.equal(rasters.length, 0);
    assert.ok(draws.length > 1 && draws.every(([source]) => source === image));
    const direct = draws.splice(0);
    image.complete = true;
    image.naturalWidth = ATLAS_WIDTH;
    panel(ctx, 'panel', 5, 8, 24, 16);
    panel(ctx, 'panel', 21, 3, 24, 16);
    panel(ctx, 'panel', 21, 3, 0, 16);
    assert.equal(rasters.length, 1);
    assert.equal(rasters[0].width, 24);
    assert.equal(rasters[0].height, 16);
    assert.deepEqual(draws.splice(0), [[rasters[0], 5, 8], [rasters[0], 21, 3]]);
    assert.deepEqual(rasters[0].tiles.map(([source, sx, sy, sw, sh, x, y, w, h]) =>
      [source, sx, sy, sw, sh, x + 5, y + 8, w, h]), direct);
    ctx.globalAlpha = .5;
    panel(ctx, 'panel', 5, 8, 24, 16);
    assert.deepEqual(draws, direct);
  } finally {
    if (saved.Image === undefined) delete globalThis.Image;
    else globalThis.Image = saved.Image;
    globalThis.document = saved.document;
  }
});

test('every combat word has a drawn sprite that fits the screen', async () => {
  const { frame, frameCount } = await import('./src/art.js');
  const { labelSprite } = await import('./src/vfx.js');
  for (const word of ['POW!', 'BAM!', 'BOOM!', 'HOME RUN!', 'KO!', 'K.O.!', 'REVIVED!', 'TEAM SUPER!']) {
    const draws = [];
    const ctx = { drawImage: (...args) => draws.push(args) };
    drawCallout(ctx, { label: word, ttl: 20, life: CALLOUT_TICKS }, 0, 100, VIEW_W);
    drawCallout(ctx, { label: word, ttl: 20, life: CALLOUT_TICKS }, VIEW_W, 100, VIEW_W);
    drawCallout(ctx, { label: word, ttl: 20, life: CALLOUT_TICKS }, 160, 88, VIEW_W);
    assert.equal(draws.length, 3, word);
    const beside = [];
    for (const x of [20, 100]) {
      drawCallout({ drawImage: (...args) => beside.push(args) }, { label: word, ttl: 20, life: CALLOUT_TICKS }, x, 100, VIEW_W, true);
    }
    for (const [, , , w, , x, y] of beside) assert.ok((x >= 90 || y >= 112) && x + w <= VIEW_W, word + ' clears the combo counter');
    if (word === 'KO!' || word === 'K.O.!') assert.ok(beside[1][5] - beside[0][5] >= 40, 'two knockouts stay apart');
    for (const [, , , w, h, x, y, dw, dh] of draws) {
      assert.ok(y >= 77, word + ' stays below the boss health panels');
      assert.ok(x >= 0 && x + w <= VIEW_W, word);
      assert.deepEqual([dw, dh], [w, h], 'callouts are never stretched');
    }
  }
  for (const word of ['STRIKE!', 'PERFECT!', 'JUGGLE!', 'GUARD', 'GUARD BREAK', 'ARMOR', 'SUPER!', 'BROKE!', 'LOW HP',
    'DODGE', 'PHASE 2', 'FINAL PHASE', 'WALL BOUNCE', 'COUNTER', 'SPLASH!', 'SIZZLE!', 'WHOOSH!']) {
    assert.ok(frame(labelSprite(word))[2] < VIEW_W / 2, word);
  }
  assert.equal(labelSprite('+80'), null);
  assert.equal(labelSprite('-10 HP'), null);
  assert.equal(frameCount('explosion'), 8);
});

test('hits play their whole animation and heavy blows use the larger burst', async () => {
  const { drawHit } = await import('./src/vfx.js');
  const { atlas } = await import('./src/atlas.js');
  for (const [sprite, size, name, first] of [['spark', 1, 'hit_light', 1], ['spark', 2, 'hit_heavy', 0], ['block', 2, 'hit_block', 1], ['dust', 1, 'hit_dust', 0]]) {
    const seen = new Set();
    for (let ttl = 15; ttl > 0; ttl--) {
      drawHit({ drawImage: (_image, sx, sy) => seen.add(atlas[name].findIndex(([x, y]) => x === sx && y === sy)) }, { sprite, size, ttl, life: 15 }, 0, 0);
    }
    assert.deepEqual([...seen], [0, 1, 2, 3, 4].slice(first), name);
  }
});

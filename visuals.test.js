import assert from 'node:assert/strict';
import test from 'node:test';

const empty = () => {};
const context = () => new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : empty, set: () => true });
globalThis.document = { createElement: () => ({ getContext: context }) };
const { INPUT_GUARD, LINE_WIDTH, bossDialogues, startDialogue, typedLength, updateDialogue, wrap } = await import('./src/dialogue.js');
const { CALLOUT_TICKS, actorVfx, addCallout, drawCallout, drawEffect } = await import('./src/vfx.js');
const { drawStage, landmarkPositions } = await import('./src/scenery.js');
const { heroes, makeEnemy, makeHero } = await import('./src/entities.js');
const { stages, VIEW_W } = await import('./src/levels.js');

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

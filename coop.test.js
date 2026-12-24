import assert from 'node:assert/strict';
import test from 'node:test';

const empty = () => {};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => empty }) }) };
const { coordinateEnemies, heroes, makeEnemy, makeHero, targetFor, updateEnemy, updateHero, updateProjectile, updateShockwave, weapons, SHOCK_TICKS } = await import('./src/entities.js');
const { advanceBossIntro } = await import('./src/dialogue.js');
const { TOP, VIEW_W, stages } = await import('./src/levels.js');
const coop = await import('./src/coop.js');
const { guestSession, hostSession } = await import('./src/net.js');

const nobody = () => false;
function team(enemies = [], spots = [[100, 184], [200, 184], [150, 204]]) {
  const fighters = spots.map(([x, y], i) => Object.assign(makeHero(x, y, Object.keys(heroes)[i]), { id: 'p' + i, slot: i, lives: 3 }));
  const world = {
    tick: 0, hero: fighters[0], heroes: fighters, camera: 0, stage: { length: 600 }, stageIndex: 0, enemies,
    props: [], drops: [], particles: [], projectiles: [], combo: 0, lost: [],
    defeat: empty, particle: empty, resetCombo: empty, shockwave: empty, sound: empty, impact: empty,
    registerHit(hero) { world.combo++; world.comboSlot = hero.slot; },
    loseLife(hero) { world.lost.push(hero.id); },
  };
  return world;
}

test('each hero is driven only by its own controls', () => {
  const world = team();
  updateHero(world, key => key === 'right', nobody, world.heroes[1]);
  updateHero(world, key => key === 'up', nobody, world.heroes[2]);
  assert.deepEqual(world.heroes.map(hero => hero.x > 0 && [hero.x > 200, hero.y < 204]),
    [[false, true], [true, true], [false, true]]);
  assert.equal(world.heroes[0].x, 100);
  updateHero(world, nobody, key => key === 'attack', world.heroes[2]);
  assert.deepEqual(world.heroes.map(hero => Boolean(hero.attack)), [false, false, true]);
});

test('heroes stay on the shared screen', () => {
  const world = team([], [[314, 184], [200, 184]]);
  world.camera = 40;
  updateHero(world, key => key === 'right', nobody, world.heroes[0]);
  assert.ok(world.heroes[0].x <= 40 + VIEW_W - 34);
  world.heroes[1].x = 50;
  updateHero(world, nobody, nobody, world.heroes[1]);
  assert.equal(world.heroes[1].x, 74);
});

test('enemies pick the nearest standing hero and switch when it falls', () => {
  const foe = makeEnemy('brawler', 230, 184, 0, -1);
  const world = team([foe]);
  assert.equal(targetFor(world, foe), world.heroes[1]);
  world.heroes[1].hp = 0;
  assert.equal(targetFor(world, foe), world.heroes[2]);
});

test('attack slots are handed out around every hero', () => {
  const foes = [60, 70, 80, 240, 250, 260].map(x => Object.assign(makeEnemy('brawler', x, 184, 0, 1), { mode: 'approach', cooldown: 0 }));
  const world = team(foes, [[100, 184], [200, 184]]);
  coordinateEnemies(world);
  assert.equal(foes.slice(0, 3).filter(foe => foe.slot).length, 2);
  assert.equal(foes.slice(3).filter(foe => foe.slot).length, 2);
});

test('enemy strikes, shots and shockwaves reach any hero, once each', () => {
  const world = team([], [[100, 184], [130, 184]]);
  const [first, second] = world.heroes;
  const wave = { x: 115, y: 184, z: 0, facing: 1, life: SHOCK_TICKS, ttl: SHOCK_TICKS };
  for (; wave.ttl > 0; wave.ttl--) updateShockwave(world, wave);
  assert.deepEqual([first.hp, second.hp], [79, 79]);
  second.invuln = second.down = second.z = second.vz = second.vx = 0;
  second.x = 130;
  assert.equal(updateProjectile(world, { sprite: 'knife', x: 127, y: 184, z: 11, vx: 3, facing: 1, ttl: 20 }), false);
  assert.deepEqual([first.hp, second.hp], [79, 70]);
});

test('a punch aimed at one hero also catches a teammate in range', () => {
  const foe = Object.assign(makeEnemy('brawler', 118, 184, 0, -1), { mode: 'strike', timer: 20 });
  const world = team([foe], [[100, 184], [104, 186]]);
  updateEnemy(world, foe, 0);
  assert.deepEqual(world.heroes.map(hero => hero.hp), [94, 94]);
});

test('hits from a teammate hero charge only that hero, including thrown knives', () => {
  const foe = makeEnemy('heavy', 232, 184, 0, -1);
  const world = team([foe]);
  const thrower = world.heroes[1];
  thrower.weapon = { kind: 'knife', uses: 3, maxUses: 3 };
  for (let i = 0; i < weapons.knife.duration; i++) updateHero(world, nobody, key => i === 0 && key === 'attack', thrower);
  while (world.projectiles.length && updateProjectile(world, world.projectiles[0]));
  assert.ok(foe.hp < 66);
  assert.ok(thrower.superMeter > 0);
  assert.equal(world.heroes[0].superMeter, 0);
  assert.equal(world.comboSlot, 1);
});

test('different fighters register hits on the same combo with the latest hitter\'s slot', () => {
  const first = makeEnemy('heavy', 124, 184, 0, -1);
  const second = makeEnemy('heavy', 174, 204, 0, -1);
  const world = team([first, second]);
  for (const slot of [0, 2]) {
    for (let tick = 0; tick < 24; tick++) {
      updateHero(world, nobody, key => tick === 0 && key === 'attack', world.heroes[slot]);
    }
    assert.equal(world.comboSlot, slot);
  }
  assert.equal(world.combo, 2);
});

test('a teammate hit breaks another hero\'s grab', () => {
  const foe = makeEnemy('heavy', 114, 184, 0, -1);
  const world = team([foe], [[100, 184], [140, 184]]);
  Object.assign(foe, { mode: 'approach' });
  updateHero(world, key => key === 'right', nobody, world.heroes[0]);
  assert.equal(world.heroes[0].grab?.target, foe);
  foe.down = 20;
  updateHero(world, nobody, nobody, world.heroes[0]);
  assert.equal(world.heroes[0].grab, null);
  assert.equal(foe.held, false);
});

test('a fallen hero reports which player lost a life', () => {
  const world = team();
  Object.assign(world.heroes[2], { hp: 0, down: 1 });
  updateHero(world, nobody, nobody, world.heroes[2]);
  assert.deepEqual(world.lost, ['p2']);
});

test('rosters hold three players with different heroes', () => {
  const players = [];
  assert.ok(['a', 'b', 'c'].every(id => coop.addPlayer(players, id)));
  assert.equal(coop.addPlayer(players, 'd'), false);
  assert.deepEqual(players.map(player => player.pick), [0, 1, 2]);
  assert.equal(coop.cycleHero(players, 'a', 1), false);
  coop.removePlayer(players, 'b');
  assert.equal(coop.addPlayer(players, 'a'), false);
  assert.ok(coop.cycleHero(players, 'a', 1));
  assert.deepEqual(players.map(player => player.pick), [1, 2]);
  assert.ok(coop.cycleHero(players, 'a', -1));
  assert.equal(players[0].pick, 0);
});

test('room codes and invite links round trip', () => {
  const code = coop.makeCode(() => .999);
  assert.equal(code, '99999');
  assert.equal(coop.normalizeCode(' ab-cd2 '), 'ABCD2');
  for (const bad of ['', 'ABCD', 'ABCDEF', 'ABCD0', null]) assert.equal(coop.normalizeCode(bad), '');
  assert.equal(coop.inviteLink('https://x.test/mega-brawl/?room=OLD#top', 'ABCD2'), 'https://x.test/mega-brawl/?room=ABCD2');
});

test('guest controls arrive as held state plus queued taps, and junk is ignored', () => {
  const send = coop.inputSender();
  const remote = coop.remoteInput();
  remote.receive(send(key => key === 'left', key => key === 'attack' ? 2 : 0));
  assert.ok(remote.held('left') && !remote.held('right'));
  assert.equal(remote.tap('attack'), 2);
  assert.equal(send(key => key === 'left', () => 0), null);
  remote.receive(send(nobody, () => 0));
  assert.ok(!remote.held('left'));
  assert.equal(remote.tap('attack'), 2);
  remote.clearTaps();
  remote.receive({ held: 'left', taps: { attack: 1e9, jump: -4, start: 3 } });
  assert.deepEqual([remote.tap('attack'), remote.tap('jump'), remote.tap('start'), remote.held('left')], [3, 0, 0, false]);
});

test('a world survives the trip to a guest', () => {
  const world = team([makeEnemy('boss', 300, TOP, 0, -1)]);
  world.stage = stages[0];
  world.lock = { zone: stages[0].zones[0], wave: 0, delay: 3 };
  world.heroes[0].attack = { move: weapons.bat, tick: 8, hit: new Set() };
  world.heroes[1].attack = { move: heroes.nika.combo[0], tick: 2, hit: new Set() };
  world.enemies[0].target = world.heroes[0];
  const copy = coop.unpackWorld(JSON.parse(JSON.stringify(coop.packWorld(world))));
  assert.equal(copy.heroes[0].attack.move, weapons.bat);
  assert.equal(copy.heroes[1].attack.move.pose, 'jab');
  assert.equal(copy.hero, copy.heroes[0]);
  assert.equal(copy.stage, stages[0]);
  assert.equal(copy.lock.zone.waves.length, 2);
  assert.equal(copy.enemies[0].kind, 'boss');
  assert.equal(copy.enemies[0].target, undefined);
});

test('guests receive what the newest visuals draw from', () => {
  const world = team([makeEnemy('brawler', 300, TOP, 0, -1, { animKind: 'manhole' })], [[100, 184], [140, 184]]);
  world.stage = stages[0];
  world.dialogue = { lines: [['boss', 'HI']], index: 0, tick: 4 };
  world.spawnPoints = [{ id: '0:0:0', kind: 'manhole', state: 'open', timer: 3, x: 90, y: 190 }];
  Object.assign(world, { ghostHP: 80, ghostBoss: 12, comboSlot: 1 });
  world.heroes[0].ghost = 90;
  world.heroes[1].attack = { move: { ...heroes.nika.special, superFree: true }, tick: 2, hit: new Set() };
  const copy = coop.unpackWorld(JSON.parse(JSON.stringify(coop.packWorld(world))));
  for (const key of ['dialogue', 'spawnPoints', 'ghostHP', 'ghostBoss']) assert.deepEqual(copy[key], world[key]);
  assert.equal(copy.comboSlot, 1);
  assert.equal(copy.heroes[0].ghost, 90);
  const { cost, superFree } = copy.heroes[1].attack.move;
  assert.deepEqual([cost, superFree], [heroes.nika.special.cost, true]);
  assert.deepEqual([copy.enemies[0].spawnType, copy.enemies[0].spawnDuration], ['manhole', 28]);
});

test('guest snapshots carry the floating combo and boss intro to dialogue handoff', () => {
  const world = team([makeEnemy('boss', 300, TOP, 0, -1)]);
  Object.assign(world, { bossIntro: 2, dialogue: null, combo: 8, comboTimer: 72 });
  const snapshot = () => coop.unpackWorld(JSON.parse(JSON.stringify(coop.packWorld(world))));
  assert.equal(advanceBossIntro(world), true);
  const intro = snapshot();
  assert.deepEqual([intro.bossIntro, intro.dialogue, intro.combo, intro.comboTimer], [1, null, 8, 72]);
  assert.equal(intro.enemies[0].sprite, 'boss1');
  assert.equal(advanceBossIntro(world), true);
  const dialogue = snapshot();
  assert.equal(dialogue.bossIntro, 0);
  assert.deepEqual(dialogue.dialogue, world.dialogue);
  assert.equal(advanceBossIntro(world), false);
});

// An in-memory stand-in for the PeerJS broker and data channels.
function network() {
  const peers = new Map();
  let serial = 0;
  class Emitter {
    handlers = {};
    on(type, handler) { (this.handlers[type] ??= []).push(handler); }
    emit(type, value) { this.handlers[type]?.forEach(handler => handler(value)); }
  }
  class Connection extends Emitter {
    open = false;
    constructor(peer) { super(); this.peer = peer; }
    send(data) { queueMicrotask(() => this.other.emit('data', data)); }
    close() {
      for (const side of [this, this.other]) {
        if (!side.open) continue;
        side.open = false;
        queueMicrotask(() => side.emit('close'));
      }
    }
  }
  return class Peer extends Emitter {
    connections = [];
    constructor(id = 'guest' + ++serial) {
      super();
      this.id = id;
      queueMicrotask(() => {
        if (peers.has(id)) return this.emit('error', { type: 'unavailable-id' });
        peers.set(id, this);
        this.emit('open', id);
      });
    }
    connect(id) {
      const near = new Connection(id), far = new Connection(this.id);
      near.other = far;
      far.other = near;
      this.connections.push(near);
      queueMicrotask(() => {
        const host = peers.get(id);
        if (!host) return this.emit('error', { type: 'peer-unavailable' });
        host.connections.push(far);
        host.emit('connection', far);
        near.open = far.open = true;
        far.emit('open');
        near.emit('open');
      });
      return near;
    }
    destroy() {
      this.destroyed = true;
      if (peers.get(this.id) === this) peers.delete(this.id);
      this.connections.forEach(connection => connection.close());
    }
  };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

function guest(Peer, code) {
  const log = { states: [], closed: null };
  log.session = guestSession(Peer, code, {
    roster: (players, you, playing) => Object.assign(log, { players: structuredClone(players), you, playing }),
    state: state => log.states.push(state),
    closed: why => { log.closed = why; },
  });
  return log;
}
function host(Peer, random) {
  const log = { pauses: [] };
  log.session = hostSession(Peer, {
    open: code => { log.code = code; },
    error: why => { log.error = why; },
    roster: players => { log.players = players.map(player => player.id); },
    pause: id => log.pauses.push(id),
  }, random);
  return log;
}

test('host and two guests share a lobby, inputs, state and departures', async () => {
  const Peer = network();
  const room = host(Peer);
  await settle();
  assert.equal(room.session.start(), false);
  const nika = guest(Peer, room.code);
  await settle();
  const goran = guest(Peer, room.code);
  await settle();
  assert.equal(room.players.length, 3);
  assert.deepEqual(goran.players.map(player => player.pick), [0, 1, 2]);
  assert.equal(goran.you, goran.players[2].id);
  const extra = guest(Peer, room.code);
  await settle();
  assert.equal(extra.closed, 'ROOM IS FULL');

  assert.ok(room.session.start());
  await settle();
  assert.equal(nika.playing, true);
  nika.session.send({ t: 'input', held: ['right'], taps: { jump: 1 } });
  nika.session.send({ t: 'pause' });
  await settle();
  const input = room.session.input(nika.you);
  assert.ok(input.held('right'));
  assert.equal(input.tap('jump'), 1);
  assert.equal(room.session.input(goran.you).held('right'), false);
  assert.deepEqual(room.pauses, [nika.you]);
  room.session.sendState({ mode: 'play' });
  await settle();
  assert.deepEqual([nika.states, goran.states], [[{ mode: 'play' }], [{ mode: 'play' }]]);

  nika.session.close();
  await settle();
  assert.deepEqual(room.players, ['host', goran.you]);
  const late = guest(Peer, room.code);
  await settle();
  assert.equal(late.closed, 'GAME ALREADY STARTED');
  room.session.close();
  await settle();
  assert.equal(goran.closed, 'THE HOST LEFT THE GAME');
});

test('a taken room code is replaced and a wrong code is reported', async () => {
  const Peer = network();
  const first = host(Peer, () => 0);
  await settle();
  let calls = 0;
  const second = host(Peer, () => calls++ < 5 ? 0 : .5);
  await settle();
  assert.equal(first.code, 'AAAAA');
  assert.ok(second.code && second.code !== first.code);
  const lost = guest(Peer, 'ZZZZZ');
  await settle();
  assert.equal(lost.closed, 'ROOM NOT FOUND');
  first.session.close();
  second.session.close();
});

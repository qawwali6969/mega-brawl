import assert from 'node:assert/strict';
import test from 'node:test';
import { bindInput } from './src/input.js';

class Control extends EventTarget {
  attributes = new Map();
  captured = new Set();
  dataset = {};

  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
}

function fire(target, type, fields = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), fields);
  target.dispatchEvent(event);
  return event;
}

function point(target, type, pointerId, clientX = 50, clientY = 50) {
  fire(target, type, { button: 0, pointerId, clientX, clientY });
}

function controls(hooks) {
  const window = new EventTarget();
  window.HTMLButtonElement = Control;
  const document = new EventTarget();
  document.defaultView = window;
  const thumb = { offsetWidth: 32, offsetHeight: 32, style: new Control() };
  thumb.style.setProperty = thumb.style.setAttribute;
  thumb.style.removeProperty = thumb.style.removeAttribute;
  const zone = new Control(), touch = new Control(), stick = new Control(), jump = new Control(), attack = new Control();
  const dodge = new Control(), special = new Control();
  touch.ownerDocument = document;
  touch.querySelector = () => stick;
  touch.querySelectorAll = () => [jump, attack, dodge, special];
  stick.querySelector = () => thumb;
  stick.parentElement = zone;
  stick.captured = zone.captured;
  stick.style = new Map();
  stick.style.setProperty = stick.style.set;
  stick.style.removeProperty = stick.style.delete;
  stick.getBoundingClientRect = () => ({
    left: parseFloat(stick.style.get('--anchor-x') ?? 0), top: parseFloat(stick.style.get('--anchor-y') ?? 0), width: 100, height: 100,
  });
  // Presses on the stick itself bubble to its zone.
  stick.dispatchEvent = event => zone.dispatchEvent(Object.defineProperty(event, 'target', { value: stick }));
  jump.dataset.action = 'jump';
  attack.dataset.action = 'attack';
  dodge.dataset.action = 'dodge';
  special.dataset.action = 'special';
  const commands = [];
  const input = bindInput(touch, action => commands.push(action), () => commands.push('blur'), hooks);
  return { window, document, thumb, touch, zone, stick, jump, attack, dodge, special, commands, ...input };
}

test('joystick has a dead zone, supports diagonal drag, and recenters on an outside release', () => {
  const { window, thumb, stick, held, tap } = controls();
  point(stick, 'pointerdown', 1);
  assert.equal(held('right'), false);
  assert.equal(tap('right'), 0);
  point(stick, 'pointermove', 1, 92, 92);
  assert.equal(held('right'), true);
  assert.equal(held('down'), true);
  assert.equal(tap('right'), 1);
  point(stick, 'pointermove', 1, 99, 99);
  assert.equal(tap('right'), 1);
  point(stick, 'pointermove', 1, 50, 50);
  assert.equal(held('down'), false);
  point(stick, 'pointermove', 1, -100, 50);
  assert.equal(held('left'), true);
  assert.equal(thumb.style.attributes.get('--stick-x'), '-34px');
  point(window, 'pointerup', 1, -100, 50);
  assert.equal(held('left'), false);
  assert.equal(thumb.style.attributes.size, 0);
  assert.equal(stick.captured.size, 0);
});

test('pressing anywhere in the movement zone centers the stick under the finger until release', () => {
  const { window, thumb, zone, stick, held, tap } = controls();
  for (const [id, x, y] of [[1, 260, 40], [2, 90, 180]]) {
    point(zone, 'pointerdown', id, x, y);
    assert.equal(stick.style.get('--anchor-x'), `${x - 50}px`);
    assert.equal(stick.style.get('--anchor-y'), `${y - 50}px`);
    assert.equal(thumb.style.attributes.get('--stick-x'), '0px');
    for (const direction of ['left', 'right', 'up', 'down']) assert.equal(held(direction), false);
    point(zone, 'pointermove', id, x + 40, y);
    assert.equal(held('right'), true);
    assert.equal(tap('right'), id);
    point(zone, 'pointermove', id, x, y - 40);
    assert.equal(held('right'), false);
    assert.equal(held('up'), true);
    point(window, 'pointerup', id, x, y - 40);
    assert.equal(held('up'), false);
    assert.equal(stick.style.size, 0);
  }
});

test('pressing the stick itself keeps it in place', () => {
  const { stick, held } = controls();
  point(stick, 'pointerdown', 1, 90);
  assert.equal(held('right'), true);
  assert.equal(stick.style.size, 0);
});

test('gamepad polls stick directions, D-pad and action edges without sticking on disconnect', () => {
  const input = controls();
  const pad = { axes: [.3, -.29], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  let pads = [null, pad];
  input.window.navigator = { getGamepads: () => pads };
  input.pollGamepad();
  assert.equal(input.tap('right'), 0);
  assert.ok(!input.held('up'));
  pad.axes = [-.55, -.56];
  for (const index of [13, 15, 2, 3, 7]) pad.buttons[index].pressed = true;
  input.pollGamepad();
  for (const action of ['left', 'right', 'up', 'down', 'attack', 'jump', 'special']) {
    assert.equal(input.tap(action), 1, action);
    assert.ok(input.held(action), action);
  }
  input.clearTaps();
  input.pollGamepad();
  assert.equal(input.tap('attack'), 0);
  pad.axes = [0, 0];
  pad.buttons[12].pressed = pad.buttons[14].pressed = true;
  input.pollGamepad();
  assert.equal(input.tap('up'), 0);
  assert.ok(input.held('left'));
  pads = [];
  input.pollGamepad();
  assert.ok(!input.held('attack'));
  assert.ok(!input.held('left'));
});

test('Backspace provides a menu back tap without triggering the gameplay dodge', () => {
  const { window, tap } = controls();
  assert.equal(tap('back'), 0);
  const event = fire(window, 'keydown', { code: 'Backspace' });
  assert.ok(event.defaultPrevented);
  assert.equal(tap('back'), 1);
  assert.equal(tap('dodge'), 0);
  fire(window, 'keydown', { code: 'Backspace', repeat: true });
  assert.equal(tap('back'), 1);
});

test('gamepad start and pause fire only on new presses, never during blur', () => {
  const { window, pollGamepad, commands } = controls();
  const pad = { axes: [0, 0], buttons: [] };
  window.navigator = { getGamepads: () => [pad] };
  pollGamepad();
  pad.buttons[9] = { pressed: true };
  pollGamepad();
  pollGamepad();
  pad.buttons[8] = { pressed: true };
  pollGamepad();
  pad.buttons[9].pressed = false;
  pollGamepad();
  fire(window, 'blur');
  pad.buttons[9].pressed = true;
  pollGamepad();
  fire(window, 'focus');
  pollGamepad();
  assert.deepEqual(commands, ['start', 'pause', 'blur']);
  pad.buttons[9].pressed = false;
  pollGamepad();
  pad.buttons[9].pressed = true;
  pollGamepad();
  assert.deepEqual(commands, ['start', 'pause', 'blur', 'start']);
});

test('gamepad left shoulders dodge independently of right shoulder specials', () => {
  const { window, pollGamepad, tap, held, clearTaps } = controls();
  const pad = { axes: [0, 0], buttons: Array.from({ length: 8 }, () => ({ pressed: false })) };
  window.navigator = { getGamepads: () => [pad] };
  for (const [button, action] of [[4, 'dodge'], [6, 'dodge'], [5, 'special'], [7, 'special']]) {
    pad.buttons[button].pressed = true;
    pollGamepad();
    assert.ok(held(action));
    assert.equal(tap(action), 1);
    assert.equal(tap(action === 'dodge' ? 'special' : 'dodge'), 0);
    clearTaps();
    pollGamepad();
    assert.equal(tap(action), 0);
    pad.buttons[button].pressed = false;
    pollGamepad();
    assert.ok(!held(action));
  }
});

test('blocked gamepad access never throws or leaves held actions stuck', () => {
  const { window, pollGamepad, held } = controls();
  window.navigator = { getGamepads: () => [{ axes: [.8, 0], buttons: [] }] };
  pollGamepad();
  assert.ok(held('right'));
  window.navigator.getGamepads = () => { throw new DOMException('Gamepad access blocked', 'SecurityError'); };
  assert.doesNotThrow(pollGamepad);
  assert.ok(!held('right'));
});

test('each touch releases only its own input and quick action taps stay buffered', () => {
  const { window, stick, jump, attack, held, tap, clearTaps } = controls();
  point(stick, 'pointerdown', 1, 90);
  point(stick, 'pointerdown', 2, 5);
  point(window, 'pointerup', 2);
  assert.equal(held('right'), true);
  assert.equal(held('left'), false);
  point(jump, 'pointerdown', 3);
  point(attack, 'pointerdown', 4);
  assert.equal(held('jump'), true);
  assert.equal(held('attack'), true);
  point(window, 'pointerup', 3, 200);
  assert.equal(held('jump'), false);
  assert.equal(jump.attributes.has('data-active'), false);
  assert.equal(tap('jump'), 1);
  point(attack, 'lostpointercapture', 4);
  assert.equal(held('attack'), false);
  assert.equal(tap('attack'), 1);
  assert.equal(held('right'), true);
  point(window, 'pointercancel', 1);
  assert.equal(held('right'), false);
  clearTaps();
  assert.equal(tap('jump'), 0);
  assert.equal(tap('attack'), 0);
});

test('keyboard and touch can overlap; hiding the page and blurring clear both sources', () => {
  const { window, document, touch, stick, jump, held, tap, commands } = controls();
  fire(window, 'keydown', { code: 'ArrowRight' });
  point(stick, 'pointerdown', 1, 90);
  point(window, 'pointerup', 1);
  assert.equal(held('right'), true);
  fire(window, 'keyup', { code: 'ArrowRight' });
  assert.equal(held('right'), false);
  fire(window, 'keydown', { code: 'Enter' });
  const activate = () => {
    fire(window, 'keydown', { code: 'KeyA' });
    point(stick, 'pointerdown', 1, 90);
    point(jump, 'pointerdown', 2);
  };
  const assertReset = () => {
    for (const action of ['left', 'right', 'jump']) {
      assert.equal(held(action), false);
      assert.equal(tap(action), 0);
    }
    assert.equal(stick.captured.size, 0);
    assert.equal(jump.captured.size, 0);
  };
  activate();
  document.hidden = true;
  fire(document, 'visibilitychange');
  assertReset();
  document.hidden = false;
  activate();
  fire(window, 'blur');
  assertReset();
  assert.deepEqual(commands, ['start', 'blur']);
  assert.equal(fire(touch, 'contextmenu').defaultPrevented, true);
});

test('a pointer that cannot be captured does not activate a control', () => {
  const { attack, held, tap } = controls();
  attack.setPointerCapture = () => { throw new DOMException('Inactive pointer', 'NotFoundError'); };
  point(attack, 'pointerdown', 1);
  assert.equal(held('attack'), false);
  assert.equal(tap('attack'), 0);
  assert.equal(attack.attributes.size, 0);
});

test('Shift and U queue dodge alongside the dodge and special touch buttons', () => {
  const { window, dodge, special, held, tap, reset } = controls();
  for (const code of ['ShiftLeft', 'ShiftRight', 'KeyU']) {
    fire(window, 'keydown', { code });
    assert.equal(held('dodge'), true);
    fire(window, 'keyup', { code });
    assert.equal(held('dodge'), false);
  }
  assert.equal(tap('dodge'), 3);
  point(dodge, 'pointerdown', 1);
  point(special, 'pointerdown', 2);
  assert.equal(held('dodge'), true);
  assert.equal(held('special'), true);
  assert.equal(tap('dodge'), 4);
  assert.equal(tap('special'), 1);
  reset();
  for (const action of ['dodge', 'special']) {
    assert.equal(held(action), false);
    assert.equal(tap(action), 0);
  }
  assert.equal(dodge.captured.size + special.captured.size, 0);
});

test('each gamepad and the keyboard can be read as separate players', () => {
  const { window, pollGamepad, device, gamepads, held, tap, clearTaps, commands } = controls();
  const make = () => ({ axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });
  const pads = [make(), make()];
  window.navigator = { getGamepads: () => pads };
  pads[0].buttons[15].pressed = true;
  pads[1].buttons[0].pressed = true;
  fire(window, 'keydown', { code: 'KeyA' });
  pollGamepad();
  assert.deepEqual(gamepads(), ['pad:0', 'pad:1']);
  const [keys, first, second] = ['keys', 'pad:0', 'pad:1'].map(device);
  assert.deepEqual([keys, first, second].map(input => [input.held('left'), input.held('right'), input.tap('attack')]),
    [[true, false, 0], [false, true, 0], [false, false, 1]]);
  assert.ok(held('left') && held('right'));
  assert.equal(tap('attack'), 1);
  clearTaps();
  pads[0].buttons[0].pressed = true;
  pollGamepad();
  assert.equal(first.tap('attack'), 1);
  assert.equal(second.tap('attack'), 0);
  pads[1].buttons[9].pressed = true;
  pollGamepad();
  assert.deepEqual(commands, ['start']);
});

test('typing a room code is not captured as game input', () => {
  const { window, held } = controls();
  const field = new Control();
  field.tagName = 'INPUT';
  const event = Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyA' });
  Object.defineProperty(event, 'target', { value: field });
  window.dispatchEvent(event);
  assert.equal(event.defaultPrevented, false);
  assert.equal(held('left'), false);
});

const gamepad = () => ({ axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });

test('gamepad B queues a menu back alongside the jump', () => {
  const { window, pollGamepad, tap } = controls();
  const pad = gamepad();
  window.navigator = { getGamepads: () => [pad] };
  pad.buttons[1].pressed = true;
  pollGamepad();
  assert.equal(tap('back'), 1);
  assert.equal(tap('jump'), 1);
});

test('a stick wobbling around the dead zone does not fake a double tap', () => {
  const { window, pollGamepad, tap, held } = controls();
  const pad = gamepad();
  window.navigator = { getGamepads: () => [pad] };
  for (const x of [.35, .27, .35, .27]) {
    pad.axes = [x, 0];
    pollGamepad();
    assert.ok(held('right'));
  }
  assert.equal(tap('right'), 1);
  pad.axes = [.1, 0];
  pollGamepad();
  assert.ok(!held('right'));
  pad.axes = [.27, 0];
  pollGamepad();
  assert.ok(!held('right'));
});

test('gamepad presses claim the screen and a touch gives it back', () => {
  const use = [];
  const { window, pollGamepad } = controls({ padInUse: active => use.push(active) });
  const pad = gamepad();
  let pads = [pad];
  window.navigator = { getGamepads: () => pads };
  pollGamepad();
  assert.deepEqual(use, []);
  pad.buttons[0].pressed = true;
  pollGamepad();
  pollGamepad();
  assert.deepEqual(use, [true]);
  fire(window, 'pointerdown', { pointerType: 'mouse' });
  assert.deepEqual(use, [true]);
  fire(window, 'pointerdown', { pointerType: 'touch' });
  assert.deepEqual(use, [true, false]);
  pads = [];
  pollGamepad();
  assert.deepEqual(use, [true, false, false]);
});

test('unplugging a gamepad reports whether it was the one in use', () => {
  const lost = [];
  const { window, pollGamepad } = controls({ padLost: (id, inUse) => lost.push([id, inUse]) });
  const pads = [gamepad(), gamepad()];
  window.navigator = { getGamepads: () => pads };
  pads[0].buttons[0].pressed = true;
  pollGamepad();
  pads[1] = null;
  pollGamepad();
  pads[0] = null;
  pollGamepad();
  assert.deepEqual(lost, [['pad:1', false], ['pad:0', true]]);
});

test('rumble shakes the pad in use for heavy cues only', () => {
  const { window, pollGamepad, rumble } = controls();
  const effects = [];
  const make = name => Object.assign(gamepad(), {
    vibrationActuator: { playEffect: (type, options) => { effects.push([name, type, options.duration]); return Promise.reject(new Error('busy')); } },
  });
  const pads = [make('first'), make('second'), gamepad()];
  window.navigator = { getGamepads: () => pads };
  pollGamepad();
  rumble('explosion');
  assert.deepEqual(effects, []);
  pads[1].buttons[0].pressed = true;
  pollGamepad();
  rumble('punch');
  rumble('toString');
  rumble('explosion');
  assert.deepEqual(effects.splice(0), [['second', 'dual-rumble', 300]]);
  rumble('heavy', ['pad:0', 'pad:1', 'pad:2']);
  assert.deepEqual(effects.splice(0).map(([name]) => name), ['first', 'second']);
  fire(window, 'keydown', { code: 'KeyJ' });
  rumble('explosion');
  assert.deepEqual(effects, []);
});

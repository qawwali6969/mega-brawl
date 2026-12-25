const mappings = {
  ArrowLeft: 'left', KeyA: 'left', ArrowUp: 'up', KeyW: 'up', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'attack', KeyZ: 'attack', Space: 'jump', KeyK: 'jump', KeyX: 'jump',
  ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyU: 'dodge',
  Backspace: 'back',
  KeyL: 'special', KeyV: 'special', Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', KeyC: 'crt',
  Digit5: 'coin', Numpad5: 'coin',
};
const commands = new Set(['start', 'pause', 'mute', 'crt', 'coin']);
const deadZone = .3;
// A held direction lets go a little later, so a wobbling stick cannot fake a double tap.
const releaseZone = .22;
const gamepadButtons = {
  left: [14], right: [15], up: [12], down: [13], attack: [0, 2], jump: [1, 3],
  dodge: [4, 6], special: [5, 7], start: [9], pause: [8],
  // B also jumps in a fight; menus check for back first.
  back: [1],
};
// Sound cues that are worth a rumble: [milliseconds, heavy motor, light motor].
const rumbles = {
  heavy: [80, .25, .4], finish: [110, .35, .5], bat: [90, .3, .4], pipeSmash: [110, .4, .4],
  crash: [110, .4, .3], crunch: [90, .3, .4], break: [110, .4, .5], shock: [180, .6, .5],
  knockout: [240, .7, .6], team: [350, .8, .8], explosion: [300, .9, .7],
};

export function bindInput(touch, command, pauseOnBlur, { padInUse = () => {}, padLost = () => {} } = {}) {
  const document = touch.ownerDocument;
  const window = document.defaultView;
  const joystick = touch.querySelector('.joystick');
  const zone = joystick.parentElement;
  const thumb = joystick.querySelector('.joystick-thumb');
  const keyboard = new Map();
  const pointers = new Map();
  const taps = new Map();
  const deviceTaps = new Map();
  let stick;
  let padActions = new Set();
  let pads = new Map();
  let focused = true;
  // The pad that was used more recently than the keyboard or touchscreen, if any.
  let lastPad = null;

  const tap = action => taps.get(action) ?? 0;
  const active = () => focused && !document.hidden;
  const queueDeviceTap = (device, action) => {
    if (!deviceTaps.has(device)) deviceTaps.set(device, new Map());
    const queue = deviceTaps.get(device);
    queue.set(action, (queue.get(action) ?? 0) + 1);
  };
  const queueTap = action => taps.set(action, tap(action) + 1);
  // Keyboard and touch act as one player, separate from each gamepad.
  const queueLocalTap = action => {
    queueTap(action);
    queueDeviceTap('keys', action);
  };
  const clearTaps = () => {
    taps.clear();
    deviceTaps.clear();
  };
  const localHeld = action => stick?.directions.includes(action) ||
    [...keyboard.values()].includes(action) || [...pointers.values()].some(input => input.action === action);
  const held = action => localHeld(action) || (active() && padActions.has(action));
  const device = id => ({
    held: action => Boolean(id === 'keys' ? localHeld(action) : active() && pads.get(id)?.has(action)),
    tap: action => deviceTaps.get(id)?.get(action) ?? 0,
  });
  const gamepads = () => [...pads.keys()];

  const connectedPads = () => {
    try {
      return [...window.navigator?.getGamepads?.() ?? []];
    } catch {
      return [];
    }
  };

  function rumble(cue, ids = lastPad ? [lastPad] : []) {
    if (!Object.hasOwn(rumbles, cue) || !active()) return;
    const [duration, strongMagnitude, weakMagnitude] = rumbles[cue];
    for (const [index, pad] of connectedPads().entries()) {
      if (!ids.includes('pad:' + index)) continue;
      pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration, strongMagnitude, weakMagnitude })?.catch(() => {});
    }
  }

  function pollGamepad() {
    const connected = connectedPads();
    const next = new Set();
    const nextPads = new Map();
    for (const [index, pad] of connected.entries()) {
      if (!pad || pad.connected === false) continue;
      const actions = new Set();
      for (const [action, buttons] of Object.entries(gamepadButtons)) {
        if (buttons.some(button => pad.buttons[button]?.pressed)) actions.add(action);
      }
      const [x, y] = pad.axes;
      const tilted = (direction, amount) => amount > (pads.get('pad:' + index)?.has(direction) ? releaseZone : deadZone);
      if (tilted('left', -x)) actions.add('left');
      if (tilted('right', x)) actions.add('right');
      if (tilted('up', -y)) actions.add('up');
      if (tilted('down', y)) actions.add('down');
      nextPads.set('pad:' + index, actions);
      for (const action of actions) next.add(action);
    }
    const pressed = [...next].filter(action => !padActions.has(action));
    const previous = pads;
    padActions = next;
    pads = nextPads;
    for (const id of previous.keys()) {
      if (pads.has(id)) continue;
      const inUse = id === lastPad;
      if (inUse) lastPad = null;
      padLost(id, inUse);
    }
    if (previous.size && !pads.size) padInUse(false);
    if (!active()) return;
    const pressedBy = new Map();
    for (const [id, actions] of pads) {
      for (const action of actions) {
        if (previous.get(id)?.has(action)) continue;
        if (!commands.has(action)) queueDeviceTap(id, action);
        pressedBy.set(action, id);
        lastPad = id;
        padInUse(true);
      }
    }
    for (const action of pressed) {
      if (commands.has(action)) command(action, pressedBy.get(action));
      else queueTap(action);
    }
  }

  function anchorStick(event) {
    const { left, top, width, height } = joystick.getBoundingClientRect();
    joystick.style.setProperty('--anchor-x', `${event.clientX - left - width / 2}px`);
    joystick.style.setProperty('--anchor-y', `${event.clientY - top - height / 2}px`);
  }

  function moveStick(event) {
    if (stick?.id !== event.pointerId) return;
    const { left, top, width, height } = joystick.getBoundingClientRect();
    const x = (event.clientX - left - width / 2) / (width / 2);
    const y = (event.clientY - top - height / 2) / (height / 2);
    const distance = Math.hypot(x, y);
    const directions = [];
    if (distance > deadZone) {
      if (Math.abs(x) > distance * .4) directions.push(x < 0 ? 'left' : 'right');
      if (Math.abs(y) > distance * .4) directions.push(y < 0 ? 'up' : 'down');
    }
    for (const direction of directions) {
      if (!stick.directions.includes(direction)) queueLocalTap(direction);
    }
    stick.directions = directions;
    const scale = Math.max(1, distance);
    thumb.style.setProperty('--stick-x', `${x / scale * (width - thumb.offsetWidth) / 2}px`);
    thumb.style.setProperty('--stick-y', `${y / scale * (height - thumb.offsetHeight) / 2}px`);
  }

  function release(id) {
    const input = pointers.get(id);
    if (!input) return;
    pointers.delete(id);
    if (stick?.id === id) {
      stick = undefined;
      joystick.style.removeProperty('--anchor-x');
      joystick.style.removeProperty('--anchor-y');
      thumb.style.removeProperty('--stick-x');
      thumb.style.removeProperty('--stick-y');
    } else if (![...pointers.values()].some(other => other.control === input.control)) {
      input.control.removeAttribute('data-active');
    }
    if (input.control.hasPointerCapture(id)) input.control.releasePointerCapture(id);
  }

  function reset() {
    keyboard.clear();
    clearTaps();
    for (const id of pointers.keys()) release(id);
  }

  window.addEventListener('keydown', event => {
    const action = mappings[event.code];
    if (!action || event.target?.tagName === 'INPUT' ||
      (event.target instanceof window.HTMLButtonElement && ['Enter', 'Space'].includes(event.code))) return;
    event.preventDefault();
    if (event.repeat) return;
    lastPad = null;
    if (commands.has(action)) command(action, 'keys');
    else {
      keyboard.set(event.code, action);
      queueLocalTap(action);
    }
  });
  // Touching the screen brings the on-screen controls back.
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') return;
    lastPad = null;
    padInUse(false);
  }, true);
  window.addEventListener('keyup', event => keyboard.delete(event.code));
  window.addEventListener('focus', () => { focused = true; });
  window.addEventListener('blur', () => { focused = false; reset(); pauseOnBlur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  for (const control of [zone, ...touch.querySelectorAll('[data-action]')]) {
    const action = control.dataset.action;
    control.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointers.has(event.pointerId) || (control === zone && stick)) return;
      event.preventDefault();
      try {
        control.setPointerCapture(event.pointerId);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        return;
      }
      pointers.set(event.pointerId, { control, action });
      if (control === zone) {
        // Menus keep the stick in place and take presses on it directly.
        if (event.target === zone) anchorStick(event);
        stick = { id: event.pointerId, directions: [] };
        moveStick(event);
      } else {
        control.setAttribute('data-active', '');
        queueLocalTap(action);
      }
    });
    control.addEventListener('lostpointercapture', event => {
      if (pointers.get(event.pointerId)?.control === control) release(event.pointerId);
    });
    if (action) control.addEventListener('click', event => { if (event.detail === 0) queueLocalTap(action); });
  }
  zone.addEventListener('pointermove', moveStick);
  window.addEventListener('pointerup', event => release(event.pointerId));
  window.addEventListener('pointercancel', event => release(event.pointerId));
  touch.addEventListener('contextmenu', event => event.preventDefault());
  return { held, tap, clearTaps, reset, pollGamepad, device, gamepads, rumble };
}

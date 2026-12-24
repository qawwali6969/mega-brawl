const mappings = {
  ArrowLeft: 'left', KeyA: 'left', ArrowUp: 'up', KeyW: 'up', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'attack', KeyZ: 'attack', Space: 'jump', KeyK: 'jump', KeyX: 'jump',
  ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyU: 'dodge',
  KeyL: 'special', KeyV: 'special', Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', KeyC: 'crt',
};
const commands = new Set(['start', 'pause', 'mute', 'crt']);
const deadZone = .3;
const gamepadButtons = {
  left: [14], right: [15], up: [12], down: [13], attack: [0, 2], jump: [1, 3],
  dodge: [4, 6], special: [5, 7], start: [9], pause: [8],
};

export function bindInput(touch, command, pauseOnBlur) {
  const document = touch.ownerDocument;
  const window = document.defaultView;
  const joystick = touch.querySelector('.joystick');
  const thumb = joystick.querySelector('.joystick-thumb');
  const keyboard = new Map();
  const pointers = new Map();
  const taps = new Map();
  let stick;
  let padActions = new Set();
  let focused = true;

  const tap = action => taps.get(action) ?? 0;
  const queueTap = action => taps.set(action, tap(action) + 1);
  const clearTaps = () => taps.clear();
  const held = action => stick?.directions.includes(action) ||
    (focused && !document.hidden && padActions.has(action)) ||
    [...keyboard.values()].includes(action) || [...pointers.values()].some(input => input.action === action);

  function pollGamepad() {
    let pads;
    try {
      pads = window.navigator?.getGamepads?.() ?? [];
    } catch {
      padActions.clear();
      return;
    }
    const next = new Set();
    for (const pad of pads) {
      if (!pad || pad.connected === false) continue;
      for (const [action, buttons] of Object.entries(gamepadButtons)) {
        if (buttons.some(index => pad.buttons[index]?.pressed)) next.add(action);
      }
      const [x, y] = pad.axes;
      if (x < -deadZone) next.add('left');
      if (x > deadZone) next.add('right');
      if (y < -deadZone) next.add('up');
      if (y > deadZone) next.add('down');
    }
    const pressed = [...next].filter(action => !padActions.has(action));
    padActions = next;
    if (!focused || document.hidden) return;
    for (const action of pressed) {
      if (commands.has(action)) command(action);
      else queueTap(action);
    }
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
      if (!stick.directions.includes(direction)) queueTap(direction);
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
    if (!action || (event.target instanceof window.HTMLButtonElement && ['Enter', 'Space'].includes(event.code))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (commands.has(action)) command(action);
    else {
      keyboard.set(event.code, action);
      queueTap(action);
    }
  });
  window.addEventListener('keyup', event => keyboard.delete(event.code));
  window.addEventListener('focus', () => { focused = true; });
  window.addEventListener('blur', () => { focused = false; reset(); pauseOnBlur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  for (const control of [joystick, ...touch.querySelectorAll('[data-action]')]) {
    const action = control.dataset.action;
    control.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointers.has(event.pointerId) || (control === joystick && stick)) return;
      event.preventDefault();
      try {
        control.setPointerCapture(event.pointerId);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        return;
      }
      pointers.set(event.pointerId, { control, action });
      if (control === joystick) {
        stick = { id: event.pointerId, directions: [] };
        moveStick(event);
      } else {
        control.setAttribute('data-active', '');
        queueTap(action);
      }
    });
    control.addEventListener('lostpointercapture', event => {
      if (pointers.get(event.pointerId)?.control === control) release(event.pointerId);
    });
    if (action) control.addEventListener('click', event => { if (event.detail === 0) queueTap(action); });
  }
  joystick.addEventListener('pointermove', moveStick);
  window.addEventListener('pointerup', event => release(event.pointerId));
  window.addEventListener('pointercancel', event => release(event.pointerId));
  touch.addEventListener('contextmenu', event => event.preventDefault());
  return { held, tap, clearTaps, reset, pollGamepad };
}

// Where the touch buttons sit. Arc: HIT in the corner, DODGE beside it, JUMP on the diagonal, SPEC out of the way.
export const LAYOUTS = ['arc', 'diamond', 'classic'];
const key = 'mega-brawl.buttons';

export function loadLayout(storage) {
  const [name, swapped] = String(storage.getItem(key) ?? '').split(':');
  return { name: LAYOUTS.includes(name) ? name : LAYOUTS[0], swapped: swapped === 'swapped' };
}

export function saveLayout(storage, { name, swapped }) {
  storage.setItem(key, name + (swapped ? ':swapped' : ''));
}

export function nextLayout(layout) {
  layout.name = LAYOUTS[(LAYOUTS.indexOf(layout.name) + 1) % LAYOUTS.length];
}

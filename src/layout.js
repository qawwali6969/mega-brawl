export const LAYOUTS = ['arc', 'retro', 'diamond', 'classic'];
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

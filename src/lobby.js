import { drawPortrait } from './actors.js';
import { MAX_PLAYERS } from './coop.js';

export function bindLobby(root, actions) {
  const document = root.ownerDocument;
  const find = selector => root.querySelector(selector);
  const code = find('#room-code');
  const link = find('.lobby-link');
  const copy = find('[data-coop="copy"]');
  const list = find('.lobby-players');
  let shown = '';
  // The menu choices a gamepad can reach; a room code cannot be typed with one.
  const choices = ['local', 'create', 'back'];
  const buttons = choices.map(name => find(`.lobby-menu [data-coop="${name}"]`));
  let chosen = 0;
  const highlight = () => buttons.forEach((button, i) => button.toggleAttribute('data-selected', i === chosen));
  highlight();

  function element(tag, properties) {
    return Object.assign(document.createElement(tag), properties);
  }

  function slot(player, index) {
    const item = element('li', { className: player ? 'slot' : 'slot empty' });
    item.append(element('b', { textContent: index + 1 + 'P' }));
    if (!player) {
      item.append(element('span', { textContent: 'OPEN' }));
      return item;
    }
    const art = element('canvas', { width: 64, height: 64 });
    drawPortrait(art.getContext('2d'), player.sprite, 0, 0);
    const choice = element('div', { className: 'choice' });
    const arrow = (label, step) => element('button', {
      type: 'button', textContent: label, ariaLabel: `${step < 0 ? 'Previous' : 'Next'} fighter for player ${index + 1}`,
      hidden: !player.editable,
      onclick: () => {
        actions.cycle(player.id, step);
        actions.done();
      },
    });
    choice.append(arrow('◀', -1), element('strong', { textContent: player.name }), arrow('▶', 1));
    item.append(art, choice, element('span', { textContent: player.source }));
    return item;
  }

  for (const button of root.querySelectorAll('[data-coop]')) {
    button.addEventListener('click', () => {
      const action = button.dataset.coop;
      if (action === 'copy') {
        link.select();
        document.defaultView.navigator.clipboard?.writeText(link.value)
          .then(() => { copy.textContent = 'LINK COPIED'; }, () => {});
        return;
      }
      actions[action]();
      actions.done();
    });
  }
  find('.join').addEventListener('submit', event => {
    event.preventDefault();
    actions.join(code.value);
    actions.done();
  });

  return {
    move(step) {
      chosen = (chosen + step + choices.length) % choices.length;
      highlight();
    },
    selected: () => choices[chosen],
    render(model) {
      const next = JSON.stringify(model);
      if (next === shown) return;
      shown = next;
      root.hidden = !model.open;
      if (!model.open) {
        chosen = 0;
        highlight();
      }
      find('.lobby-status').textContent = model.status;
      find('.lobby-menu').hidden = model.view !== 'menu';
      find('.lobby-room').hidden = model.view !== 'room';
      find('.invite').hidden = !model.code;
      find('.lobby-code').textContent = model.code ?? '';
      if (link.value !== model.link) {
        link.value = model.link;
        copy.textContent = 'COPY INVITE LINK';
      }
      list.replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, index) => slot(model.players[index], index)));
      find('[data-coop="joinKeys"]').hidden = !model.canJoinKeys;
      const start = find('[data-coop="start"]');
      start.hidden = model.type === 'guest';
      start.disabled = !model.canStart;
      start.textContent = model.canStart ? 'START' : 'NEED 2 PLAYERS';
    },
  };
}

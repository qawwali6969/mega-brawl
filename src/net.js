import { MAX_PLAYERS, MIN_PLAYERS, addPlayer, cycleHero, makeCode, remoteInput, removePlayer } from './coop.js';

const ROOM_PREFIX = 'mega-brawl-room-';
const CONNECT_TIMEOUT = 15000;
const BUFFER_LIMIT = 1 << 19;

let loading;
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    script.onload = () => resolve(window.Peer);
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('PeerJS failed to load'));
    };
    document.head.append(script);
  });
  return loading;
}

function parse(data) {
  try {
    const message = JSON.parse(data);
    return message && typeof message === 'object' ? message : {};
  } catch {
    return {};
  }
}

function send(connection, message) {
  if (connection?.open) connection.send(JSON.stringify(message));
}

// The host owns the roster and the simulation; guests only ever send controls.
export function hostSession(Peer, events, random = Math.random) {
  const players = [{ id: 'host', pick: 0 }];
  const guests = new Map();
  let peer;
  let playing = false;
  let closed = false;
  let attempts = 0;

  function announce() {
    for (const [id, guest] of guests) send(guest.connection, { t: 'roster', players, you: id, playing });
    events.roster(players);
  }

  function drop(id) {
    if (!guests.delete(id) || closed) return;
    removePlayer(players, id);
    announce();
  }

  function accept(connection) {
    const id = connection.peer;
    connection.on('open', () => {
      if (playing || players.length >= MAX_PLAYERS || !addPlayer(players, id)) {
        send(connection, { t: 'refused', why: playing ? 'GAME ALREADY STARTED' : 'ROOM IS FULL' });
        setTimeout(() => connection.close(), 500);
        return;
      }
      guests.set(id, { connection, input: remoteInput() });
      announce();
    });
    connection.on('data', data => {
      const guest = guests.get(id);
      if (guest?.connection !== connection) return;
      const message = parse(data);
      if (message.t === 'input') guest.input.receive(message);
      else if (message.t === 'pick' && !playing && cycleHero(players, id, message.step)) announce();
      else if (message.t === 'pause' && playing) events.pause(id);
      else if (message.t === 'bye') {
        drop(id);
        connection.close();
      }
    });
    const gone = () => { if (guests.get(id)?.connection === connection) drop(id); };
    connection.on('close', gone);
    connection.on('error', gone);
  }

  function open() {
    const code = makeCode(random);
    let opened = false;
    const current = peer = new Peer(ROOM_PREFIX + code);
    current.on('open', () => {
      if (opened) return;
      opened = true;
      events.open(code);
    });
    current.on('connection', accept);
    current.on('error', error => {
      if (closed || current !== peer || opened) return;
      current.destroy();
      if (error.type === 'unavailable-id' && ++attempts < 5) open();
      else events.error('COULD NOT CREATE A ROOM');
    });
    // Losing the signalling server only blocks new joins, so keep trying to get it back.
    current.on('disconnected', () => setTimeout(() => {
      if (!closed && opened && !current.destroyed && current.disconnected) current.reconnect();
    }, 3000));
  }
  open();

  return {
    players,
    input: id => guests.get(id)?.input,
    cycle(step) {
      if (!playing && cycleHero(players, 'host', step)) announce();
    },
    start() {
      if (players.length < MIN_PLAYERS) return false;
      playing = true;
      announce();
      return true;
    },
    lobby() {
      playing = false;
      announce();
    },
    clearTaps() {
      for (const guest of guests.values()) guest.input.clearTaps();
    },
    sendState(state) {
      const data = JSON.stringify({ t: 'state', state });
      for (const { connection } of guests.values()) {
        // A slow guest skips frames instead of falling further behind.
        if (connection.open && !(connection.dataChannel?.bufferedAmount > BUFFER_LIMIT)) connection.send(data);
      }
    },
    close() {
      closed = true;
      peer.destroy();
    },
  };
}

export function guestSession(Peer, code, events) {
  const peer = new Peer();
  let connection;
  let closed = false;
  const timeout = setTimeout(() => fail('COULD NOT CONNECT TO THE ROOM'), CONNECT_TIMEOUT);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    send(connection, { t: 'bye' });
    peer.destroy();
  }

  function fail(why) {
    if (closed) return;
    close();
    events.closed(why);
  }

  peer.on('open', () => {
    if (connection || closed) return;
    connection = peer.connect(ROOM_PREFIX + code, { reliable: true, serialization: 'raw' });
    connection.on('data', data => {
      if (closed) return;
      const message = parse(data);
      if (message.t === 'roster') {
        clearTimeout(timeout);
        events.roster(message.players, message.you, message.playing);
      } else if (message.t === 'state') events.state(message.state);
      else if (message.t === 'refused') fail(message.why);
    });
    connection.on('close', () => fail('THE HOST LEFT THE GAME'));
    connection.on('error', () => fail('CONNECTION LOST'));
  });
  peer.on('error', error => fail(error.type === 'peer-unavailable' ? 'ROOM NOT FOUND' : 'CONNECTION FAILED'));

  return {
    send: message => send(connection, message),
    close,
  };
}

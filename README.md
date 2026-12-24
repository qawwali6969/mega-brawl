# mega-brawl
Mega Brawl 16-bit beat 'em up web game (GitHub Pages)

Play in landscape. On touchscreens, tap to start, choose a fighter, then tap the card again or press HIT. Use the on-screen stick and buttons to move, hit, jump, dodge and use your fighter's special. Turning the screen upright pauses an active fight until you rotate back.

Keyboard: Enter to start, arrows or WASD to move, J/Z to hit, Space/K/X to jump, Shift/U to dodge, L/V for special, and P/Esc to pause. Boss dialogue advances with hit, jump, special, Enter, gamepad Start or a tap.

## Co-op (2–3 players)

Press **2–3 PLAYER CO-OP** on the title screen (or gamepad Select). Each player takes a different fighter and has their own three lives; score and combo are shared.

- **Local:** choose LOCAL CO-OP, then press HIT on each gamepad (the keyboard/touchscreen counts as one more player). Left/right changes fighter, DODGE leaves, Start begins.
- **Online:** CREATE ROOM, then share the 5-character code or the invite link (`?room=CODE`). Friends use JOIN BY CODE. The host's browser runs the game and guests send only their controls, so it works on static hosting. Keep the host tab visible: hiding it pauses the game.

- **Revive:** Stand beside a downed teammate until their revive bar fills. Reviving saves their life; if time runs out or everyone goes down, fallen players lose a life.
- **Team Special:** Use your specials almost together while standing near each other to launch a screen-wide Team Super. Ordinary special costs still apply.

Online play uses WebRTC through [PeerJS](https://peerjs.com) 1.5.5 (MIT, vendored in `vendor/`) and its free public signalling server; very strict networks may not be able to connect.

Tests: `node --test`

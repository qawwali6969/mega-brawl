# mega-brawl
Mega Brawl 16-bit beat 'em up web game (GitHub Pages)

Play in landscape. On touchscreens, tap to start, choose a fighter, then tap the card again or press HIT. In a fight, press anywhere in the lower left and drag to move: the stick appears under your thumb. In the default ARC, the big red HIT anchors the bottom right, blue JUMP is directly to its left, green DODGE is up and left of HIT, and the smallest button, gold SPEC, is at the top. In the pause menu, BUTTONS cycles through ARC, RETRO (the previous order, with DODGE beside HIT), DIAMOND (gamepad-style), and CLASSIC. JUMP / DODGE swaps those two actions in any preset; both settings are remembered. Turning the screen upright pauses an active fight until you rotate back.

Keyboard: Enter to start, arrows or WASD to move, J/Z to hit, Space/K/X to jump, Shift/U to dodge, L/V for special, and P/Esc to pause. Dodge just before a hit lands for a PERFECT dodge: time slows and your super meter fills. Keep hitting for a four-hit combo. Tap left or right twice, then hit, for a dash attack. Walk into a foe to grab, then hit to throw them into the crowd; keep holding toward them to land two close strikes first. Boss dialogue advances with hit, jump, special, Enter, gamepad Start or a tap.

Gamepad (standard layout): Start or A on PRESS START and the title, D-pad or left stick to move (tap a side twice, then hit, for a dash), A/X to hit, grab and throw, B/Y to jump, LB/LT to dodge, RB/RT for special and Super, Start to pause and Select to pause or leave a lobby. In menus A confirms and B goes back. Heavy hits and explosions rumble pads that support it. Using a pad hides the on-screen touch controls; touching the screen brings them back. Unplugging a pad mid-fight pauses. Typing a room code needs a keyboard or touchscreen.

Each story stage crosses three areas: two short fights in the first, a named **mini-boss** and his gang in the middle of the second, and one last fight in the third. **GO** points on to the next fight, with crates and barrels to break on the way. After the last fight the street is quiet: eat, pick a weapon, then face the boss. Pits, live floor tiles, explosive barrels and trains get thicker in the later stages.

Break crates and barrels for food, gold and weapons. HIT swings the one you hold; a knockdown makes you drop it.

- **Lead pipe:** quick and long. Hit twice in rhythm and the second swing smashes foes to the floor.
- **Baseball bat:** slow, but it breaks guards, sends foes flying into each other and knocks thrown weapons back.
- **Knives:** thrown at a distance; close up, HIT stabs for more damage and ignores guards. Pick a missed knife up again.

Each new life drops in from above: the landing knocks down every enemy on screen, and you can't be hurt for three seconds after it.

Lost all three lives? A **CONTINUE?** countdown runs from 9. Hit, Jump, Special, Enter or Start drops in a coin, and the same button again puts you back in the fight with three fresh lives. You can also tap or click INSERT COIN and CONTINUE, or add coins with 5 or gamepad Select. Dodge or Backspace skips a number. Continuing resets the score; the high-score table counts your best single credit.

Vary your attacks: after six plain HITs in a row, foes and bosses facing you start to block and answer back. Repeating the same directional strike is read even sooner. A grab, throw, jump kick, dash attack, special or perfect dodge makes you hard to read again. Captains (gold ring, last wave of some fights) read you after four, and drop food. Some fights show a SPEED BONUS timer: clear them in time for points and gold.

Four enemies need their own answer:

- **Scarlet (lasher):** her chain drags you in for a kick. Sidestep it, get close, or dodge before the kick.
- **Pyro (bomber):** his firebomb lands on the marked spot and burns. Step off the marker, or jump the flames, and rush him while he gloats.
- **Turbo (skater):** he rams past you, brakes, and comes back along your new lane.
- **Kenji (ronin):** light hits on his raised sword get countered. Grab him or use a finisher.

After choosing a solo fighter, choose a mode and difficulty. Use up/down to switch rows, left/right to pick an option, and Hit, Jump, or Enter/Start to confirm. On a touchscreen, tap each option and then the confirmation button.

- **Story:** Choose an unlocked stage; on touchscreens, tap it twice. Clearing a stage unlocks the next one on this browser.
- **Boss Rush:** Fight all eight bosses in order, with a chance to pick up food between fights.
- **Survival:** Fight endless waves of escalating enemies and periodic bosses. Survival has a separate high-score table that records your wave and difficulty.

Normal uses the classic balance. On Hard and Mania, enemies attack more often, move faster, and hit harder. Co-op retains the classic Story rules.

- **After Stage 2 — Car Smash:** land hits, jump attacks, and specials before the 30-second timer expires.
- **After Stage 5 — Hoverbike Run:** steer up/down between lanes, jump low barriers, and hit rival bikers. Dodge or Special boosts the bike. Shields are separate from campaign lives, and both bonus stages add their points to the campaign score.

To practice either bonus stage without affecting campaign progress or high scores, open `?bonus=car` or `?bonus=hoverbike`.

When your score makes the top five, use up/down to change each initial and left/right to switch letters. Hit or Jump advances to the next letter (or saves on the third), Dodge or Backspace moves back one letter, and Enter/Start or the on-screen SAVE button saves your score.

## Co-op (2–3 players)

Press **2–3 PLAYER CO-OP** on the title screen (or gamepad Select). Each player takes a different fighter and has their own three lives; score and combo are shared.

- **Local:** choose LOCAL CO-OP, then press HIT on each gamepad (the keyboard/touchscreen counts as one more player). Left/right changes fighter, DODGE leaves, Start begins.
- **Online:** CREATE ROOM, then share the 5-character code or the invite link (`?room=CODE`). Friends use JOIN BY CODE. The host's browser runs the game and guests send only their controls, so it works on static hosting. Keep the host tab visible: hiding it pauses the game.

- **Revive:** Stand beside a downed teammate until their revive bar fills. Reviving saves their life; if time runs out or everyone goes down, fallen players lose a life.
- **Team Special:** Use your specials almost together while standing near each other to launch a screen-wide Team Super. Ordinary special costs still apply.

Online play uses WebRTC through [PeerJS](https://peerjs.com) 1.5.5 (MIT, vendored in `vendor/`) and its free public signalling server; very strict networks may not be able to connect.

Voices are CC0 recordings, listed in [assets/audio/CREDITS.md](assets/audio/CREDITS.md).

Drawing or adding sprites: see [assets/SPRITES.md](assets/SPRITES.md).

Tests: `node --test`

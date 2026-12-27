# Sprite guide

The game draws at 320x224. Heroes and regular enemies stand 51-64 px tall, bosses 68-72 px, all facing right.

## What makes a frame read as 16-bit

- **Draw poses, never rotate them.** A rotated standing frame keeps the light on the wrong side and floats above the floor. Knockdowns used to be the hurt frame turned 90 degrees; every fighter now has its own.
- **Change the silhouette.** Fill the frame with black: windup, impact and recoil must still be three different shapes.
- **Snap, then hold.** Use one frame of anticipation, go almost straight to impact, hold impact longest, then follow through. More in-betweens make a punch softer.
- **One palette per fighter, at most 64 colors.** Reduce new frames to the existing sheet's palette, or colors shimmer between poses.
- **Dark rim, light from above.** Keep the outline one pixel wide and darker than the fill.
- **Plant the feet.** The anchor is the sole of the foot on the floor. If it drifts, the fighter slides.
- **Keep effects off the body.** Slashes, flames and sparks are separate frames, so they can be retinted and layered.

## Frames per fighter

| Animation | Frames | Used for |
| --- | --- | --- |
| `idle` / `walk` | 2 / 6 | breathing, movement (`jumper` walks in 4; `lasher`, `bomber`, `skater` and `ronin` in 8) |
| `attack` (standard enemies) | 4 | windup, swing, impact, follow-through |
| `coil`, `drive`, `brake` (enemies and bosses) | 1 each | last eight ticks of the tell, extension, recoil |
| `crouch` (leaping bosses) | 1 | compress before takeoff |
| `jab`, `cross`, `hook`, `finish`, `blitz`, `throw`, `special`, `upper`, `low`, `power` | 6 each | windup, swing, impact, overshoot, recoil, reset |
| `attack` (`lasher`, `bomber`, `skater`, `ronin`) | 7 | timed per move by `attackFrames` in `src/actors.js` |
| `jump`, `dive`, `dodge`, `land` (heroes) | 3, 6, 3, 1 | rise, tuck and fall; jump attack; roll; touching down |
| `knee` (heroes) | 6 | striking a grabbed foe |
| `hurt` / `gut` | 1 / 1 | head snap / body blow |
| `fly`, `down`, `rise` | 1 each | airborne, flat on the floor, getting up |

## Adding reaction frames

1. Give the image generator the fighter's `idle` and `hurt` frames, enlarged with nearest-neighbor, as the reference.
2. Ask for one row of five separate figures on flat magenta: neutral stance, gut hit, airborne knockback, lying flat, get-up on one knee. The neutral stance sets the scale.
3. Save it as `assets/raw/<name>_react.png` (not committed) and run `python3 assets/generate_reactions.py`. It scales, outlines, matches the palette and packs the row without moving existing frames.
4. Run `node --test` and look at the frame in the game at 320x224, not at the generator's size.

## Hero moves

Use the packed hero sheets and manifest as the source for six-cel attacks. The third cel lands on the damage tick; the first `power` cel doubles as the charging stance. Keep ribbon paths in `src/vfx.js` aligned with the moving limb. The older generator below builds shorter sequences, so do not run it over the finished sheets.

`assets/generate_moves.py` packs `hook`, `blitz`, `knee`, `dive`, `throw`, `dodge`, `jump` and `land` from four 4x2 raw sheets per hero: `<hero>_strikes.png`, `_charge.png`, `_throws.png` and `_moves.png` in `assets/raw` (not committed). The first figure of each must be the neutral stance, because it sets the scale; a sheet without one makes the hero grow or shrink between poses. Run it after `generate_grabs.py` and before `generate_armed.py`, which lines its frames up with these.

## Grab poses

A held foe is drawn in its `hurt` frame just behind the hero, so the `grab` fists must close on its collar. Give the generator the hero's `idle` frame and ask for two figures on flat magenta: the neutral stance, then the hold with straight arms and closed fists. Save it as `assets/raw/<hero>_grab.png` (not committed), run `python3 assets/generate_grabs.py` and set `hold` in `heroes` (`src/entities.js`) to the reach from the feet to the fists.

## Weapon poses

`<hero>_armed.png` draws each hero with every weapon in hand: ready, walking, jumping, dodging and attacking. `drawActor` uses it while a weapon is held or swung; grabs and hits still use the unarmed sheet. `steps` in `weapons` (`src/entities.js`) lists the ticks at which an attack moves to its next frame.

The three raw sheets per hero and weapon are described at the top of `assets/generate_armed.py`. For the walk and movement sheets, give the generator the existing frames enlarged five times and ask only for the weapon to be added, so the frames line up. Then run `python3 assets/generate_armed.py`. Poses without a raw sheet keep their packed frames.

## Stage areas

A stage crosses three areas (`areas` in `src/levels.js`). The first uses `near.png`; the others use `near1.png` and `near2.png` over the same sky, skyline and street. To redo one, give the generator the stage's `near.png` as the style reference and ask for a 3:1 strip on one ground line with a transparent sky, no lettering, and the same full-height pillar at both ends: the strip repeats, and the pillar hides the join with the area before. Save it as `assets/raw/area_<stage>_<1|2>.png` (not committed), then run `python3 assets/prepare_areas.py`.

## Stage landmarks

Each stage has two set pieces on the near layer, drawn by `src/landmarks.js`. Generate them with the stage's `near.png` as the style reference: one object in side view, base flat, no lettering (the game writes it on blank plates with `pixelText`), on flat magenta. Save as `assets/raw/landmark_<stage>_<0|1>.png` (not committed), then run `python3 assets/generate_landmarks.py` and `python3 assets/gen_art.py`. The first keys, scales and animates the raw art into `assets/sprites/landmarks/`; its crop boxes are in raw or output pixels, so check them after replacing an image.

## Continue screen

`assets/sprites/continue.png` holds the countdown digits, title, coin, coin door and a beaten portrait per fighter. Save raw sheets on flat magenta as `assets/raw/continue_<logo|digits|portraits|coin>.png` (not committed), then run `python3 assets/generate_continue.py`. A new fighter needs a `beaten_<name>` portrait; use the healthy portrait as the reference.

## Enemy moves

Use the packed sheets as the source, not the older generators. The extra poses are appended below the original rows. `moveFrame` layers the accents in `src/enemy-motion.js` over the base sequence and selects signature strips like Iron Warden's guard or Rail Crusher's spin. Keep these and the ribbons in `src/vfx.js` on the same clock: the timer shown after a hit is one tick lower than the timer in the damage check.

## Next art worth making

- A two-frame turn for bosses, which currently flip instantly.

## Hit effects and combat words

`assets/sprites/fx` holds the drawn hits, slashes, auras, explosion and words. To redo one, save the new sheet as `assets/raw/fx_<sheet>.png` with a transparent background (not committed), check its grid at the top of `assets/prepare_effects.py`, then run `python3 assets/prepare_effects.py` and `python3 assets/gen_art.py`.

- Draw recolored effects in the five flat tones listed there; `gen_fx.py` swaps them for each palette.
- Never scale an effect at run time. Add a `_large` or `_small` strip instead, or its pixels stop matching the fighters.
- Every combat word is its own sprite. A new callout needs a `call_<word>.png`; a status word without a `label_<word>.png` falls back to the pixel font.

## Boot and title

`assets/sprites/title` holds the SEGA wordmark sweep, the game logo with its shine, and the title key art. To redo one, save the large paintings as `sega.png`, `logo.png` (flat magenta background) and `keyart.png` in `assets/raw/title` (not committed), then run `python3 assets/prepare_title.py assets/raw/title`. The boot voice in `assets/audio/sega.wav` comes from `python3 assets/generate_voice.py`. Fighter voices are packed by `python3 assets/prepare_voices.py`; see `assets/audio/CREDITS.md`.

## Touch controls

The combat arc uses inline SVG icons in `index.html`; `style.css` lays out all presets and draws the joystick. Other presets and menus use the button sheet in `assets/sprites/touch`. To redo the sheet, save a transparent sheet as `assets/raw/touch_buttons.png` (four columns: hit, jump, special, dodge; released row above pressed row; not committed), then run `python3 assets/prepare_touch.py`. It adds the button lettering from the game font.

## Browser and home-screen icons

`favicon.ico` and `assets/icons` are cut from two square paintings: `icon.png`, and `maskable.png` with the head and fist inside the central 80% circle that Android may crop to. To redo them, save both in `assets/raw/icons` (not committed), then run `python3 assets/prepare_icons.py assets/raw/icons`. Every size is redrawn on its own pixel grid and enlarged by whole pixels.

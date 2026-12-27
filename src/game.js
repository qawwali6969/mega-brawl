import { frame as artFrame, image, meter, panel, spr, veil } from './art.js';
import { advanceBossIntro, typedLength, updateDialogue, wrap } from './dialogue.js';
import { chant, loadChant, loadVoices, muted, sound, startMusic, stopMusic, toggleMute, unlockAudio } from './audio.js';
import { comboSheet, drawActor, drawBossPortrait, drawContinueArt, drawEnemyFx, drawPortrait, drawSheetFrame, enemyFaces, enemyNames, spritesReady } from './actors.js';
import { TELL_FLASH } from './enemy-motion.js';
import { BOOT_TICKS, SEGA_TICKS, drawBoot, loadBootArt } from './boot.js';
import { bonusArtReady, createBonus, drawBonus, nextBonusAfterStage, updateBonus } from './bonus.js';
import { drawCombo } from './combo.js';
import { hurryCount, insertCoin, makeCoinSlot, spendCredit, startCountdown, updateCountdown } from './continue.js';
import { addPlayer, cycleHero, inputSender, inviteLink, normalizeCode, packWorld, removePlayer, unpackWorld, MIN_PLAYERS, MAX_PLAYERS } from './coop.js';
import { COMBO_TICKS, REVIVE_HOLD, REVIVE_TICKS, SHOCK_TICKS, canCollectDrop, clamp, comboRank, coordinateEnemies, dropIn, heroes, makeEnemy, makeHero, party, scoreBonuses, shockSize, spriteInset, updateEnemy, updateHero, updateProjectile, updateRevives, updateShockwave, updateTeamSpecial, weaponMoves, weapons } from './entities.js';
import { PIT_FALL_TICKS, drawHazardEffect, drawHazardFloors, drawHazardObject, drawHazardWarnings, isHazardEffect, makeStageHazards, pitFallClip, updateHazards } from './hazards.js';
import { bindInput } from './input.js';
import { ARENA_L, ARENA_R, BOTTOM, MIN_VIEW_W, SAFE_L, SAFE_R, TOP, VIEW_H, VIEW_W, areaAt, cameraLead, setView, stages } from './levels.js';
import { bindLobby } from './lobby.js';
import { advanceArena, arenaFight, BOSS_RUSH_STAGES, DIFFICULTIES, GAME_MODES } from './modes.js';
import { guestSession, hostSession, loadPeer } from './net.js';
import { fontReady, pixelText, pixelWidth } from './pixels.js';
import { canStartStage, loadUnlockedStages, moveStagePick, stageColumns, unlockNextStage } from './progress.js';
import { availableSpawnPoints, drawDawn, drawStage, initialStageReady, stageSpawnLayout, triggerSpawnPoint, updateSpawnPoints } from './scenery.js';
import { cycleInitial, defaultInitials, isHighScore, isSurvivalHighScore, loadBest, loadScores, loadSurvivalBest, loadSurvivalScores, moveInitialSlot, normalizeInitials, recordScore, recordSurvivalScore } from './scores.js';
import { fillShakeGap, impactShake, landingShake, makeShake, startShake, updateShake } from './shake.js';
import { items, shadow } from './sprites.js';
import { actorVfx, strikeColors, addCallout, bossPalettes, drawAttackLane, drawCallout, drawEffect, drawHit, drawTeamSuper, labelSprite, palettes, vfxFrames } from './vfx.js';
import { voiceCues } from './voices.js';
import { loadLayout, nextLayout, saveLayout } from './layout.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
ctx.imageSmoothingEnabled = false;
const screen = document.querySelector('#screen');
const rotateOverlay = document.querySelector('#rotate-overlay');
const pauseButton = document.querySelector('[data-key="pause"]');
const leaveButton = document.querySelector('[data-key="leave"]');
const crtButton = document.querySelector('[data-key="crt"]');
const crtStatus = document.querySelector('#crt-status');
const waveGap = 42;
const arenaBreakTicks = 180;
const stageIntroTicks = 105;
const bossIntroTicks = 90;
const bannerTicks = 84;
const finisherFlashTicks = 9;
const focusTicks = 150;
const chantTick = 15;
// Browsers keep audio locked until the first press, so the boot sequence waits for one to be heard.
let mode = 'power';
let bootTick = 0;
let bootChimed = false;
let hushChant;
let chantWait = 150;
let titleTick = 0;
let bootArt;
loadBootArt().then(art => { bootArt = art; }, error => console.warn('Boot sprites unavailable', error));
loadChant().catch(error => console.warn('Boot voice unavailable', error));
loadVoices().catch(error => console.warn('Voices unavailable', error));
let portrait = false;
let portraitPaused = false;
const roster = Object.keys(heroes);
let pick = 0;
const gameModes = Object.keys(GAME_MODES);
const difficulties = Object.keys(DIFFICULTIES);
let optionsRow = 0;
let modePick = 0;
let difficultyPick = 0;
let stagePick = 0;
let tappedStage = null;
let unlockedStages = 1;
let initialsEntry;
const sessionScores = new Map();
const storage = {
  getItem(key) {
    try { return window.localStorage.getItem(key); } catch { return sessionScores.get(key) ?? null; }
  },
  setItem(key, value) {
    sessionScores.set(key, value);
    try { window.localStorage.setItem(key, value); } catch {}
  },
};
const crtKey = 'mega-brawl.crt';
let crt = storage.getItem(crtKey) !== 'off';
function applyCrt() {
  screen.classList.toggle('clean', !crt);
  crtStatus.textContent = crt ? 'ON' : 'OFF';
  crtButton.setAttribute('aria-pressed', String(crt));
}
applyCrt();
const buttonLayout = loadLayout(storage);
const layoutButton = document.querySelector('[data-key="layout"]');
const swapButton = document.querySelector('[data-key="swap"]');
function applyLayout() {
  screen.dataset.layout = buttonLayout.name;
  screen.toggleAttribute('data-swapped', buttonLayout.swapped);
  layoutButton.querySelector('b').textContent = buttonLayout.name.toUpperCase();
  swapButton.querySelector('b').textContent = buttonLayout.swapped ? 'SWAPPED' : 'NORMAL';
  swapButton.setAttribute('aria-pressed', String(buttonLayout.swapped));
}
applyLayout();
let scores = loadScores(storage);
let survivalScores = loadSurvivalScores(storage);
let clock = 0;
let world;
let bonusPractice = false;
// null when playing alone, otherwise a local, host or guest session.
let coop = null;
let notice = '';
let nudge = false;
let attempt = 0;
let track = null;
const coinSlot = makeCoinSlot();
// The current playthrough: continues used, and the best score made on a single credit.
let run = { continues: 0, best: 0 };
let lostTrack = null;
const outbox = [];
const playerColors = ['#ffd272', '#8cf1bb', '#ff9aad'];
const nobody = () => false;
const noTaps = () => 0;

const team = () => party(world);

function cue(name) {
  sound(name);
  feel(name);
  if (coop?.type === 'host') outbox.push(name);
}

// In a local team every player's pad shakes; otherwise only the pad in use.
function feel(name) {
  rumble(name, coop?.type === 'local' ? coop.players.map(player => player.id) : undefined);
}

function music(stage, boss = false) {
  track = { stage, boss };
  startMusic(stage, boss);
}

function hush() {
  track = null;
  stopMusic();
}

function score(amount) {
  world.score += amount;
}

// The whole team is out of lives.
function wipeOut() {
  lostTrack = track;
  hush();
  startCountdown(coinSlot);
  world.coinSlot = coinSlot;
  mode = 'continue';
  reset();
  coop?.session?.clearTaps();
}

function addCoin() {
  if (insertCoin(coinSlot)) cue('coin');
}

function continueRun() {
  if (!spendCredit(coinSlot)) return;
  run.continues++;
  run.best = Math.max(run.best, world.score);
  world.score = 0;
  world.continues = run.continues;
  for (const hero of [...team()]) {
    // Someone who fell long ago would otherwise drag the camera back to them.
    hero.x = clamp(hero.x, world.camera + ARENA_L + 34, world.camera + VIEW_W - ARENA_R - 34);
    respawn(hero, 3);
  }
  world.projectiles = world.projectiles.filter(projectile => projectile.owner === 'hero');
  world.particles = world.particles.filter(particle => particle.sprite !== 'shock');
  Object.assign(world, { freeze: 0, slowMo: 0, shake: makeShake(), flash: finisherFlashTicks });
  world.resetCombo();
  reset();
  coop?.session?.clearTaps();
  mode = 'play';
  if (lostTrack) music(lostTrack.stage, lostTrack.boss);
  cue('continue');
}

const pressCoinSlot = () => coinSlot.credits ? continueRun() : addCoin();

function continueStep() {
  const inputs = coop ? team().map(controls) : [{ tap }];
  const tapped = (...actions) => inputs.some(input => actions.some(action => input?.tap(action)));
  const pressed = tapped('attack', 'jump', 'special');
  // B is both jump and back, and a press that feeds the slot must not also skip a number.
  const hurried = tapped('dodge') || (!pressed && tapped('back'));
  clearTaps();
  coop?.session?.clearTaps();
  if (pressed) {
    pressCoinSlot();
    if (mode !== 'continue') return;
  }
  const change = (hurried && hurryCount(coinSlot)) || updateCountdown(coinSlot);
  if (change === 'over') {
    finish(false);
    cue('ko');
  } else if (change) cue('count');
}

function finish(victory) {
  hush();
  if (!victory) cue('voice:announcer.over');
  world.score = Math.max(world.score, run.best);
  if (world.arena?.mode === 'bossRush') return showEnding(victory);
  if (world.arena?.mode === 'survival') {
    survivalScores = loadSurvivalScores(storage);
    world.newHigh = isSurvivalHighScore(survivalScores, world.score);
  } else {
    scores = loadScores(storage);
    world.newHigh = isHighScore(scores, world.score);
  }
  if (world.newHigh && coop?.type !== 'guest') {
    initialsEntry = { victory, letters: defaultInitials, slot: 0 };
    mode = 'initials';
    reset();
  } else showEnding(victory);
}

function showEnding(victory) {
  if (world.arena?.mode === 'survival') world.best = loadSurvivalBest(storage, survivalScores);
  else if (!world.arena) world.best = loadBest(storage, scores);
  mode = victory ? 'victory' : 'over';
  reset();
}

function saveInitials() {
  const { victory, letters } = initialsEntry;
  const entry = { hero: world.hero.sprite, score: world.score, initials: letters };
  if (world.arena?.mode === 'survival') {
    survivalScores = recordSurvivalScore(storage, { ...entry, wave: world.arena.round, difficulty: world.difficulty });
  } else scores = recordScore(storage, { ...entry, stage: world.stageIndex + 1, victory });
  initialsEntry = undefined;
  showEnding(victory);
  sound('confirm');
}

const spawns = [[47, 179], [70, 153], [70, 206]];
const freshHero = player => ({ ...player, hp: 100, lives: 3, weapon: null, superMeter: 0 });

function load(stageIndex, lineup, points = 0, totalDefeated = 0, maxCombo = 0, difficulty = 'normal', arena = null) {
  const stage = stages[stageIndex];
  const fighters = lineup.map(({ id, pick, hp, lives, weapon, superMeter }, slot) => {
    const hero = makeHero(...spawns[slot], roster[pick]);
    return Object.assign(hero, { id, slot, hp, lives, weapon, superMeter, out: !lives });
  });
  world = {
    hero: fighters[0], ...(fighters.length > 1 ? { heroes: fighters } : {}),
    stage, stageIndex, arena, difficulty, continues: run.continues, score: points, totalDefeated, sound: cue, tick: 0, camera: 0, nextZone: 0, nextAmbush: 0, area: 0, rested: false, hint: null, banner: null,
    intro: arena ? 0 : stageIntroTicks, bossIntro: 0, lock: arena ? {} : null, goFrom: null, enemies: [],
    props: arena ? [] : stage.props.map(([x, y, sprite, loot]) => ({ x, y, z: 0, sprite, loot })),
    hazards: arena ? [] : makeStageHazards(stage),
    spawnPoints: arena ? [] : stageSpawnLayout(stageIndex),
    drops: [], particles: [], projectiles: [], freeze: 0, slowMo: 0, flash: 0, shake: makeShake(),
    combo: 0, comboTimer: 0, maxCombo, defeated: 0, dialogue: null, ghostHP: fighters[0].hp, ghostBoss: 0,
    focus: null, focusEnemy: null,
    readCombo() {
      if (world.warned) return;
      world.warned = true;
      hint('THEY READ YOUR COMBO: GRAB, JUMP OR DASH');
    },
    focusOn(enemy) {
      if (enemy.boss || enemy.title) return;
      const ghost = world.focusEnemy === enemy && world.focus ? world.focus.ghost : enemy.maxHP;
      world.focusEnemy = enemy;
      world.focus = { kind: enemy.kind, elite: enemy.elite, hp: enemy.hp, maxHP: enemy.maxHP, ghost, timer: focusTicks };
    },
    thud(actor) {
      world.particle('dust', actor.x - 9, actor.y, 2);
      world.particle('dust', actor.x + 9, actor.y, 2);
      startShake(world.shake, landingShake(actor));
      cue(actor.thrownBy ? 'crash' : 'thud');
    },
    callout(word, x, y, z) { addCallout(world.particles, word, x, y, z); },
    impact(x, y, z, sprite, freeze, effect, way, sound = effect, fighter) {
      world.freeze = Math.max(world.freeze, freeze);
      startShake(world.shake, impactShake(freeze, sound));
      world.particle(sprite, x, y, z, '', effect === 'heavy' || effect === 'break' || freeze >= 5 ? 2 : 1);
      if (effect === 'break' || (sprite === 'spark' && effect === 'heavy')) {
        world.callout(effect === 'break' || freeze >= 6 ? 'BAM!' : 'POW!', x, y, z + 14);
      }
      const colors = fighter ? strikeColors[fighter] : sprite === 'block' ? ['#fffbe8', '#89eaff', '#6799fa'] : sprite === 'dust'
        ? ['#fff0c8', '#cc9368', '#c56843'] : ['#fffbe8', '#ffd272', '#ff7947'];
      burst(x, y, z, way, freeze > 3 ? 12 : 7, colors);
      cue(sound);
    },
    particle(sprite, x, y, z, label = '', size = 1) {
      const ttl = sprite === 'label' ? 52 : sprite === 'dust' ? 15 : sprite === 'shock' ? SHOCK_TICKS : size > 1 ? 15 : 12;
      world.particles.push({ sprite, x, y, z, ttl, life: ttl, label, size });
    },
    shockwave(x, y, harmless = false) {
      world.particles.push({ sprite: 'shock', x, y, z: 0, facing: 1, ttl: SHOCK_TICKS, life: SHOCK_TICKS, harmless });
      startShake(world.shake, 'quake');
      if (!harmless) world.callout('BOOM!', x, y, 40);
      burst(x, y, 3, 0, 14, ['#fffbe8', '#ffc275', '#f87559']);
      cue('shock');
    },
    resetCombo() {
      world.combo = world.comboTimer = 0;
      world.comboSlot = undefined;
    },
    registerHit(hero) {
      world.combo++;
      const rank = comboRank(world.combo);
      if (rank && rank !== comboRank(world.combo - 1)) cue('rank' + rank);
      world.comboTimer = COMBO_TICKS;
      world.comboSlot = hero.slot;
      world.maxCombo = Math.max(world.maxCombo, world.combo);
    },
    defeat(enemy, way, lootSpot = enemy) {
      const points = { brawler: 150, dasher: 250, blocker: 300, jumper: 350, heavy: 500, thrower: 300, grappler: 450, spinner: 400, lasher: 400, bomber: 450, skater: 350, ronin: 550, boss: 1800 };
      score(points[enemy.kind] * (enemy.elite ? 3 : 1));
      if (enemy.elite) drop(lootSpot.x, lootSpot.y, 'chicken');
      world.defeated++;
      world.totalDefeated++;
      if (!enemy.boss && world.defeated % 4 === 0) drop(lootSpot.x, lootSpot.y, world.defeated % 8 === 0 ? 'chicken' : 'pizza');
      const finisher = enemy.boss || (world.lock && world.enemies.every(foe => !foe.hp));
      burst(enemy.x, enemy.y, enemy.z + 20, way, finisher ? 20 : 10, ['#fffbe8', '#ffb180', '#ff6158']);
      world.callout(finisher ? 'K.O.!' : 'KO!', enemy.x, enemy.y, enemy.z + 48);
      if (finisher) {
        world.slowMo = 32;
        world.flash = finisherFlashTicks;
        startShake(world.shake, 'slam');
      }
      cue(finisher ? 'knockout' : 'ko');
    },
    breakProp(prop, way) {
      drop(prop.x, prop.y, prop.loot);
      const metal = prop.sprite === 'barrel';
      world.impact(prop.x, prop.y, 9, metal ? 'block' : 'dust', 3, metal ? 'clang' : 'heavy', way, metal ? 'barrel' : 'crate');
      world.callout('BAM!', prop.x, prop.y, 24);
      score(50);
    },
    loseLife(hero = world.hero) {
      if (!--hero.lives) {
        hero.out = true;
        if (team().every(other => !other.lives)) {
          wipeOut();
          cue('ko');
        }
        return;
      }
      respawn(hero, hero.lives);
      world.resetCombo();
    },
  };
  if (!arena) music(stageIndex);
}

function respawn(hero, lives) {
  const { x, y, sprite, id, slot } = hero;
  const next = dropIn(Object.assign(makeHero(x, y, sprite), { id, slot, lives }));
  if (world.heroes) world.heroes[world.heroes.indexOf(hero)] = next;
  world.hero = world.heroes?.[0] ?? next;
}

function burst(x, y, z, way, count, colors) {
  for (let i = 0; i < count; i++) {
    const ttl = 12 + Math.floor(Math.random() * 13);
    world.particles.push({
      sprite: 'spark', x, y, z, ttl, life: ttl, color: colors[i % colors.length], size: i % 3 ? 1 : 2,
      vx: (Math.random() - .5) * 4.5 + way * 1.6, vy: (Math.random() - .5) * 1.7,
      vz: .5 + Math.random() * 2.9,
    });
  }
}

function drop(x, y, sprite) {
  world.drops.push({ x, y, sprite, age: 0 });
}

function command(action, from) {
  if (portrait && (action === 'start' || action === 'pause')) return;
  unlockAudio();
  if (action === 'mute') {
    toggleMute();
    document.querySelector('#sound-status').textContent = muted ? 'OFF' : 'ON';
    document.querySelector('[data-key="mute"]').setAttribute('aria-pressed', String(muted));
    if (!muted) sound('confirm');
  } else if (action === 'crt') {
    crt = !crt;
    storage.setItem(crtKey, crt ? 'on' : 'off');
    applyCrt();
  } else if (action === 'layout' || action === 'swap') {
    if (action === 'layout') nextLayout(buttonLayout);
    else buttonLayout.swapped = !buttonLayout.swapped;
    saveLayout(storage, buttonLayout);
    applyLayout();
    sound('move');
  } else if (action === 'leave') {
    leave();
  } else if (mode === 'continue') {
    const coin = action === 'coin' || (action === 'pause' && from?.startsWith('pad:'));
    if (portrait || (!coin && action !== 'start')) return;
    if (coop?.type === 'guest') nudge = true;
    else if (coin) addCoin();
    else pressCoinSlot();
  } else if (mode === 'options' && action === 'pause') {
    backToFighters();
  } else if (mode === 'stage' && action === 'pause') {
    openOptions('back');
  } else if (mode === 'options' && action === 'start') {
    confirmOptions();
  } else if (mode === 'stage' && action === 'start') {
    play();
  } else if (mode === 'initials') {
    if (action === 'start' && coop?.type !== 'guest') saveInitials();
  } else if (action === 'pause' || (action === 'start' && (mode === 'pause'
      // A pad's Start pauses a fight; during dialogue it advances the line instead.
      || (from?.startsWith('pad:') && (mode === 'bonus' || (mode === 'play' && !world.dialogue)))))) {
    if (mode === 'lobby') leave();
    else if (mode === 'title') {
      if (from?.startsWith('pad:')) openCoop();
    }
    else if (coop?.type === 'guest') coop.session.send({ t: 'pause' });
    else togglePause();
  } else if (action === 'start' && coop?.type !== 'guest') {
    if (mode === 'power') {
      powerOn();
    } else if (mode === 'boot') {
      finishBoot();
    } else if (mode === 'lobby') {
      if (!coop) {
        if (from?.startsWith('pad:')) chooseLobby(from);
      } else if (coop.type === 'local' && from && !coop.players.some(player => player.id === from)
          && coop.players.length < MAX_PLAYERS) addPlayer(coop.players, from);
      else startCoop();
    } else if (coop && ['over', 'victory'].includes(mode)) {
      backToLobby();
    } else if (['title', 'over', 'victory'].includes(mode)) {
      clearTaps();
      mode = 'select';
      music('select');
      sound('start');
      sound('voice:announcer.choose');
    } else if (mode === 'select') {
      openOptions();
    } else if (mode === 'play' && world.dialogue) {
      advanceDialogue(true);
    }
  } else if (action === 'start' && mode === 'play' && world.dialogue) {
    nudge = true;
  }
}

function powerOn() {
  clearTaps();
  // Some browsers do not unlock audio on a gamepad press, so the logo should not wait for the voice.
  if (navigator.userActivation?.hasBeenActive === false) chantWait = 0;
  mode = 'boot';
}

function finishBoot() {
  hushChant?.();
  reset();
  openTitle();
}

function openTitle() {
  mode = 'title';
  titleTick = 0;
  music('title');
}

function advanceDialogue(pressed) {
  if (!updateDialogue(world.dialogue, pressed)) return;
  world.dialogue = null;
  clearTaps();
  coop?.session?.clearTaps();
  cue('boss');
}

function togglePause() {
  if (mode === 'play' || mode === 'bonus') mode = 'pause';
  else if (mode === 'pause') mode = world.bonus ? 'bonus' : 'play';
  reset();
  coop?.session?.clearTaps();
}

function openOptions(bleep = 'confirm') {
  if (portrait) return;
  optionsRow = 0;
  mode = 'options';
  reset();
  sound(bleep);
}

function confirmOptions() {
  if (portrait) return;
  const selected = gameModes[modePick];
  if (selected === 'story') return openStageSelect();
  const fight = arenaFight(selected, 1);
  run = { continues: 0, best: 0 };
  load(fight.stage, [freshHero({ id: 'solo', pick })], 0, 0, 0, difficulties[difficultyPick], { mode: selected, round: 1 });
  spawnArena(fight);
  reset();
  mode = 'play';
  cue('start');
}

function openStageSelect() {
  if (portrait) return;
  stagePick = 0;
  tappedStage = null;
  unlockedStages = Math.max(unlockedStages, loadUnlockedStages(storage));
  mode = 'stage';
  reset();
  sound('confirm');
}

function backToFighters() {
  mode = 'select';
  reset();
  sound('back');
}

function play() {
  if (portrait) return;
  unlockedStages = Math.max(unlockedStages, loadUnlockedStages(storage));
  if (!canStartStage(stagePick, unlockedStages)) return void sound('deny');
  run = { continues: 0, best: 0 };
  load(stagePick, [freshHero({ id: 'solo', pick })], 0, 0, 0, difficulties[difficultyPick]);
  reset();
  mode = 'play';
  cue('start');
}

function enterLobby() {
  mode = 'lobby';
  music('select');
}

function openCoop() {
  if (portrait) return;
  notice = '';
  enterLobby();
  reset();
  sound('confirm');
}

function leave() {
  if (mode === 'initials' && initialsEntry) saveInitials();
  attempt++;
  notice = '';
  initialsEntry = undefined;
  bonusPractice = false;
  reset();
  if (coop) {
    // A guest has been showing the host's score table.
    scores = loadScores(storage);
    coop.session?.close();
    coop = null;
    layoutView();
    enterLobby();
  } else openTitle();
  sound('back');
  if (location.search) history.replaceState(null, '', location.pathname);
}

function startLocal(joining) {
  coop = { type: 'local', players: [] };
  if (joining) addPlayer(coop.players, joining);
  notice = '';
  reset();
  sound('confirm');
}

function startCoop() {
  if (portrait || coop.players.length < MIN_PLAYERS) return;
  if (coop.type === 'host' && !coop.session.start()) return;
  run = { continues: 0, best: 0 };
  load(0, coop.players.map(freshHero));
  reset();
  outbox.length = 0;
  mode = 'play';
  cue('start');
}

function backToLobby() {
  enterLobby();
  reset();
  if (coop.type === 'host') coop.session.lobby();
}

// Heroes of players who disconnected leave the fight.
function prune(players) {
  if (!world?.heroes || !['play', 'pause', 'clear', 'bonus', 'continue'].includes(mode)) return;
  const stays = hero => players.some(player => player.id === hero.id);
  for (const hero of world.heroes) {
    if (!stays(hero) && hero.grab) hero.grab.target.held = false;
  }
  world.heroes = world.heroes.filter(stays);
  world.hero = world.heroes[0];
  if (world.bonus) world.bonus.players = world.bonus.players.filter(stays);
  if (mode !== 'continue' && world.heroes.every(hero => !hero.lives)) wipeOut();
}

async function connect(open) {
  const current = ++attempt;
  notice = 'CONNECTING…';
  unlockAudio();
  try {
    const Peer = await loadPeer();
    // Events from an abandoned session must not touch the current screen.
    if (current === attempt) coop = open(Peer, () => current === attempt);
  } catch (error) {
    console.error(error);
    if (current === attempt) notice = 'ONLINE PLAY IS UNAVAILABLE';
  }
}

function abandon(why) {
  leave();
  notice = why;
}

function createRoom() {
  return connect((Peer, live) => {
    const room = { type: 'host', you: 'host' };
    room.session = hostSession(Peer, {
      open(code) { if (live()) Object.assign(room, { code }); },
      error(why) { if (live()) abandon(why); },
      roster(players) { if (live()) prune(players); },
      pause() { if (live() && !portrait) togglePause(); },
    });
    room.players = room.session.players;
    return room;
  });
}

function joinRoom(value) {
  const code = normalizeCode(value);
  if (!code) {
    notice = 'ENTER THE 5-CHARACTER ROOM CODE';
    return;
  }
  return connect((Peer, live) => {
    const room = { type: 'guest', code, players: [], sender: inputSender() };
    room.session = guestSession(Peer, code, {
      roster(players, you, playing) {
        if (!live()) return;
        Object.assign(room, { players, you });
        if (!playing && mode !== 'lobby') enterLobby();
      },
      state(state) {
        if (!live()) return;
        const cleared = mode !== 'clear' && state.mode === 'clear';
        mode = state.mode;
        world = unpackWorld(state.world);
        world.view = state.view;
        world.edges = state.arena;
        if (state.view !== VIEW_W || state.arena[0] !== ARENA_L || state.arena[1] !== ARENA_R) layoutView();
        if (cleared) unlockedStages = Math.max(unlockedStages, unlockNextStage(storage, world.stageIndex));
        scores = state.scores;
        for (const name of state.sfx) {
          sound(name);
          feel(name);
        }
        if (state.music) startMusic(state.music.stage, state.music.boss);
        else stopMusic();
      },
      closed(why) { if (live()) abandon(why); },
    });
    return room;
  });
}

function broadcast() {
  coop.session.sendState({ mode, view: VIEW_W, arena: [ARENA_L, ARENA_R], world: packWorld(world), scores, sfx: outbox.splice(0), music: track });
}

function releaseGuest() {
  if (coop?.type !== 'guest') return;
  const message = coop.sender(nobody, noTaps);
  if (message) coop.session.send(message);
}

function guestStep() {
  if (mode === 'lobby') {
    const move = (tap('right') > 0) - (tap('left') > 0);
    if (move) coop.session.send({ t: 'pick', step: move });
  } else {
    const playing = ['bonus', 'continue'].includes(mode) || (mode === 'play' && !world.bossIntro);
    const taps = action => tap(action) + (nudge && action === 'attack');
    const message = coop.sender(playing ? held : nobody, playing ? taps : noTaps);
    nudge = false;
    if (message) coop.session.send(message);
  }
  clearTaps();
}

function lobbyStep() {
  if (!coop) {
    for (const id of gamepads()) {
      const input = device(id);
      if (input.tap('back')) {
        leave();
        break;
      }
      const move = (input.tap('down') > 0) - (input.tap('up') > 0);
      if (move) {
        lobby.move(move);
        sound('move');
      }
      if (input.tap('attack')) {
        chooseLobby(id);
        break;
      }
    }
  } else if (coop.type === 'host') {
    const move = (tap('right') > 0) - (tap('left') > 0);
    if (move) {
      coop.session.cycle(move);
      sound('move');
    }
  } else if (coop.type === 'local') {
    for (const id of ['keys', ...gamepads()]) {
      const input = device(id);
      if (input.tap('attack') || input.tap('jump')) {
        if (addPlayer(coop.players, id)) sound('confirm');
      }
      const move = (input.tap('right') > 0) - (input.tap('left') > 0);
      if (move && cycleHero(coop.players, id, move)) sound('move');
      if (input.tap('dodge')) {
        removePlayer(coop.players, id);
        sound('back');
      }
    }
  }
  clearTaps();
}

function chooseLobby(id) {
  const action = lobby.selected();
  if (action === 'local') startLocal(id);
  else if (action === 'create') createRoom();
  else leave();
}

function controls(hero) {
  if (!coop || hero.id === 'host') return { held, tap };
  return coop.type === 'local' ? device(hero.id) : coop.session.input(hero.id);
}

function choose() {
  if (tap('back')) {
    openTitle();
    reset();
    return sound('back');
  }
  const move = (tap('right') > 0) - (tap('left') > 0);
  if (move) {
    pick = (pick + move + roster.length) % roster.length;
    sound('move');
  }
  if (tap('attack') || tap('jump')) openOptions();
  clearTaps();
}

function chooseOptions() {
  if (tap('dodge') || tap('back')) return backToFighters();
  const dx = (tap('right') > 0) - (tap('left') > 0);
  const dy = (tap('down') > 0) - (tap('up') > 0);
  if (dy) optionsRow = clamp(optionsRow + dy, 0, 1);
  if (dx && optionsRow === 0) modePick = (modePick + dx + gameModes.length) % gameModes.length;
  if (dx && optionsRow === 1) difficultyPick = (difficultyPick + dx + difficulties.length) % difficulties.length;
  if (dx || dy) sound('move');
  if (tap('attack') || tap('jump')) return confirmOptions();
  clearTaps();
}

function chooseStage() {
  if (tap('dodge') || tap('back')) return openOptions('back');
  const dx = (tap('right') > 0) - (tap('left') > 0);
  const dy = (tap('down') > 0) - (tap('up') > 0);
  if (dx || dy) {
    stagePick = moveStagePick(stagePick, dx, dy);
    tappedStage = null;
    sound('move');
  }
  if (tap('attack') || tap('jump')) play();
  clearTaps();
}

function editInitial(direction) {
  initialsEntry.letters = cycleInitial(initialsEntry.letters, initialsEntry.slot, direction);
  sound('move');
}

function chooseInitials() {
  const dx = (tap('right') > 0) - (tap('left') > 0);
  const dy = (tap('up') > 0) - (tap('down') > 0);
  if (dy) editInitial(dy);
  const advance = tap('attack') || tap('jump');
  const back = tap('dodge') || tap('back');
  if (back) initialsEntry.slot = moveInitialSlot(initialsEntry.slot, -1);
  else if (advance && initialsEntry.slot === defaultInitials.length - 1) return saveInitials();
  else if (dx || advance) initialsEntry.slot = moveInitialSlot(initialsEntry.slot, advance ? 1 : dx);
  if (dx || advance || back) sound('move');
  clearTaps();
}

const { held, tap, clearTaps, reset, pollGamepad, device, gamepads, rumble } = bindInput(document.querySelector('.touch'), command, () => {
  // Online fights carry on while a window is merely unfocused.
  if (coop?.type === 'guest') releaseGuest();
  else if (coop?.type !== 'host' && (mode === 'play' || mode === 'bonus')) mode = 'pause';
}, {
  padInUse(active) {
    if (screen.hasAttribute('data-gamepad') === active) return;
    screen.toggleAttribute('data-gamepad', active);
    layoutView();
  },
  // A pad that drops out mid-fight should not leave its fighter standing there to be beaten.
  padLost(id, inUse) {
    const playing = coop?.type === 'local' ? coop.players.some(player => player.id === id) : inUse;
    if (playing && coop?.type !== 'guest' && (mode === 'play' || mode === 'bonus')) togglePause();
  },
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (coop?.type === 'guest') releaseGuest();
  // A hidden tab stops animating, so tell guests the host has paused.
  else if (coop?.type === 'host' && (mode === 'play' || mode === 'bonus')) {
    mode = 'pause';
    broadcast();
  }
});
window.addEventListener('pagehide', () => { if (coop?.session) leave(); });
function unlockSessionAudio() {
  if (coop?.type === 'guest' || bonusPractice || mode === 'lobby') unlockAudio();
  if ((mode === 'lobby' || bonusPractice) && track) startMusic(track.stage, track.boss);
}
window.addEventListener('pointerdown', unlockSessionAudio);
window.addEventListener('keydown', unlockSessionAudio);
const lobby = bindLobby(document.querySelector('#lobby'), {
  local: () => startLocal(),
  create: createRoom,
  join: joinRoom,
  joinKeys() { if (coop?.type === 'local') addPlayer(coop.players, 'keys'); },
  cycle(id, step) {
    if (coop?.type === 'local') cycleHero(coop.players, id, step);
    else if (coop?.type === 'host') coop.session.cycle(step);
    else coop?.session.send({ t: 'pick', step });
  },
  start() {
    unlockAudio();
    if (coop && coop.type !== 'guest') startCoop();
  },
  back: leave,
  done: () => canvas.focus({ preventScroll: true }),
});
document.querySelector('.coop-open').addEventListener('click', () => {
  unlockAudio();
  openCoop();
  canvas.focus({ preventScroll: true });
});
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('click', () => { command(button.dataset.key); canvas.focus({ preventScroll: true }); });
}

const touchScreen = window.matchMedia('(any-pointer: coarse)');
let boxed = false;
// Gives the game as many columns as the screen's shape needs, so its pixels stay square.
function layoutView() {
  const { clientWidth: width, clientHeight: height } = screen;
  if (!width || height > width) return;
  const style = getComputedStyle(screen);
  const scale = VIEW_H / height;
  const natural = width * scale;
  // A guest sees the host's picture, so it takes the host's shape.
  const host = coop?.type === 'guest' && world?.view && world;
  const wanted = host ? host.view : natural;
  setView({
    width: wanted, safeLeft: parseFloat(style.getPropertyValue('--safe-left')) * scale || 0,
    safeRight: parseFloat(style.getPropertyValue('--safe-right')) * scale || 0,
    thumbs: touchScreen.matches && (!screen.hasAttribute('data-gamepad') || screen.hasAttribute('data-touch-player')) ? 120 : 0,
    arena: host ? host.edges : undefined,
  });
  pauseWidth = Math.ceil((Math.max(34, Math.min(44, height * .1)) + 8) * scale);
  boxed = Math.abs(VIEW_W - natural) > 3;
  canvas.style.objectFit = boxed ? 'contain' : 'fill';
  if (canvas.width === VIEW_W) return;
  canvas.width = VIEW_W;
  ctx.imageSmoothingEnabled = false;
}
let pauseWidth = 28;
new ResizeObserver(layoutView).observe(screen);
layoutView();

function syncOrientation() {
  const next = window.innerHeight > window.innerWidth;
  if (next === portrait) return;
  portrait = next;
  screen.inert = portrait;
  rotateOverlay.hidden = !portrait;
  reset();
  if (coop?.type === 'guest') return releaseGuest();
  if (portrait && (mode === 'play' || mode === 'bonus')) {
    mode = 'pause';
    portraitPaused = true;
  } else if (!portrait && portraitPaused) {
    mode = world.bonus ? 'bonus' : 'play';
    portraitPaused = false;
  }
}
window.addEventListener('resize', syncOrientation);
window.addEventListener('orientationchange', syncOrientation);
syncOrientation();

canvas.addEventListener('click', event => {
  if (portrait) return;
  if (['power', 'boot', 'title', 'over', 'victory', 'pause'].includes(mode) || (mode === 'play' && world.dialogue)) return command('start');
  if (!['select', 'options', 'stage', 'initials', 'continue'].includes(mode)
      || (coop?.type === 'guest' && mode !== 'continue')) return;
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const scaleX = boxed ? Math.min(width / VIEW_W, height / VIEW_H) : width / VIEW_W, scaleY = boxed ? scaleX : height / VIEW_H;
  const x = (event.clientX - left - width / 2) / scaleX + MIN_VIEW_W / 2, y = (event.clientY - top - height / 2) / scaleY + VIEW_H / 2;
  if (mode === 'continue') {
    if (contains(startButton, x, y)) command('start');
    else if (contains(coinButton, x, y) || contains(coinDoor, x, y)) command('coin');
    return;
  }
  unlockAudio();
  if (mode === 'options') {
    if (contains(optionsBack, x, y)) return backToFighters();
    if (contains(optionsStart, x, y)) return confirmOptions();
    for (const [row, choices] of [gameModes, difficulties].entries()) {
      const selected = choices.findIndex((_, i) => contains(optionCard(row, i), x, y));
      if (selected < 0) continue;
      optionsRow = row;
      if (row === 0) modePick = selected;
      else difficultyPick = selected;
      sound('move');
      break;
    }
    return;
  }
  if (mode === 'stage') {
    if (contains(stageBack, x, y)) return openOptions('back');
    const selected = stages.findIndex((_, i) => contains(stageCard(i), x, y));
    if (selected < 0) return;
    stagePick = selected;
    if (canStartStage(selected, unlockedStages) && tappedStage === selected) return play();
    tappedStage = selected;
    sound(canStartStage(selected, unlockedStages) ? 'move' : 'deny');
    return;
  }
  if (mode === 'initials') {
    if (contains(initialsSave, x, y)) return saveInitials();
    const selected = [...defaultInitials].findIndex((_, i) => contains(initialCard(i), x, y));
    if (selected < 0) return;
    const active = initialsEntry.slot === selected;
    initialsEntry.slot = selected;
    if (active && (y < initialLettersTop || y >= initialLettersBottom)) editInitial(y < initialLettersTop ? 1 : -1);
    else sound('move');
    return;
  }
  const i = Math.floor((x - 8) / 104);
  if (y < 21 || y >= 178 || i < 0 || i >= roster.length || x - 8 - i * 104 >= 96) return;
  if (pick === i) openOptions();
  else {
    pick = i;
    sound('move');
  }
});

// The movement zone covers part of the canvas, so its taps have to advance dialogue too.
// A mouse drag of the stick also ends in a click, so only a press that stayed put counts.
const moveZone = document.querySelector('.move-zone');
let zonePress;
moveZone.addEventListener('pointerdown', event => { zonePress = event; });
moveZone.addEventListener('click', event => {
  const dragged = Math.hypot(event.clientX - zonePress.clientX, event.clientY - zonePress.clientY) > 10;
  if (!dragged && mode === 'play' && world.dialogue) command('start');
});

function shatterWindow(sp) {
  cue('glass');
  const way = world.hero.x < sp.x ? -1 : 1;
  burst(sp.x, TOP, TOP - sp.y + 18, way, 8, ['#e3fff7', '#94d8e8', '#668bad']);
}

const lanes = [174, 200, 150];
function hint(text) {
  if (text) world.hint = { text, timer: 230 };
}

function spawnWave() {
  const { lock, camera, stageIndex } = world;
  const { zone, wave } = lock;
  const points = availableSpawnPoints(world.spawnPoints, camera);
  // Whoever was outrun in the street walks back in.
  for (const enemy of world.enemies) {
    if (enemy.x < camera) Object.assign(enemy, { x: camera - 26, facing: 1, mode: 'entry', timer: 0 });
  }
  hint(zone.hints?.[wave]);
  if (!wave && zone.rush) lock.rush = zone.rush * 60;
  const mini = !wave && zone.mini;
  let captain = wave === zone.waves.length - 1 ? zone.elite : null;
  zone.waves[wave].forEach((kind, index) => {
    const elite = kind === captain;
    if (elite) captain = null;
    const leads = mini && !index;
    const sp = kind !== 'boss' && !leads && index < points.length ? points[(index + wave) % points.length] : null;
    const y = kind === 'boss' ? 179 : lanes[index];
    if (sp) {
      const facing = world.hero.x < sp.x ? -1 : 1;
      const opening = triggerSpawnPoint(sp);
      if (opening && sp.animKind === 'door') cue('door');
      if (opening && sp.animKind === 'manhole') {
        cue('hatch');
        world.particle('dust', sp.x, sp.y, 0);
        burst(sp.x, sp.y, 4, facing, 5, ['#ddd8c8', '#9fabc0', '#686a85']);
      }
      const enemy = makeEnemy(kind, sp.x, sp.y, stageIndex, facing, { animKind: sp.animKind, targetY: y }, world.difficulty);
      world.enemies.push(elite ? promote(enemy) : enemy);
      return;
    }
    const enemy = walkIn(kind, index, kind !== 'boss' && (index + wave) % 2 === 1);
    if (elite) promote(enemy);
    if (leads) crown(enemy, mini);
    if (enemy.boss) {
      enemy.y = y;
      enemy.x = camera + VIEW_W - ARENA_R - spriteInset(enemy);
      world.bossIntro = bossIntroTicks;
      world.intro = 0;
      world.ghostBoss = enemy.hp;
      music(stageIndex, true);
      cue('boss');
      cue('voice:announcer.boss');
    }
  });
}

function walkIn(kind, index, fromLeft) {
  const x = fromLeft ? world.camera - 26 - index * 14 : world.camera + VIEW_W + 26 + index * 14;
  const enemy = makeEnemy(kind, x, lanes[index], world.stageIndex, fromLeft ? 1 : -1, undefined, world.difficulty);
  world.enemies.push(enemy);
  return enemy;
}

// A captain leads the last wave of some fights: tougher, worth more, and quick to read a repeated combo.
function promote(enemy) {
  enemy.elite = true;
  enemy.hp = enemy.maxHP = Math.round(enemy.maxHP * 1.7);
  return enemy;
}

// The mini-boss halfway through a stage: a captain with a name, its own health bar and a boss's staying power.
function crown(enemy, title) {
  Object.assign(enemy, { elite: true, title });
  enemy.hp = enemy.maxHP = 92 + world.stageIndex * 14;
  world.ghostMini = enemy.hp;
  announce('ELITE AMBUSH', title);
  cue('boss');
}

function announce(eyebrow, title) {
  world.banner = { eyebrow, title, timer: bannerTicks };
}

// A new area gets its name on screen; the last stretch before the boss is quiet and has food in the open.
function explore(lead) {
  const area = areaAt(world.stage, lead);
  if (area > world.area) {
    world.area = area;
    announce('STAGE ' + (world.stageIndex + 1) + '-' + (area + 1), world.stage.areas[area].name);
  }
  if (world.rested || world.nextZone !== world.stage.zones.length - 1 || lead < world.stage.rest) return;
  world.rested = true;
  // One plate for each fighter still standing.
  team().filter(hero => !hero.out).forEach((_, i) => drop(world.stage.rest + 70 + i * 26, 178, 'chicken'));
  hint('CATCH YOUR BREATH: FOOD AND WEAPONS AHEAD');
  cue('clear');
}

function springAmbush(lead) {
  const next = world.stage.ambushes?.[world.nextAmbush];
  if (!next || lead < next.at) return;
  world.nextAmbush++;
  next.kinds.forEach((kind, i) => walkIn(kind, i, next.from === 'back' || (next.from === 'both' && i % 2 === 0)));
  cue('alarm');
  hint('AMBUSH!');
}

function spawnArena({ stage, kinds, health }) {
  world.enemies = kinds.map((kind, i) => {
    const boss = kind === 'boss';
    const fromLeft = !boss && i % 2 === 1;
    const y = boss ? 179 : [174, 200, 150, 185, 212][i % 5];
    const enemy = makeEnemy(kind, fromLeft ? 12 : VIEW_W - (boss ? 40 : 12), y, stage,
      fromLeft ? 1 : -1, undefined, world.difficulty);
    enemy.hp = enemy.maxHP = Math.round(enemy.maxHP * health);
    if (boss) world.ghostBoss = enemy.hp;
    return enemy;
  });
  const boss = kinds.includes('boss');
  music(boss ? stage : world.stageIndex, boss);
  cue(boss ? 'boss' : 'go');
}

function arenaEncounters() {
  if (world.enemies.length) return;
  const { arena, hero } = world;
  if (!arena.next) {
    arena.next = advanceArena(arena.mode, arena.round, hero.x, hero.y, world.camera);
    if (!arena.next) return finish(true);
    world.projectiles = world.projectiles.filter(projectile => projectile.owner === 'hero');
    world.particles = world.particles.filter(particle => particle.sprite !== 'shock');
    const { x, y, sprite } = arena.next.drop;
    drop(x, y, sprite);
    arena.remaining = arenaBreakTicks;
    cue('clear');
    return;
  }
  if (--arena.remaining > 0) return;
  const { round, fight } = arena.next;
  const next = { mode: arena.mode, round };
  if (arena.mode === 'bossRush') {
    const { id, hp, lives, weapon, superMeter } = hero;
    const lineup = [{ id, hp, lives, weapon, superMeter, pick: roster.indexOf(hero.sprite) }];
    load(fight.stage, lineup, world.score, world.totalDefeated, world.maxCombo, world.difficulty, next);
  } else world.arena = next;
  spawnArena(fight);
}

function encounters() {
  if (world.arena) return arenaEncounters();
  const { stage, lock } = world;
  const positions = team().filter(hero => !hero.out).map(hero => hero.x);
  const lead = Math.max(...positions);
  if (!lock) {
    const zone = stage.zones[world.nextZone];
    if (world.goFrom !== null && lead > world.goFrom + 116) world.goFrom = null;
    // The camera follows the leader without leaving the last teammate behind.
    const follow = world.heroes ? Math.min(lead - cameraLead(), Math.min(...positions) - spriteInset(world.hero)) : lead - cameraLead();
    const target = clamp(follow, 0, stage.length - VIEW_W);
    world.camera += (target - world.camera) * .13;
    springAmbush(lead);
    explore(lead);
    if (zone && lead >= zone.at) {
      world.goFrom = null;
      world.lock = { zone, wave: 0, delay: 0 };
      spawnWave();
    }
    return;
  }
  const nextWave = lock.wave + 1 < lock.zone.waves.length;
  if (lock.rush && (nextWave || world.enemies.some(enemy => enemy.hp > 0))) lock.rush--;
  if (world.enemies.length > (nextWave && lock.zone.relay ? 1 : 0)) return;
  if (++lock.delay < (nextWave ? waveGap : 27)) return;
  if (++lock.wave < lock.zone.waves.length) {
    lock.delay = 0;
    spawnWave();
    return;
  }
  if (lock.rush) {
    const { x, y } = team().find(hero => !hero.out) ?? world.hero;
    score(1500);
    world.particle('label', x, y, 58, '+1500 SPEED');
    drop(clamp(x + 26, world.camera + 34, world.camera + VIEW_W - 34), y, 'gold');
    cue('perfect');
  }
  world.lock = null;
  world.nextZone++;
  if (world.nextZone === stage.zones.length) {
    unlockedStages = Math.max(unlockedStages, unlockNextStage(storage, world.stageIndex));
    world.clearTimer = 152;
    score(1000);
    hush();
    cue('clear');
    cue('voice:announcer.win');
    mode = 'clear';
  } else {
    world.goFrom = lead;
    cue('go');
  }
}

function startBonus(kind) {
  world.bonus = createBonus(kind, team().filter(hero => hero.lives));
  clearTaps();
  coop?.session?.clearTaps();
  mode = 'bonus';
  music(world.stageIndex, kind === 'hoverbike');
}

function advanceStage() {
  const { stageIndex, score, totalDefeated, maxCombo, difficulty } = world;
  const lineup = team().map(hero => {
    let { id, hp, lives, weapon, superMeter } = hero;
    // A teammate who fell as the stage ended still pays a life.
    if (!hp && lives) [hp, lives] = [100, lives - 1];
    return {
      id, lives, weapon, superMeter, pick: roster.indexOf(hero.sprite),
      hp: lives ? Math.min(100, hp + 25) : 0,
    };
  });
  load(stageIndex + 1, lineup, score, totalDefeated, maxCombo, difficulty);
  mode = 'play';
}

function step() {
  if (portrait) return;
  clock++;
  if (mode === 'power') {
    if (tap('attack') || tap('jump')) command('start');
    return clearTaps();
  }
  if (mode === 'title') {
    if (++titleTick === titleSlam) sound('clang');
    if (gamepads().some(id => device(id).tap('attack'))) command('start');
    return clearTaps();
  }
  if (mode === 'boot') {
    if (tap('attack') || tap('jump')) command('start');
    else if (bootTick === chantTick && !muted && !(hushChant ??= chant()) && chantWait-- > 0) return;
    else if (++bootTick === BOOT_TICKS) finishBoot();
    else if (bootTick >= SEGA_TICKS + 14 && !bootChimed) bootChimed = sound('boot');
    clearTaps();
    return;
  }
  if (coop?.type === 'guest') return guestStep();
  if (mode === 'lobby') return lobbyStep();
  if (mode === 'select') return choose();
  if (mode === 'options') return chooseOptions();
  if (mode === 'stage') return chooseStage();
  if (mode === 'initials') return chooseInitials();
  if (mode === 'continue') return continueStep();
  if (mode === 'clear') {
    if (!--world.clearTimer) {
      if (world.stageIndex + 1 >= stages.length) finish(true);
      else {
        const kind = nextBonusAfterStage(world.stageIndex);
        if (kind) startBonus(kind);
        else advanceStage();
      }
    }
    return;
  }
  if (mode === 'bonus') {
    updateBonus(world.bonus, controls, cue);
    clearTaps();
    coop?.session?.clearTaps();
    if (world.bonus.phase === 'done') {
      if (bonusPractice) leave();
      else {
        score(world.bonus.points);
        advanceStage();
      }
    }
    return;
  }
  if (mode !== 'play') return;
  if (advanceBossIntro(world)) {
    clearTaps();
    coop?.session?.clearTaps();
    return;
  }
  if (world.dialogue) {
    const pressed = team().some(hero => ['attack', 'jump', 'special'].some(action => controls(hero)?.tap(action)));
    clearTaps();
    coop?.session?.clearTaps();
    advanceDialogue(pressed);
    return;
  }
  const boss = world.enemies.find(enemy => enemy.boss);
  world.ghostHP = Math.max(world.hero.hp, world.ghostHP - .35);
  if (boss) world.ghostBoss = Math.max(boss.hp, world.ghostBoss - .6);
  const mini = world.enemies.find(enemy => enemy.title);
  if (mini) world.ghostMini = Math.max(mini.hp, world.ghostMini - .6);
  for (const hero of world.heroes ?? []) hero.ghost = Math.max(hero.hp, (hero.ghost ?? hero.hp) - .35);
  updateShake(world.shake);
  if (world.flash) world.flash--;
  const slowFrame = world.slowMo && world.slowMo-- % 3 !== 0;
  if (world.freeze) { world.freeze--; return; }
  if (slowFrame) return;
  world.tick++;
  world.particles = world.particles.filter(particle => {
    if (!--particle.ttl) return false;
    if (particle.sprite === 'spark' && particle.color) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.z += particle.vz;
      particle.vz -= .32;
      return particle.z >= 0;
    }
    return true;
  });
  updateSpawnPoints(world.spawnPoints, shatterWindow);
  if (world.intro && !--world.intro) cue('voice:announcer.fight');
  if (world.hint && !--world.hint.timer) world.hint = null;
  if (world.banner && !--world.banner.timer) world.banner = null;
  if (world.comboTimer && !--world.comboTimer) world.resetCombo();
  if (world.focus) {
    world.focus.hp = world.focusEnemy.hp;
    world.focus.ghost = Math.max(world.focus.hp, world.focus.ghost - .5);
    if (!--world.focus.timer) world.focus = world.focusEnemy = null;
  }
  for (const hero of [...team()]) {
    if (hero.out) continue;
    const input = controls(hero);
    updateHero(world, input?.held ?? nobody, input?.tap ?? noTaps, hero);
    if (mode !== 'play') break;
  }
  clearTaps();
  coop?.session?.clearTaps();
  if (mode !== 'play') return;
  updateTeamSpecial(world);
  coordinateEnemies(world);
  world.enemies.forEach((enemy, index) => updateEnemy(world, enemy, index));
  world.projectiles = world.projectiles.filter(projectile => updateProjectile(world, projectile));
  updateHazards(world);
  world.enemies = world.enemies.filter(enemy => enemy.hp || enemy.down || enemy.pitFall);
  if (mode !== 'play') return;
  world.props = world.props.filter(prop => !prop.broken);
  for (const particle of world.particles) {
    if (particle.sprite === 'shock') updateShockwave(world, particle);
  }
  updateRevives(world);
  if (mode !== 'play') return;
  world.drops = world.drops.filter(drop => {
    const { sprite, x, y } = drop;
    drop.age++;
    const hero = team().find(member => canCollectDrop(member, drop));
    if (!hero) return true;
    const weapon = Object.hasOwn(weapons, sprite);
    let label;
    if (weapon) {
      const { uses } = weapons[sprite];
      const held = hero.weapon?.uses ?? 0;
      hero.weapon = { kind: sprite, uses: Math.min(uses, held + (drop.uses ?? uses)), maxUses: uses };
      label = sprite.toUpperCase();
    } else if (Object.hasOwn(scoreBonuses, sprite)) {
      const points = scoreBonuses[sprite];
      score(points);
      label = points;
    } else {
      const hp = Math.min(hero.maxHP - hero.hp, hero.maxHP * (sprite === 'pizza' ? .25 : .5));
      hero.hp += hp;
      label = hp + ' HP';
    }
    world.particle('label', x, y, weapon ? 58 : 21, '+' + label);
    cue(weapon ? 'equip' : Object.hasOwn(scoreBonuses, sprite) ? 'points' : 'food');
    return false;
  });
  if (team().some(hero => hero.hp)) encounters();
}

const ink = '#100b24';
const cream = '#fff4cf';
const gold = '#ffd272';
const gray = '#a9b9df';
const mint = '#8cf1bb';

function text(label, x, y, { size = 8, color = cream, align = 'left' } = {}) {
  pixelText(ctx, label, x, y, { color, align, scale: size >= 14 ? 2 : 1 });
}
function centered(label, y, size = 8, color = cream) {
  text(label, 160, y, { size, color, align: 'center' });
}
function bar(x, y, w, hp, colors, ghost = hp) {
  const low = hp > 0 && hp <= .25 && world.tick % 20 < 10;
  panel(ctx, 'gauge', x - 1, y - 1, w + 2, 10);
  meter(ctx, x + 2, y + 2, w - 4, ghost, '#fff0c0', 4);
  meter(ctx, x + 2, y + 2, w - 4, hp, low ? '#ff6a6a' : colors[0], 4);
}
function superBar(x, y, w, charge) {
  const full = charge >= 1;
  const pulse = full && world.tick % 24 < 12;
  const inner = w - 14;
  panel(ctx, 'gauge', x + 10, y, inner + 4, 7);
  meter(ctx, x + 12, y + 1, inner, charge, pulse ? gold : full ? '#83e4fa' : '#3193c9', 5);
  pixelText(ctx, 'S', x + 3, y, { color: full ? '#83e4fa' : gray });
  if (full) {
    meter(ctx, x + w - 21, y, 19, 1, pulse ? cream : '#a7f4ff', 7);
    pixelText(ctx, 'MAX', x + w - 3, y, { align: 'right', color: '#3b3458' });
    if (pulse) spr(ctx, 'twinkle', x + w - 21, y + 1, { index: (world.tick >> 2) % 3 });
  }
}
function plate(x, y, w, h, trim = '#c9915a') {
  panel(ctx, 'panel', x, y, w, h);
  meter(ctx, x + 4, y + 1, w - 8, 1, trim, 1);
}
// Head-and-shoulders crop of each boss idle frame.
const bossFaces = [[10, 0], [17, 0], [17, 0], [26, 3], [28, 0], [18, 0], [13, 0], [26, 0]];
function bossFace(stage, x, y, size, facing = -1) {
  const [fx, fy] = bossFaces[stage];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.translate(x + (facing < 0 ? size : 0), y);
  ctx.scale(facing * size / 32, size / 32);
  drawSheetFrame(ctx, 'boss' + (stage + 1), 'idle', 0, -fx, -fy);
  ctx.restore();
}
function weaponMeter(weapon, x, y) {
  const art = items[weapon.kind];
  panel(ctx, 'gauge', x, y, 53, 9);
  const scale = Math.min(1, 20 / art.width);
  ctx.drawImage(art, x + 2, y + Math.floor((8 - art.height * scale) / 2), art.width * scale, art.height * scale);
  for (let i = 0; i < weapon.maxUses; i++) spr(ctx, i < weapon.uses ? 'pip_on' : 'pip_off', x + 23 + i * 6, y + 1, i < weapon.uses ? { tint: gold } : {});
}
function portraitBadge(hero, x, rim) {
  spr(ctx, 'badge', x, 4, { index: rim === mint ? 1 : 0 });
  drawPortrait(ctx, hero.sprite + '_hud', x + 2, 6);
}
function enemyFace(kind, x, y) {
  const [fx, fy] = enemyFaces[kind];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, 16, 16);
  ctx.clip();
  drawSheetFrame(ctx, kind, 'idle', 0, x - fx, y - fy);
  ctx.restore();
}
function focusPanel({ kind, elite, hp, maxHP, ghost }) {
  plate(2, 43, 96, 25, elite ? gold : '#fb866e');
  enemyFace(kind, 7, 48);
  text((elite ? 'CAPT. ' : '') + enemyNames[kind], 27, 47, { color: !hp ? gray : elite ? gold : cream });
  bar(27, 57, 65, hp / maxHP, [elite ? gold : '#fb866e'], ghost / maxHP);
}
function soloPanel(hero) {
  plate(2, 1, 152, 40);
  portraitBadge(hero, 6, '#96d8eb');
  text('1P', 36, 6, { color: gold });
  text(heroes[hero.sprite].name, 52, 6);
  bar(36, 17, 90, hero.hp / hero.maxHP, ['#fff688','#ccea53','#639e4d'], world.ghostHP / hero.maxHP);
  superBar(33, 28, 58, hero.superMeter / hero.maxSuper);
  if (hero.weapon) weaponMeter(hero.weapon, 94, 27);
  text('×' + hero.lives, 131, 18, { color: gold });
}
// Stage and score share one plate beside the pause button.
function stagePanel() {
  const { arena } = world;
  const heading = arena?.mode === 'bossRush' ? 'BOSS ' + arena.round + '/' + BOSS_RUSH_STAGES.length
    : arena ? 'WAVE ' + arena.round : 'STAGE ' + (world.stageIndex + 1) + '-' + (world.area + 1);
  const detail = arena?.mode === 'survival' ? 'SURVIVAL' : arena ? world.stage.name : world.stage.areas[world.area].name;
  const points = String(world.score).padStart(7, '0');
  const width = Math.max(124, pixelWidth(detail) + 16, pixelWidth(heading) + pixelWidth(points) + 26);
  const right = VIEW_W - Math.max(2, SAFE_R) - pauseWidth, x = right - width;
  plate(x, 1, width, 31, mint);
  text(heading, x + 8, 7, { color: gold });
  text(points, right - 8, 7, { align: 'right' });
  text(detail, x + 8, 19, { color: gray });
  if (!['hard', 'mania'].includes(world.difficulty)) return;
  const badge = world.difficulty.toUpperCase(), size = pixelWidth(badge) + 14;
  plate(right - size, 32, size, 17, '#ff987e');
  text(badge, right - 7, 37, { align: 'right', color: '#ff987e' });
}
function teamPanel(hero) {
  const x = 3 + hero.slot * 106, color = playerColors[hero.slot];
  plate(x - 1, 1, 104, 34, color);
  portraitBadge(hero, x, color);
  text(hero.slot + 1 + 'P', x + 27, 4, { color });
  text(heroes[hero.sprite].name, x + 42, 4, { color });
  text('×' + hero.lives, x + 101, 4, { align: 'right', color: gold });
  if (hero.out) {
    text('OUT', x + 62, 18, { align: 'center', color: gray });
    return;
  }
  bar(x + 28, 14, 72, hero.hp / hero.maxHP, ['#fff688','#ccea53','#639e4d'], (hero.ghost ?? hero.hp) / hero.maxHP);
  if (hero.weapon) {
    superBar(x + 27, 24, 34, hero.superMeter / hero.maxSuper);
    const art = items[hero.weapon.kind];
    const scale = Math.min(1, 22 / art.width);
    ctx.drawImage(art, x + 63, 24 + Math.floor((7 - art.height * scale) / 2), art.width * scale, art.height * scale);
    text('×' + hero.weapon.uses, x + 101, 24, { align: 'right', color: gold });
  } else superBar(x + 27, 24, 74, hero.superMeter / hero.maxSuper);
}
function teamScore() {
  const right = VIEW_W - Math.max(2, SAFE_R);
  plate(right - 58, 37, 58, 31);
  text('STAGE ' + (world.stageIndex + 1), right - 7, 43, { align: 'right', color: gold });
  text(String(world.score).padStart(7, '0'), right - 7, 55, { align: 'right' });
}
function bossPanel(boss) {
  plate(88, 43, 168, 29, '#f87559');
  panel(ctx, 'gauge', 93, 47, 21, 21);
  bossFace(boss.stage, 94, 48, 19);
  text(stages[boss.stage].boss, 184, 48, { align: 'center', color: gold });
  bar(119, 58, 130, boss.hp / boss.maxHP, ['#ffe49b','#f87559','#c3384d'], world.ghostBoss / boss.maxHP);
  if (!boss.phase) return;
  plate(148, 71, 72, 17, boss.phase === 3 ? '#ff987e' : gold);
  text('PHASE ' + boss.phase + '/3', 184, 76, { align: 'center', color: boss.phase === 3 ? '#ff987e' : gold });
}
function miniPanel(enemy) {
  plate(88, 43, 168, 29, gold);
  panel(ctx, 'gauge', 93, 47, 21, 21);
  enemyFace(enemy.kind, 96, 50);
  text(enemy.title, 184, 48, { align: 'center', color: gold });
  bar(119, 58, 130, enemy.hp / enemy.maxHP, [gold], world.ghostMini / enemy.maxHP);
}
function hintPanel(label) {
  const width = pixelWidth(label) + 20;
  plate(160 - (width >> 1), 74, width, 19, mint);
  centered(label, 80);
}
function hud() {
  const squad = Boolean(world.heroes);
  shifted(SAFE_L, () => {
    if (squad) world.heroes.forEach(teamPanel);
    else soloPanel(world.hero);
    if (world.focus) focusPanel(world.focus);
  });
  if (squad) teamScore();
  else stagePanel();
  drawCombo(ctx, comboSheet(), world.combo, world.comboTimer, squad ? playerColors[world.comboSlot] : undefined, SAFE_L);
  if (world.bossIntro || world.dialogue) return;
  const boss = world.enemies.find(enemy => enemy.boss && enemy.hp);
  centred(() => {
    const mini = world.enemies.find(enemy => enemy.title && enemy.hp);
    if (boss) bossPanel(boss);
    else if (mini && !world.banner) miniPanel(mini);
    else if (world.hint && !world.intro && !world.banner) hintPanel(world.hint.text);
    if (world.lock?.rush) {
      const left = Math.ceil(world.lock.rush / 60), color = left <= 5 ? '#ff987e' : gold;
      plate(114, 43, 92, 19, color);
      centered('SPEED BONUS ' + left, 49, 8, color);
    }
  });
}
function dialogueBox() {
  const { dialogue } = world;
  const [speaker, line] = dialogue.lines[dialogue.index];
  const bossTalking = speaker === 'boss';
  const hero = (team().find(member => !member.out) ?? world.hero).sprite;
  const slide = Math.max(0, 8 - (dialogue.index ? 8 : dialogue.tick)) * 14;
  wash(.75);
  for (const [x, active, accent] of [[8 - slide, !bossTalking, '#83e4fa'], [244 + slide, bossTalking, '#ff625b']]) {
    const lift = active ? 0 : 4;
    panel(ctx, active ? 'panel' : 'panel_dim', x, 36 + lift, 68, 68);
    meter(ctx, x + 4, 37 + lift, 60, 1, active ? accent : '#575273', 1);
    if (x < 100) drawPortrait(ctx, hero, x + 2, 38 + lift);
    else bossFace(world.stageIndex, x + 2, 38 + lift, 64);
    if (!active) {
      ctx.globalAlpha = .55;
      veil(ctx, x + 2, 38 + lift, 64, 64);
      ctx.globalAlpha = 1;
    }
  }
  centered('VS', 58, 16, world.tick % 2 ? gold : cream);
  plate(8, 108, 304, 52, bossTalking ? '#ff625b' : '#83e4fa');
  const name = bossTalking ? world.stage.boss : heroes[hero].name;
  const width = pixelWidth(name) + 10;
  const left = bossTalking ? 306 - width : 14;
  plate(left, 102, width, 15, bossTalking ? '#ff625b' : '#83e4fa');
  pixelText(ctx, name, left + 5, 106, { color: bossTalking ? '#ff8c82' : '#83e4fa' });
  let remaining = typedLength(dialogue);
  wrap(line).forEach((row, i) => {
    if (remaining > 0) text(row.slice(0, remaining), 18, 120 + i * 11);
    remaining -= row.length + 1;
  });
  if (typedLength(dialogue) === line.length && clock % 40 < 28) text('HIT →', 304, 149, { align: 'right', color: gold });
}
function drawParticle(obj, x, y) {
  const age = obj.life - obj.ttl;
  if (obj.sprite === 'callout' || obj.sprite === 'teamSuper') return;
  if (obj.sprite === 'label') {
    const word = labelSprite(obj.label);
    const pad = Math.ceil((word ? artFrame(word)[2] : pixelWidth(obj.label)) / 2) + 4;
    const left = clamp(x, pad, VIEW_W - pad), top = clamp(y - obj.z - Math.floor(age / 3), 31, VIEW_H - 15);
    if (!word) text(obj.label, left, top, { color: obj.label.startsWith('+') ? mint : gold, size: 9, align: 'center' });
    else if (obj.ttl > 8 || obj.ttl % 2) spr(ctx, word, left, Math.max(world.enemies.some(enemy => enemy.boss) ? 90 : 37, top - 14));
  } else if (obj.sprite === 'spark' && obj.color) {
    spr(ctx, 'ember', x, Math.round(y - obj.z), { index: obj.ttl < 5 ? 2 : obj.size > 1 ? 0 : 1, tint: obj.color });
  } else if (obj.sprite === 'shock') {
    if (!obj.harmless) {
      const [rx] = shockSize(age);
      const frames = vfxFrames('eruption', bossPalettes[world.stageIndex]);
      const art = frames[Math.min(frames.length - 1, Math.floor(age / 5))];
      for (const way of [-1, 1]) ctx.drawImage(art, x + way * rx - art.width / 2, y - art.height + 2);
    }
  } else drawHit(ctx, obj, x, y - obj.z);
}
function ring(color, x, y, rx, ry) {
  const [sx, sy, w, h] = artFrame('ring_' + color, Math.max(0, Math.min(19, Math.round(rx / 8) - 1)));
  ctx.drawImage(image, sx, sy, w, h, x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2);
}
// Menus keep their 320-column layout in the middle of the view; `margin` is how far in they start.
let margin = 0;
function shifted(next, draw) {
  const before = margin;
  ctx.save();
  ctx.translate(next - before, 0);
  margin = next;
  draw();
  margin = before;
  ctx.restore();
}
const centred = draw => shifted((VIEW_W - MIN_VIEW_W) >> 1, draw);
const fullWidth = draw => shifted(0, draw);
const cover = name => veil(ctx, -margin, 0, VIEW_W, VIEW_H, name);
const backdrop = (stage, camera) => fullWidth(() => drawStage(ctx, stage, camera, clock));
function wash(opacity) {
  ctx.globalAlpha = opacity;
  cover();
  ctx.globalAlpha = 1;
}
function revivePrompt(hero, x, y) {
  const active = hero.reviveProgress > 0;
  const color = active ? mint : world.tick % 30 < 15 ? gold : '#fb866e';
  plate(x - 30, y - 4, 60, 27, color);
  text('REVIVE', x, y + 1, { align: 'center', color });
  meter(ctx, x - 24, y + 11, 48, hero.reviveProgress / REVIVE_HOLD, mint, 5);
  meter(ctx, x - 24, y + 18, 48, hero.reviveTimer / REVIVE_TICKS, color, 2);
}
function actorShadow(obj, x, y) {
  if (obj.pitFall || (obj.spawnType === 'manhole' && obj.spawnTick * 3 < obj.spawnDuration * 2)) return;
  const w = obj.boss ? 21 : obj.kind === 'heavy' ? 18 : obj.kind === 'jumper' ? 11 : 14;
  shadow(ctx, x, y, obj.z, w, ['jumper', 'dasher'].includes(obj.kind) ? .19 : 0);
}
function chain(enemy, x, y) {
  const { timer } = enemy;
  if (enemy.mode !== 'lash' || timer > 38 || timer <= 18) return;
  const [index, reach] = timer > 32 ? [0, 27] : timer > 27 ? [1, 25] : timer > 22 ? [2, 25] : [0, 12];
  drawEnemyFx(ctx, 'chain', index, x + enemy.facing * reach, y - (timer > 32 ? 40 : timer > 24 ? 34 : 27), enemy.facing);
}
function drawFire(fire, x, y) {
  const { ttl, age } = fire;
  const index = age < 4 ? 0 : age < 9 ? 1 : ttl < 7 ? 7 : ttl < 16 ? 6 : 2 + Math.floor(age / 6) % 4;
  drawEnemyFx(ctx, 'fire', index, x, y);
}
function dropBounce(obj) {
  return Math.max(0, 11 - obj.age) + (obj.age % 28 < 14 ? 2 : 3);
}
// Rings lie on the floor: over the shadows, under everyone standing there.
function groundRings() {
  for (const particle of world.particles) {
    if (particle.sprite !== 'shock' && particle.sprite !== 'teamSuper') continue;
    const x = Math.round(particle.x - world.camera), y = Math.round(particle.y);
    const age = particle.life - particle.ttl;
    if (particle.sprite === 'shock') {
      const [rx, ry] = shockSize(age);
      ring(particle.harmless ? 'gold' : age % 4 < 2 ? 'gold' : 'red', x, y, rx, ry);
      if (particle.harmless) ring('pink', x, y, rx + 10, ry + 4);
    } else {
      ctx.globalAlpha = Math.min(1, particle.ttl / 10);
      ring('cyan', x, y, 22 + age * 8, 9 + age * 2);
      ring('pink', x, y, 12 + age * 5, 5 + age);
      ctx.globalAlpha = 1;
    }
  }
  for (const enemy of world.enemies) {
    if (enemy.elite && enemy.hp && enemy.mode !== 'spawn') ring('gold', Math.round(enemy.x - world.camera), Math.round(enemy.y), world.tick % 30 < 15 ? 17 : 19, 6);
    if (enemy.mode !== 'wind') continue;
    const x = Math.round(enemy.x - world.camera), y = Math.round(enemy.y);
    drawAttackLane(ctx, enemy, x, y);
    if (enemy.pattern === 'spin') ring('cyan', x, y + 2, 26, 10);
    if (enemy.pattern === 'slam') {
      const [rx, ry] = shockSize(SHOCK_TICKS - 1);
      ring('red', x + enemy.facing * 17, y, rx, ry);
    }
  }
}
function actorGround(obj, x, y) {
  if (obj.pitFall) {
    ctx.save();
    if (pitFallClip(ctx, world, obj)) {
      drawActor(ctx, { ...obj, z: 6 - (PIT_FALL_TICKS - obj.pitFall) * 2 }, x, y, world.tick);
    }
    ctx.restore();
    return;
  }
  const dodge = obj.pose === 'dodge';
  if (dodge || obj.mode === 'rush' || obj.mode === 'dash' || (obj.mode === 'skate' && (obj.timer > 38 || obj.timer <= 26))) {
    const way = dodge ? obj.dodgeDir : obj.facing;
    const tint = dodge ? '#9dfbe0' : obj.boss ? bossPalettes[obj.stage][1] : undefined;
    for (const [distance, opacity] of [[16,.18],[8,.32]]) {
      ctx.globalAlpha = opacity;
      drawActor(ctx, obj, x - way * distance, y, world.tick, tint);
    }
    ctx.globalAlpha = 1;
  } else if (obj.mode === 'spin' && obj.spinX !== undefined) {
    const cyan = '#7fe6f5';
    for (const [delay, opacity] of [[6, .19], [3, .35]]) {
      ctx.globalAlpha = opacity;
      drawActor(ctx, obj, x - obj.spinX * delay, y - obj.spinY * delay, world.tick, cyan);
    }
    ctx.globalAlpha = 1;
  }
  // Boss effects are layered by the scene.
  const effects = obj.boss ? { back: [], front: [] } : actorVfx(obj, world.tick);
  for (const effect of effects.back) drawEffect(ctx, effect, x, y - obj.z);
  drawActor(ctx, obj, x, y, world.tick);
  for (const effect of effects.front) drawEffect(ctx, effect, x, y - obj.z);
  chain(obj, x, y);
}
const projectilePalettes = {
  molten: palettes.piston, firebomb: palettes.piston, shuriken: palettes.violet, volt: palettes.toxic, energy: palettes.gold,
};
function directionalTells() {
  for (const enemy of world.enemies) {
    const x = Math.round(enemy.x - world.camera), y = Math.round(enemy.y);
    if (enemy.mode === 'wind') {
      const locked = enemy.timer <= TELL_FLASH;
      const top = y - (enemy.boss ? 79 : 65);
      const gap = Math.min(17, 4 + Math.floor(enemy.timer / 2));
      const tint = locked ? cream : '#ff805e';
      for (const side of [-1, 1]) spr(ctx, 'chevron', x + side * gap, top, { flip: side > 0, tint });
      if (locked) spr(ctx, 'twinkle', x, top, { index: enemy.timer > 5 ? 1 : 2, tint: '#fffbe8' });
    } else if (enemy.kind === 'dasher' && enemy.mode === 'rush') {
      for (let i = 0; i < 3; i++) spr(ctx, 'speed', x - enemy.facing * (22 + 7 * i), y - i * 6 - 6, { flip: enemy.facing < 0, tint: '#ffc275' });
    } else if (enemy.kind === 'jumper' && enemy.mode === 'leap') {
      for (let i = 0; i < 3; i++) spr(ctx, 'speed', x - enemy.facing * (14 + i * 5), y + 3 + i * 3, { flip: enemy.facing < 0, tint: '#ce91ee' });
    }
  }
}
function introBanner(eyebrow, title, remaining, total, top = 34) {
  const slide = clamp(Math.min(total - remaining + 1, remaining) / 13, 0, 1);
  const x = Math.round((1 - slide) ** 2 * VIEW_W) * (remaining < 13 ? 1 : -1);
  ctx.save();
  ctx.translate(x, top);
  panel(ctx, 'panel_dim', -6 - margin, 68, VIEW_W + 12, 39);
  meter(ctx, 32, 70, 60, 1, mint, 2);
  meter(ctx, 228, 103, 60, 1, gold, 2);
  for (let i = 0; i < 3; i++) {
    spr(ctx, 'speed', 36 + i * 4, 78 + i * 6, { tint: mint });
    spr(ctx, 'speed', 284 - i * 4, 97 - i * 6, { flip: true, tint: gold });
  }
  centered(eyebrow, 75, 8, mint);
  centered(title, 86, 14, gold);
  ctx.restore();
}
// Full-screen splash: black, a waist-up portrait and the boss's name in arcade lettering.
function bossEntrance() {
  const remaining = world.bossIntro;
  const age = bossIntroTicks - remaining;
  const fade = Math.min(1, (age + 1) / 8, remaining / 10);
  const ease = 1 - (1 - Math.min(1, (age + 1) / 14)) ** 3;
  const stage = world.stageIndex;
  ctx.save();
  ctx.globalAlpha = fade;
  cover();
  drawBossPortrait(ctx, stage, 160 + Math.round((1 - ease) * 150), 182);
  spr(ctx, 'boss_name', 160 - Math.round((1 - ease) * 200), 187, { index: stage });
  if (age % 30 < 20) centered('WARNING // BOSS', 6, 8, '#ff625b');
  centered(stages[stage].district, 209, 8, '#c5e7ff');
  meter(ctx, 40, 204, 240, ease, '#ff625b', 1);
  ctx.globalAlpha = .6 * Math.max(0, 1 - age / 5);
  cover('white');
  ctx.restore();
}

// A swung weapon stays in front of the foe it hits.
// Shock flames burn behind everyone, so they never hide the fighter they are chasing.
const depth = obj => obj.sprite === 'shock' ? TOP - 1 : obj.y + (obj.pose in weaponMoves ? 6 : 0);
// A boss's big effects also stay behind any hero they reach.
function bossLayers(boss, fighters) {
  const { back, front } = actorVfx(boss, world.tick);
  const reached = fighters.filter(hero => Math.abs(hero.x - boss.x) < 90).map(hero => hero.y - .1);
  return [[{ boss, x: boss.x, y: TOP - 1, effects: back }, 'bossfx'],
    [{ boss, x: boss.x, y: Math.min(boss.y + .1, ...reached), effects: front }, 'bossfx']];
}

const scene = () => fullWidth(drawScene);
function drawScene() {
  // Pauses, dialogue and overlays stop the shake, so they show the picture level.
  const shakeY = mode === 'play' && !world.dialogue && !world.bossIntro ? world.shake.y : 0;
  const { lock } = world;
  const incoming = lock?.delay && lock.wave + 1 < lock.zone.waves.length;
  ctx.save();
  ctx.translate(0, shakeY);
  drawStage(ctx, world.stageIndex, world.camera, world.tick, world.spawnPoints);
  drawHazardFloors(ctx, world);
  for (const boss of world.enemies) {
    if (!boss.boss || boss.pattern !== 'leap' || !['wind', 'leap'].includes(boss.mode)) continue;
    const x = Math.round(boss.landingX - world.camera), y = Math.round(boss.landingY);
    const color = world.tick % 12 < 6 ? '#f98d78' : '#fbb273';
    const [rx, ry] = shockSize(SHOCK_TICKS - 1);
    if (boss.stage !== 2) ring('red', x, y, rx, ry);
    spr(ctx, 'target', x, y, { tint: color });
  }
  for (const { sprite, landingX, landingY } of world.projectiles) {
    if (sprite !== 'firebomb') continue;
    spr(ctx, 'target', Math.round(landingX - world.camera), Math.round(landingY), { tint: world.tick % 8 < 4 ? '#ff7a4a' : '#ffd272' });
  }
  const fighters = team().filter(hero => !hero.out);
  const drawables = [
    ...[...fighters, ...world.enemies].map(obj => [obj, 'actor']),
    ...world.props.map(obj => [obj, 'prop']), ...world.drops.map(obj => [obj, 'drop']),
    ...(world.hazards ?? []).filter(hazard => hazard.type === 'train' || hazard.type === 'explosiveBarrel').map(obj => [obj, 'hazard']),
    ...world.projectiles.map(obj => [obj, 'projectile']),
    ...world.particles.filter(obj => !isHazardEffect(obj.sprite)).map(obj => [obj, 'fx']),
    ...world.enemies.filter(enemy => enemy.boss && !enemy.pitFall).flatMap(boss => bossLayers(boss, fighters)),
  ].sort(([a], [b]) => depth(a) - depth(b));
  for (const [obj, kind] of drawables) {
    const x = Math.round(obj.x - world.camera), y = Math.round(obj.y);
    if (x < -36 || x > VIEW_W + 36) continue;
    if (kind === 'actor') actorShadow(obj, x, y);
    else if (kind === 'prop') shadow(ctx, x, y, 0, 10, .12);
    else if (kind === 'drop') shadow(ctx, x, y, dropBounce(obj), 8, .29);
  }
  groundRings();
  for (const [obj, kind] of drawables) {
    if (kind === 'bossfx') {
      for (const effect of obj.effects) drawEffect(ctx, effect, Math.round(obj.x - world.camera), Math.round(obj.boss.y) - obj.boss.z);
      continue;
    }
    if (kind === 'hazard') {
      drawHazardObject(ctx, obj, world);
      continue;
    }
    const x = Math.round(obj.x - world.camera), y = Math.round(obj.y);
    if (x < -36 || x > VIEW_W + 36) continue;
    if (kind === 'actor') {
      // Whoever was just struck rattles in place while the hit is held.
      const rattle = world.freeze && obj.hitFlash >= 4 ? (clock % 4 < 2 ? 1 : -1) * (world.freeze >= 6 ? 3 : 2) : 0;
      actorGround(obj, x + rattle, y);
    }
    else if (kind === 'fx') drawParticle(obj, x, y);
    else if (obj.sprite === 'fire') drawFire(obj, x, y);
    else if (kind === 'projectile') {
      const art = items[obj.sprite === 'firebomb' ? 'molten' : obj.sprite];
      ctx.save();
      ctx.translate(x, y - obj.z);
      ctx.scale(obj.facing, 1);
      const [, mid, light] = projectilePalettes[obj.sprite] ?? palettes.steel;
      for (let i = 1; i <= 3; i++) {
        spr(ctx, 'speed', -8 - i * 9, ((world.tick + i) % 3) - 1, { tint: i < 2 ? light : mid });
      }
      ctx.drawImage(art, -Math.floor(art.width / 2), -Math.floor(art.height / 2));
      ctx.restore();
    }
    else {
      const art = items[obj.sprite];
      const bounce = kind === 'drop' ? dropBounce(obj) : 0;
      ctx.drawImage(art, x - Math.floor(art.width / 2), y - art.height - bounce);
    }
  }
  directionalTells();
  for (const particle of world.particles) {
    const x = Math.round(particle.x - world.camera);
    if (isHazardEffect(particle.sprite) && x >= -52 && x <= VIEW_W + 52) {
      drawHazardEffect(ctx, particle, x, Math.round(particle.y));
    }
  }
  for (const particle of world.particles) {
    if (particle.sprite !== 'teamSuper') continue;
    const x = Math.round(particle.x - world.camera), y = Math.round(particle.y);
    ctx.globalAlpha = Math.min(1, particle.ttl / 10);
    drawTeamSuper(ctx, particle, x, y, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
  if (world.heroes) {
    for (const hero of fighters) {
      if (hero.reviveTimer) continue;
      const mine = coop?.type !== 'local' && hero.id === coop?.you;
      text(mine ? 'YOU' : hero.slot + 1 + 'P', Math.round(hero.x - world.camera), Math.round(hero.y - hero.z) - 70,
        { align: 'center', color: playerColors[hero.slot] });
    }
    for (const hero of fighters) {
      if (hero.reviveTimer) revivePrompt(hero, Math.round(hero.x - world.camera), Math.round(hero.y) - 59);
    }
  }
  for (const particle of world.particles) {
    if (particle.sprite !== 'callout') continue;
    drawCallout(ctx, particle, Math.round(particle.x - world.camera), Math.round(particle.y) - particle.z, VIEW_W, Boolean(comboRank(world.combo)), SAFE_L);
  }
  ctx.restore();
  fillShakeGap(ctx, shakeY, VIEW_W, VIEW_H);
  drawHazardWarnings(ctx, world);
  if (world.flash) {
    ctx.globalAlpha = world.flash / finisherFlashTicks * .32;
    veil(ctx, 0, 0, VIEW_W, VIEW_H, 'white');
    ctx.globalAlpha = 1;
  }
  if (lock) {
    for (const x of [ARENA_L + 8, VIEW_W - ARENA_R - 9]) {
      for (let y = TOP - 3; y < BOTTOM; y += 11) spr(ctx, 'barrier_post', x, y);
    }
    if (incoming) {
      centred(() => {
        plate(104, 99, 112, 32);
        centered('WAVE ' + (lock.wave + 2), 105, 8, gold);
        centered('INCOMING', 117, 8, cream);
      });
    }
  }
  hud();
  if (world.goFrom !== null && world.tick % 34 < 23) {
    const x = VIEW_W - SAFE_R - 72;
    plate(x, 60, 68, 24);
    text('GO', x + 8, 65, { size: 14, color: gold });
    spr(ctx, 'arrow', x + 49 + (world.tick % 16 < 8 ? 0 : 2), 71);
  }
  if (mode !== 'play') return;
  if (world.arena?.next) {
    centred(() => {
      plate(86, 94, 148, 33, '#b46781');
      centered('HEAL UP · ' + Math.ceil(world.arena.remaining / 60), 99, 10, mint);
    centered((world.arena.mode === 'bossRush' ? 'NEXT BOSS ' : 'NEXT WAVE ') + world.arena.next.round, 113, 8, gold);
    });
  }
  if (world.bossIntro) centred(bossEntrance);
  else if (world.dialogue) centred(dialogueBox);
  else if (world.banner && !incoming) {
    // Fights carry on under this one, so it stays up on the wall, clear of the fighters.
    const { eyebrow, title, timer } = world.banner;
    centred(() => introBanner(eyebrow, title, timer, bannerTicks, 2));
  }
  else if (world.intro && !incoming) centred(() => introBanner(world.stage.district, world.stage.name, world.intro, stageIntroTicks));
}

function chromeTitle(word, y) {
  const [, , w] = artFrame('word_' + word);
  spr(ctx, 'word_' + word, 160 - (w >> 1), y);
}
function sunburst(cx, cy, opacity) {
  ctx.globalAlpha = opacity;
  spr(ctx, 'rays', cx, cy, { index: Math.floor(clock / 12) });
  ctx.globalAlpha = 1;
}
function marquee() {
  const step = Math.floor(clock / 8);
  const bulbs = [];
  const left = 4 - margin, right = left + Math.floor((VIEW_W - 10) / 10) * 10;
  for (let x = left; x < right; x += 10) bulbs.push([x, 3]);
  for (let y = 13; y < 214; y += 10) bulbs.push([right, y]);
  for (let x = right - 10; x > left; x -= 10) bulbs.push([x, 218]);
  for (let y = 208; y > 3; y -= 10) bulbs.push([left, y]);
  bulbs.forEach(([x, y], i) => spr(ctx, 'bulb', x + 1, y + 1, { index: (i + step) % 3 ? 1 : 0 }));
}
function powerScreen() {
  cover();
  marquee();
  if (clock % 60 < 40) centered('PRESS START', 100, 14, gold);
  centered('TAP / ENTER / GAMEPAD', 124, 8, gray);
}
const titleSlam = 16, attractTicks = 960, attractScores = 600;
const titleLogoWidth = 166, titleLogoHeight = 103, titleLogoFrames = 12;
let titleSides;
// The key art is 320 columns; on a wider view its own blurred, darkened copy carries on to the edges.
function widerKeyart(keyart) {
  if (titleSides?.width === VIEW_W) return titleSides;
  const layer = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const small = layer(40, 19), front = layer(MIN_VIEW_W, VIEW_H);
  small.getContext('2d').drawImage(keyart, 0, 50, MIN_VIEW_W, 150, 0, 0, 40, 19);
  const face = front.getContext('2d'), fade = face.createLinearGradient(0, 0, MIN_VIEW_W, 0);
  face.drawImage(keyart, 0, 0);
  for (const [at, alpha] of [[0, 0], [.1, 1], [.9, 1], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${alpha})`);
  face.globalCompositeOperation = 'destination-in';
  face.fillStyle = fade;
  face.fillRect(0, 0, MIN_VIEW_W, VIEW_H);
  titleSides = layer(VIEW_W, VIEW_H);
  const paint = titleSides.getContext('2d');
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(small, 0, 0, VIEW_W, VIEW_H);
  paint.fillStyle = 'rgba(12,8,30,.45)';
  paint.fillRect(0, 0, VIEW_W, VIEW_H);
  paint.drawImage(front, (VIEW_W - MIN_VIEW_W) >> 1, 0);
  return titleSides;
}
function title() {
  const { logo, keyart } = bootArt ?? {};
  const cycle = titleTick % attractTicks;
  const showScores = cycle >= attractScores;
  const shake = titleTick >= titleSlam && titleTick < titleSlam + 10 ? (titleTick % 4 < 2 ? 2 : -2) : 0;
  cover();
  if (keyart) ctx.drawImage(VIEW_W > MIN_VIEW_W ? widerKeyart(keyart) : keyart, -margin, shake);
  for (let i = 0; i < 22; i++) {
    const rise = (clock * (.35 + i % 3 * .15) + i * 47) % 200;
    spr(ctx, 'ember', (i * 73 + Math.sin((clock + i * 40) / 30) * 6 + 320) % VIEW_W - margin, 214 - rise, { index: i + (clock >> 3) });
  }
  if (showScores) {
    wash(.55);
    scorePanel(66, 108, 188, 5);
  }
  if (logo) {
    const drop = Math.max(0, titleSlam - titleTick);
    const shine = Math.floor((titleTick - titleSlam - 20) % 210 / 3);
    const index = shine > 0 && shine < titleLogoFrames ? shine : 0;
    ctx.drawImage(logo, index * titleLogoWidth, 0, titleLogoWidth, titleLogoHeight,
      (MIN_VIEW_W - titleLogoWidth) >> 1, 7 - drop * 8 - shake, titleLogoWidth, titleLogoHeight);
  }
  if (titleTick >= titleSlam && titleTick < titleSlam + 8) {
    ctx.globalAlpha = 1 - (titleTick - titleSlam) / 8;
    cover('white');
    ctx.globalAlpha = 1;
  }
  if (titleTick < titleSlam) return;
  ctx.globalAlpha = .6;
  veil(ctx, -margin, 184, VIEW_W, 40);
  ctx.globalAlpha = 1;
  if (clock % 60 < 40) centered('PRESS START', 190, 14, gold);
  centered('TAP / ENTER / GAMEPAD', 210, 8, cream);
}
// Pips derive from the movesets so they stay true to how each fighter plays.
const statRows = [
  ['POW', ({ combo }) => combo.reduce((sum, move) => sum + move.damage, 0)],
  ['SPD', ({ combo }) => 1 / combo.reduce((sum, move) => sum + move.duration, 0)],
  ['RNG', ({ combo }) => combo.reduce((sum, move) => sum + move.range, 0)],
];
function stat(name, measure) {
  const values = roster.map(hero => measure(heroes[hero]));
  return 2 + Math.round(3 * (measure(heroes[name]) - Math.min(...values)) / (Math.max(...values) - Math.min(...values) || 1));
}
function select() {
  backdrop(0, 60);
  wash(.85);
  for (let x = -224 - margin + (clock >> 1) % 32; x < VIEW_W - margin; x += 32) {
    for (let y = 0; y < VIEW_H; y += 32) spr(ctx, 'stripes', x + y, y);
  }
  plate(30, 0, 260, 22, gold);
  centered('SELECT YOUR FIGHTER', 4, 14, gold);
  roster.forEach((name, i) => {
    const x = 8 + i * 104, chosen = i === pick;
    panel(ctx, chosen ? 'panel' : 'panel_dim', x, 23, 96, 155);
    meter(ctx, x + 4, 24, 88, 1, chosen ? (clock % 24 < 12 ? gold : cream) : '#575273', 2);
    drawPortrait(ctx, name, x + 16, 26);
    if (!chosen) {
      ctx.globalAlpha = .45;
      veil(ctx, x + 3, 26, 90, 64);
      ctx.globalAlpha = 1;
    }
    meter(ctx, x + 3, 90, 90, 1, chosen ? '#a8324f' : '#2b2945', 8);
    text(heroes[name].name, x + 48, 92, { align: 'center', color: chosen ? gold : gray });
    if (chosen) {
      spr(ctx, 'spotlight', x + 48, 101);
      for (const [a, b, flip] of [[x - 2, 21, false], [x + 98, 21, true]]) spr(ctx, 'corner', a, b, { flip });
      for (const [a, flip] of [[x - 2, false], [x + 98, true]]) spr(ctx, 'corner', a, 174, { flip });
      const bob = clock % 32 < 16 ? 0 : 2;
      plate(x + 3, 101 + bob, 23, 15, '#e5484f');
      text('1P', x + 9, 105 + bob);
    }
    spr(ctx, 'platform', x + 48, 173, { index: chosen ? 0 : 1 });
    shadow(ctx, x + 48, 173, 0, 14);
    const poses = chosen ? ['idle', 'jab', 'cross', 'hook', 'finish', 'idle', 'blitz', 'throw', 'special'] : ['idle'];
    const pose = poses[Math.floor(clock / 24) % poses.length];
    drawActor(ctx, { sprite: name, z: 0, facing: 1, pose }, x + 48, 173, clock);
  });
  const name = roster[pick];
  const { moves, special } = heroes[name];
  plate(6, 176, 308, 41, '#b46781');
  ['COMBO', 'RUN/AIR', 'GRAB', 'SPECIAL'].forEach((label, i) => {
    text(label, 12, 181 + i * 8, { color: gold });
    text(moves[i] + (i === 3 ? '  -' + special.cost + ' HP' : ''), 60, 181 + i * 8);
  });
  statRows.forEach(([label, measure], i) => {
    text(label, 246, 184 + i * 10, { color: mint });
    for (let pip = 0; pip < 5; pip++) {
      const on = pip < stat(name, measure);
      spr(ctx, on ? 'pip_on' : 'pip_off', 268 + pip * 8, 184 + i * 10, on ? { tint: gold } : {});
    }
  });
  centered('TAP / STICK CHOOSE · HIT / ENTER NEXT', 217, 8, gray);
}

const optionCard = (row, i) => [12 + i * 100, 65 + row * 58, 96, 24];
const optionsBack = [12, 169, 88, 26];
const optionsStart = [119, 169, 189, 26];
const stageCard = i => [13 + i % stageColumns * 148, 85 + Math.floor(i / stageColumns) * 23, 146, 21];
const stageBack = [106, 188, 108, 20];
const initialCard = i => [66 + i * 65, 81, 58, 85];
const initialLettersTop = 101;
const initialLettersBottom = 146;
const initialsSave = [106, 178, 108, 25];

function contains([left, top, w, h], x, y) {
  return x >= left && x < left + w && y >= top && y < top + h;
}

function options() {
  backdrop(0, 72);
  wash(.8);
  sunburst(160, 102, .1);
  marquee();
  chromeTitle('GAME SETUP', 12);
  const descriptions = [
    ['FIGHT THROUGH EIGHT STAGES', 'FIGHT ALL EIGHT BOSSES BACK TO BACK', 'ENDLESS WAVES · CHASE THE HIGH SCORE'],
    ['CLASSIC ARCADE BALANCE', 'FASTER FOES · HARDER HITS', 'FASTEST FOES · HARDEST HITS'],
  ];
  const rows = [
    ['MODE', gameModes.map(key => GAME_MODES[key]), modePick],
    ['DIFFICULTY', difficulties.map(key => key.toUpperCase()), difficultyPick],
  ];
  rows.forEach(([label, choices, selected], row) => {
    const focused = optionsRow === row;
    if (focused) text('→', 12, 52 + row * 58, { color: mint });
    text(label, 23, 52 + row * 58, { color: focused ? mint : gray });
    choices.forEach((choice, i) => {
      const bounds = optionCard(row, i);
      const [x, y, w] = bounds;
      const active = i === selected;
      plate(...bounds, active ? gold : '#806884');
      if (active) meter(ctx, x + 4, y + 4, w - 8, 1, '#65405e', 8);
      text(choice, x + w / 2, y + 8, { align: 'center', color: active ? gold : cream });
    });
    centered(descriptions[row][selected], 94 + row * 58, 8, gray);
  });
  plate(...optionsBack, '#b46781');
  text('BACK', 56, 178, { align: 'center' });
  plate(...optionsStart, gold);
  text(modePick === 0 ? 'STAGE SELECT' : 'START RUN', 213, 176, { align: 'center', size: 12, color: gold });
  centered('UP / DOWN ROW · ← / → CHOOSE · HIT / ENTER NEXT', 211, 8, gray);
}

function stageSelect() {
  backdrop(stagePick, 54);
  wash(.74);
  chromeTitle('STAGE SELECT', 13);
  const stage = stages[stagePick];
  const unlocked = canStartStage(stagePick, unlockedStages);
  plate(13, 44, 294, 37, unlocked ? gold : '#806884');
  panel(ctx, 'gauge', 19, 46, 33, 33);
  bossFace(stagePick, 20, 47, 31, 1);
  text(stage.district, 60, 50, { color: mint });
  text('BOSS / ' + stage.boss, 60, 65);
  text(unlocked ? 'READY' : 'LOCKED', 297, 65, { color: unlocked ? gold : '#e3a8bb', align: 'right' });
  stages.forEach(({ name }, i) => {
    const bounds = stageCard(i);
    const [x, y, w] = bounds;
    const active = i === stagePick;
    const open = canStartStage(i, unlockedStages);
    plate(...bounds, active ? gold : open ? '#b46781' : '#575273');
    if (active) meter(ctx, x + 4, y + 3, w - 8, 1, '#65405e', 8);
    text('STAGE ' + (i + 1), x + 7, y + 3, { color: open ? gold : gray });
    text(open ? 'OPEN' : 'LOCKED', x + w - 7, y + 3, { align: 'right', color: open ? mint : '#e3a8bb' });
    text(name, x + 7, y + 11, { color: open ? cream : gray });
  });
  plate(...stageBack, '#b46781');
  centered('BACK', 194, 8, cream);
  centered(unlocked ? 'HIT / ENTER TO START · TAP TWICE' : 'CLEAR THE PREVIOUS STAGE TO UNLOCK', 214, 8, gray);
}

function initialArrow(x, y, direction) {
  spr(ctx, 'arrow', x, y + direction * 3, { index: direction > 0 ? 1 : 2 });
}

function initialsScreen() {
  if (coop?.type === 'guest') {
    scene();
    return overlay('HIGH SCORE', 'HOST IS ENTERING INITIALS', 'WAITING FOR THE HOST');
  }
  backdrop(world.stageIndex, 54);
  wash(.8);
  sunburst(160, 118, .1);
  marquee();
  chromeTitle('NEW HIGH SCORE', 21);
  plate(80, 54, 160, 21, '#b46781');
  centered('SCORE ' + world.score + (world.arena ? ' / WAVE ' + world.arena.round : ''), 61, 8, gold);
  [...initialsEntry.letters].forEach((letter, i) => {
    const [x, , w] = initialCard(i);
    const active = i === initialsEntry.slot;
    plate(x, initialLettersTop, w, initialLettersBottom - initialLettersTop, active ? gold : '#806884');
    if (active) {
      panel(ctx, 'gauge', x + 4, initialLettersTop + 4, w - 8, initialLettersBottom - initialLettersTop - 8);
      initialArrow(x + w / 2, 89, 1);
      initialArrow(x + w / 2, 158, -1);
    }
    pixelText(ctx, letter, x + w / 2, 109, { scale: 4, color: active ? gold : cream, align: 'center' });
  });
  plate(...initialsSave, gold);
  centered('SAVE', 183, 14, gold);
  centered('UP / DOWN CHANGE · LEFT / RIGHT MOVE', 210, 8, gray);
}

function overlay(...lines) {
  shifted((VIEW_W - MIN_VIEW_W) >> 1, () => overlayBox(...lines));
}
function overlayBox(heading, message, detail) {
  wash(.65);
  // The pause box sits high, so the touch buttons being tried out stay in the clear.
  const y = mode === 'pause' ? 4 : 72;
  plate(30, y, 260, 72, gold);
  for (let x = 34; x < 286; x += 8) {
    spr(ctx, 'bulb', x + 2, y + 4, { index: (x + clock) % 48 < 24 ? 0 : 1 });
    spr(ctx, 'bulb', x + 2, y + 67, { index: (x - clock % 48) % 48 < 24 ? 0 : 1 });
  }
  chromeTitle(heading, y + 8);
  centered(message, y + 41, 9, cream);
  centered(detail, y + 54, 8, mint);
}
function scorePanel(x, y, width, count, survival = false) {
  const entries = survival ? survivalScores : scores;
  plate(x, y, width, 20 + count * 11, '#b46781');
  text(survival ? 'SURVIVAL HIGH SCORES' : 'HIGH SCORES', x + width / 2, y + 5, { align: 'center', color: gold });
  if (!entries.length) text('NO SCORES YET', x + width / 2, y + 22, { align: 'center', color: gray });
  entries.slice(0, count).forEach(({ hero, score, stage, victory, initials, wave, difficulty }, index) => {
    const row = y + 17 + index * 11;
    const points = String(score), edge = x + width - 6;
    const gap = pixelWidth(points) > width - 48 ? 0 : 1;
    const pointsStart = edge - pixelWidth(points, 1, gap);
    text(String(index + 1) + '.', x + 5, row, { color: gray });
    text(normalizeInitials(initials), x + 21, row, { color: mint });
    const fighter = (heroes[hero]?.name ?? hero).slice(0, 7);
    const result = survival ? 'W' + wave + ' ' + difficulty.toUpperCase() : victory ? 'WIN' : 'ST ' + stage;
    const resultStart = Math.min(edge - 45, pointsStart - 6) - pixelWidth(result);
    const showResult = count > 3 && resultStart >= x + 46;
    if (x + 46 + pixelWidth(fighter) + 5 <= (showResult ? resultStart : pointsStart)) text(fighter, x + 46, row);
    if (showResult) text(result, resultStart, row, { color: victory ? mint : gray });
    pixelText(ctx, points, edge, row, { align: 'right', gap, color: index ? cream : gold });
  });
}

const coinButton = [12, 157, 145, 27];
const startButton = [163, 157, 145, 27];
const coinDoor = [214, 62, 98, 90];
function continueScreen() {
  const { credits, count, tick, coin } = world.coinSlot;
  scene();
  wash(.72);
  marquee();
  drawContinueArt(ctx, 'title', 162, 57);
  const mine = team().find(member => member.id === coop?.you) ?? world.hero;
  plate(12, 60, 84, 93, '#b46781');
  drawContinueArt(ctx, 'beaten_' + mine.sprite, 54, 151);
  const urgent = count <= 3 && tick < 24;
  // Each number slams down, and the last three rattle.
  drawContinueArt(ctx, 'digit_' + count, 157 + (urgent ? tick % 4 < 2 ? -1 : 1 : 0), 147 - Math.max(0, 5 - tick) * 3);
  drawContinueArt(ctx, 'door', 263, 152);
  // The coin spins above the slot, then drops in edge-on.
  if (coin) drawContinueArt(ctx, 'coin_3', 263, 125 - Math.max(0, coin - 8), { below: 116 });
  else drawContinueArt(ctx, 'coin_' + Math.floor(clock / 6) % 6, 263, 87);
  const lit = clock % 32 < 20;
  const button = ([x, y, w, h], label, on) => {
    plate(x, y, w, h, on ? gold : '#806884');
    text(label, x + (w >> 1), y + 7, { size: 14, align: 'center', color: on ? lit ? gold : '#c17660' : '#8b7f9c' });
  };
  button(coinButton, 'INSERT COIN', !credits);
  button(startButton, 'CONTINUE', credits);
  centered(credits ? 'HIT / ENTER / START TO FIGHT ON' : 'HIT / ENTER / SELECT TO INSERT COIN', 190, 8, mint);
  centered('CREDITS ' + credits, 204, 8, coin ? cream : gold);
}

function ending(victory) {
  const arenaMode = world.arena?.mode;
  if (victory) fullWidth(() => drawDawn(ctx, clock));
  else {
    scene();
    wash(.79);
  }
  panel(ctx, 'panel_dim', -6 - margin, 0, VIEW_W + 12, 48);
  meter(ctx, 0, 46, MIN_VIEW_W, 1, '#d5917b', 1);
  chromeTitle(victory ? 'VICTORY' : 'GAME OVER', 3);
  centered(arenaMode ? GAME_MODES[arenaMode] + ' / ' + world.difficulty.toUpperCase()
    : victory ? 'LOWTOWN SAVED' : world.stage.name, 35, 8, cream);
  if (world.newHigh) centered('NEW HIGH SCORE!', arenaMode === 'survival' ? 47 : 57, 8, mint);
  const mine = team().find(member => member.id === coop?.you) ?? world.hero;
  if (victory) {
    const hero = mine.sprite;
    plate(17, 71, 70, 68, '#ffcc91');
    drawPortrait(ctx, hero, 22, 73);
    const beat = clock % 96;
    shadow(ctx, 108, 192, 0, 17);
    drawActor(ctx, { sprite: hero, pose: beat < 61 ? 'idle' : 'special', facing: 1,
      z: Math.round(Math.max(0, Math.sin((beat - 61) * Math.PI / 35)) * (beat < 61 ? 0 : 8)) }, 108, 192, clock);
    const grade = world.continues ? 'C' : mine.lives === 3 ? (mine.hp >= 65 ? 'S' : 'A') : mine.lives === 2 ? 'B' : 'C';
    panel(ctx, 'panel_dim', 155, 70, 151, 49);
    text(heroes[hero].name + '  /  GRADE ' + grade, 162, 75, { color: gold });
    text('FINAL SCORE ' + world.score, 162, 86);
    const cleared = arenaMode === 'bossRush' ? 'BOSSES DEFEATED ' + BOSS_RUSH_STAGES.length
      : 'STAGES CLEARED ' + (stages.length - (coop ? 0 : stagePick)) + '/' + stages.length;
    text(cleared, 162, 97);
    text('ENEMIES DEFEATED ' + world.totalDefeated, 162, 108);
    if (!arenaMode) scorePanel(155, 123, 151, 5);
  } else if (arenaMode === 'bossRush') {
    centered('BOSS ' + world.arena.round + '/' + BOSS_RUSH_STAGES.length, 74, 9, gold);
    centered('FINAL SCORE ' + world.score, 94, 9);
  } else if (arenaMode === 'survival') {
    centered('WAVE ' + world.arena.round + '  /  SCORE ' + world.score, 62, 9);
    centered('BEST ' + world.best, 74, 9, gold);
    scorePanel(39, 91, 242, 5, true);
  } else {
    centered('SCORE ' + world.score + '  /  BEST ' + world.best, 74, 9, cream);
    scorePanel(74, 91, 172, 5);
  }
  panel(ctx, 'panel_dim', -6 - margin, 203, VIEW_W + 12, 27);
  const prompt = !coop ? victory ? 'PRESS START TO PLAY AGAIN' : 'PRESS START TO RETRY'
    : coop.type === 'guest' ? 'WAITING FOR THE HOST' : 'PRESS START FOR THE LOBBY';
  centered(prompt, 206, 9, clock % 72 < 52 ? gold : gray);
  if (coop?.type !== 'guest') centered('TAP / ENTER / GAMEPAD', 215, 8, gray);
}
function lobbyModel() {
  const online = coop && coop.type !== 'local';
  const players = coop?.players ?? [];
  const help = !coop ? 'TEAM UP: 2–3 FIGHTERS, LOCAL OR ONLINE'
    : coop.type === 'local' ? 'PRESS HIT ON THE KEYBOARD, TOUCHSCREEN OR EACH GAMEPAD'
      : coop.type === 'host' ? coop.code ? 'SHARE THE CODE OR INVITE LINK' : 'CREATING ROOM…'
        : players.length ? 'WAITING FOR THE HOST TO START' : 'CONNECTING…';
  return {
    open: mode === 'lobby',
    view: coop ? 'room' : 'menu',
    type: coop?.type,
    status: coop ? help : notice || help,
    code: online ? coop.code : undefined,
    link: online && coop.code ? inviteLink(location.href, coop.code) : '',
    players: players.map(({ id, pick }) => {
      const you = online && id === coop.you;
      const source = coop.type !== 'local' ? you ? 'YOU' : id === 'host' ? 'HOST' : 'FRIEND'
        : id === 'keys' ? 'KEYBOARD / TOUCH' : 'GAMEPAD ' + (Number(id.slice(4)) + 1);
      return { id, sprite: roster[pick], name: heroes[roster[pick]].name, source, you, editable: !online || you };
    }),
    canStart: players.length >= MIN_PLAYERS,
    canJoinKeys: coop?.type === 'local' && players.length < MAX_PLAYERS && !players.some(player => player.id === 'keys'),
  };
}
function render() {
  const bonusKind = mode === 'bonus' || mode === 'pause' ? world?.bonus?.kind : undefined;
  const key = mode + (coop?.type ?? '') + (bonusKind ?? '');
  if (screen.dataset.view !== key) {
    screen.dataset.view = key;
    screen.dataset.mode = mode;
    screen.dataset.coop = coop?.type ?? '';
    if (bonusKind) screen.dataset.bonus = bonusKind;
    else screen.removeAttribute('data-bonus');
    pauseButton.hidden = !['play', 'pause', 'bonus'].includes(mode);
    pauseButton.textContent = mode === 'pause' ? '▶' : 'Ⅱ';
    pauseButton.setAttribute('aria-label', mode === 'pause' ? 'Resume' : 'Pause');
    leaveButton.hidden = (!coop && !bonusPractice) || mode === 'lobby';
  }
  // Someone playing by touch beside the pads keeps the on-screen controls.
  const touchPlayer = coop?.type === 'local' && coop.players.some(player => player.id === 'keys');
  if (screen.hasAttribute('data-touch-player') !== touchPlayer) {
    screen.toggleAttribute('data-touch-player', touchPlayer);
    layoutView();
  }
  lobby.render(lobbyModel());
  if (mode === 'power') return centred(powerScreen);
  if (mode === 'boot') return drawBoot(ctx, bootTick, bootArt);
  if (mode === 'title') return centred(title);
  if (mode === 'select') return centred(select);
  if (mode === 'options') return centred(options);
  if (mode === 'stage') return centred(stageSelect);
  if (mode === 'initials') return centred(initialsScreen);
  if (mode === 'lobby') return backdrop(0, 60);
  if (mode === 'continue') return centred(continueScreen);
  if (mode === 'over' || mode === 'victory') return centred(() => ending(mode === 'victory'));
  if (world.bonus && (mode === 'bonus' || mode === 'pause')) drawBonus(ctx, world.bonus, drawActor, mode === 'pause');
  else scene();
  if (mode === 'pause') overlay('PAUSED', 'The streets can wait.', 'TAP / P / ESC / START TO RESUME');
  else if (mode === 'clear') overlay('STAGE CLEAR', world.stage.name + ' SECURED', '+1000 BONUS / BEST COMBO ' + world.maxCombo);
}

let before = 0;
let accumulator = 0;
let sent = {};
function frame(now) {
  pollGamepad();
  if (!before) before = now;
  accumulator += Math.min(100, now - before);
  before = now;
  while (accumulator >= 1000 / 60) {
    step();
    if (world && coop?.type !== 'guest' && ['play', 'continue', 'clear'].includes(mode)) voiceCues([...team(), ...world.enemies]).forEach(cue);
    accumulator -= 1000 / 60;
  }
  if (coop?.type === 'host' && !['title', 'lobby'].includes(mode)
      && (mode !== sent.mode || clock - sent.clock >= 2)) {
    broadcast();
    sent = { mode, clock };
  }
  render();
  // Safari ignores canvas filters; the scanlines still come from the page.
  if (crt && 'filter' in ctx) {
    ctx.filter = 'url(#crt-bloom)';
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = 'none';
  }
  requestAnimationFrame(frame);
}
const params = new URLSearchParams(location.search);
const invite = params.get('room');
const practice = params.get('bonus');
Promise.all([spritesReady, initialStageReady, bonusArtReady, fontReady]).then(() => {
  if (invite !== null) {
    enterLobby();
    joinRoom(invite);
  } else if (practice === 'car' || practice === 'hoverbike') {
    bonusPractice = true;
    load(practice === 'car' ? 1 : 4, [freshHero({ id: 'solo', pick })]);
    startBonus(practice);
    if (portrait) {
      mode = 'pause';
      portraitPaused = true;
    }
  }
  requestAnimationFrame(frame);
}, error => {
  console.error(error);
  // The canvas font and panels are sprites themselves, so this message cannot depend on them.
  const notice = document.createElement('p');
  notice.className = 'load-error';
  notice.setAttribute('role', 'alert');
  notice.textContent = 'ART LOAD FAILED. Serve the full game over HTTP, check the assets folder, then reload.';
  screen.append(notice);
});

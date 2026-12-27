// Listens to the fighters: compares each with how it stood a tick ago and names the voices to play.
const memory = new WeakMap();
// Smaller numbers sound bigger.
const builds = { heavy: .8, grappler: .84, blocker: .92, brawler: 1, ronin: .95, bomber: .97, dasher: 1.06, thrower: 1.1, skater: 1.12, jumper: 1.08, spinner: 1.05 };

function speaker(fighter) {
  if (fighter.hero) return [fighter.sprite, 1];
  if (fighter.kind === 'lasher') return ['scarlet', 1];
  if (fighter.boss) return fighter.stage === 2 ? ['scarlet', .88] : ['boss', 1];
  return ['thug', (builds[fighter.kind] ?? 1) * (fighter.elite ? .9 : 1)];
}

function cueFor(fighter, before, chance) {
  const { hp, hitFlash = 0, attack, mode } = fighter;
  if (!hp) return before.hp ? 'death' : null;
  if (hitFlash > before.hitFlash) return fighter.hero || chance < (fighter.boss ? .5 : .35) ? 'hurt' : null;
  if (fighter.hero) {
    if (!attack || attack === before.attack) return null;
    const { move } = attack;
    if (move.pose === 'charge') return null;
    if (move.cost) return 'special';
    if (move.launch || move.toss) return 'strong';
    return chance < .55 ? 'attack' : null;
  }
  const swings = before.mode === 'wind' && mode !== 'wind' && !['approach', 'retreat', 'recover'].includes(mode);
  return swings && chance < (fighter.boss ? .8 : .4) ? 'attack' : null;
}

export function voiceCues(fighters, random = Math.random) {
  const cues = [];
  for (const fighter of fighters) {
    const before = memory.get(fighter);
    const { hp, hitFlash = 0, attack, mode } = fighter;
    memory.set(fighter, { hp, hitFlash, attack, mode });
    const cue = before && cueFor(fighter, before, random());
    if (!cue) continue;
    const [name, rate] = speaker(fighter);
    cues.push(`voice:${name}.${cue}` + (rate === 1 ? '' : ':' + rate.toFixed(2)));
  }
  return cues;
}

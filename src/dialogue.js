export const CHARS_PER_TICK = 1.2;
export const INPUT_GUARD = 30;
export const LINE_WIDTH = 47;

// One exchange per stage, in stage order.
export const bossDialogues = [
  [['boss', "THESE DOCKS PAY TRIBUTE TO ME. YOU'RE SHORT."],
    ['hero', "I DIDN'T BRING COINS. I BROUGHT KNUCKLES."],
    ['boss', "THEN THE TIDE CAN HAVE WHAT'S LEFT OF YOU!"]],
  [['boss', "UNAUTHORIZED PASSENGER. THE LINE IS CLOSED."],
    ['hero', "THEN I'LL OPEN IT. RIGHT THROUGH YOU."],
    ['boss', "ARMOR ENGAGED. PREPARE FOR REMOVAL!"]],
  [['boss', "NOBODY LANDS ON MY ROOFTOP UNINVITED, DARLING."],
    ['hero', "SAVE THE ROYAL ACT. WHERE IS KRONOS?"],
    ['boss', "ASK ME ON THE WAY DOWN!"]],
  [['boss', "THE FURNACE IS HUNGRY... AND YOU LOOK LIKE FUEL."],
    ['hero', "BIG TALK FOR A WALKING SCRAP PILE."],
    ['boss', "I WILL MELT YOU TO THE BONE!"]],
  [['boss', "YOU WALKED PAST A THOUSAND EYES. EACH WAS MINE."],
    ['hero', "THEN YOU SAW WHAT I DID TO YOUR FRIENDS."],
    ['boss', "YOU WILL NEVER SEE THE BLADE THAT ENDS YOU."]],
  [['boss', "THIS TRAIN DOESN'T STOP. NOT FOR COPS OR KIDS."],
    ['hero', "GOOD. I'M ONLY HERE TO DERAIL ONE THING."],
    ['boss', "FULL STEAM! I'LL FLATTEN YOU!"]],
  [['boss', "MARVELOUS! A FRESH SPECIMEN, DELIVERED BY HAND."],
    ['hero', "EXPERIMENT'S OVER, DOC."],
    ['boss', "NONSENSE. LET US TEST YOUR VOLTAGE TOLERANCE!"]],
  [['boss', "EIGHT DISTRICTS. YOU CAME SO FAR TO KNEEL."],
    ['hero', "THIS CITY IS DONE KNEELING. SO AM I."],
    ['boss', "THEN WITNESS THE TRUE MASTER OF LOWTOWN!"]],
];

export function wrap(text, width = LINE_WIDTH) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (!last) lines[lines.length - 1] = word;
    else if (last.length + word.length + 1 <= width) lines[lines.length - 1] += ' ' + word;
    else lines.push(word);
  }
  return lines;
}

export const startDialogue = stage => ({ lines: bossDialogues[stage], index: 0, tick: 0 });

export function advanceBossIntro(world) {
  if (!world.bossIntro) return false;
  if (!--world.bossIntro) world.dialogue = startDialogue(world.stageIndex);
  return true;
}

export const typedLength = dialogue =>
  Math.min(dialogue.lines[dialogue.index][1].length, Math.floor(dialogue.tick * CHARS_PER_TICK));

// Returns true once the last line has been dismissed. A press first completes the typing line.
export function updateDialogue(dialogue, pressed) {
  dialogue.tick++;
  if (!pressed || (!dialogue.index && dialogue.tick < INPUT_GUARD)) return false;
  const { length } = dialogue.lines[dialogue.index][1];
  if (typedLength(dialogue) < length) {
    dialogue.tick = Math.ceil(length / CHARS_PER_TICK);
    return false;
  }
  if (dialogue.index + 1 === dialogue.lines.length) return true;
  dialogue.index++;
  dialogue.tick = 0;
  return false;
}

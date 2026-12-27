// Menus are laid out in the original 320 columns; fights use the whole view, which matches the screen's shape.
export const MIN_VIEW_W = 320;
export const MAX_VIEW_W = 560;
export const VIEW_H = 224;
export let VIEW_W = MIN_VIEW_W;
// Columns under a notch, where nothing may need reading.
export let SAFE_L = 0, SAFE_R = 0;
// Fighters in a locked arena keep this far from each side of the view, clear of the thumbs.
export let ARENA_L = 0, ARENA_R = 0;
export function setView({ width = MIN_VIEW_W, safeLeft = 0, safeRight = 0, thumbs = 0, arena } = {}) {
  VIEW_W = Math.max(MIN_VIEW_W, Math.min(MAX_VIEW_W, Math.round(width / 2) * 2));
  SAFE_L = Math.round(safeLeft);
  SAFE_R = Math.round(safeRight);
  const spare = VIEW_W - MIN_VIEW_W;
  ARENA_L = Math.min(SAFE_L, spare);
  ARENA_R = Math.min(SAFE_R + thumbs, spare - ARENA_L);
  if (arena) [ARENA_L, ARENA_R] = arena;
}
// How far the leader walks into the view before the camera follows.
export const cameraLead = () => 106 + Math.round((VIEW_W - MIN_VIEW_W) * .35);
// Where the back wall meets the street; fighters walk between TOP and BOTTOM.
export const GROUND = 130;
export const TOP = 134;
export const BOTTOM = 216;

const barrel = (x, y) => ({ type: 'explosiveBarrel', x, y });
const electric = (x, y, w, h, phase) => ({ type: 'electric', x, y, w, h, phase });
const pit = (x, y, w, h, style) => ({ type: 'pit', x, y, w, h, style });
const train = (x, end, y, startDelay) => ({ type: 'train', x, end, y, laneHalf: 8, startDelay });

// Encounter options. `ambushes` spring while the street is still open. In a zone, `relay` sends the next wave in while the
// last foe of this one still stands, `rush` pays a bonus for clearing it within that many seconds, `elite` makes the first
// foe of that kind in the last wave a captain, and `hints` holds a tip per wave.
export const stages = [
  { name: 'NEON DOCKS', district: '01 / LOWTOWN WATERFRONT', boss: 'DOCK KING', length: 1080,
    hazards: [barrel(188, 179), barrel(224, 190), electric(320, 141, 54, 20, 147), pit(221, 201, 68, 15, 'water'), pit(909, 201, 77, 15, 'water')],
    props: [[155,168,'crate','pipe'],[305,204,'barrel','coin'],[510,168,'crate','chicken'],[750,191,'crate','pizza'],[913,140,'barrel','chicken']],
    ambushes: [{ at: 335, from: 'front', kinds: ['jumper'] },{ at: 640, from: 'both', kinds: ['dasher','brawler'] }],
    zones: [{ at: 184, waves: [['brawler','brawler'],['dasher','brawler','thrower']], hints: ['TAP HIT FOR A FOUR-HIT COMBO','DODGE JUST BEFORE A BLOW LANDS'] },
      { at: 455, waves: [['blocker','skater'],['lasher','jumper','spinner'],['blocker','grappler']], elite: 'blocker', hints: ['SHIELD UP? GRAB IT OR JUMP-KICK','DOUBLE-TAP A SIDE, THEN HIT, TO DASH'] },{ at: 776, waves: [['boss']] }] },
  { name: 'FLOODLINE METRO', district: '02 / SERVICE TUNNELS', boss: 'IRON WARDEN', length: 1160,
    hazards: [train(0, 1160, 208, 110), electric(240, 134, 60, 12, 88), electric(577, 134, 54, 12, 145)],
    props: [[126,181,'barrel','bat'],[298,201,'crate','chicken'],[542,143,'barrel','coin'],[800,206,'crate','pizza'],[1009,146,'barrel','chicken']],
    ambushes: [{ at: 380, from: 'back', kinds: ['skater'] },{ at: 700, from: 'both', kinds: ['jumper','skater'] }],
    zones: [{ at: 195, waves: [['jumper','brawler'],['skater','brawler','jumper'],['lasher','thrower']], relay: true },
      { at: 524, waves: [['blocker','jumper','grappler'],['bomber','skater','brawler'],['heavy']], relay: true, elite: 'heavy' },{ at: 856, waves: [['boss']] }] },
  { name: 'SKYLINE HELIPORT', district: '03 / ABOVE THE CITY', boss: 'QUEEN VEX', length: 1230,
    hazards: [barrel(281, 190), barrel(317, 181), pit(255, 134, 68, 17, 'void'), pit(614, 199, 82, 17, 'void')],
    props: [[130,159,'crate','knife'],[345,201,'barrel','chicken'],[588,140,'crate','gold'],[825,190,'barrel','pizza'],[1064,143,'crate','chicken']],
    ambushes: [{ at: 400, from: 'both', kinds: ['dasher','dasher'] },{ at: 760, from: 'front', kinds: ['jumper','thrower'] }],
    zones: [{ at: 222, waves: [['dasher','dasher','jumper'],['jumper','spinner','jumper']], rush: 32 },{ at: 563, waves: [['skater','blocker','thrower'],['ronin']], elite: 'ronin' },{ at: 926, waves: [['boss']] }] },
  { name: 'FOUNDRY FURNACE', district: '04 / SMELTER DISTRICT', boss: 'SLAG TITAN', length: 1300,
    hazards: [barrel(257, 171), barrel(292, 181), pit(251, 199, 82, 17, 'lava'), electric(658, 143, 52, 21, 72), pit(1084, 134, 77, 18, 'lava')],
    props: [[138,156,'barrel','pipe'],[352,201,'crate','chicken'],[611,140,'barrel','gold'],[862,196,'crate','pizza'],[1145,146,'barrel','chicken']],
    ambushes: [{ at: 420, from: 'front', kinds: ['heavy'] },{ at: 800, from: 'both', kinds: ['dasher','bomber'] }],
    zones: [{ at: 230, waves: [['bomber','brawler'],['heavy','blocker','bomber']] },{ at: 594, waves: [['grappler','grappler'],['ronin','jumper','spinner'],['heavy','bomber']], relay: true, elite: 'heavy' },{ at: 996, waves: [['boss']] }] },
  { name: 'NEON BAZAAR', district: '05 / NIGHT MARKET', boss: 'KAGE VIPER', length: 1380,
    hazards: [barrel(292, 176), barrel(332, 169), pit(291, 199, 68, 17, 'water'), pit(704, 134, 78, 16, 'water')],
    props: [[170,196,'crate','knife'],[388,144,'crate','chicken'],[638,204,'barrel','coin'],[914,147,'crate','pizza'],[1210,200,'barrel','chicken']],
    ambushes: [{ at: 400, from: 'both', kinds: ['brawler','brawler'] }],
    zones: [{ at: 251, waves: [['brawler','dasher','brawler'],['spinner','spinner']], rush: 28 },{ at: 525, waves: [['ronin']], elite: 'ronin' },{ at: 800, waves: [['lasher','grappler','thrower'],['blocker','jumper','lasher']], relay: true },{ at: 1076, waves: [['boss']] }] },
  { name: 'FREIGHT EXPRESS', district: '06 / HIGHLINE RAIL', boss: 'RAIL CRUSHER', length: 1460,
    hazards: [train(0, 1460, 150, 140), barrel(305, 191), barrel(347, 187), barrel(751, 193), barrel(789, 203)],
    props: [[156,144,'crate','bat'],[404,203,'barrel','chicken'],[666,143,'crate','gold'],[980,200,'barrel','pizza'],[1290,147,'crate','chicken']],
    ambushes: [{ at: 450, from: 'both', kinds: ['skater','skater'] },{ at: 900, from: 'front', kinds: ['heavy','thrower'] }],
    zones: [{ at: 264, waves: [['skater','skater','blocker'],['skater','brawler','bomber']], relay: true, rush: 38 },{ at: 704, waves: [['grappler','heavy'],['skater','spinner','dasher'],['lasher','blocker','bomber'],['grappler']], elite: 'grappler' },{ at: 1156, waves: [['boss']] }] },
  { name: 'BIO-LAB VAULT', district: '07 / SECTOR ZERO', boss: 'DR. VOLT', length: 1550,
    hazards: [electric(291, 146, 58, 22, 125), barrel(345, 200), barrel(382, 188), electric(806, 190, 63, 22, 86)],
    props: [[143,168,'barrel','knife'],[420,203,'barrel','chicken'],[739,140,'crate','coin'],[1031,201,'crate','pizza'],[1395,143,'barrel','chicken']],
    ambushes: [{ at: 440, from: 'front', kinds: ['spinner','spinner'] },{ at: 1080, from: 'both', kinds: ['ronin','dasher'] }],
    zones: [{ at: 270, waves: [['thrower','blocker','thrower'],['bomber','blocker','bomber']] },{ at: 585, waves: [['spinner','jumper','dasher'],['heavy','skater','lasher']], rush: 40 },{ at: 900, waves: [['ronin','lasher'],['heavy','thrower','ronin']], relay: true, elite: 'heavy' },{ at: 1246, waves: [['boss']] }] },
  { name: 'SYNDICATE PENTHOUSE', district: '08 / APEX TOWER', boss: 'LORD KRONOS', length: 1660,
    hazards: [barrel(318, 163), barrel(359, 169), pit(296, 200, 78, 16, 'void'), electric(402, 141, 51, 24, 115),
      electric(885, 184, 66, 20, 147), pit(1462, 134, 87, 18, 'void')],
    props: [[178,197,'crate','bat'],[465,143,'crate','chicken'],[787,203,'barrel','gold'],[1095,141,'crate','pizza'],[1480,200,'crate','chicken']],
    ambushes: [{ at: 480, from: 'both', kinds: ['jumper','dasher'] },{ at: 1160, from: 'both', kinds: ['skater','ronin'] }],
    zones: [{ at: 290, waves: [['blocker','heavy','thrower'],['skater','lasher','jumper'],['blocker','bomber']], elite: 'blocker' },{ at: 640, waves: [['dasher','spinner','dasher'],['skater','grappler','jumper']], relay: true, rush: 42 },{ at: 980, waves: [['ronin','lasher'],['heavy','bomber','thrower'],['ronin','ronin']], elite: 'ronin' },{ at: 1356, waves: [['boss']] }] },
];

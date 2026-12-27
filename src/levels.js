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

// A stage runs like an arcade reel: two fights in the first of its three `areas`, a mini-boss in the middle of the second,
// one last fight in the third, a stretch with food and no enemies from `rest` on, then the boss.
// Encounter options. `ambushes` spring while the street is still open. In a zone, `relay` sends the next wave in while the
// last foe of this one still stands, `rush` pays a bonus for clearing it within that many seconds, `elite` makes the first
// foe of that kind in the last wave a captain, `mini` names the mini-boss leading the first wave, and `hints` holds a tip per wave.
export const stages = [
  { name: 'NEON DOCKS', district: '01 / LOWTOWN WATERFRONT', boss: 'DOCK KING', length: 3144, rest: 2435,
    areas: [{ at: 0, name: 'DOCK STREET' },{ at: 830, name: 'CONTAINER YARD' },{ at: 2070, name: "KING'S PIER" }],
    hazards: [barrel(188, 179), barrel(224, 190), pit(221, 201, 68, 15, 'water'), electric(409, 141, 54, 20, 147), barrel(1175, 172), barrel(1563, 196),
      pit(1980, 201, 74, 15, 'water'), pit(2973, 201, 77, 15, 'water')],
    props: [[155,168,'crate','pipe'],[318,204,'barrel','coin'],[519,160,'crate','pizza'],[792,196,'crate','knife'],[897,152,'barrel','coin'],[1213,190,'crate','chicken'],[1321,150,'crate','bat'],
      [1731,196,'barrel','gold'],[1917,152,'crate','pizza'],[2178,160,'barrel','pipe'],[2560,156,'crate','pizza'],[2610,194,'barrel','bat'],[2665,164,'crate','gold']],
    ambushes: [{ at: 767, from: 'front', kinds: ['jumper','dasher'] }],
    zones: [{ at: 184, waves: [['brawler','brawler'],['dasher','brawler']], hints: ['TAP HIT FOR A FOUR-HIT COMBO','DODGE JUST BEFORE A BLOW LANDS'] },
      { at: 595, waves: [['blocker','brawler','dasher']], hints: ['SHIELD UP? GRAB IT OR JUMP-KICK'] },
      { at: 1015, waves: [['skater','brawler'],['thrower','jumper']], hints: ['DOUBLE-TAP A SIDE, THEN HIT, TO DASH'] },
      { at: 1430, waves: [['grappler','brawler'],['dasher','jumper']], relay: true, mini: 'ANCHOR JACK' },
      { at: 1840, waves: [['spinner','thrower','brawler']], rush: 26 },
      { at: 2255, waves: [['lasher','brawler'],['blocker','jumper']], elite: 'blocker' },{ at: 2840, waves: [['boss']] }] },
  { name: 'FLOODLINE METRO', district: '02 / SERVICE TUNNELS', boss: 'IRON WARDEN', length: 3194, rest: 2485,
    areas: [{ at: 0, name: 'SERVICE TUNNEL' },{ at: 850, name: 'DEAD PLATFORM' },{ at: 2099, name: 'PUMP STATION' }],
    hazards: [train(0, 3194, 208, 110), electric(240, 134, 60, 12, 88), electric(681, 134, 54, 12, 145), electric(1232, 134, 62, 12, 40),
      pit(1742, 134, 72, 14, 'water'), electric(2380, 134, 60, 12, 100)],
    props: [[126,181,'barrel','bat'],[330,172,'crate','coin'],[532,186,'barrel','pizza'],[796,152,'crate','pipe'],[945,190,'barrel','coin'],[1206,172,'crate','chicken'],[1353,186,'crate','knife'],
      [1640,170,'barrel','pizza'],[1915,186,'crate','gold'],[2201,160,'crate','bat'],[2615,156,'crate','pizza'],[2665,186,'barrel','pipe'],[2715,160,'crate','gold']],
    ambushes: [{ at: 1704, from: 'back', kinds: ['skater','skater'] }],
    zones: [{ at: 195, waves: [['jumper','brawler'],['skater','brawler']], relay: true },
      { at: 615, waves: [['lasher','thrower'],['brawler','dasher']] },
      { at: 1040, waves: [['blocker','jumper','brawler']], rush: 26 },
      { at: 1455, waves: [['heavy','brawler'],['jumper','thrower']], relay: true, mini: 'THE CONDUCTOR' },
      { at: 1870, waves: [['bomber','skater'],['brawler','spinner']], relay: true },
      { at: 2290, waves: [['grappler','jumper'],['heavy','dasher']], elite: 'heavy' },{ at: 2890, waves: [['boss']] }] },
  { name: 'SKYLINE HELIPORT', district: '03 / ABOVE THE CITY', boss: 'QUEEN VEX', length: 3244, rest: 2535,
    areas: [{ at: 0, name: 'ROOFTOP APRON' },{ at: 880, name: 'GUNSHIP HANGAR' },{ at: 2129, name: "QUEEN'S GARDEN" }],
    hazards: [pit(255, 134, 68, 17, 'void'), barrel(281, 190), barrel(317, 181), pit(773, 199, 82, 17, 'void'), barrel(1159, 160), barrel(1205, 170), electric(1581, 142, 56, 20, 60),
      pit(2002, 134, 84, 17, 'void'), pit(2412, 199, 74, 17, 'void')],
    props: [[130,159,'crate','knife'],[362,201,'barrel','coin'],[538,150,'crate','pizza'],[817,154,'crate','pipe'],[975,196,'barrel','gold'],[1249,190,'crate','chicken'],[1376,152,'crate','knife'],
      [1715,194,'barrel','pizza'],[1811,156,'crate','bat'],[2186,192,'barrel','coin'],[2660,156,'crate','pizza'],[2710,192,'barrel','knife'],[2760,160,'crate','gold']],
    ambushes: [{ at: 887, from: 'both', kinds: ['dasher','dasher'] }],
    zones: [{ at: 222, waves: [['dasher','brawler'],['jumper','dasher']], rush: 28 },
      { at: 640, waves: [['jumper','spinner','jumper']] },
      { at: 1070, waves: [['skater','blocker'],['thrower','dasher']], relay: true },
      { at: 1485, waves: [['ronin','thrower'],['jumper','spinner']], relay: true, mini: 'NIGHT ORCHID' },
      { at: 1900, waves: [['bomber','jumper'],['skater','brawler','dasher']], relay: true },
      { at: 2320, waves: [['lasher','spinner'],['ronin','jumper']], elite: 'ronin' },{ at: 2940, waves: [['boss']] }] },
  { name: 'FOUNDRY FURNACE', district: '04 / SMELTER DISTRICT', boss: 'SLAG TITAN', length: 3294, rest: 2580,
    areas: [{ at: 0, name: 'FURNACE ROW' },{ at: 890, name: 'ROLLING MILL' },{ at: 2159, name: 'THE CRUCIBLE' }],
    hazards: [barrel(257, 171), barrel(292, 181), pit(251, 199, 82, 17, 'lava'), electric(750, 143, 52, 21, 72), pit(1188, 134, 84, 17, 'lava'), barrel(1232, 184),
      pit(1626, 199, 90, 17, 'lava'), barrel(1981, 166), barrel(2025, 178), pit(2410, 134, 86, 18, 'lava'), pit(3078, 134, 77, 18, 'lava')],
    props: [[138,156,'barrel','pipe'],[372,170,'crate','coin'],[547,194,'barrel','pizza'],[852,196,'crate','bat'],[991,152,'barrel','gold'],[1334,166,'crate','chicken'],[1416,196,'barrel','pipe'],
      [1771,156,'crate','pizza'],[1841,192,'barrel','coin'],[2223,196,'crate','knife'],[2705,156,'crate','pizza'],[2755,194,'barrel','bat'],[2805,160,'crate','gold']],
    ambushes: [{ at: 1714, from: 'front', kinds: ['heavy','dasher'] }],
    zones: [{ at: 230, waves: [['bomber','brawler'],['blocker','brawler']] },
      { at: 655, waves: [['grappler','dasher','brawler']], rush: 28 },
      { at: 1080, waves: [['heavy','jumper'],['spinner','thrower']], relay: true },
      { at: 1505, waves: [['bomber','blocker'],['brawler','dasher','jumper']], relay: true, mini: 'BLAST CHIEF' },
      { at: 1930, waves: [['ronin','spinner'],['skater','brawler']] },
      { at: 2350, waves: [['grappler','grappler'],['heavy','bomber']], relay: true, elite: 'heavy' },{ at: 2990, waves: [['boss']] }] },
  { name: 'NEON BAZAAR', district: '05 / NIGHT MARKET', boss: 'KAGE VIPER', length: 3344, rest: 2625,
    areas: [{ at: 0, name: 'MARKET STREET' },{ at: 909, name: 'SMUGGLER ALLEY' },{ at: 2190, name: 'VIPER SHRINE' }],
    hazards: [barrel(292, 176), barrel(332, 169), pit(291, 199, 68, 17, 'water'), pit(808, 134, 78, 16, 'water'), electric(1200, 186, 60, 20, 30), barrel(1638, 172), barrel(1682, 184),
      pit(2025, 200, 80, 16, 'water'), electric(2435, 142, 58, 20, 110)],
    props: [[170,196,'crate','knife'],[446,144,'crate','coin'],[573,196,'barrel','pizza'],[868,196,'crate','bat'],[1023,152,'barrel','coin'],[1321,160,'crate','chicken'],[1429,194,'crate','pipe'],
      [1790,152,'barrel','pizza'],[1873,190,'crate','gold'],[2253,154,'barrel','knife'],[2750,156,'crate','pizza'],[2800,194,'barrel','knife'],[2850,160,'crate','gold']],
    ambushes: [{ at: 890, from: 'both', kinds: ['brawler','ronin'] }],
    zones: [{ at: 251, waves: [['brawler','dasher'],['spinner','brawler']], rush: 28 },
      { at: 675, waves: [['lasher','thrower','brawler']] },
      { at: 1105, waves: [['ronin','jumper'],['spinner','spinner']], relay: true },
      { at: 1530, waves: [['lasher','ronin'],['thrower','dasher','jumper']], relay: true, mini: 'MADAME COIL' },
      { at: 1955, waves: [['grappler','blocker'],['skater','bomber']] },
      { at: 2380, waves: [['ronin','thrower'],['lasher','jumper','ronin']], relay: true, elite: 'ronin' },{ at: 3040, waves: [['boss']] }] },
  { name: 'FREIGHT EXPRESS', district: '06 / HIGHLINE RAIL', boss: 'RAIL CRUSHER', length: 3394, rest: 2665,
    areas: [{ at: 0, name: 'HIGHLINE YARD' },{ at: 924, name: 'ARMOURED CARS' },{ at: 2220, name: 'THE LOCOMOTIVE' }],
    hazards: [train(0, 3394, 150, 140), barrel(305, 191), barrel(347, 187), barrel(881, 193), barrel(929, 203), pit(1259, 199, 84, 17, 'void'), barrel(1702, 186), barrel(1742, 198),
      electric(2088, 192, 62, 20, 70), barrel(2480, 190), barrel(2516, 200)],
    props: [[156,176,'crate','bat'],[462,203,'barrel','coin'],[589,178,'crate','pizza'],[816,176,'crate','pipe'],[1044,203,'barrel','gold'],[1405,180,'crate','chicken'],[1468,203,'barrel','bat'],
      [1828,176,'crate','pizza'],[1898,203,'barrel','coin'],[2284,178,'crate','knife'],[2795,176,'crate','pizza'],[2845,200,'barrel','bat'],[2895,176,'crate','gold']],
    ambushes: [{ at: 1360, from: 'both', kinds: ['skater','skater'] }],
    zones: [{ at: 264, waves: [['skater','blocker'],['skater','brawler']], relay: true, rush: 30 },
      { at: 690, waves: [['grappler','heavy','brawler']] },
      { at: 1120, waves: [['spinner','dasher'],['bomber','skater']], relay: true },
      { at: 1550, waves: [['heavy','skater'],['thrower','skater','dasher']], relay: true, mini: 'BRAKEMAN BRUNO' },
      { at: 1980, waves: [['lasher','blocker'],['bomber','jumper']] },
      { at: 2410, waves: [['ronin','heavy'],['grappler','skater','spinner']], relay: true, elite: 'grappler' },{ at: 3090, waves: [['boss']] }] },
  { name: 'BIO-LAB VAULT', district: '07 / SECTOR ZERO', boss: 'DR. VOLT', length: 3444, rest: 2710,
    areas: [{ at: 0, name: 'SPECIMEN HALL' },{ at: 940, name: 'QUARANTINE WARD' },{ at: 2251, name: 'REACTOR CORE' }],
    hazards: [electric(291, 146, 58, 22, 125), barrel(345, 200), barrel(382, 188), electric(813, 190, 63, 22, 86), electric(1248, 142, 60, 22, 20), barrel(1330, 194), pit(1696, 199, 84, 17, 'void'),
      electric(2101, 142, 64, 22, 55), electric(2214, 190, 64, 22, 149), barrel(2535, 170), electric(2560, 190, 60, 22, 100)],
    props: [[143,168,'barrel','knife'],[485,156,'barrel','coin'],[599,196,'crate','pizza'],[927,154,'crate','bat'],[1053,196,'barrel','coin'],[1387,156,'crate','chicken'],[1488,196,'barrel','pipe'],
      [1848,154,'crate','pizza'],[1930,194,'barrel','gold'],[2346,156,'crate','knife'],[2840,156,'crate','pizza'],[2890,194,'barrel','pipe'],[2940,160,'crate','gold']],
    ambushes: [{ at: 914, from: 'front', kinds: ['spinner','dasher'] }],
    zones: [{ at: 270, waves: [['thrower','blocker'],['bomber','jumper']] },
      { at: 700, waves: [['spinner','dasher','lasher']], rush: 30 },
      { at: 1135, waves: [['heavy','thrower'],['ronin','jumper']], relay: true },
      { at: 1570, waves: [['spinner','blocker'],['bomber','spinner','dasher']], relay: true, mini: 'SUBJECT 13' },
      { at: 2000, waves: [['ronin','lasher'],['skater','grappler']], relay: true },
      { at: 2440, waves: [['heavy','bomber'],['ronin','thrower','spinner']], relay: true, elite: 'ronin' },{ at: 3140, waves: [['boss']] }] },
  { name: 'SYNDICATE PENTHOUSE', district: '08 / APEX TOWER', boss: 'LORD KRONOS', length: 3494, rest: 2755,
    areas: [{ at: 0, name: 'GRAND HALL' },{ at: 958, name: 'TROPHY GALLERY' },{ at: 2279, name: 'THRONE OF HOURS' }],
    hazards: [barrel(318, 163), barrel(359, 169), pit(296, 200, 78, 16, 'void'), electric(440, 141, 51, 24, 115), pit(851, 134, 82, 17, 'void'), electric(1273, 184, 66, 20, 147), barrel(1713, 170),
      barrel(1758, 182), pit(2128, 199, 86, 17, 'void'), electric(2254, 141, 60, 24, 30), pit(2570, 134, 84, 18, 'void'), pit(3296, 134, 87, 18, 'void')],
    props: [[178,197,'crate','bat'],[561,190,'barrel','coin'],[643,152,'crate','pizza'],[914,194,'crate','pipe'],[1059,154,'barrel','gold'],[1411,158,'crate','chicken'],[1506,194,'barrel','knife'],
      [1870,154,'crate','pizza'],[1952,194,'barrel','gold'],[2373,190,'crate','bat'],[2880,156,'crate','pizza'],[2930,194,'barrel','bat'],[2980,160,'crate','chicken']],
    ambushes: [{ at: 1851, from: 'both', kinds: ['jumper','skater'] }],
    zones: [{ at: 290, waves: [['blocker','thrower'],['skater','jumper']] },
      { at: 725, waves: [['dasher','spinner','dasher'],['grappler','lasher']], relay: true, rush: 38 },
      { at: 1160, waves: [['heavy','bomber'],['ronin','jumper']], relay: true },
      { at: 1600, waves: [['ronin','blocker'],['lasher','thrower','dasher']], relay: true, mini: 'THE CHAMBERLAIN' },
      { at: 2040, waves: [['heavy','skater'],['bomber','grappler','spinner']], relay: true },
      { at: 2480, waves: [['ronin','lasher'],['ronin','heavy','thrower']], relay: true, elite: 'ronin' },{ at: 3190, waves: [['boss']] }] },
];

export const areaAt = (stage, x) => Math.max(0, stage.areas.filter(area => x >= area.at).length - 1);

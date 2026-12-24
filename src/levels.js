export const VIEW_W = 320;
export const VIEW_H = 224;
export const TOP = 153;
export const BOTTOM = 209;

const barrel = (x, y) => ({ type: 'explosiveBarrel', x, y });
const electric = (x, y, w, h, phase) => ({ type: 'electric', x, y, w, h, phase });
const pit = (x, y, w, h, style) => ({ type: 'pit', x, y, w, h, style });
const train = (x, end, y, startDelay) => ({ type: 'train', x, end, y, laneHalf: 8, startDelay });

export const stages = [
  { name: 'NEON DOCKS', district: '01 / LOWTOWN WATERFRONT', boss: 'DOCK KING', length: 1080,
    hazards: [barrel(188, 184), barrel(224, 191), electric(252, 165, 54, 20, 147), pit(221, 194, 68, 15, 'water'), pit(909, 194, 77, 15, 'water')],
    props: [[155,176,'crate','pipe'],[305,201,'barrel','coin'],[510,176,'crate','chicken'],[750,192,'crate','pizza'],[913,157,'barrel','chicken']],
    zones: [{ at: 184, waves: [['brawler','brawler'],['dasher','brawler','thrower']] },{ at: 455, waves: [['blocker','brawler','grappler'],['dasher','jumper','spinner']] },{ at: 776, waves: [['boss']] }] },
  { name: 'FLOODLINE METRO', district: '02 / SERVICE TUNNELS', boss: 'IRON WARDEN', length: 1160,
    hazards: [train(0, 1160, 198, 110), electric(240, 158, 60, 19, 88), electric(577, 168, 54, 19, 145)],
    props: [[126,185,'barrel','bat'],[298,199,'crate','chicken'],[542,159,'barrel','coin'],[800,202,'crate','pizza'],[1009,161,'barrel','chicken']],
    zones: [{ at: 195, waves: [['jumper','brawler','spinner'],['dasher','heavy','thrower']] },{ at: 524, waves: [['blocker','jumper','grappler'],['heavy','brawler','dasher']] },{ at: 856, waves: [['boss']] }] },
  { name: 'SKYLINE HELIPORT', district: '03 / ABOVE THE CITY', boss: 'QUEEN VEX', length: 1230,
    hazards: [barrel(281, 191), barrel(317, 185), pit(255, 153, 68, 17, 'void'), pit(614, 192, 82, 17, 'void')],
    props: [[130,170,'crate','knife'],[345,199,'barrel','chicken'],[588,157,'crate','gold'],[825,191,'barrel','pizza'],[1064,159,'crate','chicken']],
    zones: [{ at: 222, waves: [['dasher','blocker','thrower'],['heavy','jumper','spinner']] },{ at: 563, waves: [['blocker','dasher','jumper'],['heavy','grappler','brawler']] },{ at: 926, waves: [['boss']] }] },
  { name: 'FOUNDRY FURNACE', district: '04 / SMELTER DISTRICT', boss: 'SLAG TITAN', length: 1300,
    hazards: [barrel(257, 178), barrel(292, 185), pit(251, 192, 82, 17, 'lava'), electric(658, 158, 52, 21, 72), pit(1084, 153, 77, 18, 'lava')],
    props: [[138,168,'barrel','pipe'],[352,199,'crate','chicken'],[611,157,'barrel','gold'],[862,195,'crate','pizza'],[1145,161,'barrel','chicken']],
    zones: [{ at: 230, waves: [['heavy','brawler','thrower'],['dasher','blocker','grappler']] },{ at: 594, waves: [['heavy','jumper','spinner'],['grappler','heavy','thrower']] },{ at: 996, waves: [['boss']] }] },
  { name: 'NEON BAZAAR', district: '05 / NIGHT MARKET', boss: 'KAGE VIPER', length: 1380,
    hazards: [barrel(292, 182), barrel(332, 177), pit(291, 192, 68, 17, 'water'), pit(704, 153, 78, 16, 'water')],
    props: [[170,195,'crate','knife'],[388,160,'crate','chicken'],[638,201,'barrel','coin'],[914,162,'crate','pizza'],[1210,198,'barrel','chicken']],
    zones: [{ at: 251, waves: [['jumper','dasher','brawler'],['thrower','spinner','blocker']] },{ at: 650, waves: [['grappler','dasher','thrower'],['heavy','spinner','jumper']] },{ at: 1076, waves: [['boss']] }] },
  { name: 'FREIGHT EXPRESS', district: '06 / HIGHLINE RAIL', boss: 'RAIL CRUSHER', length: 1460,
    hazards: [train(0, 1460, 166, 140), barrel(305, 192), barrel(347, 189), barrel(751, 193), barrel(789, 200)],
    props: [[156,160,'crate','bat'],[404,200,'barrel','chicken'],[666,159,'crate','gold'],[980,198,'barrel','pizza'],[1290,162,'crate','chicken']],
    zones: [{ at: 264, waves: [['dasher','heavy','blocker'],['grappler','thrower','brawler']] },{ at: 704, waves: [['spinner','jumper','dasher'],['heavy','blocker','grappler']] },{ at: 1156, waves: [['boss']] }] },
  { name: 'BIO-LAB VAULT', district: '07 / SECTOR ZERO', boss: 'DR. VOLT', length: 1550,
    hazards: [electric(291, 160, 58, 22, 125), barrel(345, 198), barrel(382, 190), electric(806, 185, 63, 22, 86)],
    props: [[143,176,'barrel','knife'],[420,200,'barrel','chicken'],[739,157,'crate','coin'],[1031,199,'crate','pizza'],[1395,159,'barrel','chicken']],
    zones: [{ at: 270, waves: [['thrower','jumper','brawler'],['grappler','spinner','dasher']] },{ at: 750, waves: [['blocker','heavy','thrower'],['spinner','thrower','heavy']] },{ at: 1246, waves: [['boss']] }] },
  { name: 'SYNDICATE PENTHOUSE', district: '08 / APEX TOWER', boss: 'LORD KRONOS', length: 1660,
    hazards: [barrel(318, 173), barrel(359, 177), pit(319, 193, 78, 16, 'void'), electric(373, 157, 51, 24, 115),
      electric(885, 179, 66, 20, 147), pit(1462, 153, 87, 18, 'void')],
    props: [[178,196,'crate','bat'],[465,159,'crate','chicken'],[787,200,'barrel','gold'],[1095,158,'crate','pizza'],[1480,198,'crate','chicken']],
    zones: [{ at: 290, waves: [['blocker','heavy','thrower'],['spinner','dasher','jumper'],['grappler','brawler','heavy']] },{ at: 814, waves: [['dasher','blocker','spinner'],['thrower','grappler','jumper'],['heavy','grappler','spinner']] },{ at: 1356, waves: [['boss']] }] },
];

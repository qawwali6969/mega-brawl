export const VIEW_W = 320;
export const VIEW_H = 224;
// Where the back wall meets the street; fighters walk between TOP and BOTTOM.
export const GROUND = 130;
export const TOP = 134;
export const BOTTOM = 216;

const barrel = (x, y) => ({ type: 'explosiveBarrel', x, y });
const electric = (x, y, w, h, phase) => ({ type: 'electric', x, y, w, h, phase });
const pit = (x, y, w, h, style) => ({ type: 'pit', x, y, w, h, style });
const train = (x, end, y, startDelay) => ({ type: 'train', x, end, y, laneHalf: 8, startDelay });

export const stages = [
  { name: 'NEON DOCKS', district: '01 / LOWTOWN WATERFRONT', boss: 'DOCK KING', length: 1080,
    hazards: [barrel(188, 179), barrel(224, 190), electric(320, 141, 54, 20, 147), pit(221, 201, 68, 15, 'water'), pit(909, 201, 77, 15, 'water')],
    props: [[155,168,'crate','pipe'],[305,204,'barrel','coin'],[510,168,'crate','chicken'],[750,191,'crate','pizza'],[913,140,'barrel','chicken']],
    zones: [{ at: 184, waves: [['brawler','brawler'],['dasher','brawler','thrower']] },{ at: 455, waves: [['blocker','skater','grappler'],['lasher','jumper','spinner']] },{ at: 776, waves: [['boss']] }] },
  { name: 'FLOODLINE METRO', district: '02 / SERVICE TUNNELS', boss: 'IRON WARDEN', length: 1160,
    hazards: [train(0, 1160, 208, 110), electric(240, 134, 60, 12, 88), electric(577, 134, 54, 12, 145)],
    props: [[126,181,'barrel','bat'],[298,201,'crate','chicken'],[542,143,'barrel','coin'],[800,206,'crate','pizza'],[1009,146,'barrel','chicken']],
    zones: [{ at: 195, waves: [['jumper','brawler','skater'],['lasher','heavy','thrower']] },{ at: 524, waves: [['blocker','jumper','grappler'],['bomber','skater','brawler']] },{ at: 856, waves: [['boss']] }] },
  { name: 'SKYLINE HELIPORT', district: '03 / ABOVE THE CITY', boss: 'QUEEN VEX', length: 1230,
    hazards: [barrel(281, 190), barrel(317, 181), pit(255, 134, 68, 17, 'void'), pit(614, 199, 82, 17, 'void')],
    props: [[130,159,'crate','knife'],[345,201,'barrel','chicken'],[588,140,'crate','gold'],[825,190,'barrel','pizza'],[1064,143,'crate','chicken']],
    zones: [{ at: 222, waves: [['dasher','blocker','thrower'],['heavy','jumper','spinner']] },{ at: 563, waves: [['skater','dasher','jumper'],['ronin','lasher','brawler']] },{ at: 926, waves: [['boss']] }] },
  { name: 'FOUNDRY FURNACE', district: '04 / SMELTER DISTRICT', boss: 'SLAG TITAN', length: 1300,
    hazards: [barrel(257, 171), barrel(292, 181), pit(251, 199, 82, 17, 'lava'), electric(658, 143, 52, 21, 72), pit(1084, 134, 77, 18, 'lava')],
    props: [[138,156,'barrel','pipe'],[352,201,'crate','chicken'],[611,140,'barrel','gold'],[862,196,'crate','pizza'],[1145,146,'barrel','chicken']],
    zones: [{ at: 230, waves: [['bomber','brawler','heavy'],['dasher','blocker','grappler']] },{ at: 594, waves: [['bomber','jumper','spinner'],['ronin','heavy','bomber']] },{ at: 996, waves: [['boss']] }] },
  { name: 'NEON BAZAAR', district: '05 / NIGHT MARKET', boss: 'KAGE VIPER', length: 1380,
    hazards: [barrel(292, 176), barrel(332, 169), pit(291, 199, 68, 17, 'water'), pit(704, 134, 78, 16, 'water')],
    props: [[170,196,'crate','knife'],[388,144,'crate','chicken'],[638,204,'barrel','coin'],[914,147,'crate','pizza'],[1210,200,'barrel','chicken']],
    zones: [{ at: 251, waves: [['ronin','dasher','brawler'],['lasher','spinner','blocker']] },{ at: 650, waves: [['skater','grappler','thrower'],['ronin','jumper','lasher']] },{ at: 1076, waves: [['boss']] }] },
  { name: 'FREIGHT EXPRESS', district: '06 / HIGHLINE RAIL', boss: 'RAIL CRUSHER', length: 1460,
    hazards: [train(0, 1460, 150, 140), barrel(305, 191), barrel(347, 187), barrel(751, 193), barrel(789, 203)],
    props: [[156,144,'crate','bat'],[404,203,'barrel','chicken'],[666,143,'crate','gold'],[980,200,'barrel','pizza'],[1290,147,'crate','chicken']],
    zones: [{ at: 264, waves: [['skater','heavy','blocker'],['grappler','bomber','brawler']] },{ at: 704, waves: [['skater','spinner','dasher'],['lasher','blocker','bomber']] },{ at: 1156, waves: [['boss']] }] },
  { name: 'BIO-LAB VAULT', district: '07 / SECTOR ZERO', boss: 'DR. VOLT', length: 1550,
    hazards: [electric(291, 146, 58, 22, 125), barrel(345, 200), barrel(382, 188), electric(806, 190, 63, 22, 86)],
    props: [[143,168,'barrel','knife'],[420,203,'barrel','chicken'],[739,140,'crate','coin'],[1031,201,'crate','pizza'],[1395,143,'barrel','chicken']],
    zones: [{ at: 270, waves: [['thrower','lasher','brawler'],['bomber','spinner','dasher']] },{ at: 750, waves: [['ronin','heavy','thrower'],['skater','bomber','heavy']] },{ at: 1246, waves: [['boss']] }] },
  { name: 'SYNDICATE PENTHOUSE', district: '08 / APEX TOWER', boss: 'LORD KRONOS', length: 1660,
    hazards: [barrel(318, 163), barrel(359, 169), pit(296, 200, 78, 16, 'void'), electric(402, 141, 51, 24, 115),
      electric(885, 184, 66, 20, 147), pit(1462, 134, 87, 18, 'void')],
    props: [[178,197,'crate','bat'],[465,143,'crate','chicken'],[787,203,'barrel','gold'],[1095,141,'crate','pizza'],[1480,200,'crate','chicken']],
    zones: [{ at: 290, waves: [['blocker','heavy','thrower'],['skater','lasher','jumper'],['ronin','grappler','bomber']] },{ at: 814, waves: [['dasher','blocker','spinner'],['ronin','lasher','jumper'],['ronin','skater','bomber']] },{ at: 1356, waves: [['boss']] }] },
];

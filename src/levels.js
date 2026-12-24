export const VIEW_W = 320;
export const VIEW_H = 224;
export const TOP = 153;
export const BOTTOM = 209;

export const stages = [
  { name: 'NEON DOCKS', district: '01 / LOWTOWN WATERFRONT', boss: 'DOCK KING', length: 1080,
    props: [[155,176,'crate','pizza'],[305,201,'barrel','pizza'],[510,176,'crate','chicken'],[750,192,'crate','pizza'],[913,157,'barrel','chicken']],
    zones: [{ at: 184, waves: [['brawler','brawler'],['dasher','brawler','thrower']] },{ at: 455, waves: [['blocker','brawler','grappler'],['dasher','jumper','spinner']] },{ at: 776, waves: [['boss']] }] },
  { name: 'FLOODLINE METRO', district: '02 / SERVICE TUNNELS', boss: 'IRON WARDEN', length: 1160,
    props: [[126,185,'barrel','pizza'],[298,199,'crate','chicken'],[542,159,'barrel','pizza'],[800,202,'crate','pizza'],[1009,161,'barrel','chicken']],
    zones: [{ at: 195, waves: [['jumper','brawler','spinner'],['dasher','heavy','thrower']] },{ at: 524, waves: [['blocker','jumper','grappler'],['heavy','brawler','dasher']] },{ at: 856, waves: [['boss']] }] },
  { name: 'SKYLINE HELIPORT', district: '03 / ABOVE THE CITY', boss: 'QUEEN VEX', length: 1230,
    props: [[130,170,'crate','pizza'],[345,199,'barrel','chicken'],[588,157,'crate','pizza'],[825,191,'barrel','pizza'],[1064,159,'crate','chicken']],
    zones: [{ at: 222, waves: [['dasher','blocker','thrower'],['heavy','jumper','spinner']] },{ at: 563, waves: [['blocker','dasher','jumper'],['heavy','grappler','brawler']] },{ at: 926, waves: [['boss']] }] },
  { name: 'FOUNDRY FURNACE', district: '04 / SMELTER DISTRICT', boss: 'SLAG TITAN', length: 1300,
    props: [[138,168,'barrel','pizza'],[352,199,'crate','chicken'],[611,157,'barrel','pizza'],[862,195,'crate','pizza'],[1145,161,'barrel','chicken']],
    zones: [{ at: 230, waves: [['heavy','brawler','thrower'],['dasher','blocker','grappler']] },{ at: 594, waves: [['heavy','jumper','spinner'],['grappler','heavy','thrower']] },{ at: 996, waves: [['boss']] }] },
  { name: 'NEON BAZAAR', district: '05 / NIGHT MARKET', boss: 'KAGE VIPER', length: 1380,
    props: [[170,195,'crate','pizza'],[388,160,'crate','chicken'],[638,201,'barrel','pizza'],[914,162,'crate','pizza'],[1210,198,'barrel','chicken']],
    zones: [{ at: 251, waves: [['jumper','dasher','brawler'],['thrower','spinner','blocker']] },{ at: 650, waves: [['grappler','dasher','thrower'],['heavy','spinner','jumper']] },{ at: 1076, waves: [['boss']] }] },
  { name: 'FREIGHT EXPRESS', district: '06 / HIGHLINE RAIL', boss: 'RAIL CRUSHER', length: 1460,
    props: [[156,160,'crate','pizza'],[404,200,'barrel','chicken'],[666,159,'crate','pizza'],[980,198,'barrel','pizza'],[1290,162,'crate','chicken']],
    zones: [{ at: 264, waves: [['dasher','heavy','blocker'],['grappler','thrower','brawler']] },{ at: 704, waves: [['spinner','jumper','dasher'],['heavy','blocker','grappler']] },{ at: 1156, waves: [['boss']] }] },
  { name: 'BIO-LAB VAULT', district: '07 / SECTOR ZERO', boss: 'DR. VOLT', length: 1550,
    props: [[143,176,'barrel','pizza'],[420,200,'barrel','chicken'],[739,157,'crate','pizza'],[1031,199,'crate','pizza'],[1395,159,'barrel','chicken']],
    zones: [{ at: 270, waves: [['thrower','jumper','brawler'],['grappler','spinner','dasher']] },{ at: 750, waves: [['blocker','heavy','thrower'],['spinner','thrower','heavy']] },{ at: 1246, waves: [['boss']] }] },
  { name: 'SYNDICATE PENTHOUSE', district: '08 / APEX TOWER', boss: 'LORD KRONOS', length: 1660,
    props: [[178,196,'crate','pizza'],[465,159,'crate','chicken'],[787,200,'barrel','pizza'],[1095,158,'crate','pizza'],[1480,198,'crate','chicken']],
    zones: [{ at: 290, waves: [['blocker','heavy','thrower'],['spinner','dasher','jumper'],['grappler','brawler','heavy']] },{ at: 814, waves: [['dasher','blocker','spinner'],['thrower','grappler','jumper'],['heavy','grappler','spinner']] },{ at: 1356, waves: [['boss']] }] },
];

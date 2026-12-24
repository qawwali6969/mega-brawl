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
];

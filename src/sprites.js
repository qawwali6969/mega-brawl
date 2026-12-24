const arts = {
  crate: [
    '....oooooooooooooooo....','...obhhhhhhhhhhhhhso....','..obhhhhhhhhhhhhhssso...','.obsssssssssssssssssso..',
    'obddddddddddddddddmmmmo.','obhhhhhhhhhhhhhhhmummmo.','obhsbsbsbsbsbsbshmsmuo.','obhbsbdbsbsbsbsdshmmumuo.',
    'obhsbhbbbsbsbhbbshmumuo.','obhbsbhbbbsbhbbsshmmumuo.','obhsbsbhbbbhsbsbshmumuo.','obhbsbsbhbhbsbsbshmmumuo.',
    'obhsbsbsbhbsbsbsshmsmuo.','obhbsbsbhbhbsbsbshmmumuo.','obhsbsbhbsbhbsbsshmmuuo.','obhbsbhbsbsbhbsbshmsuoo.',
    'obhsbbsbsbsbsbbsbhsuoo..','obhhhhhhhhhhhhhhhhmuo...','obdddddddddddddddmuo....','.oooooooooooooooooo.....',
  ],
  barrel: [
    '.....oooooooooooo.....','...obhhhhhhhhhbbbo....','..obhhssssssssbbbo....','.ossbbbssssbbbbbso....',
    'obmmmmmmmmmmmmmuuuo...','obhhhhhhhhhhhhhhbuo...','obrrppppppprrrmmuuo...','obrrpppwrpprrrmmuuo...',
    'obrrpppwrprrrrmmuuo...','obrrrrrrrrrrrmuuuuo...','obhbbbbbbbbbbbbmuuo...','obmmmmmmmmmmmmuuuuo...',
    'obrrpprrrrrrrmmmuuo...','obrrprrrrkrrrmmuuuo...','obrrprrrkrrrrmmuuuo...','obrrprrrrrrrrmmuuuo...',
    'obhhhhhhhhhhhhhmmuo...','..obmmmmmmmmmmuuuo....','...oooooooooooooo.....',
  ],
  pizza: [
    '..ooooooooooooo...','.ohhhhhhhhhhhsho..','obsssssssssssbho..','.ohyyryyyrryysho..',
    '..ohyyryyryysho...','...ohywyrmysho....','....ohyyyrysho....','.....ohywysho.....',
    '......ohysho......','.......ohso.......','........oo........',
  ],
  chicken: [
    '..........ooooooo......','......ooooobsssbbo.....','...ooohhhhhsssssso.....','..owwobhhhhhssssbo...o.',
    '.owhobhssshsssssbo..owo','..owobhssssssssbbo.ohoo','...obhsshsbbsssso.ohoo.','...obsbbsbsssbsboohso..',
    '....ossbbssbsbssssso...','....obbbsssssbbbooo....','.....oobbbbbbooo.......','.......oooooo..........',
  ],
  spark: ['........w........','..h.....h....w...','...h....h...h....','.....w..ww.w.....','h.....wwyw...h...','..w..wyyyww...w..','....hwwwww.......','....w.hwy..w.....','...h...h....h....','.......w.........'],
  block: ['........w........','..c.....c....w...','...c....c...c....','.....w..ww.w.....','c.....wwcw...c...','..w..wcccww...w..','....cwwwww.......','....w.cwc..w.....','...c...c....c....','.......w.........'],
  dust: ['.......ooo.....','...ooouuuo.oo..','..ouuuuuoouuo..','.oumuumouuuoo..','..oo.oo.oooo...'],
  knife: ['.....oooooo..','.oooocwwwwcoo','obbbbbcowwwo.','.ooooo.oooo..'],
  pipe: ['.......oooooooooo.','..ooooocwwwwwwcuo.','.ommmmcwwcccccmuo.','omcmccmmmmmmmmuoo.','.ooooooouuuuuooo..','........ooooo.....'],
  bat: ['..........ooooooo.','......oooohhsshsso','..oooohhhsssssbbbo','.obbbsssssssbbmmoo','ommmooooobmmooo...','.ooo.....ooo......'],
  coin: ['...oooo...','..owhyso..','.owhbyyso.','.ohbyyyso.','.oyhbyyso.','.oyhyssbo.','..ossboo..','...oooo...'],
  gold: ['......oooooo..','....oowhhhyso.','..ooowhhhyysbo','.owwhhhyyysbbo','ohhhyyysbbbbo.','obssssbbbboo..','.ooooooooo....'],
  molten: ['....ooooo....','..ooyyyspo...','.oywwyysbbo..','oywwyssbpbro.','oywyyssypbro.','oyysspyyrbro.','.osppprrrbo..','..obbrbbo....','....ooo......'],
  shuriken: ['..oc...co..','...oc.co...','....owo....','..ocwcwco..','....owo....','...oc.co...','..oc...co..'],
  volt: ['.....cco.....','...ocwwco....','.ocwwcwwco...','ocwcwwcwwco..','.occwcwwco...','...occco.....','.....oc......'],
  energy: ['....yywwww....','..yywwwwwyyo..','yywwyy...oyyo.','..oyyyo...oyyo','......oyyyyyyo','...yyyyyyyyo..'],
};
const defaultColors={
  o:'#110e23',h:'#ffe584',s:'#d68c3c',b:'#8f442e',m:'#703033',u:'#432341',
  d:'#aa5d33',r:'#cf3039',p:'#f55b3c',k:'#681c38',w:'#fff8d9',y:'#ffbc4e',c:'#8cebf1',
};
const colors={
  crate:{h:'#f2ad55',s:'#cf7639',b:'#8e4d35',m:'#9d572d',u:'#5f3532',d:'#693333'},
  barrel:{h:'#ffaa69',s:'#ef7042',b:'#a23b3d',m:'#942039',u:'#55233c'},
  shuriken:{c:'#d48df5'},
  volt:{c:'#76f3aa',w:'#e7ffbc'},
  energy:{y:'#ef9664',w:'#ffeb9c'},
};

export const items=Object.fromEntries(Object.entries(arts).map(([name,rows])=>{
  const art=document.createElement('canvas');
  art.width=Math.max(...rows.map(row=>row.length));
  art.height=rows.length;
  const ctx=art.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  rows.forEach((row,y)=>Array.from(row).forEach((px,x)=>{
    if(px==='.') return;
    ctx.fillStyle=colors[name]?.[px]??defaultColors[px];
    ctx.fillRect(x,y,1,1);
  }));
  return [name,art];
}));

export function shadow(ctx,x,y,z,wide=11,contrast=0) {
  const w=Math.round(wide*(1-Math.min(z,65)/170));
  ctx.fillStyle='#100d25';
  ctx.globalAlpha=.53+contrast-Math.min(z,65)/300;
  ctx.fillRect(x-w,y-2,w*2,3);
  ctx.fillRect(x-w+3,y-3,w*2-6,5);
  if(w>6) ctx.fillRect(x-w+6,y-4,w*2-12,7);
  ctx.globalAlpha=1;
}

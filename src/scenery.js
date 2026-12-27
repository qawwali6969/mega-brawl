import { frame, spr, veil } from './art.js';
import { landmarks } from './landmarks.js';
import { ARENA_L, ARENA_R, GROUND, VIEW_W, stages } from './levels.js';

// Weather particle colours per stage.
const sparks=[['#425881','#45c6df','#e69967','#fff2b4'],['#446253','#70ae71','#cdb565','#edecaa'],['#735368','#f17358','#ffb656','#fff2ad'],['#a64c35','#ff7036','#ffc166','#fff3a4'],['#754584','#ff56b6','#45e8df','#fff6b4'],['#456e83','#da815a','#ffb969','#e5eebf'],['#317d70','#62eeb0','#a5f472','#f1ffd2'],['#855877','#ef7e7a','#ffc982','#fff0bc']];
const noise=(x,y=0)=>((Math.imul(x+9137,1103515245)^Math.imul(y+193,2246822519))>>>0)%997;
const stageRoot=new URL('../assets/stages/',import.meta.url);
const stageArt=[];
let spawnAtlas;
async function loadArt(path,priority){
  const image=new Image();
  if(priority)image.fetchPriority=priority;
  image.src=new URL(path,stageRoot).href;
  await image.decode();
  return image;
}
async function loadSpawnAtlas(){
  const response=await fetch(new URL('spawns.json',stageRoot));
  if(!response.ok)throw new Error(`Spawn manifest: HTTP ${response.status}`);
  const [image,frames]=await Promise.all([loadArt('spawns.png'),response.json()]);
  spawnAtlas={image,frames};
}
async function loadStage(stage,priority){
  const layers=Promise.all(['sky','far','near','street'].map(layer=>loadArt(`stage${stage}/${layer}.png`,priority)));
  // A later area whose picture fails keeps the first area's wall.
  const areas=Promise.all(stages[stage].areas.slice(1).map((_,i)=>loadArt(`stage${stage}/near${i+1}.png`,priority).catch(()=>undefined)));
  const [sky,far,near,street]=await layers;
  stageArt[stage]=[sky,far,street,near,...(await areas).map(art=>art??near)];
}
const browser=typeof fetch==='function' && typeof Image!=='undefined';
export const initialStageReady=browser
  ? Promise.allSettled([loadStage(0),loadSpawnAtlas()])
  : Promise.resolve();
export const stagesReady=initialStageReady.then(()=>browser
  ? Promise.allSettled(stages.slice(1).map((_,i)=>loadStage(i+1,'low')))
  : undefined);

const spawnThemes=[
  [['manhole',-43,193],['door_industrial',36,GROUND],['window',118,GROUND-12]],
  [['manhole',-37,191],['door_industrial',38,GROUND],['grate',120,174]],
  [['door_industrial',-37,GROUND],['window',108,GROUND-12]],
  [['grate',-36,182],['door_industrial',92,GROUND]],
  [['manhole',-39,196],['door_shop',44,GROUND],['window',124,GROUND-12]],
  [['door_train',-36,GROUND],['grate',112,190]],
  [['door_lab',-43,GROUND],['grate',110,179]],
  [['door_elevator',-37,GROUND],['window',115,GROUND-12]],
];
const windowCrackTicks=5, windowShatterTicks=8;
export function stageSpawnLayout(stage){
  const {zones,length}=stages[stage];
  return zones.flatMap((zone,i)=>zone.waves.some(wave=>wave.some(kind=>kind!=='boss'))
    ? spawnThemes[stage].map(([kind,dx,y],j)=>({
      id:`${stage}:${i}:${j}`, kind, animKind:kind.startsWith('door_')?'door':kind==='window'?'window':'manhole',
      x:Math.max(60,Math.min(length-80,zone.at+dx)), y, state:'closed', timer:0,
    }))
    : []);
}
export function triggerSpawnPoint(sp){
  if(sp.state!=='closed')return false;
  sp.state='opening';
  sp.timer=sp.kind==='window'?windowCrackTicks+windowShatterTicks:10;
  return true;
}
export function updateSpawnPoints(spawnPoints,onShatter){
  for(const sp of spawnPoints){
    if(!sp.timer)continue;
    sp.timer--;
    if(sp.kind==='window'){
      if(sp.timer===windowShatterTicks)onShatter?.(sp);
      if(!sp.timer)sp.state='broken';
    }else if(!sp.timer){
      if(sp.state==='opening'){
        sp.state='open';
        sp.timer=26;
      }else if(sp.state==='open'){
        sp.state='closing';
        sp.timer=10;
      }else sp.state='closed';
    }
  }
}
export function availableSpawnPoints(spawnPoints,camera){
  return spawnPoints.filter(sp=>spawnAtlas?.frames?.[sp.kind]?.length===4
    && (sp.state==='closed' || sp.state==='broken')
    && sp.x>=camera+ARENA_L+24 && sp.x<=camera+VIEW_W-ARENA_R-24);
}
function drawSpawnPoints(ctx,spawnPoints,camera,floor){
  for(const sp of spawnPoints){
    if((sp.animKind==='manhole')!==floor)continue;
    const cel=sp.state==='closed'?0:sp.state==='open'?2:sp.state==='opening'
      ? (sp.kind==='window' && sp.timer<=windowShatterTicks?2:1) : 3;
    const rect=spawnAtlas?.frames?.[sp.kind]?.[cel];
    if(!rect)continue;
    const [sx,sy,w,h,ax,ay]=rect, x=Math.round(sp.x-camera)-ax;
    if(x>=VIEW_W || x+w<=0)continue;
    ctx.drawImage(spawnAtlas.image,sx,sy,w,h,x,Math.round(sp.y)-ay,w,h);
  }
}
function tile(ctx,art,x,y,mirror=false){
  const width=art.width, period=mirror?width*2:width;
  const offset=((x%period)+period)%period;
  for(let a=0-offset%width,flip=offset>=width;a<VIEW_W;a+=width,flip=mirror&&!flip){
    if(!flip)ctx.drawImage(art,a,y);
    else {
      ctx.save();
      ctx.translate(a+width,0);
      ctx.scale(-1,1);
      ctx.drawImage(art,0,y);
      ctx.restore();
    }
  }
}
function wash(ctx,name,opacity,y,height){
  ctx.globalAlpha=opacity;
  veil(ctx,0,y,VIEW_W,height,name);
  ctx.globalAlpha=1;
}
export function drawDawn(ctx,tick){
  // Placed so the mirrored copies on either side keep their suns out of view.
  const x=Math.max((VIEW_W-320)>>1,VIEW_W-390);
  spr(ctx,'dawn_sky',x,0,{flip:true});
  spr(ctx,'dawn_sky',x+640,0,{flip:true});
  spr(ctx,'dawn_sky',x,0);
  const [,,width]=frame('dawn_city');
  for(let x=-(Math.floor(tick/30)%width);x<VIEW_W;x+=width)spr(ctx,'dawn_city',x,27);
  veil(ctx,0,152,VIEW_W,72,'dawn_ground');
}
const PARALLAX=.68;
// The far and near layers are drawn with their ground line at row 148.
const LAYER_Y=GROUND-148;
// Where each area's wall begins on the near layer. Each strip opens with a pillar, which hides the join.
export const areaStarts=stage=>stages[stage].areas.map(({at})=>at&&Math.floor(at*PARALLAX)+44);
function drawWalls(ctx,stage,walls,camera){
  const scroll=Math.floor(camera*PARALLAX), starts=areaStarts(stage);
  starts.forEach((start,i)=>{
    const left=start-scroll, right=(starts[i+1]??Infinity)-scroll;
    if(left>=VIEW_W||right<=0)return;
    const whole=left<=0&&right>=VIEW_W;
    if(!whole){
      const from=Math.max(0,left);
      ctx.save();
      ctx.beginPath();
      ctx.rect(from,0,Math.min(VIEW_W,right)-from,GROUND+4);
      ctx.clip();
    }
    tile(ctx,walls[i],scroll-start,LAYER_Y);
    if(!whole)ctx.restore();
  });
}
// The first set piece greets the player; the second stands behind the boss arena.
export function landmarkPositions(stage){
  return [128,Math.floor((stages[stage].length-VIEW_W)*PARALLAX)+112];
}
function drawLandmarks(ctx,stage,camera,tick){
  landmarkPositions(stage).forEach((at,i)=>{
    const piece=landmarks[stage][i];
    const x=at-Math.floor(camera*PARALLAX);
    if(x>=VIEW_W+70 || x+piece.width<=-70)return;
    piece.draw(ctx,x,tick);
  });
}
function ambience(ctx,stage,camera,tick){
  if(stage===0){
    for(let i=0;i<4;i++){
      const x=((i*97+Math.floor(tick/2)-Math.floor(camera*.2))%(VIEW_W+40)+VIEW_W+40)%(VIEW_W+40)-20;
      const y=31+i*9+Math.round(Math.sin(tick/20+i)*3);
      spr(ctx,'gull',x,y,{index:(tick+i*9)%30<15?0:1});
    }
  } else if(stage===1){
    const lit=Math.floor(tick/90)%4;
    for(let i=0;i<6;i++){
      const x=((i*104+60-Math.floor(camera*.28))%624+624)%624-40;
      spr(ctx,'tube_lamp',x+7,LAYER_Y+22,{index:i===lit&&tick%8<4?1:0});
    }
  } else if(stage===2){
    const x=((Math.floor(tick/5)-Math.floor(camera*.1))%(VIEW_W+120)+VIEW_W+120)%(VIEW_W+120)-70;
    spr(ctx,'blimp',x,36,{index:tick%40<30?0:1});
  } else if(stage===3){
    wash(ctx,'wash_orange',.08+Math.sin(tick/25)*.04,GROUND-52,52);
  } else if(stage===4){
    for(let x=-(Math.floor(camera*.45)%40);x<VIEW_W+40;x+=40){
      const y=44+Math.round(Math.sin(tick/35+x/70)*2);
      spr(ctx,'lantern',x+17,y-6,{index:tick%48<24?0:1});
    }
  } else if(stage===5){
    spr(ctx,'signal_pole',VIEW_W-((tick*6+Math.floor(camera))%520)+2,GROUND-118);
  } else if(stage===6){
    if(tick%90<45)wash(ctx,'wash_red',.07,0,GROUND);
    for(const at of [70,VIEW_W-70])spr(ctx,'siren',at,15,{index:tick%90<45?0:1});
  } else {
    const strike=tick%260;
    if(strike<10&&strike%4<2){
      spr(ctx,'sky_bolt',70+(Math.floor(tick/260)*83)%(VIEW_W-130),0,{index:Math.floor(tick/260)%3});
      wash(ctx,'wash_bolt',.12,0,GROUND);
    }
  }
}
export function drawStage(ctx,stage,camera,tick,spawnPoints=[]){
  const [sky,far,street,...walls]=stageArt[stage]??[];
  if(!sky)return veil(ctx,0,0,VIEW_W,224);
  tile(ctx,sky,Math.floor(camera*.06+tick/12),0,true);
  if(stage===2){
    const [,,width]=frame('cloud');
    for(let x=-(Math.floor(camera*.12+tick*.11)%width);x<VIEW_W;x+=width)spr(ctx,'cloud',x,0);
  }
  tile(ctx,far,Math.floor(camera*.28),LAYER_Y);
  drawWalls(ctx,stage,walls,camera);
  drawLandmarks(ctx,stage,camera,tick);
  drawSpawnPoints(ctx,spawnPoints,camera,false);
  tile(ctx,street,Math.floor(camera),GROUND);
  drawSpawnPoints(ctx,spawnPoints,camera,true);
  ambience(ctx,stage,camera,tick);
  if(stage===2){
    for(let i=0;i<VIEW_W/12.8;i++){
      const x=(noise(i,1)+tick*2)%(VIEW_W+4)-3,y=(noise(i,3)+tick*4)%208+12;
      spr(ctx,'rain',x,y,{tint:i%3?'#eec1c7':'#ffcdb2'});
    }
    for(let i=0;i<5;i++){
      const x=((i*128+25-Math.floor(camera*.68))%640+640)%640;
      spr(ctx,'streak',x,GROUND-21,{tint:'#b398a0',index:0,flip:(tick>>3)%2===0});
    }
  } else if(stage===1) {
    for(let i=0;i<6;i++){
      const y=(tick*2+i*29)%76+GROUND-80;
      const x=((i*87+49-Math.floor(camera*.68))%640+640)%640;
      spr(ctx,'drip',x,y,{tint:'#9ad0bf'});
    }
  } else if(stage>=3){
    for(let i=0;i<VIEW_W/17.7;i++){
      const x=((noise(i,stage)*3 + (stage===5?-tick*5:stage===7?-tick:0) - Math.floor(camera*.68))%(VIEW_W+4)+VIEW_W+4)%(VIEW_W+4);
      const y=LAYER_Y+(stage===3?146-(noise(i,5)+tick*2)%94:stage===6?117-(noise(i,5)+tick)%31:48+(noise(i,5)+tick*(stage===7?3:0))%98);
      if(stage===4&&(i+(tick>>3))%4===0)continue;
      spr(ctx,stage===5?'streak':stage===3||stage===7?'drip':'fleck',x,y,{tint:sparks[stage][1+i%3]});
    }
  }
}

import { VIEW_W } from './levels.js';
import { pixelText } from './pixels.js';

const ink='#100e26';
const palettes=[
  { sky:['#080d36','#111958','#152977','#2b4a9a','#465fb3','#895da6'], far:'#192756', city:'#111739', edge:'#363c72', windows:['#425881','#45c6df','#e69967','#fff2b4'], street:['#222747','#303654','#3e4762','#4c5974','#6a7080'] },
  { sky:['#09151e','#0b1b26','#0b2931','#13343b','#16464a','#20534e'], far:'#173d40', city:'#112a33', edge:'#52634f', windows:['#446253','#70ae71','#cdb565','#edecaa'], street:['#102b35','#233d45','#335652','#4d7468','#85a080'] },
  { sky:['#180e3a','#331550','#6b2256','#a43758','#d45150','#f48254','#ffb668'], far:'#472450', city:'#241837', edge:'#775064', windows:['#735368','#f17358','#ffb656','#fff2ad'], street:['#22223d','#37314e','#4d3d5b','#69546b','#9f8588'] },
];
const noise=(x,y=0)=>((Math.imul(x+9137,1103515245)^Math.imul(y+193,2246822519))>>>0)%997;
const checker=(x,y)=>((x^y)&1)===0;
function raster(w,h,paint){
  const art=document.createElement('canvas');art.width=w;art.height=h;
  const ctx=art.getContext('2d');ctx.imageSmoothingEnabled=false;
  const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  paint(r,ctx);
  return art;
}
function span(rx,ry,y){
  return Math.floor(rx*Math.sqrt(Math.max(0,1-(y/ry)**2)));
}
function slash(r,x,y,w,h,color){
  for(let j=0;j<h;j++) r(x+Math.floor(j*w/h),y+j,2,1,color);
}
function stripes(r,x,y,w,h,base,tint){
  r(x,y,w,h,base);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    if((i+j*2)%10<5)r(x+i,y+j,1,1,tint);
  }
}
function sign(r,ctx,label,x,y,rim,core,w=57){
  r(x-2,y-2,w+4,17,'#170c30');r(x,y,w,13,rim);
  r(x+1,y+1,w-2,11,'#201133');
  r(x+3,y+12,w-6,2,rim);
  pixelText(ctx,label,x+(w>>1),y+3,{color:core,align:'center'});
}
function chipped(r,x,y,w,h,choices,seed){
  for(let i=0;i<(w*h)/19;i++){
    const a=noise(i,seed)%w,b=noise(i,seed+7)%h;
    r(x+a,y+b,1+noise(a,b)%3,1,choices[noise(b,a)%choices.length]);
  }
}
function vista(p,i){
  return raster(320,152,(r)=>{
    const band=i===2?15:16;
    for(let y=0;y<152;y++){
      const n=Math.min(p.sky.length-1,Math.floor(y/band));
      r(0,y,320,1,p.sky[n]);
      if(n&&y%band<5) for(let x=(y&1);x<320;x+=2) if(noise(x,y)%7>y%band) r(x,y,1,1,p.sky[n-1]);
    }
    if(i===1){
      for(let y=11;y<80;y+=13){
        r(0,y,320,2,'#142f37');
        for(let x=y%2?0:13;x<320;x+=25) r(x,y,1,12,'#112830');
      }
      return;
    }
    const [cx,cy,rr]=i===0?[241,42,15]:[221,61,26];
    for(let y=-rr;y<=rr;y++){
      const w=span(rr,rr,y);
      if(w<1)continue;
      const color=i===0?(y<-5?'#fff2b2':y<5?'#ffe498':'#f7ac8d'):(y<0?'#fff08a':y<12?'#ffbd62':'#ff8a57');
      r(cx-w,cy+y,w*2+1,1,color);
      if(y>0&&y%5===0)r(cx-w,cy+y,w*2+1,1,p.sky[Math.min(p.sky.length-1,Math.floor((cy+y)/band))]);
    }
    for(let k=0;k<84;k++){
      const x=noise(k,41)%320,y=noise(k,7)%82;
      if(i===2||((x-cx)**2+(y-cy)**2<rr**2))continue;
      r(x,y,k%15===0?2:1,1,k%4===0?'#a8daf6':'#5576c3');
    }
  });
}

function distance(p,i){
  return raster(512,151,(r)=>{
    if(i===1){
      for(let x=0;x<512;x+=64){
        r(x+4,12,50,2,'#24474a');r(x+20,15,32,2,'#33575b');
        r(x+16,16,8,42,'#192f3c');r(x+18,17,2,39,'#294554');
        r(x+51,6,2,57,'#182a32');
        r(x+35,29,8,3,'#77927c');r(x+36,30,6,1,'#b9cb99');
      }
      for(const [y,c] of [[47,'#2e5a5a'],[48,'#1a3e45'],[54,'#0e2732']])r(0,y,512,3,c);
      return;
    }
    for(let x=-8,n=0;x<512;n++){
      const w=12+noise(n,3)%18;
      const y=55+noise(n,13)%49;
      r(x,y,w,99-y,p.far);
      r(x+3,y-4,w-7,5,p.far);
      for(let a=x+3;a<x+w-1;a+=4)for(let b=y+5;b<95;b+=5){
        if(noise(a,b)%5<3)r(a,b,1+(n%4===0?1:0),2,p.windows[noise(a,b)%3]);
      }
      x+=w+2;
    }
    r(0,99,512,52,p.city);
    for(let x=0,n=1;x<512;n++){
      const w=16+noise(n,88)%23,y=71+noise(n,49)%30;
      r(x,y,w,35,p.city);r(x+w-4,y+1,3,96-y,p.edge);
      if(n%3===0){r(x+3,y-5,w-10,6,p.city);r(x+8,y-13,1,9,p.edge);r(x+8,y-14,2,1,'#ff946b');}
      for(let a=x+4;a<x+w-6;a+=5)for(let b=y+3;b<110;b+=6){
        const roll=noise(a,b)%10;
        if(roll<6)r(a,b,2,1,p.windows[roll<4?0:roll-3]);
      }
      x+=w+2;
    }
  });
}

function lamp(r,x,y){
  r(x-2,y+3,4,145-y,'#191329');r(x,y+5,1,137-y,'#a26b65');r(x-3,141,7,4,'#1c2137');
  r(x-2,y+1,19,3,'#211637');r(x+12,y+1,8,5,'#2a1b35');r(x+13,y+4,6,2,'#fff2be');
}
function brick(r,x,y,w,h,style,seed){
  const [base,highlight,shade]=style;
  r(x,y,w,h,base);
  for(let j=1;j<h;j+=6){
    r(x,y+j,w,1,shade);r(x,y+j+1,w,1,highlight);
    for(let a=(j%12===1?0:6);a<w;a+=12)r(x+a,y+j,1,6,shade);
  }
  chipped(r,x,y,w,h,[base,shade],seed);
}
function neonWall(r,ctx,x,y,swatch,title,w=55){
  for(let j=-4;j<21;j++) for(let i=-7;i<w+7;i++) {
    if(checker(i,j)&&noise(i,j)%5>1) r(x+i,y+j,1,1,swatch[0]);
  }
  sign(r,ctx,title,x,y,swatch[1],swatch[2],w);
}
function shop(r,ctx,x,w,y,p,kind){
  const bricks=[['#874044','#ad594c','#542e45'],['#67374b','#8e4a53','#442741'],['#a05048','#be694f','#633246']][kind%3];
  brick(r,x,y,w,147-y,bricks,x+2);
  r(x,y, w,3,'#3e2644');r(x,y-2,w,2,'#e07758');
  r(x,y+11,w,2,'#6b3143');
  for(let a=x+6;a<x+w-14;a+=18){
    r(a,y+4,13,8,'#271d35');r(a+1,y+5,11,5,(a%3===0?'#c88760':'#4f3d55'));
    r(a+1,y+10,11,1,'#e48263');
    r(a+6,y+5,1,5,'#40253b');
  }
  if(kind===2){
    r(x+8,94,w-16,51,'#40213f');r(x+11,99,w-22,44,'#342a44');
    for(let j=103;j<142;j+=4){r(x+13,j,w-26,1,'#674c62');r(x+13,j+1,w-26,1,'#4f394f');}
    neonWall(r,ctx,x+12,83,['#735079','#b93280','#ffafbb'],'VIDEO',59);
    r(x+w-15,110,8,33,'#4d3449');r(x+w-14,113,5,7,'#7b4963');
    return;
  }
  const sx=x+10, sw=w-36;
  r(sx-2,106,sw+4,36,'#3b243d');r(sx,109,sw,30,'#a75948');r(sx+2,111,sw-4,25,'#ffe2a0');
  for(let a=2;a<sw-2;a+=9){r(sx+a,117,6,7,'#f9b56c');r(sx+a+1,126,7,8,'#ed8b54');}
  r(sx+2,133,sw-4,2,'#8e4651');
  for(let a=7;a<sw;a+=15){r(sx+a,109,2,29,'#723847');r(sx+a+1,111,1,26,'#ffd17d');}
  r(sx-1,138,sw+2,3,'#733b43');r(sx,138,sw,1,'#f4a561');
  r(x+w-23,105,14,39,'#482840');r(x+w-21,108,10,30,'#2d2944');r(x+w-20,110,8,15,'#626e76');r(x+w-20,113,7,5,'#897d6f');
  r(x+w-13,127,1,2,'#f6bf6b');
  const c=kind===1?['#30414e','#2d8c88','#63c8b1']:['#552845','#ae3655','#e95764'];
  for(let j=0;j<10;j++) {
    const a=sx-1-Math.floor(j/4);
    for(let k=0;k<sw+22;k++) r(a+k,99+j,1,1,Math.floor(k/5)%2?c[j<6?2:1]:j<6?'#ffe5a9':'#c38b6c');
  }
  r(sx-3,109,sw+23,1,'#3c283f');
  if(kind===0) neonWall(r,ctx,x+12,82,['#8a454b','#f5576c','#ffdbbd'],'BODEGA',59);
  else neonWall(r,ctx,x+20,80,['#537470','#2bbbaf','#bcffe6'],'NOODLES',66);
}
function docks(p){
  return raster(512,152,(r,ctx)=>{
    shop(r,ctx,0,106,66,p,0);
    shop(r,ctx,106,108,74,p,1);
    shop(r,ctx,214,88,65,p,2);
    brick(r,302,73,28,75,['#59334d','#774358','#442640'],325);
    r(306,112,19,36,'#261c39');r(309,117,2,29,'#52405a');
    r(310,113,10,1,'#b1605b');
    shop(r,ctx,330,108,73,p,0);
    shop(r,ctx,438,74,69,p,2);
    for(const x of [104,300,439]) {
      r(x,76,4,70,'#45283e');r(x+1,77,1,59,'#c27463');
      r(x-2,140,8,6,'#432e43');
    }
    for(const x of [91,267,426])lamp(r,x,67);
    for(const x of [19,169,358,492]){
      r(x,132,12,14,'#3d3544');r(x+1,131,10,4,'#6b6572');
      r(x+3,135,1,9,'#8c7d78');r(x+10,136,1,9,'#302b3d');
    }
    r(0,146,512,3,'#542f43');
  });
}

function metro(){
  return raster(512,152,(r,ctx)=>{
    for(let x=0;x<512;x+=128){
      r(x,66,128,84,'#245455');
      for(let y=69;y<145;y+=8){
        r(x,y,128,1,'#122d3a');r(x,y+1,128,1,'#356966');
        for(let k=0;k<128;k+=12)r(x+k,y,1,8,'#173740');
      }
      for(let y=70;y<145;y++){
        const a=y<106?span(43,36,y-105):43;
        const b=y<106?(y>=78?span(35,29,y-106):0):35;
        const cx=x+62;
        r(cx-a,y,a*2+1,1,y%8===0?'#345351':'#6e8f74');
        if(b){
          r(cx-b,y,b*2+1,1,y<130?'#142c36':'#122531');
          if(y%4===0) r(cx-b,y,2,1,'#90a780');
        }
      }
      for(let i=0;i<5;i++){
        const a=x+26+3*i;
        r(a,126,2,17,'#334344');
      }
      r(x+36,115,62,25,'#2b4547');r(x+38,117,58,21,'#152b35');
      for(let j=119;j<139;j+=3){r(x+39,j,55,1,j%2?'#518747':'#aeb568');r(x+40,j+1,54,1,'#385648');}
      r(x+59,96,10,3,'#d6ecac');r(x+57,99,14,2,'#59966d');
      sign(r,ctx,x%256===0?'METRO':'FLOOD 2',x+35,74,'#63a871','#ddf5a7',55);
      r(x+107,61,11,85,'#3a5753');r(x+108,62,3,82,'#769478');
      r(x+105,141,15,6,'#203e42');r(x+105,141,15,1,'#71936e');
      for(const y of [63,66,69,72]) r(x,y,128,2,['#4c3037','#b96c49','#8d4f3f','#3b313b'][(y-63)/3]);
      for(let a=9;a<128;a+=24){r(x+a,61,4,13,'#56474a');r(x+a+1,62,2,8,'#d49162');}
      r(x+113,86,6,1,'#9dbea2');
    }
    r(0,146,512,3,'#537663');
  });
}
function heliport(){
  return raster(512,152,(r,ctx)=>{
    for(let x=0;x<512;x+=128){
      r(x,116,128,3,'#2b2342');r(x,116,128,1,'#a0747d');
      r(x,137,128,12,'#33283e');r(x,137,128,2,'#985f72');
      r(x,147,128,2,'#554458');
      for(let a=0;a<128;a+=28){
        r(x+a,116,3,24,'#4b3d55');r(x+a,117,1,23,'#a38188');
        slash(r,x+a,118,28,20,'#7d5e76');
      }
      r(x+85,109,5,31,'#30243a');r(x+86,110,2,22,'#e38869');
      r(x+83,108,9,3,'#ffd07b');
      for(let a=7;a<128;a+=15)r(x+a,142,2,1,'#ad7480');
      const machine=x+11;
      r(machine,123,35,19,'#241d34');r(machine+2,121,33,17,'#654f64');
      r(machine+2,122,32,2,'#b08585');r(machine+5,126,23,9,'#28243c');
      for(let j=127;j<134;j+=2)r(machine+6,j,20,1,'#917181');
      r(machine+30,125,3,10,'#453850');r(machine+31,126,1,2,'#fb9d70');
      if(x%256===128)sign(r,ctx,'PAD 03',x+42,106,'#bb6049','#ffdb79',47);
    }
  });
}
function floor(p,i){
  return raster(256,77,(r)=>{
    const s=p.street;
    for(let y=0;y<77;y++)r(0,y,256,1,s[y<7?2:y<21?1:y<56?2:1]);
    for(let a=0;a<256;a+=23){r(a,0,1,8,s[0]);r(a+1,1,9,1,s[4]);}
    r(0,0,256,1,s[4]);r(0,4,256,2,s[3]);r(0,7,256,2,s[0]);
    chipped(r,0,9,256,55,[s[0],s[1],s[2],s[3]],44+i*9);
    if(i===0){
      for(const [x,tint,bright] of [[84,'#74555e','#9f745f'],[224,'#515e7b','#7487a5']])for(let y=-14;y<=14;y++){
        const w=span(31,15,y);
        for(let a=-w;a<w;a+=3) {
          const roll=noise(a,y)%12;
          if(roll>3)r(x+a,29+y,roll>8?3:1,1,Math.abs(a)<15&&roll>8?bright:tint);
        }
      }
      for(const x of [27,146,250]){
        r(x-12,33,19,2,s[0]);r(x-10,32,14,6,s[0]);r(x-10,33,14,1,s[4]);r(x-10,35,14,1,s[3]);r(x-9,37,11,1,s[1]);
      }
      for(let x=6;x<256;x+=41) {r(x,58,24,2,'#ad8e6a');r(x+1,59,23,1,'#c89e69');}
      for(let k=0;k<12;k++){
        const x=noise(k,11)%256,y=14+noise(k,33)%48;
        slash(r,x,y,11,5,s[0]);slash(r,x+2,y+2,-5,4,s[0]);
      }
      r(0,66,256,2,s[0]);r(0,68,256,1,s[3]);r(0,73,256,1,s[2]);
    } else if(i===1){
      for(let x=-24;x<256;x+=32){ slash(r,x,10,30,56,s[1]);slash(r,x+1,10,30,56,s[3]);}
      for(let y=18;y<61;y+=12)r(0,y,256,1,s[1]);
      for(let x=0;x<256;x+=22){r(x+4,13,16,6,s[0]);for(let j=0;j<13;j+=3)r(x+6+j,14,1,4,'#76a66a');}
      stripes(r,0,61,256,4,'#59443b','#e5bb6d');
      r(0,65,256,12,'#201e2c');
      for(let x=0;x<256;x+=12)r(x,65,6,12,'#694c48');
      r(0,68,256,2,'#899589');r(0,75,256,1,'#bcc7aa');
    }else{
      for(let x=0;x<256;x+=32){
        r(x,9,1,56,s[1]);
        r(x+1,10,2,1,s[4]);r(x+1,49,2,1,s[4]);
        for(let n=4;n<31;n+=5){r(x+n,12,2,1,s[3]);r(x+n,55,2,1,s[3]);}
      }
      const cx=128,cy=35;
      for(let y=-19;y<=19;y++){
        const w=span(80,20,y);
        if(Math.abs(y)>17){r(cx-w,cy+y,w*2,1,'#ffc467');continue;}
        r(cx-w,cy+y,3,1,'#ffc467');r(cx+w-2,cy+y,3,1,'#ffc467');
      }
      for(const x of [cx-18,cx+10]){r(x,23,8,23,'#e5a360');r(x,23,6,22,'#ffda84');}
      r(cx-10,32,20,5,'#ffda84');
      stripes(r,0,63,256,5,'#292237','#e8a558');
      r(0,68,256,1,'#734957');r(0,71,256,1,s[3]);
    }
  });
}

const scenes=palettes.map((p,i)=>[
  vista(p,i),distance(p,i),[docks,metro,heliport][i](p),floor(p,i),
]);
const cloud=raster(512,94,(r)=>{
  for(let i=0;i<27;i++){
    const x=noise(i,54)%512,y=14+noise(i,27)%70,w=23+noise(i,8)%80;
    r(x,y,w,2,i%2?'#4f204c':'#713050');
    r(x+7,y-2,w-10,2,'#6a254d');
    if(i%3===0)r(x+4,y+2,w-9,1,'#ae4a56');
  }
});
function tile(ctx,art,x,y){
  const start=-((x%art.width)+art.width)%art.width;
  for(let a=start;a<VIEW_W;a+=art.width)ctx.drawImage(art,a,y);
}
export function drawStage(ctx,stage,camera,tick){
  const [sky,far,near,street]=scenes[stage];
  ctx.drawImage(sky,0,0);
  if(stage===2)tile(ctx,cloud,Math.floor(camera*.12+tick*.11),0);
  tile(ctx,far,Math.floor(camera*.28),0);
  tile(ctx,near,Math.floor(camera*.68),0);
  tile(ctx,street,Math.floor(camera),148);
  if(stage===2){
    const R=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
    for(let i=0;i<25;i++){
      const x=(noise(i,1)+tick*2)%324-3,y=(noise(i,3)+tick*4)%208+12;
      R(x,y,1,2,i%3?'#eec1c765':'#ffcdb27a');R(x-1,y+2,1,2,'#f8c5c645');
    }
    for(let i=0;i<5;i++){
      const x=((i*128+25-Math.floor(camera*.68))%512+512)%512;
      const width=[13,9,4,9][(tick>>3)%4];
      R(x-(width>>1),127,width,1,'#b398a0');
    }
  } else if(stage===1) {
    ctx.fillStyle='#9ad0bf';
    for(let i=0;i<6;i++){
      const y=(tick*2+i*29)%76+68;
      const x=((i*87+49-Math.floor(camera*.68))%512+512)%512;
      ctx.fillRect(x,y,1,3);
    }
  }
}

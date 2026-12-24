import { landmarks } from './landmarks.js';
import { VIEW_W, stages } from './levels.js';
import { pixelText } from './pixels.js';

const ink='#100e26';
const palettes=[
  { sky:['#080d36','#111958','#152977','#2b4a9a','#465fb3','#895da6'], far:'#192756', city:'#111739', edge:'#363c72', windows:['#425881','#45c6df','#e69967','#fff2b4'], street:['#222747','#303654','#3e4762','#4c5974','#6a7080'] },
  { sky:['#09151e','#0b1b26','#0b2931','#13343b','#16464a','#20534e'], far:'#173d40', city:'#112a33', edge:'#52634f', windows:['#446253','#70ae71','#cdb565','#edecaa'], street:['#102b35','#233d45','#335652','#4d7468','#85a080'] },
  { sky:['#180e3a','#331550','#6b2256','#a43758','#d45150','#f48254','#ffb668'], far:'#472450', city:'#241837', edge:'#775064', windows:['#735368','#f17358','#ffb656','#fff2ad'], street:['#22223d','#37314e','#4d3d5b','#69546b','#9f8588'] },
  { sky:['#231127','#412031','#702938','#a13932','#da613b','#f59146'], far:'#673039', city:'#3a2232', edge:'#8f4d42', windows:['#a64c35','#ff7036','#ffc166','#fff3a4'], street:['#261e2b','#49313a','#583a41','#754b47','#b57858'] },
  { sky:['#16092a','#291043','#40165c','#652073','#972c89','#be4b98'], far:'#451b61', city:'#2d174a', edge:'#9d4389', windows:['#754584','#ff56b6','#45e8df','#fff6b4'], street:['#1c1538','#39234e','#4d315e','#774573','#ac6b9d'] },
  { sky:['#0b213e','#143b5b','#245473','#3d758b','#66a3a5','#9bc5b6'], far:'#365b73', city:'#1d374c', edge:'#698a91', windows:['#456e83','#da815a','#ffb969','#e5eebf'], street:['#192839','#304052','#405465','#617381','#92a6a4'] },
  { sky:['#081a26','#0a2831','#0b3d3e','#105a54','#18776c','#359a80'], far:'#123c47', city:'#102d38', edge:'#3d8c83', windows:['#317d70','#62eeb0','#a5f472','#f1ffd2'], street:['#0e222c','#183a41','#245258','#426c6c','#72aba0'] },
  { sky:['#130b29','#201437','#3b204f','#5d3264','#99557e','#c57d93'], far:'#492951', city:'#281c3c', edge:'#9e697e', windows:['#855877','#ef7e7a','#ffc982','#fff0bc'], street:['#1e142a','#35213b','#4e2b4c','#834b63','#c59883'] },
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
    if(i===3 || i===6){
      for(let y=12;y<105;y+=9)for(let x=-16;x<320;x+=37){
        const n=noise(x,y);
        if(n%4===0)r(x+n%25,y,13+n%26,2,p.edge);
      }
      return;
    }
    const [cx,cy,rr]=[[241,42,15],null,[221,61,26],null,[83,43,21],[234,69,31],null,[249,34,19]][i];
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
    }else if(i===2){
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
    }else{
      for(let x=0;x<256;x+=32){
        slash(r,x,9,i===4?12:i===7?-12:0,55,s[0]);
        for(const y of [12,49])r(x+4,y,2,1,s[4]);
      }
      for(const y of [19,38,57])r(0,y,256,1,s[3]);
      if(i===3){
        stripes(r,0,58,256,5,s[0],p.windows[2]);
        for(let x=0;x<256;x+=18){r(x,67,14,6,s[0]);r(x+2,69,10,2,p.windows[1]);}
      }else if(i===4 || i===7){
        for(let x=0;x<256;x+=32)for(let y=20;y<58;y+=19){
          slash(r,x+5,y,12,17,s[4]);slash(r,x+18,y,-12,17,s[4]);
        }
        r(0,65,256,2,i===4?p.windows[2]:p.windows[1]);
        r(0,69,256,1,s[4]);
      }else if(i===5){
        for(let x=0;x<256;x+=12)r(x,61,5,16,s[0]);
        for(const y of [62,72]){r(0,y,256,3,s[3]);r(0,y,256,1,s[4]);}
      }else{
        for(let x=0;x<256;x+=24){r(x,63,18,6,s[0]);r(x+2,65,14,1,p.windows[1]);}
      }
    }
  });
}

function foundry(p){
  return raster(512,148,(r,ctx)=>{
    r(0,119,512,29,p.city);
    for(let x=0;x<512;x+=128){
      const y=35+noise(x)%25;
      r(x+4,y,15,123-y,ink);r(x+6,y+2,8,118-y,p.edge);
      r(x+1,y,21,4,p.far);r(x+17,y+37,52,10,ink);r(x+17,y+39,51,3,p.edge);
      r(x+30,92,81,54,ink);r(x+33,95,74,47,p.far);
      r(x+40,104,61,29,p.edge);r(x+44,108,53,22,ink);
      r(x+47,112,47,15,p.windows[1]);r(x+49,116,43,9,p.windows[2]);
      for(let a=48;a<99;a+=7)r(x+a,108,2,20,p.city);
      stripes(r,x+33,135,74,4,p.city,p.windows[0]);
      if(x%256===0)sign(r,ctx,'SMELTER',x+43,78,p.edge,p.windows[3]);
    }
  });
}
function bazaar(p){
  return raster(512,148,(r,ctx)=>{
    r(0,129,512,19,p.city);
    for(let x=0;x<512;x+=128){
      r(x+7,69,112,73,ink);r(x+11,71,105,68,p.city);
      for(let a=14;a<115;a+=14){
        const c=p.windows[1+((a+x)>>1)%2];
        r(x+a,101,14,8,c);r(x+a,108,14,2,p.edge);
        r(x+a,60,1,9,p.edge);r(x+a-2,65,5,5,p.windows[2]);
      }
      for(let a=0;a<3;a++){
        r(x+19+a*31,114,27,16,p.far);r(x+20+a*31,125,25,2,p.edge);
        chipped(r,x+20+a*31,116,23,8,p.windows,33+a+x);
      }
      sign(r,ctx,['NOODLES','NIGHT WARES','TEA','ARCADE'][x/128],x+30,80,p.windows[1],p.windows[3],66);
      r(x+8,132,110,4,p.edge);
    }
  });
}
function freight(p){
  return raster(512,148,(r,ctx)=>{
    r(0,108,512,40,ink);
    for(let x=0;x<512;x+=128){
      r(x+1,60,124,69,p.city);r(x+7,56,113,7,p.edge);
      r(x+4,65,120,2,p.edge);r(x+7,69,116,28,p.far);
      for(let a=11;a<121;a+=8){
        r(x+a,69,2,26,p.city);r(x+a+2,71,1,23,p.edge);
      }
      r(x+5,103,119,3,p.windows[1]);r(x+9,129,102,4,p.edge);
      for(const a of [15,97]){r(x+a,131,14,10,p.city);r(x+a+3,133,8,4,p.far);}
      sign(r,ctx,x%256?'EXPRESS':'FREIGHT',x+31,76,p.edge,p.windows[3]);
    }
  });
}
function lab(p){
  return raster(512,148,(r,ctx)=>{
    r(0,87,512,61,p.city);
    for(let x=0;x<512;x+=128){
      r(x+8,30,7,117,p.far);r(x+12,35,3,112,p.edge);
      for(let a=0;a<2;a++){
        const l=x+25+a*49;
        r(l+9,44,20,18,ink);r(l+11,44,5,16,p.edge);
        r(l,60,39,74,ink);r(l+3,63,33,67,p.edge);r(l+5,69,29,54,p.far);
        r(l+7,83,24,37,p.windows[0]);r(l+10,84,1,35,p.windows[1]);
        for(let y=91;y<117;y+=6)r(l+13+noise(y,l)%13,y,2,2,p.windows[2]);
        r(l+2,124,35,5,p.edge);
      }
      if(x%256===0)sign(r,ctx,'SECTOR 0',x+26,27,p.edge,p.windows[3],86);
    }
  });
}
function penthouse(p){
  return raster(512,148,(r,ctx)=>{
    r(0,127,512,21,p.city);r(0,130,512,2,p.edge);
    for(let x=0;x<512;x+=128){
      r(x,0,11,148,ink);r(x+2,0,4,127,p.edge);r(x+8,0,1,127,p.windows[0]);
      r(x,35,128,3,p.city);r(x,38,128,1,p.edge);
      slash(r,x+20,45,25,66,'#ffbdab27');
      r(x+15,113,105,4,p.city);r(x+15,114,105,1,p.edge);
      r(x+41,124,61,5,ink);r(x+50,116,41,8,p.far);
      if(x%256===0){
        for(let y=-22;y<=22;y++){const w=22-Math.abs(y);r(x+68-w,72+y,w*2+1,1,p.edge);}
        sign(r,ctx,'APEX',x+47,65,p.windows[2],p.windows[3],42);
      }
    }
  });
}
const districts=[docks,metro,heliport,foundry,bazaar,freight,lab,penthouse];
const scenes=palettes.map((p,i)=>[vista(p,i),distance(p,i),districts[i](p),floor(p,i)]);
const stageRoot=new URL('../assets/stages/',import.meta.url);
const stageArt=[];
let spawnAtlas;
async function loadArt(path){
  const image=new Image();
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
export const stagesReady=typeof fetch==='function' && typeof Image!=='undefined'
  ? Promise.allSettled([
    ...stages.map(async (_,i)=>{
      stageArt[i]=await Promise.all(['sky','far','near','street'].map(layer=>loadArt(`stage${i}/${layer}.png`)));
    }),
    loadSpawnAtlas(),
  ])
  : Promise.resolve();

const spawnThemes=[
  [['manhole',-43,193],['door_industrial',36,148],['window',118,136]],
  [['manhole',-37,192],['door_industrial',38,148],['grate',120,180]],
  [['door_industrial',-37,148],['window',108,136]],
  [['grate',-36,186],['door_industrial',92,148]],
  [['manhole',-39,195],['door_shop',44,148],['window',124,136]],
  [['door_train',-36,148],['grate',112,191]],
  [['door_lab',-43,148],['grate',110,184]],
  [['door_elevator',-37,148],['window',115,136]],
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
    && sp.x>=camera+24 && sp.x<=camera+VIEW_W-24);
}
function drawSpawnPoints(ctx,spawnPoints,camera,floor){
  for(const sp of spawnPoints){
    if((sp.animKind==='manhole')!==floor)continue;
    const frame=sp.state==='closed'?0:sp.state==='open'?2:sp.state==='opening'
      ? (sp.kind==='window' && sp.timer<=windowShatterTicks?2:1) : 3;
    const rect=spawnAtlas?.frames?.[sp.kind]?.[frame];
    if(!rect)continue;
    const [sx,sy,w,h,ax,ay]=rect, x=Math.round(sp.x-camera)-ax;
    if(x>=VIEW_W || x+w<=0)continue;
    ctx.drawImage(spawnAtlas.image,sx,sy,w,h,x,Math.round(sp.y)-ay,w,h);
  }
}
const dawn={
  sky:['#33234f','#5d3d68','#955980','#c47991','#e39491','#f4b193','#ffd29a'],
  far:'#775778',city:'#473555',edge:'#915f78',windows:['#a07387','#fba181','#ffd291'],
};
const endingSky=vista(dawn,2), endingCity=distance(dawn,2);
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
export function drawDawn(ctx,tick){
  ctx.drawImage(endingSky,0,0);
  tile(ctx,endingCity,Math.floor(tick/30),27);
  ctx.fillStyle=dawn.city;
  ctx.fillRect(0,152,VIEW_W,72);
}
const PARALLAX=.68;
// The first set piece greets the player; the second stands behind the boss arena.
export function landmarkPositions(stage){
  return [128,Math.floor((stages[stage].length-VIEW_W)*PARALLAX)+112];
}
function drawLandmarks(ctx,stage,camera,tick){
  landmarkPositions(stage).forEach((at,i)=>{
    const piece=landmarks[stage][i];
    const x=at-Math.floor(camera*PARALLAX);
    if(x>=VIEW_W+70 || x+piece.width<=-70)return;
    ctx.save();
    ctx.translate(x,0);
    piece.draw((a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b,w,h);},ctx,tick);
    ctx.restore();
  });
}
function ambience(ctx,stage,camera,tick){
  const R=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  if(stage===0){
    for(let i=0;i<4;i++){
      const x=((i*97+Math.floor(tick/2)-Math.floor(camera*.2))%360+360)%360-20;
      const y=31+i*9+Math.round(Math.sin(tick/20+i)*3), flap=(tick+i*9)%30<15?-2:1;
      R(x-4,y+flap,4,1,'#c5e7ff');R(x,y,2,2,'#fff4cf');R(x+2,y+flap,4,1,'#c5e7ff');
    }
  } else if(stage===1){
    const lit=Math.floor(tick/90)%4;
    for(let i=0;i<4;i++){
      const x=((i*104+60-Math.floor(camera*.28))%416+416)%416-40;
      R(x,21,14,3,i===lit&&tick%8<4?'#3d5c4c':'#d6ecac');
      R(x-4,24,22,2,'#d6ecac22');
    }
  } else if(stage===2){
    const x=((Math.floor(tick/5)-Math.floor(camera*.1))%440+440)%440-70;
    R(x+8,38,38,3,'#5d3264');R(x+2,41,50,10,'#7b3f72');R(x+8,51,38,3,'#3b204f');R(x+52,39,7,14,'#a43758');
    R(x+20,54,14,4,'#241837');R(x+10,44,34,3,tick%40<30?'#ffc982':'#7b3f72');
  } else if(stage===3){
    ctx.globalAlpha=.08+Math.sin(tick/25)*.04;R(0,96,VIEW_W,52,'#ff7036');ctx.globalAlpha=1;
  } else if(stage===4){
    for(let x=-(Math.floor(camera*.45)%40),i=0;x<VIEW_W+40;x+=40,i++){
      const y=51+Math.round(Math.sin(tick/35+x/70)*2);
      R(x,y-6,40,1,'#2d174a');
      R(x+17,y-6,1,4,'#9d4389');R(x+14,y-2,7,8,'#ff56b6');R(x+15,y,5,4,tick%48<24?'#fff6b4':'#ffb0d8');
    }
  } else if(stage===5){
    const x=VIEW_W-((tick*6+Math.floor(camera))%520);
    R(x,30,4,118,'#1d374c');R(x-9,34,22,2,'#1d374c');R(x-7,42,18,2,'#1d374c');
  } else if(stage===6){
    if(tick%90<45){ctx.globalAlpha=.07;R(0,0,VIEW_W,148,'#ff5a5a');ctx.globalAlpha=1;}
    for(const at of [70,250]){
      R(at-4,12,9,6,'#426c6c');R(at-2,14,5,3,tick%90<45?'#ff5a5a':'#6a2438');
    }
  } else {
    const strike=tick%260;
    if(strike<10&&strike%4<2){
      let x=70+(Math.floor(tick/260)*83)%190;
      for(let y=0;y<76;y+=4){R(x,y,2,5,'#fff0bc');x+=((y*7+Math.floor(tick/260))%5)-2;}
      ctx.globalAlpha=.12;R(0,0,VIEW_W,148,'#fff0bc');ctx.globalAlpha=1;
    }
  }
}
export function drawStage(ctx,stage,camera,tick,spawnPoints=[]){
  const [sky,far,near,street]=stageArt[stage]??scenes[stage];
  ctx.drawImage(sky,0,0);
  if(stage===2)tile(ctx,cloud,Math.floor(camera*.12+tick*.11),0);
  tile(ctx,far,Math.floor(camera*.28),0);
  tile(ctx,near,Math.floor(camera*PARALLAX),0);
  drawLandmarks(ctx,stage,camera,tick);
  drawSpawnPoints(ctx,spawnPoints,camera,false);
  tile(ctx,street,Math.floor(camera),148);
  drawSpawnPoints(ctx,spawnPoints,camera,true);
  ambience(ctx,stage,camera,tick);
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
  } else if(stage>=3){
    const p=palettes[stage];
    for(let i=0;i<18;i++){
      const x=((noise(i,stage)*3 + (stage===5?-tick*5:stage===7?-tick:0) - Math.floor(camera*.68))%324+324)%324;
      const y=stage===3?146-(noise(i,5)+tick*2)%94:stage===6?117-(noise(i,5)+tick)%31:48+(noise(i,5)+tick*(stage===7?3:0))%98;
      if(stage===4&&(i+(tick>>3))%4===0)continue;
      ctx.fillStyle=p.windows[1+i%3]+(stage===7?'55':'aa');
      ctx.fillRect(x,y,stage===5?7:1,stage===3||stage===7?3:1);
    }
  }
}

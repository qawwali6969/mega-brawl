// Source drawings for bake.mjs; the game only ever shows the baked PNG layers.
const noise=(x,y=0)=>((Math.imul(x+9137,1103515245)^Math.imul(y+193,2246822519))>>>0)%997;
const checker=(x,y)=>((x^y)&1)===0;
export const layers = {};
function raster(w,h,paint){
  const rects=[];
  paint((x,y,w,h,c)=>rects.push([x,y,w,h,c]));
  return { w, h, rects };
}
function span(rx,ry,y){
  return Math.floor(rx*Math.sqrt(Math.max(0,1-(y/ry)**2)));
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
layers.dawn_sky = vista(dawn,2);
layers.dawn_city = distance(dawn,2);
layers.cloud = cloud;

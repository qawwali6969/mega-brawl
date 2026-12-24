import { tinted } from './art.js';

const chars = `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-/:.·×→←!?,'`;
const fontImage = typeof Image === 'undefined' ? { width: chars.length * 31, height: 153 } : new Image();
export const fontReady = (async () => {
  if (typeof Image === 'undefined') return;
  fontImage.src = new URL('../assets/art/font.png', import.meta.url).href;
  await fontImage.decode();
})();

export const pixelWidth=(value, scale=1, gap=1)=>Math.max(0,Array.from(value).length*(5*scale+gap)-gap);
export function pixelText(ctx,value,x,y,{color='#fff6d4',scale=1,align='left',gap=1}={}){
  const width=pixelWidth(value,scale,gap);
  if(align==='center') x-=Math.floor(width/2);
  if(align==='right') x-=width;
  const size=Math.min(6,scale), w=5*size+1, h=7*size+1;
  // One row per size; row n starts after the rows of the sizes below it.
  const row=7*size*(size-1)/2+size-1;
  const source=tinted(color,fontImage);
  Array.from(value.toUpperCase()).forEach((char,i)=>{
    const at=chars.indexOf(char);
    if(at>=0)ctx.drawImage(source,at*w,row,w,h,x+i*(5*scale+gap),y,5*scale+1,7*scale+1);
  });
}

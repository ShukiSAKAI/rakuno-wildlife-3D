// node scripts/bake-sky.mjs で再作成。空を一周する雲の密度・採光・薄雲を RGB に格納。
// 形を決める乱数はゲームの天気や観察記録と独立。色は描画時の太陽高度で決める。
import { deflateSync, crc32 } from "node:zlib";
import { writeFileSync } from "node:fs";

const width = 2048, height = width / 4;
let seed = 1457;
const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
const clamp = x => Math.max(0,Math.min(1,x));
const smooth = x => (x = clamp(x), x*x*(3-2*x));
const mix = (a,b,t) => a+t*(b-a);
const grid = Float32Array.from({length: 256*256},rand);
function noise(x,y,period = 256) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = smooth(x-i), v = smooth(y-j);
  const a = (i & (period-1)) & 255, b = ((i+1) & (period-1)) & 255;
  const l = (j & 255)*256, h = ((j+1) & 255)*256;
  return mix(mix(grid[l+a],grid[l+b],u),mix(grid[h+a],grid[h+b],u),v) - .5;
}
const field = (x,y) => noise(x/32,y/32,64) + .63*noise(x/16,y/12,128)
  + .31*noise(x/4,y/4) + .17*noise(x/2,y/2) + .07*noise(x,y);

const density = new Float32Array(width*height);
const light = new Float32Array(width*height);
// 様々な大きさの雲を重ねる。下端の高さをそろえ、そのすぐ上では影を濃くする。
function dome(x,y,rx,ry,base,h,opacity) {
  for(let iy=Math.max(0,Math.floor(y-ry)); iy<=Math.min(y+ry,height-1); iy++) {
    if(iy<base-h*.1) continue;
    for(let ix=Math.floor(x-rx);ix<=x+rx;ix++){
      const u=(ix-x)/rx, v=(iy-y)/ry, depth=1-u*u-v*v;
      if(depth<=0) continue;
      const index=iy*width+(ix & (width-1));
      const tall=(iy-base)/h;
      const a=smooth(depth*4)*smooth((tall+.1)*8)*opacity;
      const normal=.8*v-.35*u+.24*Math.sqrt(depth);
      const diffuse=smooth(.4+normal*.72);
      const edge=smooth((.26-depth)*5)*smooth(v+.15);
      const shade=clamp(.17+.44*diffuse+.54*tall+.24*edge);
      light[index]=mix(light[index],shade,a);
      density[index]=mix(density[index],1,a);
    }
  }
}
function bank(center,base,size,spread,opacity) {
  const mass=(x)=>1-.82*Math.abs(x);
  dome(center,base+size*.08,spread,size*.19,base,size,opacity*.75);
  for(let k=0;k<24;k++) {
    const f=2*rand()-1;
    const r=size*mass(f)*(.17+.43*rand());
    const x=center+spread*f, y=base+(.14+.2*rand())*size*mass(f);
    dome(x,y,r*(1.15+.4*rand()),r,base,size,opacity*.98);
    for(let j=0;j<8;j++){
      const q=rand()*Math.PI, w=r*(.13+.32*rand());
      dome(x+r*1.05*Math.cos(q),y+r*.8*Math.sin(q),w*1.1,w,base,size,opacity*.77);
    }
  }
  for(let k=0;k<12;k++) {
    const x=center+spread*(rand()*2.2-1.1);
    const r=size*(.07+.26*rand());
    dome(x,base+size*(.06+.1*rand()),1.7*r,r,base,size,opacity*.88);
  }
}
for(let x=0;x<width;x+=58+rand()*64)bank(x,9+rand()*11,10+rand()*14,54+rand()*45,.73);
for(const [x,y,h,w] of [
  [180,35,51,115],[363,71,30,56],[552,41,114,147],[727,54,32,53],
  [905,29,47,73],[1058,51,93,101],[1323,60,49,99],[1478,39,69,84],
  [1666,51,118,129],[1829,40,37,90],[2016,57,65,85],
  [48,210,50,124],[303,138,56,112],[760,193,53,128],[1235,176,45,115],[1900,150,42,72]
])bank(x,y,h,w,.98);

const stride=width*3+1;
const pixels=Buffer.alloc(height*stride);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=(height-1-y)*stride+x*3+1;
  const n=field(x,y), t=field(x+512,y+206);
  const xx=x+t*16+n*6, yy=Math.max(0,Math.min(height-2,y+(n*13+t*5)*(.32+.68*smooth(y/46))));
  const x0=Math.floor(xx), y0=Math.floor(yy), u=xx-x0, v=yy-y0;
  const a=y0*width+(x0&(width-1)), b=y0*width+((x0+1)&(width-1));
  const sample=map=>mix(mix(map[a],map[b],u),mix(map[a+width],map[b+width],u),v);
  const d=sample(density);
  const airy=noise(x/256,y/58,8)+.54*noise(x/128,y/13,16)+.26*noise(x/32,y/4,64)+.14*t;
  pixels[p]=Math.round(255*smooth((d-.05+.1*n)*1.12)*smooth(y/20));
  pixels[p+1]=d>.04?Math.round(255*clamp(sample(light)/d+.14*t+.05*n)):0;
  pixels[p+2]=Math.round(70*smooth((airy-.11)*1.76)*smooth(y/100)*(1-smooth((y-255)/230)));
}

// 無圧縮の行ごとに左隣との差を取り、標準の PNG にする。
function word(n){ const b=Buffer.alloc(4);b.writeUInt32BE(n);return b; }
function chunk(type,content){
  const body=Buffer.concat([Buffer.from(type),content]);
  return Buffer.concat([word(content.length),body,word(crc32(body))]);
}
for(let y=0;y<height;y++){
  const row=y*stride;
  pixels[row]=1;
  for(let i=stride-1;i>3;i--)pixels[row+i]-=pixels[row+i-3];
}
const header=Buffer.concat([word(width),word(height),Buffer.from([8,2,0,0,0])]);
writeFileSync(new URL("../assets/sky-light.png",import.meta.url),Buffer.concat([
  Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),
  chunk("IDAT",deflateSync(pixels,{level:9})),chunk("IEND",Buffer.alloc(0)),
]));

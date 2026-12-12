// 試合の移動に必要な標高と壁だけを使う。地図を調べる範囲は1辺32mの区画に絞る。
import { heights, walls } from "./npc-data.js";

const cells=new Map();
const cell=n=>Math.floor(n/32);
const key=(i,j)=>i*1000+j;
const buildingFootprints=walls.map(row=>{
  const pts=[];
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for (let i=1;i<row.length;i+=2) {
    const x=row[i]/10,z=row[i+1]/10;
    pts.push([x,z]);
    minX=Math.min(minX,x); maxX=Math.max(maxX,x);
    minZ=Math.min(minZ,z); maxZ=Math.max(maxZ,z);
  }
  const b={pts,minX,maxX,minZ,maxZ,top:row[0]/10,solid:true};
  for (let i=cell(minX);i<=cell(maxX);i++) for (let j=cell(minZ);j<=cell(maxZ);j++) {
    const k=key(i,j);
    if (!cells.has(k)) cells.set(k,[]);
    cells.get(k).push(b);
  }
  return b;
});

function inside(x,z,b) {
  if (x<b.minX || x>b.maxX || z<b.minZ || z>b.maxZ) return false;
  let hit=false;
  const p=b.pts;
  for (let i=0,j=p.length-1;i<p.length;j=i++) {
    const a=p[i], c=p[j];
    if ((a[1]>z)!==(c[1]>z) && x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0]) hit=!hit;
  }
  return hit;
}
function blockedAt(x,z,y) {
  const local=cells.get(key(cell(x),cell(z)));
  if (local) for (const b of local) if (b.top>y+.6 && inside(x,z,b)) return true;
  return false;
}
function groundAt(x,z,y=-Infinity) {
  const u=Math.min(300,Math.max(0,(x+1600)/10)), v=Math.min(300,Math.max(0,(z+1570)/10));
  const i=Math.min(299,Math.floor(u)), j=Math.min(299,Math.floor(v));
  const a=heights[j], b=heights[j+1], f=u-i, g=v-j;
  let ground=((a[i]*(1-f)+a[i+1]*f)*(1-g)+(b[i]*(1-f)+b[i+1]*f)*g)/4;
  if (y===-Infinity) return ground;
  const local=cells.get(key(cell(x),cell(z)));
  if (local) for (const wall of local)
    if (wall.top>ground && wall.top<=y+.6 && inside(x,z,wall)) ground=wall.top;
  return ground;
}

export const npcTerrain={eye:1.6,buildingFootprints,groundAt,blockedAt};

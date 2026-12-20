// 試合の移動に必要な標高と壁だけを使う。地図を調べる範囲は1辺32mの区画に絞る。
import { grid, rows, walls, ridges } from "./npc-data.js";
import { sampleTerrain } from "../../src/world/terrain-sample.js";
import { roofHeight } from "../../src/world/farm-roof.js";

// 中継の起動時に一度だけ標高の差分を戻す。標高は10cm単位で格納する。
const heights = new Int16Array((grid.nx+1)*(grid.nz+1));
for (let j=0; j<=grid.nz; j++) {
  const [first,encoded]=rows[j], delta=atob(encoded);
  const start=j*(grid.nx+1);
  heights[start]=first;
  for (let i=0; i<grid.nx; i++) heights[start+i+1]=heights[start+i]+delta.charCodeAt(i)-128;
}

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

for (const [i,dx,dz,mid,rise,slope,x,z,end,run,ramp] of ridges) {
  const roof = {dx,dz,mid,rise,slope,peak:[x,z]};
  if (run!=null) roof.ends={mid:end,run,slope:ramp};
  else if (end!=null) roof.arc=end;
  buildingFootprints[i].gable=roof;
}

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
  if (local) for (const b of local) if (inside(x,z,b) && roofHeight(b,x,z)>y+.6) return true;
  return false;
}
function groundAt(x,z,y=-Infinity) {
  let ground=sampleTerrain(grid,x,z,heights)/10;
  if (y===-Infinity) return ground;
  const local=cells.get(key(cell(x),cell(z)));
  if (local) for (const wall of local) {
    if (!inside(x,z,wall)) continue;
    const roof = roofHeight(wall,x,z);
    if (roof>ground && roof<=y+.6) ground=roof;
  }
  return ground;
}

export const npcTerrain={eye:1.6,buildingFootprints,groundAt,blockedAt};

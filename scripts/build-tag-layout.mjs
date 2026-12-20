// 地形や校舎を変えたときに node scripts/build-tag-layout.mjs で再計算する。
// 毎試合の中継で地図全体を読まずに、地面と屋上の札を区別するための座標表。
import { readFileSync, writeFileSync } from "node:fs";
import { createTerrain } from "../src/world/terrain.js";
import { ROAD_W } from "../src/world/road-surface.js";
import { buildingParts } from "../src/world/building-space.js";
import { campusHalls, campusStructure } from "../src/world/campus-halls.js";
import { roofHeight } from "../src/world/farm-roof.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const {bbox} = read("observations"), {roads,buildings,water} = read("osm");
const lon0=(bbox.west+bbox.east)/2, lat0=(bbox.south+bbox.north)/2;
const toXZ=(lon,lat)=>[(lon-lon0)*111320*Math.cos(lat0*Math.PI/180), (lat0-lat)*111320];
function inside(x,z,pts) {
  let hit=false;
  for (let i=0,j=pts.length-1; i<pts.length; j=i++) {
    const [a,b]=pts[i], [c,d]=pts[j];
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
const terrain = createTerrain({dem:read("dem"),toXZ,inside,roads,widths:ROAD_W,water});
const {heightAt} = terrain;
const cx=-435, cz=108;
const forBots=process.argv.includes("--npc");
const boundary=read("boundary");
const polys=(boundary.type==="Polygon"?[boundary.coordinates]:boundary.coordinates).map(([ring])=>ring.map(p=>toXZ(...p)));
const inCampus=(x,z)=>polys.some(p=>inside(x,z,p));
const {hasParts}=buildingParts({buildings},toXZ);
const library=readFileSync(new URL("../assets/models/halls.glb",import.meta.url));
const models=JSON.parse(library.toString("utf8",20,20+library.readUInt32LE(12))).nodes;
const halls=campusHalls(buildings,toXZ,heightAt,Object.fromEntries(models.map(n=>[n.name,true])));
const solid=[];
for (const b of buildings) {
  const pts=b.pts.map(p=>toXZ(...p));
  if (!pts.some(([x,z])=>forBots ? Math.hypot(x+100,z+70)<1550 : Math.hypot(x-cx,z-cz)<240)) continue;
  if (pts.length<4 || (!b.part && hasParts(pts))) continue;
  const {fp}=campusStructure(b,pts,halls,inCampus,heightAt);
  if (fp.solid) solid.push(fp);
}
solid.push(...halls.caps);
// node scripts/build-tag-layout.mjs --npc で中継用の地面と校舎だけを更新する。
if (forBots) {
  // 学内全域の会場を含む格子だけ切り出す。本体と同じ三角形で補間できるよう
  // 起点と間隔は変えない。各行は最初の標高と、東隣との高低差（1バイト）を保存する。
  const {dx,dz,x0,z0,heights}=terrain;
  const west=Math.floor((-1600-x0)/dx), east=Math.ceil((1400-x0)/dx);
  const north=Math.floor((-1570-z0)/dz), south=Math.ceil((1430-z0)/dz);
  if (west<0 || north<0 || east>terrain.nx || south>terrain.nz)
    throw Error("会場が標高の範囲外です");
  const grid={x0:x0+west*dx,z0:z0+north*dz,dx,dz,nx:east-west,nz:south-north};
  const rows=[];
  for (let j=north;j<=south;j++) {
    const start=j*(terrain.nx+1)+west;
    const first=Math.round(heights[start]*10), row=Buffer.alloc(grid.nx);
    let prev=first;
    for (let i=1; i<=grid.nx; i++) {
      const h=Math.round(heights[start+i]*10);
      if (!Number.isSafeInteger(h) || Math.abs(h)>32767) throw Error("標高の範囲を確認してください");
      row.writeUInt8(128+h-prev,i-1);
      prev=h;
    }
    rows.push([first,row.toString("base64")]);
  }
  const structures=solid.map(b=>[Math.round(b.top*10),...b.pts.flat().map(a=>Math.round(a*10))]);
  // 棟の向きと傾きだけを保存。描画用の頂点や色は中継に持ち込まない。
  const ridges = [];
  for (const [i,b] of solid.entries()) if (b.gable) {
    const {dx,dz,mid,rise,slope,ends,peak}=b.gable;
    const values=[i,dx,dz,mid,rise,slope,...peak];
    if (ends) values.push(ends.mid,ends.run,ends.slope);
    else if (b.gable.arc) values.push(b.gable.arc);
    ridges.push(values.map(v=>+v.toFixed(6)));
  }
  const table=a=>"[\n"+a.map(r=>JSON.stringify(r)).join(",\n")+"\n]";
  writeFileSync(new URL("../server/src/npc-data.js",import.meta.url),
    "// scripts/build-tag-layout.mjs --npc で生成。標高の差分と建物の輪郭は10cm単位。\n"+
    "export const grid="+JSON.stringify(grid)+";\nexport const rows="+table(rows)+";\n"+
    "export const walls="+table(structures)+";\n"+
    "export const ridges="+table(ridges)+";\n");
  process.exit(0);
}
const topAt=(x,z)=>Math.max(heightAt(x,z), ...solid.filter(b=>inside(x,z,b.pts)).map(b=>roofHeight(b,x,z)));
const open=(x,z)=>[[0,0],[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dz])=>topAt(x+dx,z+dz)<=heightAt(x,z)+.6);

const spawns=[], places=[];
function add(x,z) {
  const y=topAt(x,z);
  places.push([x,y,z,Number(open(x,z) && y-heightAt(x,z)<.6)]);
}
for (let i=0;i<6;i++) {
  for (let k=0;k<160;k++) {
    const a=i*Math.PI/3+.28+Math.sin(k*2.4)*.36, r=48+(k%80)*.95;
    const x=cx+Math.sin(a)*r, z=cz+Math.cos(a)*r;
    let clear=true;
    for (let d=-6;d<=(k<80?26:10);d+=2) {
      if (!open(x-Math.sin(a)*d,z-Math.cos(a)*d)) {clear=false;break;}
    }
    if (!clear || !open(x-Math.sin(a)*9,z-Math.cos(a)*9)) continue;
    spawns.push([x,z,a]);
    add(x-Math.sin(a)*9,z-Math.cos(a)*9);
    break;
  }
}
if (spawns.length!==6) throw Error("スタート地点不足");
let seed=20261212;
function jitter() {
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296*8-4;
}
for (let dz=-128;dz<=128;dz+=16) for(let dx=-128;dx<=128;dx+=16) {
  const x=cx+dx+jitter(), z=cz+dz+jitter();
  if (Math.hypot(x-cx,z-cz)>140 || places.some(([px,,pz])=>Math.hypot(x-px,z-pz)<9)) continue;
  if (open(x,z) || topAt(x,z)>heightAt(x,z)+2) add(x,z);
}
const array=(name,rows)=>"export const "+name+" = [\n"+rows.map(r=>"  ["+r.map(n=>+n.toFixed(name==="SPAWNS"?7:3)).join(", ")+"],").join("\n")+"\n];\n";
writeFileSync(new URL("../src/games/tag/tag-layout.js",import.meta.url),
  "// scripts/build-tag-layout.mjs で生成。スタート地点 [東, 南, 向き]、札 [東, 高さ, 南, 平地か]。\n"+
  array("SPAWNS",spawns)+array("PLACES",places));
console.log(spawns,places.length,"枚");

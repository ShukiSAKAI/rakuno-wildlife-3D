// 地形や校舎を変えたときに node scripts/build-tag-layout.mjs で再計算する。
// 毎試合の中継で地図全体を読まずに、地面と屋上の札を区別するための座標表。
import { readFileSync, writeFileSync } from "node:fs";
import { createTerrain } from "../src/world/terrain.js";
import { ROAD_W } from "../src/world/road-surface.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const {bbox} = read("observations"), {roads,buildings} = read("osm");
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
const {heightAt} = createTerrain({dem:read("dem"),toXZ,inside,roads,widths:ROAD_W});
const cx=-435, cz=108;
const forBots=process.argv.includes("--npc");
const near=buildings.map(b=>({...b,pts:b.pts.map(([x,y])=>toXZ(x,y))}))
  .filter(b=>b.pts.some(([x,z])=>forBots ? Math.hypot(x+100,z+70)<1550 : Math.hypot(x-cx,z-cz)<240));
const parts=near.filter(b=>b.part);
const area=pts=>Math.abs(pts.reduce((a,[x,z],i)=>{const [u,v]=pts[(i+1)%pts.length];return a+x*v-z*u;},0)/2);
const center=pts=>[0,1].map(k=>pts.reduce((sum,p)=>sum+p[k],0)/pts.length);
const solid=near.filter(b=>b.kind!=="roof" && !(b.minHeight>=2.2) && (b.part ||
  parts.filter(p=>inside(...center(p.pts),b.pts)).reduce((a,p)=>a+area(p.pts),0)<area(b.pts)*.9))
  .map(b=>({pts:b.pts,top:Math.min(...b.pts.map(([x,z])=>heightAt(x,z)))+
    (b.name==="中央館" ? (b.part ? b.height || 9 : 39)-3.2 : b.height || 9)}));
// node scripts/build-tag-layout.mjs --npc で中継用の地面と校舎だけを更新する。
if (forBots) {
  // 標高を10m間隔で、壁の輪郭を10cm単位で保存する。観察情報は含めない。
  const rows=[];
  for (let z=-1570;z<=1430;z+=10) {
    const row=[];
    for (let x=-1600;x<=1400;x+=10) row.push(Math.round(heightAt(x,z)*4));
    rows.push(row);
  }
  const structures=solid.map(b=>[Math.round(b.top*10),...b.pts.flat().map(a=>Math.round(a*10))]);
  const table=a=>"[\n"+a.map(r=>JSON.stringify(r)).join(",\n")+"\n]";
  writeFileSync(new URL("../server/src/npc-data.js",import.meta.url),
    "// scripts/build-tag-layout.mjs --npc で生成。標高は四分の一メートル、建物はデシメートル単位。\n"+
    "export const heights="+table(rows)+";\nexport const walls="+table(structures)+";\n");
  process.exit(0);
}
const topAt=(x,z)=>Math.max(heightAt(x,z), ...solid.filter(b=>inside(x,z,b.pts)).map(b=>b.top));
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

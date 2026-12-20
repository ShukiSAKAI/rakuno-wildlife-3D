// 地形・校舎や観察地点の更新時、中央館と争奪戦の座標表を作った後に再計算する。
// node scripts/build-tag-areas.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createTerrain } from "../src/world/terrain.js";
import { ROAD_W } from "../src/world/road-surface.js";
import { SPAWNS } from "../src/games/tag/tag-layout.js";
import { npcTerrain } from "../server/src/npc-terrain.js";
import { roofHeight } from "../src/world/farm-roof.js";
import { RECORDS } from "../src/games/hunt/hunt-layout.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const {bbox} = read("observations"), {roads,buildings,water,waterways} = read("osm");
const lon=(bbox.west+bbox.east)/2, lat=(bbox.south+bbox.north)/2;
const toXZ=(lng,y)=>[(lng-lon)*111320*Math.cos(lat*Math.PI/180),(lat-y)*111320];
const project=pts=>pts.map(p=>toXZ(...p));
const boundary=read("boundary");
const campus=(boundary.type==="Polygon"?[boundary.coordinates]:boundary.coordinates).map(p=>p.map(project));
function inside(x,z,pts) {
  let hit=false;
  for (let i=0,j=pts.length-1;i<pts.length;j=i++) {
    const [a,b]=pts[i], [c,d]=pts[j];
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
const {heightAt}=createTerrain({dem:read("dem"),toXZ,inside,roads,widths:ROAD_W,water});
const inCampus=(x,z)=>campus.some(([outer,...holes])=>inside(x,z,outer)&&!holes.some(h=>inside(x,z,h)));
// 建物と水面は外周からも離す。水路は線なので両岸に余白を取る。
const obstacles=[...buildings,...water,...waterways].map(f=>{
  const pts=project(f.pts), xs=pts.map(p=>p[0]), zs=pts.map(p=>p[1]);
  return {pts,stream:waterways.includes(f),minX:Math.min(...xs)-2,maxX:Math.max(...xs)+2,
    minZ:Math.min(...zs)-2,maxZ:Math.max(...zs)+2};
}).filter(b=>b.maxX>-1300 && b.minX<1300 && b.minZ<1000 && b.maxZ>-1000);
function clear(x,z) {
  if (!inCampus(x,z)) return false;
  for (const b of obstacles) {
    if (x<b.minX || x>b.maxX || z<b.minZ || z>b.maxZ) continue;
    if (!b.stream && inside(x,z,b.pts)) return false;
    for (let i=1;i<b.pts.length;i++) {
      const [ax,az]=b.pts[i-1], dx=b.pts[i][0]-ax, dz=b.pts[i][1]-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      if ((x-ax-t*dx)**2+(z-az-t*dz)**2<4) return false;
    }
  }
  return true;
}

const round = n=>+n.toFixed(3);
const point=(x,z)=>[round(x),round(heightAt(x,z)),round(z)];
let seed=20261212;
function jitter(step) {
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return (seed/4294967296-.5)*step*.58;
}
// 中心から離れすぎず、最初の札に走り出せる場所を探す。少人数でも一方に偏らない順にする。
function layout(x,z,radius,sx,sz,step,startRadius=142) {
  const spawns=[], places=[];
  const near=(a,b,rows,min)=>rows.some(([px,,pz])=>(a-px)**2+(b-pz)**2<min*min);
  const nearby=RECORDS.filter(([,a,,b,group])=>["Aves","Insecta","Plantae"].includes(group)
    && Math.hypot(a-sx,b-sz)<240);
  for (const i of [0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15]) {
    let best, score=Infinity;
    for (let k=0;53+k<=startRadius;k++) {
      const yaw=i*Math.PI/8+.17+.17*Math.sin(k*2.4), r=53+k;
      const a=sx+Math.sin(yaw)*r, b=sz+Math.cos(yaw)*r;
      if (near(a,b,spawns,17) || near(a,b,places,13)) continue;
      const nearest=Math.min(...nearby.map(([,u,,v])=>Math.hypot(u-a,v-b)));
      const cost=Math.abs(nearest-24)+Math.abs(r-83)*.24;
      if (cost>=score || nearest<8) continue;
      const front=point(a-9*Math.sin(yaw),b-9*Math.cos(yaw));
      if (near(front[0],front[2],spawns,13) || near(front[0],front[2],places,13)) continue;
      let open=true;
      for (let d=-4;d<=18;d+=2) {
        if (!clear(a-d*Math.sin(yaw),b-d*Math.cos(yaw))) {open=false;break;}
      }
      if (open) {
        best={spawn:[...point(a,b),+yaw.toFixed(7)],front};
        score=cost;
      }
    }
    if (!best) throw Error("出発地点を確保できません "+[x,z,i]);
    spawns.push(best.spawn);
    places.push(best.front);
  }
  // 集合場所の周囲に厚く、外側は会場の広さに合わせて間隔を広げる。
  function grid(cx,cz,extent,pitch,inner) {
    const n=Math.ceil(extent/pitch);
    for (let i=-n;i<=n;i++) for(let j=-n;j<=n;j++) {
      const a=cx+pitch*i+jitter(pitch), b=cz+pitch*j+jitter(pitch);
      if (Math.hypot(a-x,b-z)>radius-6 || (Math.hypot(a-sx,b-sz)<165)!==inner ||
          !clear(a,b) || near(a,b,spawns,9) || near(a,b,places,inner?12:pitch*.6)) continue;
      places.push(point(a,b));
    }
  }
  grid(sx,sz,165,19,true);
  grid(x,z,radius,step,false);
  if (places.length>800) throw Error("観察記録の数に対して札が多すぎます "+places.length);
  return {x,z,radius,spawns,places};
}

const layouts={
  // 南西では全員が糸を掛けられるよう、林の近くに集める。
  southwest:layout(-810,550,340,-982,564,29,95),
  north:layout(-120,-403,485,-209,-317,36),
  // 南端まで地面が続き、離れた東の圃場も含むように中心を置く。
  campus:layout(-100,-70,1500,-390,100,60),
};
// 練習では南西なら林を挟んで、北なら畑と並木道から向かい合う。正面の札も同じ順にする。
function firstPair(layout,a,b) {
  for (const rows of [layout.spawns,layout.places]) {
    [rows[0],rows[1],rows[a],rows[b]]=[rows[a],rows[b],rows[0],rows[1]];
  }
}
firstPair(layouts.southwest,3,2);
firstPair(layouts.north,4,5);
// 学内全域の鬼ごっこ用。既存の札から逆算し、争奪戦と旧版の配置は変えない。
// 17人目以降も同じ札へ走り込まず、人数が端数でも空いている方向から出発する。
function extraStarts({spawns,places},cx,cz) {
  const starts=spawns.slice(), extra=[];
  const used=new Set(spawns.map((_,i)=>i));
  const gap=(x,z,points)=>Math.min(...points.map(([a,,b])=>Math.hypot(x-a,z-b)));
  while (starts.length<32) {
    let choice, best=-Infinity;
    for (const [i,[x,,z]] of places.entries()) {
      if (used.has(i) || Math.hypot(x-cx,z-cz)>123) continue;
      const yaw=Math.atan2(x-cx,z-cz), dx=Math.sin(yaw), dz=Math.cos(yaw);
      const a=x+9*dx, b=z+9*dz;
      const spacing=gap(a,b,starts);
      if (spacing<17 || spacing<=best || gap(a,b,places)<8 || gap(x,z,starts)<13) continue;
      let open=true;
      for (let d=-4;d<=18;d+=2) if (!clear(a-d*dx,b-d*dz)) {open=false;break;}
      if (!open) continue;
      best=spacing;
      choice=[i,...point(a,b),+yaw.toFixed(7)];
    }
    if (!choice) throw Error("学内全域の出発地点が足りません");
    extra.push(choice);
    used.add(choice[0]);
    starts.push(choice.slice(1));
  }
  return extra;
}
const table=rows=>"[\n"+rows.map(r=>"    "+JSON.stringify(r)).join(",\n")+"\n  ]";
const heights=SPAWNS.map(([x,z])=>round(heightAt(x,z)));
let source="// scripts/build-tag-areas.mjs で生成。出発地点は [東, 高さ, 南, 向き]、札は [東, 高さ, 南]。\n"+
  "export const CENTRAL_Y = "+JSON.stringify(heights)+";\nexport const LAYOUTS = {\n";
for (const [id,{x,z,radius,spawns,places}] of Object.entries(layouts)) {
  source+="  "+id+": {x:"+x+",z:"+z+",radius:"+radius+",spawns:"+table(spawns)+",places:"+table(places)+"},\n";
  console.log(id,spawns.length+"人",places.length+"枚");
}
writeFileSync(new URL("../src/games/tag/tag-areas-layout.js",import.meta.url),source+"};\n"+
  "// 追加の出発地点 [正面の札番号, 東, 高さ, 南, 向き]。\nexport const CAMPUS_EXTRA = "+table(extraStarts(layouts.campus,-390,100))+";\n");

// 鬼ごっこの追加地点。旧版と争奪戦で使う配置表とは分ける。
const roofs=npcTerrain.buildingFootprints;
function trails(id,{x,z,radius,places}) {
  const extra=[], starts=[], wide=id==="campus";
  const far=(a,b,rows,d)=>rows.every(([u,,v])=>(u-a)**2+(v-b)**2>d*d);
  const add=(a,b,y,onRoof)=>{
    if (Math.hypot(a-x,b-z)>radius-12 || !inCampus(a,b)) return;
    if (!far(a,b,extra,onRoof?(wide?40:30):25) || !far(a,b,places,onRoof?10:25)) return;
    extra.push([round(a),round(y),round(b),Number(!onRoof)]);
  };
  for (const roof of roofs) {
    const {pts}=roof;
    const a=pts.reduce((s,p)=>s+p[0],0)/pts.length, b=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    if (Math.hypot(a-x,b-z)>radius || roofHeight(roof,a,b)<heightAt(a,b)+2) continue;
    for (const [u,v] of [[a,b],...pts.map(([i,j])=>[(a+i)/2,(b+j)/2])]) {
      const y=roofHeight(roof,u,v);
      if ([[0,0],[3,0],[-3,0],[0,3],[0,-3]].every(([i,j])=>inside(u+i,v+j,pts)) &&
          !roofs.some(r=>r!==roof && u>=r.minX && u<=r.maxX && v>=r.minZ && v<=r.maxZ &&
            roofHeight(r,u,v)>y && inside(u,v,r.pts))) add(u,v,y,true);
    }
  }
  const roofCount=extra.length;
  // 空き地の大きな隙間から埋め、畑の端にも札を残す。
  const vacant=[];
  for(let a=x-radius;a<x+radius;a+=19) for(let b=z-radius;b<z+radius;b+=19) {
    if(Math.hypot(a-x,b-z)>radius-12 || !clear(a,b)) continue;
    vacant.push({a,b,d:places.reduce((min,[u,,v])=>Math.min(min,(a-u)**2+(b-v)**2),Infinity)});
  }
  for (const {a,b} of vacant.sort((a,b)=>b.d-a.d)) {
    if (extra.length>= (wide ? 340 : 125)) break;
    add(a,b,heightAt(a,b),false);
  }
  for (const [a,,b,ground=1] of [...places,...extra]) {
    if (!ground || !far(a,b,starts,wide?79:55)) continue;
    for (let j=0;j<12;j++) {
      const yaw=j*Math.PI/6,u=a+9*Math.sin(yaw),v=b+9*Math.cos(yaw);
      if(Math.hypot(u-x,v-z)>radius-4 || ![0,.25,.5,.75,1].every(k=>clear(u+(a-u)*k,v+(b-v)*k))) continue;
      starts.push([...point(u,v),+yaw.toFixed(6)]);
      break;
    }
  }
  console.log(id,extra.length,"枚追加、うち屋上",roofCount,"出発候補",starts.length);
  return "{extra:"+table(extra)+",starts:"+table(starts)+"}";
}
writeFileSync(new URL("../src/games/tag/tag-trails-layout.js",import.meta.url),
  "// scripts/build-tag-areas.mjs で生成。鬼ごっこの追加の札 [東, 高さ, 南, 地上] と出発候補。\nexport const TRAILS = {\n"+
  Object.entries(layouts).map(([id,l])=>"  "+id+": "+trails(id,l)).join(",\n")+"\n};\n");

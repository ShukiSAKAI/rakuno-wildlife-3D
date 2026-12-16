// 班で写真の番号とお題を照合する最小限の索引。更新時は本体と中継を一緒に確認する。
import {readFileSync,writeFileSync} from "node:fs";
import {photoLicense,monthOf} from "../src/exploration/records.js";
import {SPAWNS} from "../src/games/tag/tag-layout.js";
import {TRAILS} from "../src/games/tag/tag-trails-layout.js";
import {PASS_H, buildingHeight, buildingParts, buildingSpace, exteriorMarker} from "../src/world/building-space.js";
const read = file => JSON.parse(readFileSync(new URL("../data/"+file+".json",import.meta.url)));
const {observations,bbox:b}=read("observations");
const excluded=new Set(read("excluded-observations").ids);
const lat=(b.south+b.north)/2, lon=(b.west+b.east)/2;
const mx=111320*Math.cos(lat*Math.PI/180);
const toXZ=(lng,y)=>[(lng-lon)*mx,(lat-y)*111320];
const {west,north,east,south}=read("dem");
const bounds=[...toXZ(west,north).map(Math.floor),...toXZ(east,south).map(Math.ceil)];
const osm=read("osm");
const {hasParts}=buildingParts(osm,toXZ);
const walls=[];
for(const building of osm.buildings) {
  const pts=building.pts.map(p=>toXZ(...p));
  if(pts.length<4 || (!building.part && hasParts(pts)) || buildingHeight(building).minH>=PASS_H) continue;
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
  walls.push({pts,solid:true,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)});
}
const {insideBuilding,buildingsAt}=buildingSpace(osm,toXZ,walls);
const marker=exteriorMarker(insideBuilding,buildingsAt);
const groups=[...new Set(observations.map(o=>o.iconic))].sort();
const rows=observations.filter(o=>photoLicense(o) && !excluded.has(o.id) &&
  Number.isFinite(o.lng) && Number.isFinite(o.lat))
  .sort((a,b)=>a.id-b.id).map(o=>{
    const [x,z]=marker(...toXZ(o.lng,o.lat));
    return [o.id,o.taxonId??null,groups.indexOf(o.iconic),monthOf(o),Number(o.date?.slice(8,10))||0,
      Number(o.grade==="research"),Math.floor(x),Math.floor(z),Number(o.photo.split("/").at(-2))];
  });
// 全60人を二人ずつ分けても出発地点が重ならないようにする。
// 徒歩で始められる既存の候補から、写真のある場所を、ほかの班から遠い順に選ぶ。
const sites=Object.values(TRAILS).flatMap(t=>t.starts.map(([x,,z])=>[Math.round(x),Math.round(z)]));
const reachable=([x,z])=>rows.filter(o=>Math.hypot(o[6]-x,o[7]-z)<90).length>=5;
const choices=sites.filter(reachable);
const starts=[SPAWNS[0].slice(0,2).map(Math.round)].filter(reachable);
const spacing=([x,z])=>Math.min(...starts.map(([a,b])=>Math.hypot(a-x,b-z)));
while (starts.length<30) {
  const next=choices.reduce((a,p)=>spacing(p)>spacing(a)?p:a);
  if (spacing(next)<90) throw Error("班の出発地点が不足しています。散歩道と公開写真を確認してください。");
  starts.push(next);
}
const source = "// scripts/build-walk-records.mjs で生成。観察番号、分類、大分類、月、日、研究用、ゲーム内の東と南、写真番号。\n"+
  "export const mapBounds = "+JSON.stringify(bounds)+";\n"+
  "export const starts = "+JSON.stringify(starts)+";\n"+
  "const groups = "+JSON.stringify(groups)+";\nexport const records = [\n"+rows.map(r=>"  "+JSON.stringify(r)).join(",\n")+
  "\n].map(([id,taxonId,g,month,day,r,x,z,media])=>({id,taxonId,iconic:groups[g],month,day,grade:r?'research':'',x,z,media}));\n";
const out=new URL("../server/src/walk-records.js",import.meta.url);
if (process.argv.includes("--check")) {
  if (readFileSync(out,"utf8").replaceAll("\r\n","\n")!==source) throw new Error("写真の索引が古くなっています。node scripts/build-walk-records.mjs で更新してください。");
} else writeFileSync(out,source);
console.log("班で使える写真 "+rows.length+" 枚");

// --check は既存の札が今も使えるかを調べる。配信中の中継と同じ版を維持するため、
// 新しい観察番号を加えるときはブラウザと中継の両方で同時に札を更新する。
// 分類を更新するときだけ、分類番号ごとの [番号, 階級, 表示名, 学名] の配列を収めた
// ファイルを第1引数で渡す。通常は前回の確認済みの和名を使い、新しい分類は空欄にする。
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createTerrain } from "../src/world/terrain.js";
import { ROAD_W } from "../src/world/road-surface.js";
import { SPAWNS } from "../src/games/tag/tag-layout.js";
import { campusPoints, photoLicense } from "../src/exploration/records.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const {bbox,observations} = read("observations");
const {roads,buildings,water,waterways} = read("osm");
const excluded = new Set(read("excluded-observations").ids);
const boundary = read("boundary");
const lon = (bbox.west+bbox.east)/2, lat = (bbox.south+bbox.north)/2;
const toXZ = (lng,y) => [(lng-lon)*111320*Math.cos(lat*Math.PI/180),(lat-y)*111320];
const project = pts => pts.map(p=>toXZ(...p));
const campus = (boundary.type==="Polygon" ? [boundary.coordinates] : boundary.coordinates)
  .map(poly=>poly.map(project));
const blocked = [...buildings,...water].map(f=>project(f.pts));
const streams = waterways.map(f=>project(f.pts));
function inside(x,z,pts) {
  let hit=false;
  for (let i=0,j=pts.length-1;i<pts.length;j=i++) {
    const [a,b]=pts[i], [c,d]=pts[j];
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
function onStream(x,z,pts) {
  for (let i=1;i<pts.length;i++) {
    const [a,b]=pts[i-1], dx=pts[i][0]-a, dz=pts[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)));
    if ((x-a-t*dx)**2+(z-b-t*dz)**2<=1.5**2) return true;
  }
  return false;
}
const {heightAt}=createTerrain({dem:read("dem"),toXZ,inside,roads,widths:ROAD_W,water});
const round = value => +value.toFixed(3);
const places=[];
for (const o of campusPoints(observations)) {
  if (!o.taxonId || !photoLicense(o) || excluded.has(o.id)) continue;
  const [x,z] = toXZ(o.lng,o.lat).map(round);
  const contains = pts => inside(x,z,pts);
  if (!campus.some(([outer,...holes])=>contains(outer) && !holes.some(contains)) ||
    blocked.some(contains) || streams.some(pts=>onStream(x,z,pts))) continue;
  places.push([o.id,x,round(heightAt(x,z)),z,o.iconic,o.taxonId]);
  excluded.add(o.id);
}
places.sort((a,b)=>a[0]-b[0]);
// 間引く前の有効な記録が半径50mに自分以外で3件以下なら加点する。
for (const p of places) {
  const neighbors=places.filter(q=>q!==p && (q[1]-p[1])**2+(q[3]-p[3])**2<=50**2);
  p.push(Number(neighbors.length<=3));
}

const target = new URL("../src/games/hunt/hunt-layout.js",import.meta.url);
function readRanks(filename) {
  const ranks = JSON.parse(readFileSync(filename));
  const result = {};
  for (const [id,rows] of Object.entries(ranks)) {
    result[id]=[];
    for (const [rank,suffix] of [["order","目"],["family","科"],["genus","属"]]) {
      const name=rows.find(r=>r[1]===rank)?.[2];
      if (name?.endsWith(suffix)) result[id].push(name);
    }
  }
  return result;
}
const verify=process.argv.includes("--check");
const ranks=process.argv.slice(2).find(arg=>arg!=="--check");
const lineage = ranks ? readRanks(ranks) : (await import(target)).LINEAGE;
const ids = [...new Set(places.map(p=>p[5]))].sort((a,b)=>a-b);
const names = ids.filter(id=>lineage[id]?.length).map(id=>"  "+id+":"+JSON.stringify(lineage[id]));
const heights = SPAWNS.map(([x,z])=>round(heightAt(x,z)));
// 同じ枚数でも、並び順や分類の違いでお題・得点がずれる。使っている版の全行を照合する。
const edition = source => createHash("sha256").update(source).digest("hex").slice(0,16);
const content=
  "// scripts/build-hunt-layout.mjs で生成。スタート地点の標高、分類番号ごとの目・科・属。\n"+
  "export const HEIGHTS = "+JSON.stringify(heights)+";\n"+
  "export const LINEAGE = {\n"+names.join(",\n")+"\n};\n"+
  "// 観察番号、東、高さ、南、大分類、分類番号、周辺の記録が少ない地点か。\n"+
  "export const RECORDS = [\n"+places.map(p=>"  "+JSON.stringify(p)).join(",\n")+"\n];\n";
if(verify) {
  const {RECORDS,HEIGHTS,HUNT_EDITION}=await import(target);
  const source=readFileSync(target,"utf8").replace(/\r\n/g,"\n").replace(/export const HUNT_EDITION = "[a-f0-9]{16}";\n$/,"");
  if (HUNT_EDITION!==edition(source)) throw Error("争奪戦の札と版番号が一致しません。札を作成し直してください。");
  const usable=new Map(places.map(row=>[row[0],row]));
  const changed=RECORDS.filter(row=>row.slice(0,6).some((v,i)=>usable.get(row[0])?.[i]!==v));
  if(changed.length||String(HEIGHTS)!==String(heights)) {
    throw Error(`争奪戦の札が${changed.length}件失効したか、出発地点が変わりました。札を作成し直してください。`);
  }
  console.log(`使用中の${RECORDS.length}件を確認。追加候補は${places.length-RECORDS.length}件です。場所は変更していません。`);
}else writeFileSync(target,content+"export const HUNT_EDITION = "+JSON.stringify(edition(content))+";\n");
console.log(places.length+"件、うち周辺の記録が少ない地点は"+places.filter(p=>p[6]).length+"件");

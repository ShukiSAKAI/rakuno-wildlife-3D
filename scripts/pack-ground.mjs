// 地図を更新したときは node scripts/pack-ground.mjs でも作り直せる。
import {readFile,writeFile} from "node:fs/promises";
import {gzipSync,gunzipSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {deepStrictEqual} from "node:assert";
import {readGrid} from "../src/world/campus-map.js";

function collect(rows){
  const labels=[],index=new Map();
  let x=0,y=0;
  const paths=rows.map(({pts,...info})=>{
    const name=JSON.stringify(info);
    if(!index.has(name))index.set(name,labels.push(info)-1);
    const code=index.get(name),last=pts.at(-1);
    const closed=pts.length>1&&pts[0][0]===last[0]&&pts[0][1]===last[1];
    const path=[closed?~code:code];
    for(let k=0;k<pts.length-Number(closed);k++){
      const lon=Math.round(pts[k][0]*1e7),lat=Math.round(pts[k][1]*1e7);
      path.push(lon-x,lat-y);
      x=lon;y=lat;
    }
    return path;
  });
  return [labels,paths];
}
export function packGround(osm,dem){
  const features=Object.fromEntries(Object.entries(osm).map(([k,rows])=>[k,collect(rows)]));
  const {w}=dem;
  const data=dem.data.map(v=>Math.round(v*10));
  for(let i=data.length-1;i>=0;i--){
    const x=i%w;
    data[i]-=(x?data[i-1]:0)+(i>=w?data[i-w]:0)-(x&&i>=w?data[i-w-1]:0);
  }
  const packed=gzipSync(JSON.stringify({format:1,features,terrain:{...dem,data}}),{level:9});
  // 取得先の精度が変わった場合にも、丸めたまま配信しない。
  deepStrictEqual(readGrid(JSON.parse(gunzipSync(packed))),{osm,dem});
  return packed;
}
export async function prepareMap(out){
  const read=async name=>JSON.parse(await readFile(new URL(name+".json",out),"utf8"));
  const packed=packGround(await read("osm"),await read("dem"));
  await writeFile(new URL("campus-grid.bin",out),packed);
  console.log("地図と標高",packed.length,"バイト");
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await prepareMap(new URL("../data/",import.meta.url));

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";
import {loadGroundMap, readGrid} from "../src/world/campus-map.js";
import {packGround} from "./pack-ground.mjs";

const file=s=>readFileSync(new URL("../data/"+s,import.meta.url));
const packed=file("campus-grid.bin");
const osm=JSON.parse(file("osm.json")),dem=JSON.parse(file("dem.json"));
test("地形の軽量版は公開する地図の全座標と標高、建物・道路の属性が一致する",async()=>{
  const out=readGrid(JSON.parse(gunzipSync(packed)));
  assert.deepEqual(out,{osm,dem},"地図を直したときは node scripts/pack-ground.mjs も実行してください");
  assert.ok(packed.length<.7*(gzipSync(file("osm.json")).length+gzipSync(file("dem.json")).length));
});
test("輪を閉じる点は独立。1点、負の標高、異なる高さ、名前に記号を含むものを維持する",()=>{
  const features={buildings:[{pts:[[1,1],[2,2],[2,3],[1,1]],name:"橋・広場"}],
    roads:[{pts:[[2,1],[3,-1]]},{pts:[[3,2]]}],fields:[],woods:[],waterways:[],water:[]};
  const terrain={w:3,h:2,west:-1,north:5,east:2,south:3,data:[-.4,.8,.8,5,1.2,-1]};
  const out=readGrid(JSON.parse(gunzipSync(packGround(features,terrain))));
  assert.deepEqual(out,{osm:features,dem:terrain});
  const pts=out.osm.buildings[0].pts;
  assert.notEqual(pts[0],pts.at(-1));
  assert.throws(()=>packGround(features,{...terrain,data:[.753,.8,.8,5,1.2,-1]}));
});
test("途中で切れた地形、更新中の404、古い形式では元のデータを読む",async t=>{
  const source=()=>({raw:true});
  const responses=[()=>new Response(packed),()=>new Response(packed.slice(0,-2)),()=>new Response(null,{status:404}),
    ()=>new Response(gzipSync('{"format":0}')),()=>Promise.reject(new Error("offline"))];
  t.mock.method(globalThis,"fetch",()=>responses.shift()());
  const out=await loadGroundMap("map",source);
  assert.deepEqual(out,{osm,dem});
  for(let i=0;i<4;i++)assert.deepEqual(await loadGroundMap("map",source),{raw:true});
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campusTrees, coniferLookup, canopyDensity, canopyHeight, trunkSpacing } from "../src/world/campus-trees.js";
import { alongWalk, planeWalk, birchWalk, birchRows, lilacRow, roadClearance, roadsideSpot } from "../src/world/approach.js";
import { ROAD_W } from "../src/world/road-surface.js";

test("人物は車道から近い路肩に寄り、歩道に立つ人や隣の待ち合わせ先には影響しない", () => {
  const roads = [{kind:"service",width:6.5,pts:[[-20,0],[20,0]]},{kind:"footway",pts:[[0,-20],[0,20]]}];
  const close = roadClearance(roads,{service:4.5},(x,z)=>[x,z]);
  const free=(x,z)=>!close(x,z,.65,.95,true);
  const path=[0,-5], road=[0,1];
  assert.ok(close(...path) && free(...path) && !free(...road));
  assert.equal(roadsideSpot(path,free,[]),path);
  const shift=roadsideSpot(road,free,[road,[0,-4]]);
  assert.ok(free(...shift) && shift[1]>3.9 && shift[1]<4.3);
  const other=roadsideSpot(road,free,[[0,4]]);
  assert.ok(free(...other) && other[1]<-3.9);
  assert.equal(roadsideSpot(road,()=>false,[]),road);
});

const options = {
  toXZ: (x, z) => [x, z],
  inCampus: (x) => x >= 0,
  blocked: (x) => x === 40,
  avenue: [[0, 0], [20, 0]],
  fields: [{ kind: "field", pts: [[50, 0], [60, 0], [60, 10], [50, 10]] }],
  pointInPoly: (x, z, poly) => x >= poly[0][0] && x <= poly[2][0] && z >= 0 && z <= 10,
  noise: () => 0.5,
  trail: [],
};

test("学外、並木の両端と道沿い、建物や農地を避ける", () => {
  const cells = [-20, 0, 10, 25, 40, 55, 70].map(x => [x * 1e6, 5e6]);
  const trees = campusTrees({ ...options, canopy: { cells } });
  assert.deepEqual(trees.map(p => [p.x, p.z]), [[70, 5]]);
});

test("散策路の木に重ねて植えない", () => {
  const trail = [{ x: 80, z: 0 }];
  const cells = [[78e6, 0], [89e6, 0]];
  assert.deepEqual(campusTrees({ ...options, trail, canopy: { cells } }), []);
});

test("樹林の濃淡は元の10m格子と同じ位置で読める。壊れたときは以前の配置に戻す", () => {
  const conifer = {width:5,height:2,axes:[[0,0],[10,1],[-1,10]]};
  const canopy = {cells:[[4e6,5e6],[43e6,19e6]],conifer,density:btoa("\x89\xff")};
  const read = canopyDensity(canopy,options.toXZ);
  assert.equal(read(4,5),137/255);
  assert.equal(read(43,19),1);
  assert.equal(read(-1,-2),0);
  assert.equal(read(35,6),0);
  for (const bad of [null,{}, {...canopy,density:"?"},{...canopy,density:btoa("X")},
    {...canopy,conifer:{...conifer,width:1e9}},{...canopy,cells:[[4e6,5e6],[4e6,6e6]]}]) {
    assert.equal(canopyDensity(bad,options.toXZ),null);
  }
});

test("傾いた格子の四隅で高さと隙間を判別し、重複や壊れた高さは採用しない", () => {
  const grid = { width:3,height:2,axes:[[0,0],[10,2],[-2,10]] };
  const pack = (...values) => ({ quadrants:btoa(String.fromCharCode(...values)) });
  const data = { conifer:grid, cells:[[4e6,6e6],[12e6,18e6]], chm:pack(0,5,8,10,16,7,0,9) };
  const lookup = canopyHeight(data,options.toXZ);
  assert.deepEqual([[2,3],[7,4],[1,8],[6,9],[10,15],[15,16],[9,20],[14,21]].map(p=>lookup(...p)),
    [0,5,8,10,16,7,0,9]);
  for (const p of [[20,12],[-3,2],[4,22]]) assert.equal(lookup(...p),0);
  for (const bad of [null,{}, {...data,chm:{}},{...data,chm:pack(3,7,0,5)},
    {...data,chm:pack(0,0,0,0,0,5,2,255)}, {...data,cells:[data.cells[0],[3e6,5e6]]},
    {...data,cells:[[50e6,0],data.cells[1]]}]) {
    assert.equal(canopyHeight(bad,options.toXZ),null);
  }
});

test("学内の8時点を照合した結果を、各画素の中心と四隅から余さず読み戻せる", () => {
  const data = JSON.parse(readFileSync(new URL("../data/canopy.json",import.meta.url)));
  assert.ok(new Set(data.scenes).size >= 8);
  const density = canopyDensity(data,options.toXZ);
  const bytes = Buffer.from(data.density, "base64");
  assert.equal(bytes.length,data.cells.length);
  data.cells.forEach(([i,j],k) => assert.equal(density(i/1e6,j/1e6),Math.max(1,bytes[k])/255));
  const crown = canopyHeight(data,options.toXZ);
  const values = Buffer.from(data.chm.quadrants,"base64");
  assert.equal(values.length,data.cells.length*4);
  for (const [n,[i,j]] of data.cells.entries()) {
    const heights = [[-1,1],[1,1],[-1,-1],[1,-1]].map(([u,v])=>crown(i/1e6+u*.00003,j/1e6+v*.000022));
    assert.ok(Math.max(...heights)>=3);
    assert.deepEqual(heights,[...values.subarray(n*4,n*4+4)]);
  }
  assert.ok(density(141.51251,43.07249) > .7);
  assert.equal(density(141.50262,43.0685),0);
});

test("畑をまたぐ格子は畑の外だけに、広い牧草地に含まれる芝地は高さを確かめて植える", () => {
  const settings = {...options, canopy:{cells:[[55e6,5e6]]}, crown:()=>8};
  const field = options.fields[0];
  assert.deepEqual(campusTrees(settings),[]);
  const edge = campusTrees({...settings,canopy:{cells:[[59e6,5e6]]}});
  assert.equal(edge.length,1);
  assert.ok(edge[0].x>60);
  const grass = {...settings,fields:[{...field,osm:"grass",kind:"pasture"}]};
  assert.equal(campusTrees({...grass,crown:()=>6}).length,1);
  assert.deepEqual(campusTrees({...grass,crown:()=>3}),[]);
  assert.deepEqual(campusTrees({...settings,fields:[{...field,osm:"farmland",kind:"lawn"}]}),[]);
});

test("正門と白樺並木では別の木を重ねず、畑・交差点・車道を空ける", () => {
  const toXZ = (x,y) => [(x-141.51)*81340,(43.074-y)*111320];
  const {roads} = JSON.parse(readFileSync(new URL("../data/osm.json",import.meta.url)));
  const near = roadClearance(roads,ROAD_W,toXZ);
  const cells = [planeWalk,birchWalk].flatMap(way => way.map(p=>p.map(v=>Math.round(v*1e6))));
  assert.deepEqual(campusTrees({...options,toXZ,canopy:{cells},fields:[],inCampus:()=>true,avenue:birchWalk}),[]);
  const birches = alongWalk(birchWalk,toXZ);
  const free = (x,z)=>!near(x,z,.9,3.5);
  const {spots,saplings}=birchRows(birches,free,()=>.5,true);
  assert.equal(spots.length,60);
  assert.equal(saplings.length,17);
  assert.equal(birchRows(birches,free,()=>.5,false).spots.length,77);
  const lilacs=lilacRow(toXZ,free);
  assert.equal(lilacs.length,10);
  for (const [x,z] of [...spots,...saplings,...lilacs]) assert.ok(free(x,z));
  const scales=spots.map(p=>p[2]);
  assert.ok(Math.min(...scales)<.75 && Math.max(...scales)>.93);
  const second = alongWalk(planeWalk,toXZ);
  assert.ok(second.length>255 && second.length<262);
  const opening = second.at(116,-5.75);
  assert.ok(near(opening.x,opening.z,1.8));
});

test("隣の区画や負の座標でも幹が密着せず、衛星データから毎回同じ林になる", () => {
  const spacing = trunkSpacing(4.6);
  spacing.remember(-.2,-.01);
  assert.ok(spacing.near(2,3));
  assert.ok(!spacing.near(4,3));
  const cells = Array.from({length:15},(_,i)=>[(i*10+75)*1e6,30e6]);
  const input = {...options,canopy:{cells},noise:(x,y,k)=>(k*31%193)/193};
  const thick = campusTrees({...input,density:()=>1});
  const thin = campusTrees({...input,density:()=>.1});
  assert.ok(thick.length >= cells.length && thin.length < thick.length);
  assert.deepEqual(thick,campusTrees({...input,density:()=>1}));
  for (let i=0; i<thick.length; i++) for (const t of thick.slice(0,i)) {
    assert.ok(Math.hypot(t.x-thick[i].x,t.z-thick[i].z) >= 4.6);
  }
});

test("画像のデータが欠けたり壊れたりしたら従来の配置を残す", () => {
  for (const canopy of [null, {}, { cells: [] }, { cells: [[70e6, 0], [1, 2, 101]] }]) {
    assert.deepEqual(campusTrees({ ...options, canopy }), []);
    assert.equal(coniferLookup(canopy, options.toXZ), null);
  }
});

test("斜めの格子を読み、本数にかかわらず幹の位置で針葉樹を決める", () => {
  const conifer = { width: 5, height: 2, axes: [[0, 0], [10, 1], [-1, 10]], bits: btoa("\xf8\x40") };
  const lookup = coniferLookup({ conifer }, options.toXZ);
  for (let i = 0; i < 5; i++) {
    assert.equal(lookup(10 * i + 4, i + 5), true);
    assert.equal(lookup(10 * i + 3, i + 15), i === 4);
  }
  assert.equal(lookup(-10, 0), false);
  assert.equal(coniferLookup({ conifer: { ...conifer, bits: "" } }, options.toXZ), null);
});

test("配信用のデータに積雪期の2時点を含み、散策路と池の周辺で異なる樹林を読み取れる", () => {
  const data = JSON.parse(readFileSync(new URL("../data/canopy.json", import.meta.url)));
  const { cells } = data;
  assert.equal(data.scenes.filter(s => /_20260[12]/.test(s)).length, 2);
  const lookup = coniferLookup(data, options.toXZ);
  assert.equal(lookup(141.51123, 43.07261), true);
  assert.equal(lookup(141.51113, 43.07237), false);
  assert.equal(lookup(141.51176, 43.07458), true);
  assert.ok(cells.length > 0);
  assert.equal(new Set(cells.map(([i, j]) => i + "," + j)).size, cells.length);
  for (const [i, j] of cells) {
    assert.ok(i > 141e6 && i < 142e6 && j > 43e6 && j < 44e6);
  }
});

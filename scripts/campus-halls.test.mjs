import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campusHalls, floorLevel, galleryFrames, hallModelNames } from "../src/world/campus-halls.js";
import { buildingParts, pointInPoly } from "../src/world/building-space.js";
import { roofHeight, roofEntry } from "../src/world/farm-roof.js";

const read = path => readFileSync(new URL("../"+path,import.meta.url));
const {buildings} = JSON.parse(read("data/osm.json"));
const {bbox} = JSON.parse(read("data/observations.json"));
const lat = (bbox.south+bbox.north)*.5, lon = (bbox.east+bbox.west)*.5;
const toXZ = (x,y) => [(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-y)*111320];
const bin = read("assets/models/halls.glb");
const doc = JSON.parse(bin.toString("utf8",20,20+bin.readUInt32LE(12)));
const library = Object.fromEntries(doc.nodes.map(n=>[n.name,doc.meshes[n.mesh].primitives[0]]));
const options = campusHalls(buildings,toXZ,()=>18,library);
const { custom,sites,caps,areas } = options;

test("十棟がそれぞれの位置に納まり、外壁の二重描画がない", () => {
  assert.deepEqual(Object.keys(library).sort(),[...hallModelNames].sort());
  assert.ok(bin.length<370000 && !doc.images && !doc.textures && !doc.buffers[0].uri);
  const {hasParts}=buildingParts({buildings},toXZ);
  assert.equal(sites.length,10);
  assert.equal(custom.size,25);
  for (const site of sites) {
    const b = buildings.find(b=>b.name===site.name);
    assert.equal(hasParts(b.pts.map(p=>toXZ(...p))),!custom.get(b).top && site.model!=="centralRoof");
    const p = library[site.model];
    const pos = doc.accessors[p.attributes.POSITION];
    assert.ok(doc.accessors[p.indices].count<10000 && doc.accessors[p.attributes.COLOR_0].count===pos.count);
    assert.ok(Math.abs(custom.get(b).labelY-site.base-pos.max[1])<.18);
  }
  for (const b of ["C1号館","酪農学園ホール","清温寮","酪農学園大学 学生サービスセンター"])
    assert.ok([...areas.values()].includes(b));
});

test("中央館は発着台を囲まず、正面の開口を通れ、塔屋のてっぺんは43mになる", () => {
  const {x,z,base,c,s} = sites.find(t=>t.name==="中央館");
  const up = (u,v)=>Math.max(base,...caps.filter(q=>pointInPoly(x+u*c+v*s,z-u*s+v*c,q.pts)).map(q=>q.top))-18;
  for (const p of [[0,0],[-4,0],[4,4],[-3,8],[0,-18]]) assert.equal(up(...p),35.8);
  assert.equal(up(-8,14),43);
  assert.equal(up(9,-18),39);
  assert.ok(up(9,-11)>37);
});

test("斜面の校舎は壁ごとに階がずれず、ひさしの下を通れる。低い温室も埋めない", () => {
  const hill = (x,z)=> .09*x+.18*z;
  const {floors,areas} = campusHalls(buildings,toXZ,hill,library);
  for (const [part,name] of areas) if (floors.has(part)) {
    const level = floors.get(part);
    assert.equal(level,floors.get(buildings.find(b=>b.name===name)));
    if (part.minHeight>0)
      for (const p of part.pts) assert.ok(level+part.minHeight>=hill(...toXZ(...p))+2.24);
  }
  assert.ok(floors.size>=10);
  assert.equal(floorLevel(0,4,3.5,1.6),1.6);
  assert.ok(Math.abs(floorLevel(12,14.7,3.5)+3.5-17.3)<1e-8);
  assert.equal(floorLevel(30,30.5,3.5),30);
  assert.equal(floorLevel(13,18,12),13);
});

test("斜面にある希望寮は外周を保ち、4棟の床を中央の玄関に合わせる", () => {
  const at=(x,z)=>18+.065*x+.09*z;
  const {floors,areas}=campusHalls(buildings,toXZ,at,library);
  const dorm=buildings.find(b=>b.name==="希望寮");
  const wings=[...areas.keys()].filter(b=>areas.get(b)==="希望寮");
  assert.deepEqual(wings.map(b=>b.height).sort((a,b)=>a-b),[4.1,7,14,14]);
  const entrance=wings.find(b=>b.height===7);
  const level=Math.max(...entrance.pts.map(p=>at(...toXZ(...p))))+.04;
  function area(b) {
    const p=b.pts.map(q=>toXZ(...q));
    return Math.abs(p.slice(1).reduce((a,[x,z],i)=>a+p[i][0]*z-p[i][1]*x,0))*.5;
  }
  for (const b of [dorm,...wings]) assert.equal(floors.get(b),level);
  assert.ok(Math.abs(wings.reduce((sum,b)=>sum+area(b),0)-area(dorm))<.25);
});

test("立体が手元にないときや建物が建て替わったときは元の輪郭から描く", () => {
  const missing = campusHalls(buildings,toXZ,()=>0,null);
  assert.equal(missing.custom.size+missing.sites.length+missing.caps.length,0);
  const shorter = buildings.map(b=>b.name==="同窓生会館" ? {...b,pts:b.pts.slice(1)} : b);
  assert.equal(campusHalls(shorter,toXZ,()=>0,library).sites.length,sites.length-1);
});

test("健民館2の屋根の8枚の折れ面で、見た目と糸・着地の高さがそろう",()=>{
  const b=custom.get(buildings.find(q=>q.name==="健民館2"));
  const {dx,dz,peak}=b.gable;
  for (let k=-4;k<=4;k++) {
    const d=k*18.72/4;
    const x=peak[0]-dz*d, z=peak[1]+dx*d;
    const y=18-.12+10.33+3.31*(1-(k/4)**2);
    assert.ok(Math.abs(roofHeight(b,x,z)-y)<.002);
    const ray=roofEntry(b,{x:x-.8,y:y+5,z:z+.3},{x:.16,y:-1,z:-.06},0,20);
    assert.ok(Math.abs(ray-5)<.002);
  }
});

test("渡り廊下の折れ点で断面をそろえ、地図の起点や向きが変わっても表裏が逆にならない", () => {
  const b=buildings.find(b=>b.gallery), half=doc.accessors[library.galleryBay.attributes.POSITION];
  assert.equal(b.minHeight,3.5);
  assert.ok(Math.abs(half.max[1]-(b.height-b.minHeight))<.08);
  const pts=b.pts.slice(1).map(p=>toXZ(...p));
  for (const ring of [pts,pts.toReversed()]) for (let j=0;j<ring.length;j++) {
    const cycle=[...ring.slice(j),...ring.slice(0,j+1)];
    const f=galleryFrames(cycle);
    assert.equal(f.length,10);
    for (const [x,z] of ring) assert.ok(f.some(pair=>pair.some(([u,v])=>Math.hypot(u-x,v-z)<.0001)));
    for (let i=1;i<f.length;i++) {
      const [x,z]=f[i-1][0],[[a,c],[u,v]]=f[i];
      assert.ok((a-x)*(v-c)-(c-z)*(u-a)>0);
    }
  }
  assert.equal(galleryFrames(pts),null);
});

test("寄棟の両端、尖塔、ひさしの上の小屋根で、糸と着地が同じ高さになる", () => {
  const slants = [...caps,...custom.values()].filter(p=>p.gable);
  assert.equal(slants.length,15);
  for (const b of slants) {
    const {peak,rise}=b.gable;
    if (b.pts) assert.ok(pointInPoly(...peak,b.pts));
    const top = b.top + rise;
    assert.ok(Math.abs(roofHeight(b,...peak)-top)<.001);
    for (const angle of [0,.7,1.5,2.2,3.14,4,4.95,5.6]) {
      const x=peak[0]+.48*Math.cos(angle), z=peak[1]+.48*Math.sin(angle);
      const from = {x,y:top+4,z};
      const t = roofEntry(b,from,{x:0,y:-1,z:0},0,100);
      assert.ok(Math.abs(from.y-t-roofHeight(b,x,z))<.001);
    }
  }
});

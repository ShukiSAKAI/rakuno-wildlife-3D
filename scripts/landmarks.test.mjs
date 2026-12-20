import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alongWalk, planeWalk, birchWalk, gatePosts, avenueMask, roadClearance, seatRows, reachesAnchor } from "../src/world/approach.js";

test("南西の圃場の待ち合わせは長い道の中点が範囲外でも農道脇を選ぶ",()=>{
  const a={x:-712,z:593,r:65};
  const p=[-626,608],q=[-947,643];
  assert.ok(Math.hypot((p[0]+q[0])/2-a.x,(p[1]+q[1])/2-a.z)>a.r);
  assert.ok(reachesAnchor(p,q,a,3) && reachesAnchor(q,p,a,3));
  assert.ok(!reachesAnchor(p,p,a,3));
  assert.ok(!reachesAnchor([-625,599],[-584,578],a,3));
});
import { buildingHeight, pointInPoly } from "../src/world/building-space.js";
import { ROAD_W } from "../src/world/road-surface.js";
import { barnFrame, farmRoof, roofAxis, roofHeight } from "../src/world/farm-roof.js";

const read = name => readFileSync(new URL("../"+name, import.meta.url));
const { buildings, roads, seats } = JSON.parse(read("data/osm.json"));
const { bbox } = JSON.parse(read("data/observations.json"));
const lat = (bbox.north+bbox.south)/2, lon = (bbox.east+bbox.west)/2;
const toXZ = (x,y) => [(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-y)*111320];
const way = alongWalk(planeWalk, toXZ);
const binary = read("assets/models/landmarks.glb");
const jsonEnd = 20+binary.readUInt32LE(12);
const { nodes, meshes, accessors, bufferViews, buffers, textures, images } = JSON.parse(binary.toString("utf8",20,jsonEnd));
const geometry = name => meshes[nodes.find(node => node.name === name).mesh].primitives[0];
const position = name => accessors[geometry(name).attributes.POSITION];

test("野外礼拝堂は四列の間と中央に通路を残し、林の小道を塞がない", () => {
  const rows = seatRows(seats,toXZ);
  const near = roadClearance(roads,ROAD_W,toXZ);
  assert.equal(rows.length,8);
  for (const [i,[[x,z],[u,v]]] of rows.entries()) {
    if (i%2 === 0) {
      const [[a,b]] = rows[i+1];
      assert.ok(Math.hypot(x-a,z-b)>1.21);
    }
    assert.ok(Math.hypot(u-x,v-z)>1.4);
    for (let j=0; j<=10; j++) assert.ok(!near(x+(u-x)*j/10,z+(v-z)*j/10,.22));
  }
});

test("門、塔、並木と道具は一つの軽いファイルに収まり、外部への画像通信がない", () => {
  assert.equal(binary.toString("ascii",0,4),"glTF");
  assert.equal(binary.readUInt32LE(4),2);
  assert.equal(binary.readUInt32LE(8),binary.length);
  assert.equal(buffers.length,1);
  assert.ok(!buffers[0].uri && !images && !textures);
  assert.ok(binary.length < 186000);
  for (const [near,far] of [["planeTree","planeDistant"],["planeTips","planeSprays"]]) {
    assert.ok(accessors[geometry(far).indices].count < accessors[geometry(near).indices].count * .28);
    assert.ok(Math.abs(position(far).max[1]-position(near).max[1])<.05);
  }
  for (const name of ["narrowGate","hopeTower","bench","stoneSeat","fence","planeTree","planeTips","planeDistant","planeSprays","youngBirch","lilacWood","barnFrame"]) {
    const p = position(name), prim = geometry(name);
    assert.equal(p.type,"VEC3");
    assert.equal(p.componentType,5126);
    assert.ok(p.min.every((v,i) => Number.isFinite(v) && p.max[i] > v && p.max[i] < 35));
    const c = accessors[prim.attributes.COLOR_0];
    assert.equal(c.type,"VEC4");
    assert.equal(c.componentType,5123);
    assert.ok(c.normalized && c.count === p.count);
    const index = accessors[prim.indices];
    assert.equal(index.componentType,5123);
    assert.equal(index.count%3,0);
    assert.ok(index.count > 0 && index.count < 9000);
    const view = bufferViews[index.bufferView];
    const first = jsonEnd+8+(view.byteOffset || 0)+(index.byteOffset || 0);
    for (let k=0; k<index.count; k++) assert.ok(binary.readUInt16LE(first+2*k)<p.count, name);
  }
});

test("農場の屋根の向きと高さが糸や着地の判定に合い、旧通路が壁の中に残らない", () => {
  const site = buildings.find(barnFrame);
  const pts = site.pts.map(p => toXZ(...p));
  const gable = farmRoof(pts,false,true), pos = position("barnFrame");
  assert.ok(gable);
  assert.ok(Math.abs(roofHeight({top:site.height,gable},...gable.peak)-site.height-pos.max[1])<.08);
  assert.ok(Math.abs(2*pos.max[0]-roofAxis(pts).longest)<1.1);
  assert.ok(Math.abs(pos.max[2]-gable.rise/gable.slope)<.6);
  for (const [x,z] of pts) assert.ok(roofHeight({top:site.height,gable},x,z)<site.height+.01);
  for (const r of roads) for (let i=1;i<r.pts.length;i++) {
    const [x,z] = toXZ(...r.pts[i-1]),[u,v] = toXZ(...r.pts[i]);
    if (Math.hypot(x-gable.peak[0],z-gable.peak[1]) > 40+Math.hypot(x-u,z-v)) continue;
    for(let t=0;t<=1;t+=.05) assert.equal(pointInPoly(x+(u-x)*t,z+(v-z)*t,pts),false);
  }
});

test("配信する柱の壁は門の左右にだけあり、中央と車道を通れる", () => {
  const posts = buildings.filter(b => b.kind === "gatepost");
  assert.deepEqual(posts, gatePosts());
  const footprint = posts.map(b => b.pts.map(p => toXZ(...p)));
  for (const b of posts) assert.ok(Math.abs(buildingHeight(b).h-position("narrowGate").max[1])<.01);
  const hits = p => footprint.some(ring => pointInPoly(p.x,p.z,ring));
  for (const side of [-1,1]) {
    assert.ok(hits(way.at(0,2.96*side)));
    assert.ok(!hits(way.at(0,3.6*side)));
    for (let i=-40; i<=40; i++) {
      assert.ok(!hits(way.at(i*.1,0)));
      assert.ok(!hits(way.at(i*.1,side*2.5)));
    }
  }
  const fp = buildings.find(b => b.name === "希望の塔");
  const pts = fp.pts.map(p => toXZ(...p));
  assert.ok(fp.height >= 24 && position("hopeTower").max[1] - fp.height < 2);
  const edge = Math.hypot(pts[3][0]-pts[4][0],pts[3][1]-pts[4][1]);
  assert.ok(Math.abs(position("hopeTower").max[0]*2-edge)<.4);
});

test("並木の折れ点でも列が途切れず、中央は道、両側は木のための帯となる", () => {
  const reserve = avenueMask(birchWalk,toXZ);
  const road = roadClearance(roads,ROAD_W,toXZ);
  assert.ok(way.length>255 && way.length<265);
  for (const p of [way,alongWalk(birchWalk,toXZ)]) {
    for (let d=0; d<p.length-.5; d+=.5) {
      const {x,z} = p.at(d), next = p.at(d+.5);
      assert.ok(Math.hypot(x-next.x,z-next.z)<.501);
      assert.ok(road(x,z), d);
      for (const side of [-1,1]) {
        const pt = p.at(d,side*6);
        assert.ok(reserve(pt.x,pt.z));
        assert.ok(Math.abs(Math.hypot(x-pt.x,z-pt.z)-6)<1e-6);
      }
    }
  }
  const gap = roadClearance([{kind:"service",pts:[[0,8],[4,8]]}],ROAD_W,(x,z)=>[x,z]);
  assert.ok(gap(5,8)); // 行き止まりの真横
  assert.ok(!gap(7,8));
  assert.ok(gap(7,8,1));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grounds } from "../src/world/sports-grounds.js";
import { parkingLots } from "../src/world/parking-lots.js";
import { createTerrain, terrainNormals } from "../src/world/terrain.js";
import { npcTerrain } from "../server/src/npc-terrain.js";
import { ROAD_W, roadSurface, GROUND, roadFinish } from "../src/world/road-surface.js";
import { roadClearance } from "../src/world/approach.js";
import { pondRoute } from "../src/observations/wildlife-sites.js";

function inside(x, z, pts) {
  let result = false;
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length];
    if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) result = !result;
  }
  return result;
}

test("各施設は学内に収まり、本塁は球場内にある", () => {
  const { coordinates } = JSON.parse(readFileSync(new URL("../data/boundary.json", import.meta.url)));
  for (const f of grounds) {
    assert.ok(f.pts.every(p => coordinates.some(([ring]) => inside(...p, ring))));
    if (f.kind === "baseball") assert.ok(inside(...f.home, f.pts));
  }
  assert.equal(grounds.reduce((n, f) => n + (f.count ?? 0), 0), 13);
  assert.equal(grounds.slice(0,2).reduce((n,f)=>n+f.count,0),4);
});

const read = name => JSON.parse(readFileSync(new URL("../data/" + name + ".json", import.meta.url)));
const dem = read("dem"), { roads,water } = read("osm"), { bbox } = read("observations");
const lon0 = (bbox.west + bbox.east) / 2, lat0 = (bbox.north + bbox.south) / 2;
const toXZ = (lon, lat) => [(lon - lon0) * 111320 * Math.cos(lat0 * Math.PI / 180), (lat0 - lat) * 111320];
const terrain = createTerrain({ dem, toXZ, roads, widths: ROAD_W, inside, water });
const height = terrain.heightAt;

test("成池の水面は岸へせり上がらず、池のそばの道とコートの高さを保つ", () => {
  const center = [141.51245,43.07492];
  const pond = water.find(w => inside(...center,w.pts));
  assert.ok(pond?.basin);
  const level = terrain.waterLevels.get(pond);
  assert.ok(Number.isFinite(level));
  assert.ok(Math.abs(level - height(...toXZ(...center))) < .01);
  const poly = pond.pts.map(p => toXZ(...p));
  const xs = poly.map(p=>p[0]), zs = poly.map(p=>p[1]);
  let total=0, wet=0;
  for (let x=Math.min(...xs); x<Math.max(...xs); x++) {
    for (let z=Math.min(...zs); z<Math.max(...zs); z++) {
      if (!inside(x,z,poly)) continue;
      const floor = height(x,z);
      assert.ok(floor >= level-.05, "水面が宙に浮く");
      if (floor <= level+.022) wet++;
      total++;
    }
  }
  assert.ok(wet > total*.75);
  const [cx,cz] = pondRoute(poly,inside,(x,z)=>Math.abs(height(x,z)-level)<.01);
  for (let i=0; i<360; i++) {
    const a=i*Math.PI/180;
    assert.ok(Math.abs(height(cx+6*Math.cos(a),cz+4*Math.sin(a))-level)<.01, "オシドリが岸を泳ぐ");
  }
  const base = createTerrain({dem, toXZ, roads, widths:ROAD_W, inside});
  for (const site of [...roads,...grounds]) for (const p of site.pts) {
    const [x,z] = toXZ(...p);
    assert.equal(height(x,z),base.heightAt(x,z));
  }
});

test("L字の広場は内側を地形に沿って舗装し、くぼみにはみ出さず、中央に木や街灯を置かない",()=>{
  const plaza={kind:"pedestrian",plaza:true,pts:[[0,0],[20,0],[20,10],[10,10],[10,20],[0,20],[0,0]]};
  const xy=(x,z)=>[x,z];
  const occupied=roadClearance([plaza],ROAD_W,xy);
  assert.ok(occupied(5,14) && occupied(14,6) && !occupied(15,15));
  assert.ok(!occupied(5,14,0,0,true));
  const {positions:p,indices:t}=roadSurface(terrain,[plaza],ROAD_W,xy,false,false,[],[],
    ()=>[[0,1,3],[2,1,3],[3,4,5],[0,5,3]]);
  let area=0;
  for (let i=0;i<t.length;i+=3) {
    const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3];
    const x=(p[a]+p[b]+p[c])/3,z=(p[a+2]+p[b+2]+p[c+2])/3;
    assert.ok(x<=10.0001 || z<=10.0001);
    assert.ok(Math.abs((p[a+1]+p[b+1]+p[c+1])/3-height(x,z)-.006)<.001);
    const cross=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]);
    assert.ok(cross>0);
    area+=cross/2;
  }
  assert.ok(Math.abs(area-300)<.001);
});

test("中継の地面は斜面でも本編と5cm以内で一致する", () => {
  for (let z=-1570;z<=1430;z+=5.29) for(let x=-1600;x<=1400;x+=5.37) {
    const delta = Math.abs(npcTerrain.groundAt(x,z)-height(x,z));
    if (!(delta<=.05001)) assert.fail("中継の標高を作り直してください "+[x,z,delta]);
  }
});

test("競技面と車列のある駐車場は端まで水平で、地図の端は元の標高を保つ", () => {
  assert.ok(terrain.heights.every(Number.isFinite));
  assert.equal(height(terrain.x0, terrain.z0), Math.fround(dem.data[0]));
  assert.equal(height(terrain.x1, terrain.z1), Math.fround(dem.data.at(-1)));
  for (const f of [...grounds.filter(f => f.kind !== "paddock"), ...parkingLots.filter(p => p.rows.length)]) {
    const pts = f.pts.map(p => toXZ(...p));
    const y = height(...pts[0]);
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      for (let n = 0; n <= 100; n++) {
        assert.equal(height(x + (bx - x) * n / 100, z + (bz - z) * n / 100), y);
      }
    }
    for (const [lon, lat, angle, count] of f.rows ?? []) {
      const [x, z] = toXZ(lon, lat), a = angle * Math.PI / 180;
      for (let i = 0; i <= count; i++) for (const side of [-2.35, 2.35]) {
        assert.equal(height(x + i * 2.55 * Math.cos(a) - side * Math.sin(a),
          z + i * 2.55 * Math.sin(a) + side * Math.cos(a)), y);
      }
    }
  }
});

test("清温寮の玄関前は駐車場から下り、低い棟や格納庫は地面に埋まらない", () => {
  const drive = height(...toXZ(141.5119013,43.0756393));
  const lot = height(...toXZ(141.5116926,43.0754816));
  assert.ok(drive > 46 && drive < 49 && lot-drive > 1 && lot-drive < 4);
  const { buildings } = read("osm"), dorm = buildings.find(b => b.name === "清温寮");
  const low = buildings.filter(b => b.name === "多目的格納庫" ||
    (b.part && b.height === 3.5 && b.pts.some(p => inside(...p,dorm.pts))));
  assert.ok(low.length >= 2);
  for (const b of low) {
    const h = b.pts.map(p => height(...toXZ(...p)));
    assert.ok(Math.max(...h) - Math.min(...h) < 2.3);
  }
});

test("北側のテニスコートと隣の野球場には高低差を残す", () => {
  const lower = height(...toXZ(141.5139, 43.0766));
  const upper = height(...toXZ(141.5147, 43.0758));
  assert.ok(upper - lower > 0.5 && upper - lower < 4);
});

test("路面を整えても、北東の法面と南縁緑地の路肩の落差を保つ", () => {
  const drop = (a, b) => height(...toXZ(...a)) - height(...toXZ(...b));
  for (const [a, b, min, max] of [
    [[141.528134,43.080756], [141.528165,43.080824], 2.6, 4.7],
    [[141.514535,43.081296], [141.514611,43.081251], 1.7, 3.5],
    [[141.512545,43.074516], [141.512489,43.074575], 1.2, 3.5],
  ]) {
    assert.ok(drop(a,b) > min && drop(a,b) < max);
  }
});

test("健民館の地盤と駐車場の境に、平坦化で新しい崖を作らない", () => {
  const { buildings } = read("osm");
  for (const b of buildings.filter(b => b.name.startsWith("健民館"))) {
    const h = b.pts.map(p => height(...toXZ(...p)));
    assert.ok(Math.max(...h) - Math.min(...h) < 3.8);
  }
  const { heights, nx, nz, dx, dz } = terrain;
  const campus = read("boundary").coordinates.map(([ring]) => ring.map(p => toXZ(...p)));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = i + j * (nx + 1);
    if (Math.abs(heights[k] - heights[k+1]) < dx * 0.56 &&
        Math.abs(heights[k] - heights[k+nx+1]) < dz * 0.56) continue;
    const x = terrain.x0 + i * dx, z = terrain.z0 + j * dz;
    if (!campus.some(p => inside(x,z,p))) continue;
    assert.ok(Math.abs(heights[k] - heights[k+1]) < dx * 0.56);
    assert.ok(Math.abs(heights[k] - heights[k+nx+1]) < dz * 0.56);
  }
});

test("白樺並木と希望寮脇の長い道には緩やかな高低差がある", () => {
  const elevation = (lon, lat) => height(...toXZ(lon, lat));
  const avenue = elevation(141.5091391, 43.0744222) - elevation(141.506867, 43.0763135);
  const hill = elevation(141.5070766, 43.0699989) - elevation(141.5057744, 43.0729968);
  assert.ok(avenue > 4.5 && avenue < 6.5);
  assert.ok(hill > 18 && hill < 22);
});

test("テニスコートへ上る道で一歩に高低差が集中しない", () => {
  const [x, z] = toXZ(141.5133964, 43.077299);
  const [endX, endZ] = toXZ(141.51438, 43.0765164);
  const steps = Math.ceil(Math.hypot(endX - x, endZ - z) / 0.75);
  let previous = height(x, z);
  for (let i = 1; i <= steps; i++) {
    const y = height(x + (endX - x) * i / steps, z + (endZ - z) * i / steps);
    assert.ok(Math.abs(y - previous) < 0.14);
    previous = y;
  }
});

test("斜めの直線道路を格子や対角線で分割しても、路面の面積が変わらない", () => {
  const pts = [[-120, 43], [143, -96]];
  const { positions: p, indices } = roadSurface(terrain, [{ kind: "service", pts }], ROAD_W, (x, z) => [x, z], true);
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
    area += ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2])) / 2;
  }
  const expected = Math.hypot(263, 139) * ROAD_W.service * 1.04;
  assert.ok(Math.abs(area - expected) < 1e-6);
});

test("車寄せだけに地面に沿った舗装を置き、長い渡り廊下は横切る道路のままにする", () => {
  const pts = [[-1,-4],[2,0],[-6,6],[-9,2],[-1,-4]];
  for (const ring of [pts,pts.toReversed()]) {
    const buildings = [{kind:"roof",pts:ring},{kind:"yes",pts:ring,minHeight:3.5}];
    const { positions:p, indices } = roadSurface(terrain, [], ROAD_W, (x,z)=>[x,z], false, false, buildings);
    let area = 0;
    for (let i=0; i<p.length; i+=3) assert.ok(Math.abs(p[i+1]-height(p[i],p[i+2])-.003)<1e-6);
    for (let i=0; i<indices.length; i+=3) {
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      area += ((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]))/2;
    }
    assert.ok(Math.abs(area-50)<1e-6);
  }
});

test("排水溝は歩道より下に描く。暗渠や小川まで同じ溝にせず、車道や白線にも混ぜない", () => {
  const pts=[[2,1],[2,15]], ditch={kind:"ditch",pts};
  const bed=(a,b,data)=>roadSurface(terrain,[],ROAD_W,(x,z)=>[x,z],a,b,[],data);
  const result = bed(false,false,[ditch]);
  assert.ok(result.indices.length && result.finishes.every(i=>i===GROUND.ditch));
  for (let i=0; i<result.positions.length; i+=3) {
    const [x,y,z]=result.positions.slice(i,i+3);
    assert.ok(Math.abs(x-2)<1 && y-terrain.heightAt(x,z) < .003);
  }
  assert.ok(!bed(false,false,[{...ditch,covered:true},{pts,kind:"stream"}]).indices.length);
  for (const markings of [false,true]) assert.ok(!bed(true,markings,[ditch]).indices.length);
});

test("同じ道幅で砂利と敷石を描き分け、歩道だけ舗装色と階段の目地を変える", () => {
  const draw = (kind,surface,paved) => roadSurface(terrain,
    [{kind,surface,pts:[[0,0],[2,15]]}],ROAD_W,(x,z)=>[x,z],paved);
  for (const [kind,paved,surface,value] of [
    ["service",true,"gravel",GROUND.dirt], ["service",true,"cobblestone",GROUND.stone],
    ["footway",false,"asphalt",GROUND.asphalt], ["steps",false,undefined,GROUND.steps],
  ]) {
    const a=draw(kind,surface,paved), b=draw(kind,undefined,paved);
    assert.deepEqual(a.positions,b.positions);
    assert.ok(a.finishes.length && a.finishes.length===a.positions.length/3);
    assert.ok(a.finishes.every(n=>n===value));
  }
  assert.equal(roadFinish({kind:"service",surface:"asphalt"},true),GROUND.ordinary);
});

test("池や圃場の脇で斜面の段差が車道を横切らない", () => {
  // 道の両端まで5.3 m。道路の外側では元の斜面を残す。
  for (const [x,z,ux,uz] of [
    [-237.082,-98.417,.601,.799], [-736.633,220.771,.686,.728],
    [-1012.457,481.253,.696,.718], [-57.399,-418.958,.692,.722]
  ]) {
    const rise = height(x + 2.65*ux,z + 2.65*uz) - height(x - 2.65*ux,z - 2.65*uz);
    assert.ok(Math.abs(rise) < .295,`(${x},${z}) の左右差 ${rise} m`);
  }
});

test("丁字路で枝道側の縁石だけを切り、立体交差や曲がり角では連続させる", () => {
  const main = { kind:"service", pts:[[-20,0],[0,0],[20,0]] };
  const side = { kind:"service", pts:[[0,0],[0,20]] };
  const half = ROAD_W.service * .52;
  function curb(roads, z) {
    const { positions: p, uvs } = roadSurface(terrain, roads, ROAD_W, (x,z) => [x,z], true);
    return uvs.some((u,i) => i%2 === 0 && Math.abs(p[i*1.5]) < .01 &&
      Math.abs(p[i*1.5+2]-z) < .01 && (u < .06 || u > .94));
  }
  assert.equal(curb([main,side], half), false);
  assert.equal(curb([main,side], -half), true);
  assert.equal(curb([main], half), true);
  assert.equal(curb([{...main,aisle:true},side],-half),false);
  assert.equal(curb([{...main,aisle:true}],half),false);
  assert.equal(curb([main,{...side, pts:[[0,-20],[0,20]]}], half), true);
});

test("構内の横断歩道は縁石から離し、向きが変わっても路面の上に置く", () => {
  for (const [a,b] of [[1,0],[0,-1],[.6,.8]]) {
    const pts = [[0,0],[a*20,b*20]], road = {kind:"service", pts, width:6.5, crosswalks:[[0,1,6.4]]};
    const {positions:p,indices} = roadSurface(terrain, [road], ROAD_W, (x,z)=>[x,z],true,true);
    assert.ok(indices.length >= 6);
    for (let i=0; i<p.length; i+=3) {
      const x=p[i], z=p[i+2];
      assert.ok(Math.abs(x*b-z*a)<3);
      assert.ok(Math.abs(x*a+z*b-6.4)<1.401);
      assert.ok(Math.abs(p[i+1]-height(x,z)-.023)<.001);
    }
  }
});

test("傾斜のある地面では角と対角線も含め、面の向きを頂点ごとに平均する", () => {
  const normals = terrainNormals({nx:1,nz:1,dx:2,dz:4,heights:[1,3,5,13]});
  // 左上の三角形は東・南へともに1、右下は東に4、南に2.5の勾配。
  for (const [i, vector] of [[-1,1,-1],[-5,2,-3.5],[-5,2,-3.5],[-4,1,-2.5]].entries()) {
    const len = Math.hypot(...vector);
    for (let k=0;k<3;k++) assert.ok(Math.abs(normals[i*3+k]-vector[k]/len)<1e-6);
  }
});

for (const paved of [true, false]) {
  test((paved ? "車道" : "歩道") + "の端と内部が地面の折れ目に沿う", () => {
    const { positions, uvs, indices } = roadSurface(terrain, roads, ROAD_W, toXZ, paved);
    const p = new Float32Array(positions);
    assert.ok(indices.length > 0 && uvs.length * 3 === p.length * 2 && uvs.every(Number.isFinite));
    assert.ok(indices.every(i=>Number.isInteger(i) && i>=0 && i*3<p.length));
    assert.ok(p.length/3 < indices.length/2, "端を共有し、描画用の頂点を重複して持たない");
    const lift = paved ? 0.012 : 0.006;
    function check(x, y, z) {
      assert.ok(Math.abs(y - height(x, z) - lift) < 0.001);
    }
    for (let i = 0; i < p.length; i += 3) check(p[i], p[i + 1], p[i + 2]);
    for (let i = 0; i < indices.length; i += 3) {
      const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
      const mean = k => (p[a + k] + p[b + k] + p[c + k]) / 3;
      check(mean(0), mean(1), mean(2));
    }
  });
}

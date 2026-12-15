import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREAS, getArea } from "../src/games/tag/tag-areas.js";
import { arenaSlots, canPick, pickCount } from "../src/games/tag/tag-match.js";
import { makeField } from "../src/games/tag/tag-rules.js";
import { makeHunt, newHuntScore, takeHunt } from "../src/games/hunt/hunt-match.js";
import { RECORDS } from "../src/games/hunt/hunt-layout.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const {bbox, observations} = read("observations");
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const points = new Map(RECORDS.map(([id,x,y,z]) => [id,{x,y,z}]));
const areas = Object.values(AREAS);

test("学内全域だけ32人。最初の鬼は通常戦と増え鬼で分け、手動指定もできる",()=>{
  assert.deepEqual(Object.keys(AREAS),["central","southwest","north","campus"]);
  for (const area of areas) {
    assert.equal(getArea(area.id),area);
    assert.equal(area.limit,area.id==="central"?6:area.id==="campus"?32:16);
    assert.equal(area.spawns.length,area.limit);
  }
  for (const key of ["toString","__proto__","constructor","",undefined,["north"],{},null]) assert.equal(getArea(key),undefined);
  for (const [n,normal,grow] of [[6,2,1],[8,3,1],[12,4,1],[16,5,2],[24,8,2],[32,10,3]]) {
    assert.equal(pickCount("normal",0,n),normal);
    assert.equal(pickCount("grow",0,n),grow);
  }
  assert.equal(getArea("campus","normal",7).limit,16);
  assert.equal(getArea("campus","hunt").limit,16);
  for (let n=2;n<=32;n++) {
    assert.equal(pickCount("normal",0,n,7),Math.ceil(n/4));
    assert.equal(pickCount("grow",0,n,7),n<=6 ? 1 : Math.ceil(n/4));
    for (const rule of ["normal","grow"]) {
      assert.equal(pickCount(rule,1,n),1);
      assert.equal(pickCount(rule,2,n),Math.min(2,n-1));
    }
  }
});

test("全域の外周は地面からはみ出さず、敷地の端まで行ける",()=>{
  const {x,z,radius}=getArea("campus");
  const dem=read("dem"), campus=read("boundary").coordinates;
  const lon=(bbox.west+bbox.east)/2, lat=(bbox.south+bbox.north)/2;
  const east=a=>(a-lon)*111320*Math.cos(lat*Math.PI/180);
  const south=b=>(lat-b)*111320;
  assert.ok(x-radius>east(dem.west) && x+radius<east(dem.east));
  assert.ok(z-radius>south(dem.north) && z+radius<south(dem.south));
  for (const [a,b] of campus.flat(2)) assert.ok(Math.hypot(east(a)-x,south(b)-z)<=radius);
});

test("全出発地点が学内の地上にあり、ほかの人や建物、水面と重ならない",()=>{
  const {buildings,water}=read("osm");
  const lon=(bbox.west+bbox.east)/2, lat=(bbox.south+bbox.north)/2;
  const campus=read("boundary").coordinates;
  for (const area of areas) for (const p of area.spawns) {
    const x=lon+p.x/(111320*Math.cos(lat*Math.PI/180)), z=lat-p.z/111320;
    const inside = pts=>{
      let hit=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
        const [a,b]=pts[i], [c,d]=pts[j];
        if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
      }
      return hit;
    };
    assert.ok(campus.some(([outer,...holes])=>inside(outer)&&!holes.some(inside)));
    assert.ok(![...buildings,...water].some(f=>inside(f.pts)));
    assert.ok(dist(p,area)<area.radius && Number.isFinite(p.y) && Number.isFinite(p.yaw));
    assert.ok(area.spawns.every(q=>q===p || dist(p,q)>12));
  }
});

test("鬼ごっこの中継と練習で札の座標と種類が一致。どの出発地点からも前方9mに札がある",()=>{
  for(const area of areas) {
    const slots=arenaSlots(203,area.id);
    const game=makeField({seed:203,areaId:area.id,records:observations,groundAt:()=>0});
    assert.ok(game.complete);
    assert.deepEqual(game.spawns,area.spawns);
    assert.deepEqual(game.cards.map(({x,y,z,species})=>({x,y,z,species})),slots);
    assert.equal(new Set(game.cards.map(c=>c.record.id)).size,game.cards.length);
    assert.ok(slots.every(c=>dist(c,area)<area.radius));
    for (const [i,p] of area.spawns.entries()) {
      const front={x:p.x-9*Math.sin(p.yaw),z:p.z-9*Math.cos(p.yaw)};
      assert.ok(dist(front,slots[i])<.01);
      assert.ok(!slots.some(c=>canPick(c,p,1)));
    }
    if (area.id==="campus") {
      assert.ok(slots.some(c=>c.z<-600) && slots.some(c=>c.z>600 && c.x<-700) && slots.some(c=>c.x>600));
    }
  }
});

test("争奪戦で出るのはその会場内の観察地点だけ。補充分を含め、各分類の枚数は定員以上",()=>{
  for (const area of areas.map(a=>getArea(a.id,"hunt"))) {
    const field=makeHunt(1,area.id);
    assert.deepEqual(field.spawns,area.spawns);
    assert.deepEqual(field,makeHunt(1,area.id));
    const first=field.cards.find(c=>c.active);
    assert.ok(takeHunt(field,newHuntScore(),first.slot));
    assert.equal(takeHunt(field,newHuntScore(),first.slot),null);
    for(let seed=0;seed<80;seed++) {
      const {cards,spawns,topics}=makeHunt(seed,area.id);
      assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
      for(const i of [0,1,2]) {
        const group=cards.filter(c=>c.index===i);
        assert.ok(group.length>=area.limit,area.id+" "+seed+" "+i);
        assert.match(topics[i],/[目科属]$/);
        const matches=group.filter(c=>c.active && c.topic && c.lineage.includes(topics[i]));
        assert.ok(matches.some(a=>matches.some(b=>dist(a,b)>=100 &&
          matches.some(c=>dist(a,c)>=100 && dist(b,c)>=100))));
      }
      for(const s of spawns) assert.ok(cards.some(c=>c.active && c.index>=0 && dist(s,c)<=75));
      for(const c of cards) {
        const p=points.get(c.id);
        assert.ok(dist(c,p)===0 && c.y===p.y && dist(c,area)<=area.radius);
        assert.ok(spawns.every(s=>dist(s,c)>=7));
      }
    }
  }
});

test("旧版の指定なしは中央館の鬼ごっこと全域の争奪戦を6か所から始める",()=>{
  assert.deepEqual(arenaSlots(5),arenaSlots(5,"central"));
  const field=makeHunt(5);
  assert.equal(field.spawns.length,6);
  assert.ok(field.cards.some(c=>c.z < -500));
});

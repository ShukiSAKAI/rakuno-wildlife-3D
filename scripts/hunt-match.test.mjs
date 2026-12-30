import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { HUNT_AREA, HUNT_TIMES, huntValue, makeHunt, newHuntScore, rankHunt, takeHunt } from "../src/games/hunt/hunt-match.js";
import { RECORDS } from "../src/games/hunt/hunt-layout.js";

const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const visible = field => field.cards.filter(c=>c.active);

test("同じ種で配置とお題を再現し、試合をまたいで取得状態を持ち越さない", () => {
  const a = makeHunt(18), b = makeHunt(18);
  assert.deepEqual(a,b);
  assert.notDeepEqual(a.cards.map(c=>c.id),makeHunt(19).cards.map(c=>c.id));
  assert.deepEqual(HUNT_TIMES,{prep:3000,gather:120000,chase:0});
  assert.equal(a.spawns.length,6);
  for (const p of a.spawns) {
    assert.ok(distance(p,{x:-435,z:108}) < 130);
    assert.ok(Number.isFinite(p.y) && Number.isFinite(p.yaw));
  }
  takeHunt(a,newHuntScore(),visible(a)[0].slot);
  assert.deepEqual(b,makeHunt(18));
});

test("札は撮影地点に置き、非公開・学外・建物・水面の記録を除く", () => {
  const {bbox,observations} = read("observations"), {buildings,water} = read("osm");
  const byId = new Map(observations.map(o=>[o.id,o]));
  const boundary = read("boundary");
  const campus = boundary.type==="Polygon" ? [boundary.coordinates] : boundary.coordinates;
  const lon = (bbox.west+bbox.east)/2, lat = (bbox.south+bbox.north)/2;
  const blocked = [...buildings,...water].map(f=>f.pts);
  const excluded = new Set(read("excluded-observations").ids);
  assert.equal(new Set(RECORDS.map(p=>p[0])).size,RECORDS.length);
  for (const [id,x,y,z,iconic,taxonId,remote] of RECORDS) {
    const o = byId.get(id);
    assert.ok(!excluded.has(id));
    assert.ok(o.photo && !o.obscured && !o.private && !o.photoRestricted && !o.masked);
    assert.equal(iconic,o.iconic);
    assert.equal(taxonId,o.taxonId);
    assert.ok(Math.abs(x-(o.lng-lon)*111320*Math.cos(lat*Math.PI/180))<.01);
    assert.ok(Math.abs(z-(lat-o.lat)*111320)<.01 && Number.isFinite(y));
    assert.ok(distance({x,z},HUNT_AREA)<=HUNT_AREA.radius);
    const nearby = RECORDS.filter(p=>p[0]!==id && Math.hypot(x-p[1],z-p[3])<=50);
    assert.equal(!!remote,nearby.length<=3);
    const contains = pts => {
      let hit = false;
      for (let i=0,j=pts.length-1;i<pts.length;j=i++) {
        const [x,y]=pts[i], [a,b]=pts[j];
        if ((y>o.lat)!==(b>o.lat) && o.lng<(a-x)*(o.lat-y)/(b-y)+x) hit=!hit;
      }
      return hit;
    };
    assert.ok(campus.some(([outer,...holes])=>contains(outer) && !holes.some(contains)));
    assert.ok(!blocked.some(contains));
  }
});

test("補充分も20m以上離す。お題は開始時点で互いに100m以上離れた3地点にある目・科・属", () => {
  const ranks = new Set();
  for (const seed of [0,1,7,19,58,107,222,20261212,0xffffffff]) {
    const field = makeHunt(seed), {cards,topics} = field;
    assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
    assert.equal(topics.length,3);
    assert.ok(visible(field).some(c=>c.remote) && visible(field).some(c=>!c.remote));
    for (const [i,c] of cards.entries()) {
      assert.equal(c.slot,i);
      assert.equal(c.index,["Aves","Insecta","Plantae"].indexOf(c.iconic));
      assert.equal(c.taxonId,RECORDS.find(p=>p[0]===c.id)[5]);
      assert.ok(field.spawns.every(p=>distance(p,c)>=7));
      assert.equal(c.topic,c.index>=0 && c.lineage.includes(topics[c.index]));
      assert.equal(c.value,huntValue(c));
      for (let j=0;j<i;j++) assert.ok(distance(cards[j],c)>=20);
    }
    for (const [index,name] of topics.entries()) {
      assert.match(name,/[目科属]$/);
      ranks.add(name.at(-1));
      const matches = visible(field).filter(c=>c.index===index && c.topic);
      assert.ok(matches.some(a=>matches.some(b=>distance(a,b)>=100 &&
        matches.some(c=>distance(a,c)>=100 && distance(b,c)>=100))));
    }
  }
  assert.equal(ranks.size,3);
});

test("先着1人だけ取得。同じ分類で補充し、候補が尽きたらそれ以上は出さない", () => {
  const a = makeHunt(71), b = makeHunt(71), score = newHuntScore();
  const waiting = a.cards.find(c=>!c.active);
  for (const slot of [waiting.slot,-1,1.5,"0",a.cards.length]) assert.equal(takeHunt(a,score,slot),null);
  assert.equal(score.n,0);
  const all = new Set();
  while (visible(a).length) {
    const card = visible(a)[0], {slot} = card;
    const before = visible(a).map(c=>c.slot);
    const pending = a.cards.some(c=>!c.active && c.iconic===card.iconic && !all.has(c.id));
    assert.ok(!all.has(card.id));
    all.add(card.id);
    assert.ok(takeHunt(a,score,slot));
    assert.equal(takeHunt(a,newHuntScore(),slot),null);
    takeHunt(b,newHuntScore(),slot);
    assert.deepEqual(visible(a).map(c=>c.slot),visible(b).map(c=>c.slot));
    const added = visible(a).filter(c=>!before.includes(c.slot));
    assert.deepEqual(added.map(c=>c.iconic),pending ? [card.iconic] : []);
  }
  assert.equal(score.n,a.cards.length);
});

test("高い札への交換は差額だけ。重複や3分類以外も枚数に含め、1組で12点を加える", () => {
  assert.equal(huntValue({index:0}),2);
  assert.equal(huntValue({index:-1,remote:true,topic:true}),0);
  const score = newHuntScore();
  function collect(index,remote,topic,delta,complete=false) {
    const field = {cards:[{index,remote,topic,active:true}]};
    assert.deepEqual(takeHunt(field,score,0),{delta,complete});
  }
  collect(0,false,false,2);
  collect(0,true,false,4);
  collect(0,false,false,0);
  collect(-1,false,false,0);
  collect(1,false,true,6);
  assert.deepEqual(score,{points:12,sets:0,n:5,slots:[6,6,0]});
  collect(2,false,false,14,true);
  assert.deepEqual(score,{points:26,sets:1,n:6,slots:[0,0,0]});
  collect(2,true,true,10);
  assert.deepEqual(score,{points:36,sets:1,n:7,slots:[0,0,10]});
});

test("得点、組数の順に比較し、枚数が違っても同時優勝。中断時は勝者なし", () => {
  const rows = [[1,20,0,7],[2,20,1,4],[3,20,1,5],[4,18,1,3]].map(([id,points,sets,n])=>({id,points,sets,n}));
  assert.deepEqual(rankHunt(rows,"time").map(r=>[r.id,r.rank,r.winner]),
    [[2,1,true],[3,1,true],[1,3,false],[4,4,false]]);
  assert.ok(rankHunt(rows,"alone").every(r=>!r.winner && !r.rank));
});

test("版の違う録画には現在の争奪戦の札を重ねない", async ()=>{
  const {HUNT_EDITION,sameHuntDeck,huntRule,huntVersion}=await import("../src/games/hunt/hunt-match.js");
  assert.match(HUNT_EDITION,/^[a-f0-9]{16}$/);
  assert.ok(sameHuntDeck({rule:"normal"}));
  assert.ok(!sameHuntDeck({rule:"hunt"}));
  assert.ok(!sameHuntDeck({rule:"hunt",deck:"old"}));
  assert.ok(sameHuntDeck({rule:"hunt",deck:HUNT_EDITION}));
  assert.equal(huntRule(huntVersion(7)),7);
  assert.equal(huntRule(huntVersion(8)),undefined);
});

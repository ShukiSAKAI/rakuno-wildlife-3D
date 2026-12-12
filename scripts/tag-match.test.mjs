import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREA, SPECIAL_AT, arenaSlots, canPick, chooseOni, pickCount, rankRows, scoreRow, TIMES } from "../tag-match.js";
import { makeRound } from "../tag-round.js";
import { makeField, newRun, roundClock, traits } from "../tag-rules.js";

const people = (...wants) => wants.map((want,i) => ({id:String(i),want}));
const row = overrides => scoreRow({id:"0",ms:0,n:0,unique:0,catches:0,initial:false,it:false,...overrides});

test("初期鬼の人数と希望者の抽選。希望者が足りない分だけほかの人に頼む", () => {
  for (const n of [2,3,4,5,6]) {
    assert.equal(pickCount("normal",0,n),n>=5?2:1);
    assert.equal(pickCount("grow",0,n),1);
    assert.equal(pickCount("grow",2,n),Math.min(n-1,2));
  }
  const mixed = people(true,false,true,false);
  assert.deepEqual(chooseOni(mixed,1,()=>0),["2"]);
  assert.deepEqual(chooseOni(mixed,1,()=>.95),["0"]);
  assert.deepEqual(chooseOni(mixed,2,()=>0),["2","0"]);
  assert.deepEqual(chooseOni(people(false,true,false),2,()=>0),["1","2"]);
  assert.equal(new Set(chooseOni(people(false,false,false),2)).size,2);
});

test("通常戦の配点、同点での枚数優先と同順位。1000ミリ秒未満の端数は累積後に切り捨てる", () => {
  const a = row({ms:21999,n:3,unique:2,catches:2,initial:true});
  assert.equal(a.points,74);
  const b = row({id:"1",ms:60000,n:4,unique:1});
  const c = {...b,id:"2"};
  const result = rankRows([a,b,c],"normal","time");
  assert.deepEqual(result.map(r=>[r.id,r.rank,r.winner]),[["1",1,true],["2",1,true],["0",3,false]]);
  const round = makeRound(people(false,true),["1"],"normal");
  round.change({at:800,by:"1",target:"0",onis:["0"],shield:3000});
  round.change({at:3800,by:"0",target:"1",onis:["1"],shield:3000});
  const mine = round.row(round.members[0],4200);
  assert.equal(mine.ms,1200);
  assert.equal(mine.points,16);
});

test("増え鬼の練習では捕まえた鬼も残る。最後の逃走者を捕まえたら点数によらず最初の鬼が優勝", () => {
  const round = makeRound(people(true,false,false,false),["0"],"grow");
  const [a,b,c,d] = round.members;
  for (const [i,p] of round.members.entries()) Object.assign(p,{x:i*20,y:1,z:1});
  b.x=0;
  assert.equal(round.practiceTags(1000),false);
  assert.deepEqual(round.members.map(p=>p.it),[true,true,false,false]);
  b.x=40;
  round.practiceTags(3999);
  assert.equal(c.it,false);
  round.practiceTags(4000);
  assert.equal(b.catches,1);
  assert.equal(c.it,true);
  const timeout=round.standings(105000,"time");
  assert.equal(timeout[0].id,d.id);
  assert.equal(timeout[0].ms,105000);
  d.x=c.x;
  assert.equal(round.practiceTags(86000),true);
  const caught=round.standings(86000,"caught");
  assert.ok(caught[0].winner && caught[0].id===a.id && caught[0].points<caught[1].points);
  assert.equal(caught.filter(r=>r.winner).length,1);
});

test("増え鬼の逃げ切り、初期鬼2人の同時優勝、中断、初期鬼退出後の決着", () => {
  const host = row({initial:true,it:true});
  const other = row({id:"1",initial:true,it:true});
  const b = row({id:"2",ms:105000,n:2,unique:2});
  const c = row({id:"3",ms:105000});
  const win = (rows,reason)=>rankRows(rows,"grow",reason).filter(r=>r.winner).map(r=>r.id);
  assert.deepEqual(win([host,other,b,c],"time"),["2","3"]);
  assert.deepEqual(win([host,other,{...b,it:true}],"caught"),["0","1"]);
  assert.deepEqual(win([{...b,it:true,ms:67000},{...c,it:true,ms:60000}],"caught"),["2"]);
  for (const reason of ["alone","disband"]) assert.deepEqual(win([host,other],reason),[]);
});

test("残り60秒の特別な札は1種1枚。能力を大きく伸ばしても重複して拾えない", () => {
  assert.equal(roundClock(SPECIAL_AT,TIMES).seconds,60);
  const a = newRun(), b = newRun();
  const r = {name:"トビ",id:1,taxonId:2,iconic:"Aves"};
  a.collect(r,true);
  b.collect(r);
  assert.ok(a.stats[traits(r)[0]]>b.stats[traits(r)[0]]);
  assert.equal(a.collect(r,true),null);
  assert.equal(a.taken.size,1);
  a.collect({...r,id:3});
  assert.equal(a.species.size,1);
});

test("実際の記録で中継と同じ分類の組み合わせを作る。札を隠しても、順序や得点を変えない", () => {
  const {observations} = JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
  const locations = new Set();
  for (const seed of [1,7,21,42,2089,20261212,2147483647]) {
    const positions = arenaSlots(seed);
    const options = {seed,records:observations,groundAt:()=>0};
    const {cards,complete} = makeField(options);
    assert.ok(complete);
    assert.equal(cards.length,positions.length);
    assert.equal(cards.filter(c=>c.special).length,1);
    const prize=cards.at(-1);
    assert.ok(prize.special && Math.hypot(prize.x-AREA.x,prize.z-AREA.z)<64);
    locations.add(prize.x);
    const names = new Map(), ids = new Set();
    for (const c of cards) {
      const p = positions[c.slot], r = c.record;
      assert.ok(!r.obscured && !r.photoRestricted);
      assert.ok(canPick(p,c));
      assert.ok(!canPick(p,{...c,y:c.y+10}));
      assert.ok(!canPick(p,{...c,x:c.x+8}));
      assert.equal(ids.has(r.id),false);
      ids.add(r.id);
      const key = r.taxonId ?? r.sci ?? r.name;
      if (names.has(p.species)) assert.equal(names.get(p.species),key);
      names.set(p.species,key);
    }
    assert.equal(names.size,new Set(names.values()).size);
    const masked = makeField({...options,avoid:[prize.record.iconic],records:observations.toReversed()});
    assert.deepEqual(masked.cards.map(c=>c.record.id),cards.map(c=>c.record.id));
    assert.ok(masked.cards.at(-1).masked);
  }
  assert.ok(locations.size>1);
});

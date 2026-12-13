import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREA, SPECIAL_AT, arenaSlots, canPick, canPursue, pursuitAvailable, chooseOni, pickCount, rankRows, scoreRow, TIMES,
  defaultSeconds, matchTimes, specialAt } from "../src/games/tag/tag-match.js";
import { makeRound } from "../src/games/tag/tag-round.js";
import { makeField, newRun, roundClock, traits } from "../src/games/tag/tag-rules.js";

const people = (...wants) => wants.map((want,i) => ({id:String(i),want}));
const row = overrides => scoreRow({id:"0",ms:0,n:0,unique:0,catches:0,initial:false,it:false,...overrides});

test("会場ごとの持ち時間。出発前の3秒は含めず、短い試合の特別な札は折り返しに出す", () => {
  assert.deepEqual(["central","southwest","north","campus"].map(defaultSeconds),[120,180,180,300]);
  assert.deepEqual(matchTimes("normal","central"),{...TIMES,duration:120});
  for (const duration of [60,61,119,120,301,900]) {
    for (const rule of ["normal","grow","hunt"]) {
      const times = matchTimes(rule,"north",duration);
      assert.equal(times.gather, rule==="hunt"?duration*1000:15000);
      assert.equal(roundClock(2999,times).phase,"prep");
      assert.equal(roundClock(3000,times).phase,"gather");
      assert.equal(roundClock(2999+duration*1000,times).over,false);
      assert.equal(roundClock(3000+duration*1000,times).over,true);
      if (rule!=="hunt") assert.equal(specialAt(times),3000+Math.max(duration*500,duration*1000-60000));
    }
  }
});

test("練習でその場に居続けても鬼は戻らず、6秒と8mの両方を満たしたら追える", () => {
  for (const apartAt of [1000,8000]) {
    const r=makeRound([0,1].map(x=>({id:String(x),x,y:0,z:0})),["0"],"normal");
    const [a,b]=r.members;
    r.practiceTags(0);
    assert.equal(b.it,true);
    r.practiceTags(apartAt-1);
    assert.equal(b.catches,0);
    b.x=7.99; r.practiceTags(apartAt);
    assert.equal(b.returnLock.separated,false);
    b.x=8; r.practiceTags(apartAt);
    b.x=0;
    if (apartAt<6000) { r.practiceTags(5999); assert.equal(b.catches,0); }
    r.practiceTags(Math.max(apartAt+1,6000));
    assert.equal(b.catches,1);
    assert.equal(a.it,true);
  }
});

test("飛行中は両側ともタッチ不可。交代から3秒で別の人にはタッチできる", () => {
  const r=makeRound([0,1,2].map(x=>({id:String(x),x,y:0,z:0})),["0"],"normal");
  const [a,b,c]=r.members;
  a.f=1; r.practiceTags(0);
  assert.equal(a.catches,0);
  a.f=0; b.f=c.f=2; r.practiceTags(100);
  assert.equal(a.catches,0);
  assert.equal(canPick(a,b),false);
  b.f=c.f=0; r.practiceTags(200);
  r.practiceTags(3199);
  assert.equal(b.catches,0);
  r.practiceTags(3200);
  assert.equal(c.it,true);
  assert.equal(a.it,false);
});

test("捕獲網は普通の札の水平距離だけを1.6倍にし、洞察力も反映する",()=>{
  const p={x:0,y:0,z:0};
  const c={x:6.08,y:0,z:0};
  assert.ok(!canPick(c,p,1));
  assert.ok(canPick(c,p,1,true));
  assert.ok(!canPick({...c,x:6.09},p,1,true));
  assert.ok(canPick({...c,z:5},p,1.5,true));
  for (const other of [{special:true},{prize:30},{y:4.51}])
    assert.ok(!canPick({...c,...other},p,1,true));
  assert.ok(!canPick(c,{...p,f:1},1,true));
});

test("増え鬼の追撃は同数まで。通常戦の鬼は人数に関係なく追撃できる",()=>{
  for (let n=2;n<=16;n++) {
    for (let k=1;k<n;k++) {
      assert.equal(pursuitAvailable("grow",k,n),k<=n-k);
      assert.ok(pursuitAvailable("normal",k,n));
    }
  }
});

test("追撃は30m以内の相手で発動し、隠密や保護が効いている人には反応しない",()=>{
  const oni={it:true,id:"a",x:0,z:0};
  const runner={it:false,id:"b",x:18,z:24};
  const near=(extra={},by={})=>canPursue({...oni,...by},[oni,{...runner,...extra}],10,2500);
  assert.ok(near());
  for (const change of [{it:true},{x:18.01},{f:2},{h:1},{inZone:true},{safeUntil:10.01},{shield:2501},{time:9}])
    assert.ok(!near(change));
  for (const change of [{it:false},{f:1},{inZone:true},{shield:2501},{returnLock:{id:"b"}}])
    assert.ok(!near({},change));
  assert.ok(near({time:9.1,safeUntil:10,shield:2500}));
  assert.ok(canPursue(oni,[{...runner,h:1},{...runner,id:"c"}],10,2500));
});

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

test("増え鬼では全員捕獲でも、集めた札と最後まで逃げた点で逆転できる",()=>{
  const result=rankRows([
    row({id:"カケル",it:true,initial:true,n:51,unique:47,catches:3}),
    row({id:"さかい",it:true,ms:86800,n:66,unique:61}),
    row({id:"ハヤテ",it:true,ms:21500,n:53,unique:48}),
    row({id:"コハル",it:true,ms:11700,n:60,unique:56}),
  ],"grow","caught");
  assert.deepEqual(result.map(r=>r.points),[436,362,303,276]);
  assert.deepEqual(result.map(r=>r.rank),[1,2,3,4]);
  assert.deepEqual(result.filter(r=>r.winner).map(r=>r.id),["さかい"]);
});

test("増え鬼の練習では捕まえた鬼も残る。最後の捕獲と同時に総得点で決着", () => {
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
  assert.ok(caught[0].winner && caught[0].id===d.id);
  assert.equal(caught[0].points,116);
  assert.equal(caught[1].points,85);
  assert.equal(caught.filter(r=>r.winner).length,1);
});

test("増え鬼の逃げ切り、初期鬼2人、同時捕獲、中断、初期鬼退出後の決着", () => {
  const host = row({initial:true,it:true});
  const other = row({id:"1",initial:true,it:true});
  const b = row({id:"2",ms:105000,n:2,unique:2});
  const c = row({id:"3",ms:105000});
  const win = (rows,reason)=>rankRows(rows,"grow",reason).filter(r=>r.winner).map(r=>r.id);
  assert.deepEqual(rankRows([host,other,b,c],"grow","time").map(r=>r.points),[175,165,10,10]);
  assert.deepEqual(win([host,other,b,c],"time"),["2"]);
  const tied=[host,other,row({id:"3",it:true}),row({id:"4",it:true})];
  assert.deepEqual(win(tied,"caught"),["0","1"]);
  assert.deepEqual(rankRows(tied,"grow","caught").map(r=>r.points),[70,70,30,30]);
  assert.deepEqual(win([row({...b,it:true,ms:67000}),row({...c,it:true,ms:60000})],"caught"),["2"]);
  for (const reason of ["alone","disband"]) {
    assert.deepEqual(win([host,other],reason),[]);
    assert.deepEqual(rankRows([host,c],"grow",reason).map(r=>r.points),[105,10]);
  }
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
      // 学名が空欄の別種をひとまとめにしない。
      const key = r.taxonId ?? JSON.stringify([r.iconic || r.group, r.sci || r.name]);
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

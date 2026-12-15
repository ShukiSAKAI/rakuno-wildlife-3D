import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREAS } from "../src/games/tag/tag-areas.js";
import { drawStarts, arenaSlots, canPick, scoreRow, defaultSeconds, validDuration } from "../src/games/tag/tag-match.js";
import { makeField, newRun } from "../src/games/tag/tag-rules.js";
import { protectZone, SAFE_RADIUS } from "../src/games/tag/tag-npc.js";
import { planPrizes, activePrizes, nearestPrize, rallyReward, RALLY, markTarget, SET_REWARD } from "../src/games/tag/tag-prize.js";

const {observations:records}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test("全会場で出発位置が毎回変わり、全員に異なる地点が割り当たる",()=>{
  for (const {id,x,z,radius,limit} of Object.values(AREAS)) {
    const first=drawStarts(1,id,limit);
    assert.notDeepEqual(first,drawStarts(2,id,limit));
    assert.deepEqual(first,drawStarts(1,id,limit));
    for (const [i,p] of first.entries()) {
      assert.ok(Math.hypot(x-p.x,z-p.z)<radius);
      assert.ok(first.slice(i+1).every(q=>d(p,q)>15));
    }
    assert.equal(defaultSeconds(id,9),300);
  }
  for (const n of [120,299,301.5,901]) assert.equal(validDuration(n,9),false);
  for (const n of [300,301,900]) assert.ok(validDuration(n,9));
});

test("学内全域の地上と屋上に札が増え、3種の実写が各6か所にある",()=>{
  const options={records,areaId:"campus",seed:48,v:9};
  const field=makeField(options);
  assert.ok(field.complete);
  assert.equal(new Set(field.cards.map(c=>c.record.id)).size,field.cards.length);
  assert.ok(field.cards.filter(c=>!c.ground).length>=50);
  assert.ok(field.cards.filter(c=>c.ground).length>650);
  const other=makeField({...options,avoid:["Aves","Plantae"]});
  const keys=new Set();
  for (const id of [1,2,3]) {
    const cards=field.cards.filter(c=>c.target===id);
    assert.equal(cards.length,6);
    assert.ok(cards.every(c=>c.record.photo && c.record.taxonId===cards[0].record.taxonId));
    assert.ok(cards.every(c=>c.record.id===other.cards[c.slot].record.id));
    keys.add(cards[0].record.taxonId);
  }
  assert.equal(keys.size,3);
});

test("金札は逃走者、朱札は鬼。各回の札は重ならず、解禁から円全体で取れる",()=>{
  for(const {id:areaId,limit} of Object.values(AREAS)) {
    const cards=arenaSlots(727,areaId,9);
    const plan=planPrizes({areaId,seed:727,v:9,rule:"grow",duration:900,cards,players:Array(limit)});
    assert.equal(new Set(plan.map(e=>e.card.slot)).size,plan.length);
    assert.ok(plan.every(e=>e.card.ground && !e.card.target));
    assert.ok(plan.every(e=>d(e.card,AREAS[areaId])+SAFE_RADIUS<=AREAS[areaId].radius));
    for(let ms=15000;ms<900000;ms+=30000) {
      const live=activePrizes(plan,ms);
      assert.ok(live.length>=2);
      if (areaId==="campus") assert.equal(live.length,7);
      assert.ok(activePrizes(plan,ms-1).every(e=>!e.open));
      for(const {card,open} of live) {
        assert.ok(open);
        const it=card.team==="red",p={x:card.x+19.9,z:card.z,it};
        assert.ok(live.every(q=>q.card===card || d(card,q.card)>50));
        assert.equal(nearestPrize(live,p).card,card);
        assert.notEqual(nearestPrize(live,{...p,it:!it}).card,card);
        assert.ok(canPick(card,p));
        assert.ok(!canPick(card,{...p,f:1}));
        assert.ok(!canPick(card,{...p,x:card.x+20.01}));
        assert.equal(protectZone(p,p,live,0),!it);
      }
    }
  }
});

test("引き寄せで目標や別の金札を消費せず、3種の加点と強化は一度だけ",()=>{
  const p={x:0,y:0,z:0,run:newRun(300)};
  const cards=Array.from({length:13},(_,slot)=>({slot,x:slot,y:0,z:0}));
  cards[0].prize=60;cards[1].target=1;cards[2].prize=60;
  assert.deepEqual(rallyReward(cards,cards[0],p,()=>true).extra,[3,4,5,6,7,8,9]);
  p.run.reward("rally",1,RALLY);
  assert.equal(p.run.timers.wind,19);
  assert.equal(p.run.timers.sense,21);
  for (const target of [1,1,2]) assert.equal(markTarget(p,{target},2),false);
  assert.ok(markTarget(p,{target:3},3));
  assert.equal(p.run.timers.wind,3+SET_REWARD.wind);
  p.run.reward("rally",4,RALLY);
  assert.equal(p.run.timers.refill,3);
  assert.equal(p.run.timers.wind,3+SET_REWARD.wind);
  assert.equal(markTarget(p,{target:3},12),false);
  assert.equal(scoreRow({ms:0,catches:0,n:4,unique:3,targetPoints:p.targetPoints,prizePoints:60}).points,158);
});

test("長い試合は成長が緩やかで、鳥と昆虫のジャンプ解放も遅い",()=>{
  const short=newRun(300),long=newRun(900);
  for (let i=1;i<=60;i++) {
    for (const run of [short,long]) run.collect({id:i,iconic:"Aves"});
    if (i===9) assert.deepEqual([short.jumps,long.jumps],[2,2]);
    if (i===30) assert.deepEqual([short.jumps,long.jumps],[4,3]);
  }
  assert.ok(short.stats.air>long.stats.air && long.stats.air>1.8);
  assert.equal(long.jumps,4);
});

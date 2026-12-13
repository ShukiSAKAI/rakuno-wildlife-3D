import test from "node:test";
import assert from "node:assert/strict";
import { drawReward, planPrizes, prizeNow } from "../src/games/tag/tag-prize.js";
import { arenaSlots, scoreRow } from "../src/games/tag/tag-match.js";
import { makeRound } from "../src/games/tag/tag-round.js";
import { makeHunt, newHuntScore, SET_BONUS, takeHunt } from "../src/games/hunt/hunt-match.js";
import { AREAS } from "../src/games/tag/tag-areas.js";

const base = {areaId:"campus",rule:"normal",seed:167,duration:900};

test("中央館、南西、北の圃場では札を変更しない",()=>{
  for (const areaId of ["central","southwest","north"]) {
    const cards = arenaSlots(base.seed,areaId);
    assert.deepEqual(planPrizes({...base,areaId,cards}),[]);
    assert.deepEqual(cards,arenaSlots(base.seed,areaId));
  }
});

test("出発前と最初の5秒は案内なし。予告15秒後に解禁し、取られたら次の予告まで消える",()=>{
  const plan = planPrizes({...base,cards:arenaSlots(base.seed,"campus")});
  const {card} = plan[0];
  for (const ms of [-3000,0,4999,900000]) assert.equal(prizeNow(plan,ms),null);
  assert.deepEqual(prizeNow(plan,5000),{card,open:false,seconds:15});
  assert.deepEqual(prizeNow(plan,19999),{card,open:false,seconds:1});
  assert.deepEqual(prizeNow(plan,20000),{card,open:true,seconds:30});
  assert.deepEqual(prizeNow(plan,49999),{card,open:true,seconds:1});
  card.claimed=true;
  assert.equal(prizeNow(plan,20001),null);
  assert.deepEqual(prizeNow(plan,50000),{card:plan[1].card,open:false,seconds:15});
  assert.equal(prizeNow(plan,899999).seconds,1);
});

test("1分なら1回、15分なら20回。鬼ごっこは出発の札と従来の特別な札を除き、全員同じ順に案内",()=>{
  for (const duration of [60,900]) {
    const raw = arenaSlots(base.seed,"campus");
    const client = raw.map((c,slot)=>({...c,slot,masked:true,special:slot===raw.length-1}));
    const plan = planPrizes({...base,duration,cards:raw});
    const grow = planPrizes({...base,rule:"grow",duration,cards:client});
    assert.deepEqual(plan.map(e=>e.card.slot),grow.map(e=>e.card.slot));
    assert.equal(new Set(plan.map(e=>e.card)).size,duration===60 ? 1 : 20);
    assert.equal(plan.length,raw.filter(c=>c.prize).length);
    assert.equal(raw.at(-1).special,true);
    let origins = AREAS.campus.spawns;
    for (const {card} of plan) {
      assert.equal(card.prize,30);
      assert.ok(!card.special && card.slot>=AREAS.campus.limit);
      for (const p of origins) {
        const d = Math.hypot(card.x-p.x,card.z-p.z);
        assert.ok(d>=180 && d<=448);
      }
      origins = [card];
    }
  }
});

test("争奪戦では加点対象の写真札の観察地点を保ち、写真の設定や読み込み状況で順番を変えない",()=>{
  const {cards} = makeHunt(base.seed,"campus");
  const client = cards.map(c=>({...c,masked:true,unavailable:c.slot%2===0}));
  const options = {...base,rule:"hunt"};
  const plan = planPrizes({...options,cards});
  const mirror = planPrizes({...options,cards:client});
  assert.deepEqual(plan.map(e=>e.card.slot),mirror.map(e=>e.card.slot));
  assert.equal(new Set(plan.map(e=>e.card.slot)).size,20);
  for (const {card} of plan) {
    assert.ok(card.active && (card.remote || card.topic) && card.index>=0);
    assert.equal(card.prize,12);
    const {x,y,z} = client[card.slot];
    assert.deepEqual([card.x,card.y,card.z],[x,y,z]);
  }
});

test("同じ枠に高い札があっても追加点がつく。組の完成や次の札の価値と分け、同じ札は二度取れない",()=>{
  const field = {cards:[0,0,1,2].map((index,i)=>({
    index,active:true,remote:true,topic:i===0,prize:i===1 || i===3 ? 12 : 0,
  }))};
  const score = newHuntScore();
  assert.equal(takeHunt(field,score,0).delta,10);
  assert.deepEqual(takeHunt(field,score,1),{delta:12,complete:false});
  assert.deepEqual(score.slots,[10,0,0]);
  assert.equal(takeHunt(field,score,1),null);
  takeHunt(field,score,2);
  assert.deepEqual(takeHunt(field,score,3),{delta:6+12+SET_BONUS,complete:true});
  assert.deepEqual(score,{points:10+6+6+24+SET_BONUS,prizePoints:24,n:4,sets:1,slots:[0,0,0]});
});

test("鬼ごっこは追加点を含めて順位を決め、増え鬼の逃げ切りも別に加える",()=>{
  for (const rule of ["normal","grow"]) {
    const game = makeRound([{id:"a"},{id:"b"}],["a"],rule);
    game.members[1].prizePoints=30;
    const [first,second] = game.standings(5000,"time");
    assert.equal(first.id,"b");
    assert.equal(first.points,5+30+(rule==="grow" ? 60 : 0));
    assert.equal(scoreRow(first).points,35);
    assert.ok(!("prizePoints" in second));
  }
});

test("引き寄せは近い順に最大5枚。予約済み、取得済み、別の階、遠い札を除き、対象がなければ別の効果",()=>{
  const cards = [0,1,2,3,4,80.1,80,8,25,6,73].map((x,slot)=>({x,y:0,z:0,slot}));
  cards[0].prize=cards[1].prize=30;
  cards[2].special=true;
  cards[3].y=5;
  const draw = (roll,canDraw=c=>c.slot!==4) => drawReward(cards,cards[0],cards[0],canDraw,()=>roll);
  assert.deepEqual(draw(0),{effect:"magnet",extra:[9,7,8,10,6]});
  assert.deepEqual(draw(0,c=>c.slot<7 && c.slot!==4),{effect:"magnet",extra:[6]});
  assert.deepEqual(draw(.5),{effect:"wind",extra:[]});
  assert.deepEqual(draw(.99),{effect:"sense",extra:[]});
  assert.deepEqual(draw(0,()=>false),{effect:"wind",extra:[]});
});

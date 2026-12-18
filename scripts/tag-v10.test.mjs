// 第10版の鬼ごっこの決まり：タッチの点、鬼の時間の点、金札の山分け、金の円を安全地帯にしないこと。
import test from "node:test";
import assert from "node:assert/strict";
import { CATCH_RULE, catchValue, scoreRow } from "../src/games/tag/tag-match.js";
import { makeRound } from "../src/games/tag/tag-round.js";
import { RALLY, SHARE_MIN, shareOf, splitPrize } from "../src/games/tag/tag-prize.js";
import { GRACE_SECONDS, protectZone } from "../src/games/tag/tag-npc.js";

const row = overrides => scoreRow({id:"0",ms:0,n:0,unique:0,catches:0,initial:false,it:false,...overrides});

test("タッチの点は相手が逃げ続けた秒数で決まり、上限と下限がある",()=>{
  assert.equal(catchValue(0),CATCH_RULE.min);
  assert.equal(catchValue(2000),CATCH_RULE.min);
  assert.equal(catchValue(40000),20);
  assert.equal(catchValue(600000),CATCH_RULE.max);
});

test("第10版の行はタッチの点と鬼の時間の点を使い、古い行は今までどおり",()=>{
  assert.equal(row({catches:2}).points,30);
  assert.equal(row({catches:2,catchPoints:7,itMs:10000}).points,7+5);
  assert.equal(row({ms:10000,itMs:0,catchPoints:0}).points,10);
});

test("交代した直後の人をすぐ捕まえ返しても、ほとんど点にならない",()=>{
  const round=makeRound([{id:"a"},{id:"b"}],["a"],"normal",300,10);
  round.change({onis:["b"],at:60000,by:"a",target:"b",shield:3000});
  round.change({onis:["a"],at:65000,by:"b",target:"a",shield:3000});
  const [a,b]=round.members;
  assert.equal(a.catchPoints,30);
  assert.equal(b.catchPoints,CATCH_RULE.min);
  // 逃げる1秒（1点）より鬼の1秒のほうが低い。わざと鬼になっても得をしない。
  assert.ok(CATCH_RULE.it<1);
});

test("中継が送った点を優先する",()=>{
  const round=makeRound([{id:"a"},{id:"b"}],["a"],"normal",300,10);
  round.change({onis:["b"],at:1000,by:"a",target:"b",shield:3000,value:17});
  assert.equal(round.members[0].catchPoints,17);
});

test("金札は円の中にいた人数で分け、1人の取り分には下限がある",()=>{
  assert.equal(shareOf(60,1),60);
  assert.equal(shareOf(60,3),20);
  assert.equal(shareOf(60,9),SHARE_MIN);
  const cards=Array.from({length:12},(_,slot)=>({slot,x:slot,y:0,z:0}));
  const card={...cards[0],prize:60,team:"gold"};
  const winners=[{id:"a",x:0,y:0,z:0},{id:"b",x:1,y:0,z:0},{id:"c",x:2,y:0,z:0}];
  const shares=splitPrize(cards,card,winners,()=>c=>c.slot>0);
  assert.equal(shares.length,3);
  for (const s of shares) {
    assert.equal(s.points,20);
    assert.ok(s.extra.length<=Math.ceil(RALLY.count/3));
    assert.equal(s.limits.wind,RALLY.wind/3);
  }
});

test("第10版の金の円は安全地帯ではなく、取った人の保護だけが残る",()=>{
  const card={x:0,z:0,team:"gold",claimed:false};
  const p={it:false};
  assert.equal(protectZone(p,{x:0,z:0},[{card}],10,10),false);
  assert.equal(p.inZone,false);
  p.safeUntil=10+GRACE_SECONDS;
  assert.equal(protectZone(p,{x:0,z:0},[{card}],11,10),true);
  // 第9版は今までどおり円の中で守られる。
  const old={it:false};
  assert.equal(protectZone(old,{x:0,z:0},[{card}],10),true);
});

test("急襲の追尾は正面45°・24m以内の、狙える逃走者だけを選ぶ",async ()=>{
  const { swoopMark } = await import("../src/games/tag/tag-match.js");
  const oni={id:"o",x:0,z:0,it:true};
  const near={id:"a",x:5,z:-10}, side={id:"b",x:-20,z:0}, far={id:"c",x:0,z:-30};
  assert.equal(swoopMark(oni,0,[near,side,far],0,0)?.id,"a");
  assert.equal(swoopMark(oni,0,[{...near,h:1}],0,0),null);
  assert.equal(swoopMark(oni,0,[{...near,f:1}],0,0),null);
  assert.equal(swoopMark(oni,0,[{...near,safeUntil:5}],1,0),null);
  assert.equal(swoopMark(oni,0,[side,far],0,0),null);
});

test("急襲は追う相手の方へ曲がるが、1回で40°までしか曲がらない",async ()=>{
  const { createTagMotion } = await import("../src/games/tag/tag-motion.js");
  const { SWOOP_HOMING } = await import("../src/games/tag/tag-match.js");
  const swoop=target=>{
    const player={x:0,y:1.6,z:0};
    const model=createTagMotion({player,eye:1.6,radius:200,center:{x:0,z:0},buildingFootprints:[],blockedAt:()=>false,groundAt:()=>0});
    const input={canSwoop:true,swoopTap:true,yaw:0,swoopTarget:target};
    let state;
    for (let i=0;i<60;i++) { state=model.step(1/60,i ? {canSwoop:true,yaw:0,swoopTarget:target} : input,{}); }
    return {player,state};
  };
  const straight=swoop(undefined);
  assert.ok(Math.abs(straight.player.x)<.001);
  const curved=swoop({x:8,z:-12});
  assert.ok(curved.player.x>2);
  // 真横の相手を渡しても、40°より大きくは曲がらない。
  const side=swoop({x:30,z:0});
  assert.ok(Math.abs(side.state.swoopYaw)<=SWOOP_HOMING.turn+1e-6);
});

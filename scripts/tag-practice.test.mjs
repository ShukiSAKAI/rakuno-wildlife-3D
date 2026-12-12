import { test } from "node:test";
import assert from "node:assert/strict";
import { createPractice } from "../tag-practice.js";
import { AREA, newRun } from "../tag-rules.js";

const person = (id,x=0,z=0) => ({ id, x:AREA.x+x, y:0, z:AREA.z+z });
const card = (id,x,z) => ({ ...person(id,x,z), record:{ id, iconic:"Aves", name:"トビ" } });
const field = { eye:1.6, groundAt:()=>0, blockedAt:()=>false, buildingFootprints:[] };
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

function advance(bot, state, frames, from = 0) {
  for (let i=0;i<frames;i++) bot.step(1/60,from+i/60,state);
}

test("道の探索は共用し、収集や成長は各人の試合記録に任せる", () => {
  let checks=0;
  const cards = [card(1,-12,0),card(2,12,0)];
  const makeBot = createPractice({...field,blockedAt:()=>{checks++;return false;}},cards,4);
  const setup=checks;
  const a=person("a"), b=person("b"), runA=newRun(), runB=newRun();
  runA.collect(cards[0].record);
  runB.collect(cards[1].record);
  const first=makeBot(a,runA), second=makeBot(b,runB);
  assert.equal(checks,setup);
  const state = { runners:[a], hunters:[b], gather:true };
  advance(first,state,70);
  advance(second,state,70);
  assert.ok(dist(a,cards[1])<3 && dist(b,cards[0])<3);
  assert.deepEqual([...runA.taken],[1]);
  assert.deepEqual([...runB.taken],[2]);
  first.dispose(); second.dispose();
});

test("鬼は近い逃走者を追い、隠れた人や鬼に加わった人を追わない", () => {
  const me=person("a"), near=person("b",14), far=person("c",-24), teammate=person("d",0,4);
  const bot = createPractice(field,[],5)(me,newRun());
  const state = { hunters:[me,teammate], runners:[far,near] };
  advance(bot,state,20);
  assert.ok(me.x>AREA.x+1);
  near.h=1;
  advance(bot,state,40,1/3);
  assert.ok(me.x<AREA.x);
  const before=me.x;
  advance(bot,{hunters:[me,teammate,far],runners:[{...near,h:0}]},36,1);
  assert.ok(me.x>before);
  bot.dispose();
});

test("左右から鬼が来たら、両方から離れる道に逃げる。捕まったら次の相手を追う", () => {
  const me=person("a"), left=person("b",-8), right=person("c",9);
  const bot = createPractice(field,[card(1,20,0),card(2,0,22)],7)(me,newRun());
  advance(bot,{hunters:[left,right],runners:[me]},35);
  assert.ok(me.z>AREA.z+3);
  const runner=person("d",0,-10);
  const before=dist(me,runner);
  advance(bot,{hunters:[left,right,me],runners:[runner]},45,35/60);
  assert.ok(dist(me,runner)<before);
  bot.dispose();
});

test("両陣営が手近な特別な札を狙い、先に取られたらすぐに目標を変える", () => {
  for (const chasing of [true,false]) {
    const me=person("a"), other=person("b",-65), special=card(3,20,0);
    const bot=createPractice(field,[card(1,-12,0)],5)(me,newRun());
    const state = {runners:[chasing?other:me],hunters:[chasing?me:other],special};
    advance(bot,state,22);
    assert.ok(me.x>AREA.x+1);
    const before=me.x;
    advance(bot,{...state,special:null},30,22/60);
    assert.ok(me.x<before);
    bot.dispose();
  }
});

test("壁の向こうにいる逃走者へ回り道をし、壁や試合範囲を越えない", () => {
  const me=person("a",-15), other=person("b",15);
  const blockedAt=(x,z)=>Math.abs(x-AREA.x)<4 && Math.abs(z-AREA.z)<9;
  const bot=createPractice({...field,blockedAt},[],83)(me,newRun());
  const state = { runners:[other], hunters:[me] };
  let closest = Infinity;
  for (let f=0;f<360;f++) {
    const prev={...me};
    advance(bot,state,1,f/60);
    assert.ok(dist(me,prev)<=58/60+.001);
    assert.ok(!blockedAt(me.x,me.z));
    assert.ok(dist(me,AREA)<=AREA.radius);
    closest=Math.min(closest,dist(me,other));
  }
  assert.ok(closest<2.8);
  bot.dispose();
});

test("斜めに建つ校舎の角に肩が引っかからないよう、曲がる位置に余裕を取る", () => {
  const blockedAt=(x,z)=>z-AREA.z+Math.abs(x-AREA.x+.85)<.6 && z>AREA.z-30;
  const make=createPractice({...field,blockedAt},[],3);
  for (const side of [-1,1]) {
    const me=person("a",side*25,-5), other=person("b",-side*25,-5);
    const bot=make(me,newRun());
    const state={ hunters:[me], runners:[other] };
    for (let f=0;f<300 && dist(me,other)>2.8;f++) bot.step(1/30,f/30,state);
    assert.ok(dist(me,other)<=2.8);
    bot.dispose();
  }
});

test("屋上の相手は糸で追い、着地後も同じ屋上を走って近づく", () => {
  const minX=AREA.x+30, maxX=minX+20, minZ=AREA.z-10, maxZ=AREA.z+10, top=35;
  const roof={ minX,maxX,minZ,maxZ,top,solid:true,
    pts:[[minX,minZ],[maxX,minZ],[maxX,maxZ],[minX,maxZ],[minX,minZ]] };
  const inside = (x,z)=>x>=minX && x<=maxX && z>=minZ && z<=maxZ;
  const campus={ ...field, buildingFootprints:[roof],
    blockedAt:(x,z,y)=>inside(x,z) && y+.6<top,
    groundAt:(x,z,y=-Infinity)=>inside(x,z) && y+.6>=top ? top : 0 };
  const me=person("a"), other={...person("b",38),y:top};
  const bot=createPractice(campus,[],3)(me,newRun());
  advance(bot,{hunters:[me],runners:[other]},360);
  assert.equal(me.y,top);
  assert.ok(dist(me,other)<2.8);
  bot.dispose();
});

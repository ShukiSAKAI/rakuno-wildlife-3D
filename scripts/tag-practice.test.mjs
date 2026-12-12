import { test } from "node:test";
import assert from "node:assert/strict";
import { createPractice } from "../tag-practice.js";
import { AREA, newRun } from "../tag-rules.js";
import { updateReturnLock, returnLock } from "../tag-match.js";

const person = (id,x=0,z=0) => ({ id, x:AREA.x+x, y:0, z:AREA.z+z });
const card = (id,x,z) => ({ ...person(id,x,z), record:{ id, iconic:"Aves", name:"トビ" } });
const field = { eye:1.6, groundAt:()=>0, blockedAt:()=>false, buildingFootprints:[] };
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

function advance(bot, state, frames, from = 0) {
  for (let i=0;i<frames;i++) bot.step(1/60,from+i/60,state);
}

test("鬼になった直後は前の鬼と離れ、追えるようになってから戻る",()=>{
  const me=person("a"), previous=person("b",1);
  me.returnLock=returnLock(previous.id,0);
  const bot=createPractice(field,[],1)(me,newRun()), state={hunters:[me],runners:[previous]};
  for (let i=0;i<=360;i++) {
    bot.step(1/60,i/60,state);
    updateReturnLock(me,dist(me,previous),i*1000/60);
    if (i>=90) assert.ok(dist(me,previous)>8);
  }
  assert.equal(me.returnLock,null);
  advance(bot,state,120,6);
  assert.ok(dist(me,previous)<2.8);
  bot.dispose();
});

test("前の鬼にタッチできない時間もほかの逃走者は追える",()=>{
  const me=person("a"), previous=person("b",9), runner=person("c",-20);
  me.returnLock=returnLock(previous.id,0);
  updateReturnLock(me,dist(me,previous),0);
  const bot=createPractice(field,[],3)(me,newRun());
  advance(bot,{hunters:[me],runners:[previous,runner]},120);
  assert.ok(dist(me,runner)<2.8);
  bot.dispose();
});

test("広い会場では遠くの逃走者や札へ飛び、目的地で降りる",()=>{
  for (const hunt of [true,false]) {
    const area={...AREA,id:"north",radius:485};
    const me=person("a"), target=card(1,230,0);
    if (hunt) {
      me.score={slots:[0,0,0],n:0};
      Object.assign(target,{active:true,index:0,value:2});
    }
    const bot=createPractice(field,hunt?[target]:[],4,area)(me,newRun());
    const state=hunt ? {hunters:[],runners:[me],gather:true} : {hunters:[me],runners:[target]};
    advance(bot,state,120);
    assert.ok(me.f && me.y>12 && me.x>AREA.x+80);
    advance(bot,state,290,2);
    assert.ok(!me.f && me.y<1 && dist(me,target)<3);
    target.x+=150;
    advance(bot,state,90,7);
    assert.ok(!me.f);
    bot.dispose();
  }
});

test("追いつかれそうな逃走者はワシで離れ、危険が去ったら降りる",()=>{
  const area={...AREA,id:"southwest",radius:340};
  const me=person("a"), hunter=person("b",-8);
  const bot=createPractice(field,[],4,area)(me,newRun());
  const state={hunters:[hunter],runners:[me]};
  for (let i=0;i<120;i++) {
    hunter.x=me.x-8; hunter.z=me.z;
    advance(bot,state,1,i/60);
  }
  assert.ok(me.f);
  advance(bot,state,270,2);
  assert.ok(!me.f && me.y<1 && dist(me,hunter)>60 && dist(me,area)<area.radius);
  bot.dispose();
});

test("広い会場で札がなくても、離れた練習相手がそれぞれ近くの逃げ道を使う",()=>{
  const area={x:-810,z:550,radius:340};
  const makeBot=createPractice(field,[],14,area);
  const runners=[-170,170].map((dx,i)=>({id:"r"+i,x:area.x+dx,y:0,z:area.z}));
  const hunters=runners.map((p,i)=>({...p,id:"h"+i,z:p.z+10}));
  const bots=runners.map(p=>makeBot(p,newRun()));
  for (let i=0;i<90;i++) for (const bot of bots) bot.step(1/60,i/60,{runners,hunters});
  for (const p of runners) assert.ok(p.z<area.z-4);
  for (const bot of bots) bot.dispose();
});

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

test("練習の逃走者は1人の鬼にも早めに加速し、隠密の再使用まで待つ", () => {
  const me=person("a"), oni=person("b",-18), run=newRun();
  const bot=createPractice(field,[],4)(me,run);
  const state={hunters:[oni],runners:[me]};
  // 後ろから同じ距離で追い続ける。鬼が止まると十分に離れて通常走行に戻る。
  for (let i=0;i<27;i++) {
    oni.x=me.x-18; oni.z=me.z;
    advance(bot,state,1,i/60);
  }
  assert.ok(me.speed>14);
  oni.x=me.x-6; oni.z=me.z;
  advance(bot,state,1,.5);
  assert.equal(me.h,1);
  const ready=run.timers.hideReady;
  oni.x=me.x-6; oni.z=me.z;
  advance(bot,state,1,5);
  assert.equal(me.h,0);
  assert.equal(run.timers.hideReady,ready);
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

import test from "node:test";
import assert from "node:assert/strict";
import { selectionFor, nextCard, attachRecords, faceFirstCard, guideHunt } from "../src/games/race.js";
import { isGroupName, bookName } from "../src/progress/field-index.js";
import { noNewSpecies } from "../src/games/tag/tag-fieldnotes.js";
import { createPractice } from "../src/games/tag/tag-practice.js";
import { newRun } from "../src/games/tag/tag-rules.js";

test("写真図鑑に入らない科や属の札と、種名のある札を区別する",()=>{
  for (const name of ["タンポポ属","バッタ科","昆虫綱","ハエ目"]) {
    assert.equal(isGroupName(name),true);
    assert.equal(bookName(name),false);
  }
  assert.equal(isGroupName("コミスジ"),false);
  assert.equal(bookName("コミスジ"),true);
  assert.equal(isGroupName(undefined),false);
  const journal={inBook: f=>f.record.name==="コミスジ"};
  const known={record:{name:"コミスジ"}},group={record:{name:"バッタ科"}};
  assert.match(noNewSpecies([known],journal),/登録済み/);
  assert.match(noNewSpecies([known,group],journal),/種名/);
  assert.doesNotMatch(noNewSpecies([{record:{name:"除外名"}}],journal),/種名|登録済み/);
});

test("得点札がなくなったら、拾える0点の札が残っているときだけ能力を案内する",()=>{
  const p={x:0,z:0,yaw:0,score:{slots:[0,0,0]}};
  const card={active:true,index:-1};
  assert.match(guideHunt([card],p,false),/能力/);
  for(const extra of [{prize:5},{unavailable:true},{active:false}]) {
    assert.equal(guideHunt([{...card,...extra}],p,false),"通常の得点札は残っていません");
  }
});

test("ハヤトは拾った後に少し見回し、先に取られた札から次の札へ向かい直す",()=>{
  const ctx = {eye:1.6,groundAt:()=>0,blockedAt:()=>false,buildingFootprints:[]};
  const p = {x:-435,y:0,z:108,yaw:0,speed:0,id:"bot",score:{slots:[2,0,0],n:1}};
  const cards = [-390,-490].map((x,i)=>({x,y:0,z:108,active:true,index:1,value:2,record:{id:i+1}}));
  const bot = createPractice(ctx,cards,4,{x:0,z:0,radius:1500})(p,newRun());
  let frame=0;
  function until(end) {
    for (;frame<end;frame++) bot.step(1/30,frame/30,{hunters:[],runners:[p],gather:true});
  }
  try {
    until(36);
    assert.equal(p.x,-435);
    until(115);
    assert.ok(p.x>-420);
    cards[0].active=false;
    until(260);
    assert.ok(p.x<-435);
  } finally { bot.dispose(); }
});

const picks = ["アオジ","エゾリス","シロツメクサ"].map(name=>({record:{name}}));
test("争奪戦で同じ札へ向かうときだけハヤトが競り合う。隠密中は気づかない",()=>{
  const pace=h=>{
    const field={eye:1.6,groundAt:()=>0,blockedAt:()=>false,buildingFootprints:[]};
    const bot={x:-435,y:0,z:108,yaw:0,id:"bot",score:{slots:[0,0,0],n:0}};
    const rival={...bot,z:113,id:"me",yaw:-Math.PI/2,h};
    const cards=[{x:-412,y:0,z:108,active:true,index:0,value:2,record:{id:1}}];
    const ai=createPractice(field,cards,4)(bot,newRun());
    for(let i=0;i<10;i++) ai.step(1/30,i/30,{hunters:[],runners:[bot,rival],gather:true});
    ai.dispose();
    return bot.speed;
  };
  assert.ok(pace(0)>pace(1)+2);
});
test("完走後、自分の未登録の1種だけを選べる。登録済みや失敗は枠を消費しない",()=>{
  let saved = 0;
  const ctx = { inBook:name=>name==="アオジ",recordHunt:r=>++saved>1 };
  const result=selectionFor(ctx,picks,"time");
  assert.equal(result.register(picks[0]),false);
  assert.equal(result.register({record:{name:"別の札"}}),false);
  assert.equal(result.register(picks[1]),false);
  assert.equal(result.selected(),"");
  assert.equal(result.register(picks[1]),true);
  assert.equal(result.selected(),"エゾリス");
  assert.equal(result.register(picks[1]),false);
  assert.equal(result.eligible(picks[2]),false);
  assert.equal(result.register(picks[2]),false);
  assert.equal(saved,2);
});
test("中断したら登録はできない",()=>{
  for (const reason of ["alone","disband"]) {
    const offer=selectionFor({recordHunt:()=>assert.fail(),inBook:()=>false},picks,reason);
    assert.equal(offer.register(picks[0]),false);
  }
});
test("空いている枠を優先し、察知中は加点の札へ。先に取られたら次の地点へ",()=>{
  const cards = [0,0,1,2,-1].map((index,i)=>({x:i*20+1,z:0,index,active:true,topic:i===3,value:i===3?6:2}));
  const p={x:0,z:0,score:{slots:[2,0,0]}};
  assert.equal(nextCard(cards,p,false),cards[2]);
  assert.equal(nextCard(cards,p,true),cards[3]);
  cards[3].active=false;
  assert.equal(nextCard(cards,p,true),cards[2]);
  cards[1].remote=true; cards[1].value=6;
  assert.equal(nextCard(cards,p,true),cards[1]);
});
test("日々の記録更新で位置や公開状態が変わった札は表示しない。苦手な写真も隠す",()=>{
  const cards=[1,2,3,4,5].map(id=>({id,x:0,z:0,iconic:"Aves"}));
  const rows=cards.map(c=>({...c,group:"bird",photo:"photo",name:"鳥"}));
  rows[1].obscured=true;rows[2].x=150;rows[3].photoRestricted=true;
  attachRecords(cards,rows.slice(0,4),["bird"]);
  assert.ok(cards[0].masked && !cards[0].unavailable);
  for (const card of cards.slice(1)) assert.ok(card.unavailable && card.masked);
});

test("スタートで壁に向かって走らない。案内も進行方向と一致する",()=>{
  const p={x:0,z:0,yaw:0,score:{slots:[0,0,0],n:0}};
  const cards=[{x:0,z:10,index:1,active:true},{x:15,z:0,index:2,active:true}];
  faceFirstCard(cards,p,{blockedAt:(x,z)=>z>5,groundAt:()=>0});
  assert.equal(p.yaw,-Math.PI/2);
  assert.equal(guideHunt(cards,p,false),"植物 前 15m");
  cards[1].active=false;
  assert.match(guideHunt(cards,p,false),/^昆虫/);
});

test("争奪戦では最初の写真札を向いたときに、背後の壁でカメラが隠れない道を優先する",()=>{
  const p={x:0,z:0,yaw:0,score:{slots:[0,0,0],n:0}};
  const cards=[{x:0,z:10,index:1,active:true},{x:15,z:0,index:2,active:true}];
  faceFirstCard(cards,p,{blockedAt:(x,z)=>z<-4 && x>.1,groundAt:()=>0});
  assert.equal(p.firstTarget,cards[1]);
  faceFirstCard(cards.slice(0,1),p,{blockedAt:(x,z)=>z<-4,groundAt:()=>0});
  assert.equal(p.firstTarget,cards[0]);
});

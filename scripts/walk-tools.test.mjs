import test from "node:test";
import assert from "node:assert/strict";
import { tools, pinnedTools } from "../src/ui/walk-tools.js";
import { readPreferences } from "../src/ui/reading-settings.js";
import { createWalkMotion } from "../src/walk/walk-motion.js";
import { createGrowth } from "../src/observations/growth.js";
import { markerRank } from "../src/observations/marker-plan.js";
import { mementos } from "../src/progress/honours.js";
import { findPaper } from "../src/progress/paper-stock.js";

test("道具を3列に並べ、保存した有効な近道だけを選んだ順に2つまで復元",()=>{
  assert.deepEqual(tools.map(([key])=>key),["lens","view","auto","photo","scenery","tour","call","gesture","home"]);
  assert.deepEqual(pinnedTools(null),[]);
  assert.deepEqual(pinnedTools("view"),[]);
  assert.deepEqual(pinnedTools(["fly","lens","lens",null,"view","photo"]),["lens","view"]);
});

test("スマホは表示を控えめにし、設定した大きさと表示量は次回も保つ", t=>{
  let saved=null;
  const old=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:()=>saved}});
  t.after(()=>{ if(old) Object.defineProperty(globalThis,"localStorage",old); else delete globalThis.localStorage; });
  const pick=touch=>{const {walkPerf,wideLabels,walkDisplay,miniSize}=readPreferences(touch);return [walkPerf,wideLabels,walkDisplay,miniSize];};
  assert.deepEqual(pick(true),[false,false,"normal","normal"]);
  assert.deepEqual(pick(false),[true,true,"normal","normal"]);
  saved=JSON.stringify({walkPerf:true,wideLabels:true,walkDisplay:"full",miniSize:"off"});
  assert.deepEqual(pick(true),[true,true,"full","off"]);
  saved=JSON.stringify({walkDisplay:"wrong",miniSize:10});
  assert.deepEqual(pick(true).slice(2),["normal","normal"]);
});

test("大ジャンプでも空中で回数を補充しない。着地したときだけ四段に戻る",()=>{
  for(const n of [599,600]){
    const {jumps,air}=createGrowth(()=>"Fungi",Array.from({length:n},(_,i)=>"菌"+i)).state.mobility;
    const motion=createWalkMotion({buildingFootprints:[]});
    assert.equal(!!air.leap,n===600);
    assert.deepEqual([true,false,false,false,false].map(g=>motion.jump(g,jumps)),[true,true,true,true,false]);
    motion.land();
    assert.equal(motion.jump(true,jumps),true);
  }
});

test("重なった写真は依頼、未収集、収集済みの順。同じ種でも一枚ずつ区別",()=>{
  const rows=[{owns:true},{owns:false,seen:true},{active:true,owns:true},{owns:false}];
  assert.deepEqual(rows.map(markerRank),[2,1,0,1]);
});

test("以前の技の節目で野帳の切手を受け取れる。既存の記念品にも同封する",()=>{
  const ids=["willow","tracks","cloud","grove","sunset","harvest","winter"];
  const gifts=ids.map(id=>findPaper("stamp",id).gift);
  assert.deepEqual(gifts.map(key=>mementos.find(m=>m[1]===key)?.[0]),[60,90,125,200,300,400,500]);
  assert.deepEqual(gifts.slice(3),["seasons","gold","trek","senior"]);
});

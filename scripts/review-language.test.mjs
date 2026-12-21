import {test,after} from "node:test";
import assert from "node:assert/strict";

// このテストの中だけ、英語で再開したときと同じ辞書を使う。
const before=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
  getItem:key=>key==="rakuno-language" ? "en" : null,
}});
after(()=>before ? Object.defineProperty(globalThis,"localStorage",before) : Reflect.deleteProperty(globalThis,"localStorage"));
const {reviewPage}=await import("../src/observations/field-review.js");
const {getLanguage,setTaxonNames}=await import("../src/locale/i18n.js");
const {messages}=await import("../src/locale/translations.js");
const {volumes}=await import("../src/progress/field-index.js");

function example() {
  const list=["甲","乙"].map((name,i)=>({
    name,id:i+1,taxonId:i+1,sci:"Specimen "+(i+1),date:"2025-07-09",x:3,z:4,
    obscured:false,photoRestricted:false,user:"観察者の名",photoCredit:"no rights reserved",
    photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${i+1}/small.jpg`,
  }));
  const index={list,byId:new Map(list.map(o=>[o.id,o])),byName:new Map(list.map(o=>[o.name,[o]])),
    volumesByName:new Map(list.map(o=>[o.name,"Aves"]))};
  const j={index,available:()=>true,state:()=>"registered",data:{review:{}}};
  const s={queue:[{id:1,options:["乙","甲"]}],i:0,correct:0,mode:"quiz"};
  return {s,render:()=>reviewPage(j,()=>true,s)};
}

test("写真練習では、見せる名前を変えても選択肢の順と採点用の名前を変えない",()=>{
  assert.equal(getLanguage(),"en");
  setTaxonNames({1:{en:"A & B"},2:{en:"C < D"}});
  const {s,render}=example();
  const html=render();
  assert.match(html,/data-answer="0"[^>]*>C &lt; D</);
  assert.match(html,/data-answer="1"[^>]*>A &amp; B</);
  assert.match(html,/<bdi translate="no">観察者の名<\/bdi>/);
  assert.doesNotMatch(html,/<h3|data-name=/);
  Object.assign(s.queue[0],{done:true,wrong:"乙"});
  assert.match(render(),/<h3[^>]*>A &amp; B<\/h3>/);
  assert.match(render(),/選んだ名前\s*<bdi[^>]*>C &lt; D</);
  assert.deepEqual(s.queue[0].options,["乙","甲"]);
});

test("訳した名前が同じなら学名で区別し、振り返りにも同じ名前を載せる",()=>{
  setTaxonNames({1:{en:"Same"},2:{en:"Same"}});
  const {s,render}=example();
  assert.match(render(),/data-answer="0"[^>]*>Specimen 2</);
  assert.match(render(),/data-answer="1"[^>]*>Specimen 1</);
  s.queue[0].done=true;
  assert.match(render(),/<h3[^>]*>Specimen 1</);
  s.i++;
  assert.match(render(),/data-name="甲"[\s\S]*<b[^>]*>Specimen 1</);
});

test("写真練習の入口とやり直しに、対応する全言語の訳がある",()=>{
  const keys=["どの子か覚えてる？","分類を選ぶ","全分冊","今の季節の一枚を思い出す",
    "写真から名前を選ぶ","名前を隠して思い出す","一部分だけで見分ける","もう一度練習する",
    "写真を選び直す","練習を選び直す","振り返る","この写真を飛ばす","シオリさんと復習。1回5問まで。"];
  for(const k of keys) {
    assert.equal(messages[k]?.length,6,k);
    assert.ok(messages[k].every(s=>s.trim()),k);
  }
  for(const name of Object.values(volumes))assert.ok(messages[name]?.[0],name);
});

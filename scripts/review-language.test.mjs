import {test,after} from "node:test";
import assert from "node:assert/strict";

// このテストの中だけ、英語で再開したときと同じ辞書を使う。
const before=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
  getItem:key=>key==="rakuno-language" ? "en" : null,
}});
after(()=>before ? Object.defineProperty(globalThis,"localStorage",before) : Reflect.deleteProperty(globalThis,"localStorage"));
const {reviewPage}=await import("../src/observations/field-review.js");
const {getLanguage,setTaxonNames,placeName,monthName,t}=await import("../src/locale/i18n.js");
const {messages,koEs}=await import("../src/locale/translations.js");
const {volumes}=await import("../src/progress/field-index.js");

test("依頼主に会う場所と生き物の目印で、号館番号・別館・周りの道を区別する",async()=>{
  assert.equal(placeName("A4号館"),"Building A4");
  assert.equal(placeName("学生会館別館"),"Student Center Annex");
  assert.equal(placeName("学生会館別館近くの道"),"Path near Student Center Annex");
  assert.equal(placeName("C2号館近くの林"),"Woods near Building C2");
  assert.equal(placeName("C2号館の近く"),"Near Building C2");
  assert.equal(placeName("酪農学園本館付近"),"Near Rakuno Gakuen Main Hall");
  assert.equal(placeName("C2号館付近"),"Near Building C2");
  assert.equal(placeName("場所が未登録"),"Campus location");
  const {readFile}=await import("node:fs/promises");
  const {npcs}=JSON.parse(await readFile(new URL("../data/quests.json",import.meta.url),"utf8"));
  for(const n of npcs)for(const site of [n.spotName,...(n.near||[])].filter(Boolean)){
    assert.notEqual(placeName(site),"Campus location",site);
  }
});

test("初回の行き先と野帳の目標を六言語で案内し、月や距離の入る箇所を保つ",async()=>{
  const {firstWalkText}=await import("../src/locale/first-walk-text.js");
  const {firstQuestHint}=await import("../src/observations/quest-limit.js");
  const {rewardProgress}=await import("../src/walk/walk-rewards.js");
  const {steps}=rewardProgress({count:1,collection:{total:624,got:1}});
  const keys=new Set(Object.keys(firstWalkText));
  for (const walk of [{seen:false},{seen:true},{event:true}]) {
    for (const inMenu of [false,true]) keys.add(firstQuestHint(walk,inMenu));
  }
  for(const {label,gift,hint} of steps) for(const key of [label,gift,hint]) if (key) keys.add(key);
  for(const key of keys) {
    // 既存の技のうち、韓国語とスペイン語だけ別の辞書にあるものもある。
    const entry=messages[key] || [];
    const labels=[...entry.slice(0,4),...(koEs[key] || entry.slice(4))];
    assert.equal(labels.length,6,key);
    for(const text of labels){
      assert.ok(text.trim(),key);
      assert.deepEqual(text.match(/{\w+}/g)?.sort(),key.match(/{\w+}/g)?.sort(),key);
    }
  }
  assert.equal(monthName(12),"December");
  assert.equal(monthName(0),t("観察月不明"));
  assert.equal(t("「{name}」は{month}に学内で見つかったんだよ。", {name:"Siberian Birch",month:monthName(5)}),
    "Someone spotted Siberian Birch on campus in May.");
});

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

test("クエストの入口、目印と報告先を6言語で示し、名前や距離を落とさない",()=>{
  for(const key of ["お願いをひとつ叶えよう","話を聞く","印を開く","話すをタップ","近くでクリック",
    "相手に E で報告","話して報告","次の依頼を選ぶ","通常の依頼","依頼主を選ぶ　{v0}人","特別な依頼",
    "研究プロジェクト","季節の依頼","練習・クイズ・対戦の受付","手がかり","地図で黄色い円を見る",
    "最寄りの目印まで 約{v0}m","いちばん近い目印まで 約{v0}m","探しにくさ {v0} / {v1}",
    "{place}の近く","依頼：{name}（「{place}」のそば）","見つけた！「{place}」のそばの{name}に報告しよう",
    "報告先へ案内","分類（日本語）","和名は{n}文字","最後の文字","写真の一部"]) {
    assert.equal(messages[key]?.length,6,key);
    for(const text of messages[key]){
      assert.ok(text.trim(),key);
      assert.deepEqual(text.match(/{\w+}/g)?.sort(),key.match(/{\w+}/g)?.sort(),key);
    }
  }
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

test("発見の手紙を英語で開いても名前を保ち、退出後は返信を待たせない",async()=>{
  const {teamPage}=await import("../src/exploration/group-page.js");
  const net={myId:"me",groupKey:"g",groupSize:1,groupIds:["friend"]};
  const notes=[{id:1,from:"friend",replies:{}},{id:2,from:"me",replies:{friend:1}}];
  const ctx={net:()=>net,live:{notes},person:()=>"リス<秋>",ui:{position:()=>({x:0,z:0})},
    archive:{item:id=>id?{iconic:"Aves",date:"2026-03-02",x:30,z:0}:null},
    state:{filter:2,picks:[]},value:1,level:0};
  const inbox=()=>teamPage(ctx,"inbox");
  assert.match(inbox(),/Invitation from リス&lt;秋&gt;/);
  assert.match(inbox(),/リス&lt;秋&gt; “Save for later”/);
  assert.match(inbox(),/Birds · Month 3 · E of here/);
  net.groupSize=0;
  net.groupIds=[];
  assert.match(inbox(),/リス&lt;秋&gt; \(left the group\)/);
  assert.match(inbox(),/only one in the group/);
  assert.doesNotMatch(inbox(),/Invitation from|Waiting for replies|リス<秋>/);
  for(const key of ["向かう","あとで見る","今回は見送り","送り主は班を抜けました。","今は班に自分だけです",
    "{name}（退出済み）","{name}からのお誘い","{name}「{reply}」","ここから{direction}の方","{n}月の写真"]) {
    assert.equal(messages[key]?.length,6,key);
    for(const text of messages[key]) {
      assert.ok(text.trim(),key);
      assert.deepEqual(text.match(/{\w+}/g)?.sort(),key.match(/{\w+}/g)?.sort(),key);
    }
  }
});

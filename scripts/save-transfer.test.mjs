import test from "node:test";
import {readProgress,writeProgress,unsaved,saveWarnings,progressStorage} from "../src/progress/write.js";
import {practiceBest} from "../src/games/tag/practice-record.js";
import {protectRestoredBook} from "../src/progress/save-vault.js";
import assert from "node:assert/strict";
import {
  collectSave, makeFile, readFileSave, applySave, rotate, summarize, saveKind, compareSave, checkSection,
  rollbackPoint, rollbackValues,
} from "../src/progress/save-data.js";

function memory(seed={}) {
  const data = new Map(Object.entries(seed));
  return {get length(){return data.size;},key:n=>[...data.keys()][n],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k), dump:()=>Object.fromEntries(data)};
}
const progress = {
  fieldbook1:JSON.stringify({シラカンバ:{t:1700100000011,n:1,o:325,npc:"shiori"},シジュウカラ:{t:0,n:1,npc:"birds"}}),
  quests3:JSON.stringify({spring:{birds:{done:["シジュウカラ"],active:"ハクセキレイ",found:false}}}),
  avatarStyle:"junkan", "rakuno-wardrobe-presets":JSON.stringify([{style:"kango",title:"お気に入り"}]),
  "walk-notes-v1":JSON.stringify({dates:{325:["2026-03-21"]},seen:{325:1700100000011}}),
  "tagCourse2.campus.swoop":JSON.stringify({ms:1180,path:[[100,0,0,1,0]]}),
  "walkHelp1.book":"1", walkPracticeBest1:'[["campus/normal/300",137]]',quizStats1:'{"played":3}',tutorialDone:"1",
};
const secret={devMode:"not-for-transfer",online:'{"name":"共有しない","on":true}',"online-fields":"{}",
  "rakuno-peer-key":"private",exhibitKey:"private",unknown:"x",inputMode:"pc"};
const stamp=1750000000000;
test("復元した野帳は本人だけに見える。散歩中の表示と名前は保ち、復元を取り消すときだけ公開範囲も戻す",()=>{
  for(const access of ["self","all","group"]){
    const local={...secret,"online-fields":JSON.stringify({access,count:true,look:false,activity:true})};
    const store=memory(local),cancel=protectRestoredBook(store);
    assert.deepEqual(JSON.parse(store.getItem("online-fields")),{access:"self",count:true,look:false,activity:true});
    assert.equal(store.getItem("online"),local.online);
    assert.deepEqual(collectSave(store).values,{});
    cancel?.();
    assert.deepEqual(store.dump(),local);
  }
  const store=memory({"online-fields":'{"access":"group"}'});
  store.setItem=()=>{};
  assert.throws(()=>protectRestoredBook(store),/公開範囲/);
});
test("端末が記録の読み取りを拒否しても今の散歩を書き出せる",t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,"localStorage",prior);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw new Error("no access");}});
  const store=progressStorage();
  assert.equal(store.getItem("fieldbook1"),null);
  assert.equal(writeProgress(progress,store),false);
  assert.equal(store.getItem("fieldbook1"),progress.fieldbook1);
  const text=makeFile(collectSave(store,unsaved()).values);
  assert.deepEqual(readFileSave(text).values,progress);
  assert.equal(writeProgress(progress,memory()),true);
  assert.deepEqual(unsaved(),{});
});
test("復元の途中で記録が壊れたときは端末に書き戻さない。修復前の原文と空だった端末は復元できる",()=>{
  for(const raw of [progress,{...progress,shiori:"{"},{}]){
    assert.deepEqual(rollbackValues(structuredClone(rollbackPoint(raw))),raw);
  }
  assert.deepEqual(rollbackValues(progress),progress);
  const cut=structuredClone(rollbackPoint(progress));
  delete cut.raw.avatarStyle;
  const loop={};loop.quests3=loop;
  for(const invalid of [cut,{},null,[],42,"",[{data:""}],secret,rollbackPoint(secret),{raw:loop},
    {avatarStyle:1n},{raw:{avatarStyle:""}},{avatarStyle:false}]){
    assert.equal(rollbackValues(invalid),null);
  }
});
test("進捗の保存に失敗しても未保存分を書き出せる。再保存したら警告が消える",()=>{
  const store=memory(progress);
  const write=store.setItem;
  let warnings=0;
  saveWarnings.addEventListener("failure",()=>warnings++,{once:true});
  store.setItem=(k,v)=>{if(k==="fieldbook1")throw Error("full");write(k,v);};
  const changes={quests3:"{}",fieldbook1:"{}"};
  assert.equal(writeProgress(changes,store),false);
  assert.deepEqual(store.dump(),progress);
  assert.deepEqual(collectSave(store,unsaved()).values,{...progress,...changes});
  assert.equal(warnings,1);
  store.setItem=write;
  assert.equal(writeProgress(changes,store),true);
  assert.deepEqual(unsaved(),{});
});
test("保存できなくても続けて練習する間は最高点を覚え、ファイルにも残せる",t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,"localStorage",prior);
    else delete globalThis.localStorage;
  });
  const store=memory(progress),blocked={...store,setItem(){throw Error("full");}};
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:blocked});
  const play=pts=>practiceBest("campus","normal",300,pts);
  assert.equal(play(151),137);
  assert.equal(play(148),151);
  assert.equal(play(170),151);
  const file=readFileSave(makeFile(collectSave(store,unsaved()).values));
  assert.deepEqual(JSON.parse(file.values.walkPracticeBest1),[["campus/normal/300",170]]);
  assert.equal(readProgress("walkPracticeBest1"),file.values.walkPracticeBest1);
  assert.ok(writeProgress(unsaved(),store));
  assert.equal(play(),170);
  assert.deepEqual(unsaved(),{});
});
test("旧形式をそのまま移し、通信・開発権限・入力機器や別アプリは変更しない",()=>{
  const store=memory({...progress,...secret});
  const {values,broken}=collectSave(store);
  assert.deepEqual(broken,[]);
  assert.deepEqual(values,progress);
  const text=makeFile(values,stamp);
  assert.doesNotMatch(text,/private|not-for-transfer|共有しない/);
  const file=readFileSave(text);
  assert.equal(file.at,stamp);
  assert.equal(summarize(file.values).species,2);
  const dest=memory({...secret,goList:"[]", "tagCourse1.campus.hunt":'{"ms":55,"path":[]}'});
  applySave(dest,file.values);
  assert.deepEqual(dest.dump(),{...progress,...secret});
  applySave(dest,file.values);
  assert.deepEqual(dest.dump(),{...progress,...secret});
});
test("班の通信再開に使う情報は持ち出さず、一人で遊ぶビンゴや現地メモを残す",()=>{
  const bag={mine:{mode:"solo"},lastTeam:{round:"last-round"},lastUser:"private-id",teamHand:{x:"team-id"},dates:{7:["2025-12-01"]}};
  const result=collectSave(memory({"walk-notes-v1":JSON.stringify(bag)}));
  assert.deepEqual(JSON.parse(result.values["walk-notes-v1"]),{mine:bag.mine,dates:bag.dates});
});
test("壊れたページを捨てずに検出し、読めるページも取り出せる",()=>{
  const store=memory({...progress,quests3:"{",shiori:"null",npcGifts:"[null]"});
  const {broken,values}=collectSave(store);
  assert.deepEqual(broken.sort(),["npcGifts","quests3","shiori"]);
  assert.equal(values.fieldbook1,progress.fieldbook1);
  assert.equal(store.getItem("quests3"),"{");
  assert.equal(store.getItem("shiori"),"null");
  assert.equal(saveKind("devMode"),undefined);
});
test("別ゲーム・未来の版・途中で切れたファイル・中身の変更・空データを弾く",()=>{
  const text=makeFile(progress,stamp);
  for (const x of ["",text.slice(0,-1),text.replace("シラカンバ","別の名前"),"{}",'{"__proto__":{}}',
    JSON.stringify({...JSON.parse(text),version:99}), JSON.stringify({...JSON.parse(text),game:"?"})]){
    assert.throws(()=>readFileSave(x));
  }
  for(const values of [{},{devMode:"1"},{walkPracticeBest1:"true"},{quests3:'{"spring":{"birds":{"done":123}}}'},
    {avatarStyle:'<img onerror=alert(0)>'},{fieldbook1:'{"__proto__":{}}'},{fieldbook1:'{"鳥":null}'},
    {shiori:'{"constructor":{"prototype":true}}'},{goList:'["<iframe>"]'},{questMet:'[{}]'}]){
    assert.throws(()=>makeFile(values));
  }
});
test("自由に名付けた表紙とコーデ、手紙の返事に記号を含んでも、文字のまま行き来できる",()=>{
  const word="Spring < Summer",reply="翼の角度は L < R かな？";
  const values={
    "rakuno-fieldbook-presets":JSON.stringify([{name:word,cover:{color:"green",x:20,y:50}}]),
    "rakuno-wardrobe-presets":JSON.stringify([{title:word,style:"junkan"}]),
    "walk-notes-v1":JSON.stringify({pairs:{"5.7":{letter:true,ids:[5,7],answer:reply,marks:{5:[20,70],7:[50,55]}}}}),
  };
  const {broken}=collectSave(memory(values));
  assert.deepEqual(broken,[]);
  assert.deepEqual(readFileSave(makeFile(values)).values,values);
  for(const [key,obj] of [
    ["rakuno-fieldbook-presets",[{name:word,cover:{photo:"javascript:foo"}}]],
    ["rakuno-wardrobe-presets",[{title:{title:word}}]],
    ["walk-notes-v1",{other:{pairs:{"5.7":{answer:word}}}}],
  ])assert.equal(checkSection(key,JSON.stringify(obj)),false);
});
test("一部の書き込み後に容量不足となっても、削除済みの項目も含めて戻す",()=>{
  const original={...progress,...secret};
  const store=memory(original);
  const write=store.setItem;
  store.setItem=(k,v)=>{if(k==="goList" && v!=="[]")throw Error("quota");write(k,v);};
  assert.throws(()=>applySave(store,{fieldbook1:"{}",shiori:"{}",goList:'["ヒガラ"]'}));
  assert.deepEqual(store.dump(),original);
  assert.throws(()=>applySave(store,{fieldbook1:'{"a":null}'}));
  assert.deepEqual(store.dump(),original);
});
test("同じ控えは1つ、異なる控えは新しい順に3世代だけ残す",()=>{
  const a={at:1,values:{...progress}},b={at:2,values:{...progress,tutorialDone:"0"}};
  const c={at:3,values:{...progress,avatarStyle:"kankyo"}},d={at:4,values:{...progress,avatarStyle:"jui"}};
  let list=rotate([],a);
  assert.deepEqual(rotate(list,{...a,at:33}),list);
  for(const entry of [b,c,d])list=rotate(list,entry);
  assert.deepEqual(list,[d,c,b]);
  assert.deepEqual(rotate(list,b),[b,d,c]);
  assert.equal(compareSave(progress,{...progress}),true);
  assert.equal(compareSave(progress,d.values),false);
  assert.equal(checkSection("goList","[]"),true);
});

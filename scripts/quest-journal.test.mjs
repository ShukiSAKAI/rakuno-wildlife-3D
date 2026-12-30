import {test} from "node:test";
import assert from "node:assert/strict";
import {activeTotal,ordinaryTotal,limitActive,isManualPause,resumeBlock,pauseQuest,resumeQuest,reservedNames}
  from "../src/observations/quest-limit.js";
import {matchingDiscovery,questJournal,saveQuestChange,clearQuest} from "../src/observations/quest-journal.js";
import {makeFile,readFileSave,checkSection} from "../src/progress/save-data.js";
import {writeProgress,unsaved} from "../src/progress/write.js";
import {formatMessage} from "../src/locale/format-message.js";

const quest=(active,at=10,extra={})=>({active,at,done:[],found:false,...extra});
const full=()=>Object.fromEntries(Array.from({length:5},(_,i)=>["owner"+i,quest("依頼"+i,i+1)]));
const manual={eligible:true,manual:true};
const ordinary={eligible:true};

test("通常の依頼が5件のときも、物語と発見済みの依頼が残る",()=>{
  const root={...full(),past:quest("以前",0),story:quest("物語",0,{story:"物語"})};
  for(let i=0;i<9;i++)root["ready"+i]=quest("報告"+i,i,{found:true,fo:i+10,answers:["目印"]});
  const before=structuredClone(root);
  assert.equal(ordinaryTotal(root),6);
  assert.deepEqual(limitActive(root,5),["以前"]);
  assert.equal(ordinaryTotal(root),5);
  assert.equal(activeTotal(root),15);
  for(const [key,row] of Object.entries(root))if(key!=="past")assert.deepEqual(row,before[key]);
  assert.equal(isManualPause(root.past),false);
  assert.equal(resumeBlock(root,root.past,5,ordinary),"full");
  root.owner1.found=true;
  assert.equal(ordinaryTotal(root),4);
  assert(resumeQuest(root,root.past,5,ordinary));
  assert.equal(ordinaryTotal(root),5);
});

test("旧版の56件を整理しても全件を残し、手動と自動の休止を区別する",()=>{
  const root=Object.fromEntries(Array.from({length:56},(_,i)=>["npc"+i,quest("記録"+i,i)]));
  assert.equal(limitActive(root,5).length,51);
  assert.equal(reservedNames(root).size,56);
  assert.equal(ordinaryTotal(root),5);
  assert(pauseQuest(root.npc55,true));
  assert(!resumeQuest(root,root.npc55,5,ordinary));
  assert(resumeQuest(root,root.npc1,5,ordinary));
  assert(!resumeQuest(root,root.npc55,5,manual));
  assert.equal(isManualPause(root.npc55),true);
  assert.deepEqual(limitActive(root,5),[]);
});

test("発見後に中断して書き出し、探索5件のまま手動で再開できる",()=>{
  const entry=quest("ツグミ",537,{
    done:["ヒバリ"],found:true,fo:24,foundMedia:42,answers:["色","模様"],
    trail:{kind:"relay",name:"ツグミ",step:1,refs:[{id:18,media:22},{id:24,media:42}]},
    sh:[10,7,13],hint:true,challenge:"hard"
  });
  const prior=structuredClone(entry);
  assert(pauseQuest(entry,true));
  const values={quests3:JSON.stringify({winter:{...full(),birds:entry},summer:{other:quest("鳥")}}),
    notice1:JSON.stringify({ツグミ:"color"})};
  const restored=readFileSave(makeFile(values)).values;
  assert.deepEqual(restored,values);
  const {winter}=JSON.parse(restored.quests3);
  assert.equal(ordinaryTotal(winter),5);
  assert.equal(resumeBlock(winter,winter.birds,5,ordinary),"manual");
  assert(!resumeQuest(winter,winter.birds,5,ordinary));
  assert(resumeQuest(winter,winter.birds,5,manual));
  assert.deepEqual(winter.birds,prior);
  assert.equal(ordinaryTotal(winter),5);
});

test("担当違い、季節違い、同じ生き物との重複、条件外の依頼は再開しない",()=>{
  const root={a:quest("ツグミ"),b:quest("ツグミ")};
  assert(pauseQuest(root.a,true));
  assert(reservedNames(root).has("ツグミ"));
  assert.equal(resumeBlock(root,root.a,5,manual),"same");
  assert(!resumeQuest({},root.a,5,manual));
  assert(!resumeQuest(root,structuredClone(root.a),5,manual));
  delete root.b;
  assert(!resumeQuest(root,root.a,5,{eligible:false,manual:true}));
  assert(!resumeQuest(root,root.a,-1,manual));
  assert(!resumeQuest(root,root.a,5));
  assert(isManualPause(root.a));
  assert(resumeQuest(root,root.a,5,manual));
  assert(!pauseQuest({active:"鳥",paused:"別の鳥"},true));
  assert.deepEqual(limitActive({a:{active:"鳥",paused:"別の鳥"}},0),[]);
  assert.equal(ordinaryTotal({x:null,y:"",z:{active:23}}),0);
});

test("進行中の物語を通常の依頼と入れ替えず、旧版の自動休止は通常5件でも戻す",()=>{
  const story=quest("木",123,{story:"木"});
  assert(!pauseQuest(story,true));
  assert(pauseQuest(story));
  const root={...full(),story};
  assert(resumeQuest(root,story,5,ordinary));
  assert.equal(ordinaryTotal(root),5);
});

test("手動中断の印は依頼名と一致し、保存する写真の番号は正の整数",()=>{
  const s=quest("アオジ");
  assert(pauseQuest(s,true));
  const valid=extra=>checkSection("quests3",JSON.stringify({all:{a:{...s,...extra}}}));
  assert(valid({foundMedia:12}));
  for(const bad of [{manualPause:true},{manualPause:"別の鳥"},{active:"アオジ"},{foundMedia:0},{foundMedia:3.14}])
    assert(!valid(bad));
});

test("取り消しは個々の依頼の情報だけを消し、これまでの報告と親しさを守る",()=>{
  const row=quest("鳥",5,{done:["花"],as:2,hint:true,fo:9,foundMedia:42,found:true,
    trail:{name:"鳥",step:1},answers:[1,2],answer:4,sh:[1,2,3]});
  assert(pauseQuest(row,true));
  clearQuest(row);
  assert.deepEqual(row,{done:["花"],as:2,hint:false,active:null,found:false});
});

test("元の写真を照合できないときや苦手な分類のときは報告を保留する",()=>{
  const s=quest("鳥",12,{found:true,fo:7,foundMedia:3});
  const field={byId:new Map()};
  const matches=(flags=[])=>matchingDiscovery(s,"鳥",field,{},new Set(flags));
  assert(!matches());
  field.byId.set(7,{id:7,name:"別種",group:"Aves"});
  assert(!matches());
  field.byId.get(7).name="鳥";
  assert(!matches(["Aves"]));
  assert(!matches());
  assert(matchingDiscovery(quest("鳥"),"鳥",field,{},new Set()));
});

test("入れ替え途中の失敗と容量不足で、片方だけが休止しない",()=>{
  const root=full();
  root.a=quest("別の依頼",22,{trail:{step:1},answers:["目印"]});
  pauseQuest(root.a,true);
  const rows=[root.owner0,root.a],before=structuredClone(rows),answers=root.a.answers;
  const move=()=>pauseQuest(root.owner0,true)&&resumeQuest(root,root.a,5,manual);
  assert.equal(saveQuestChange(rows,()=>{pauseQuest(root.owner0,true);return false;},()=>assert.fail()),"stale");
  assert.deepEqual(rows,before);
  let failed=true,stored=null;
  const storage={setItem(key,value){if(failed)throw Error("容量不足");stored=value;}};
  const persist=()=>writeProgress({quests3:JSON.stringify({all:root})},storage);
  assert.equal(saveQuestChange(rows,move,persist),"pending");
  assert.deepEqual(rows,before);
  assert.deepEqual(JSON.parse(unsaved().quests3).all,root);
  assert.equal(root.a.answers,answers);
  failed=false;
  assert(persist());
  assert.deepEqual(JSON.parse(stored).all,root);
  assert.deepEqual(unsaved(),{});
  assert.equal(saveQuestChange(rows,move,persist),"saved");
  assert.equal(ordinaryTotal(root),5);
  assert(isManualPause(root.owner0));
  assert.equal(root.a.active,"別の依頼");
  assert.equal(root.a.trail.step,1);
  assert.equal(root.a.answers,answers);
});

function fakeJournal(rows) {
  const people=Object.keys(rows).map(id=>({def:{id}})),st=n=>rows[n.def.id];
  const root={isConnected:true,hidden:false,contains:b=>b===button,querySelectorAll:()=>[],querySelector:()=>null};
  const button={isConnected:true};
  const calls=[],prompts=[];
  const ctx={st,people,esc:String,t:formatMessage,icon:()=>"",max:5,season:()=>"all",manage:()=>true,
    total:()=>ordinaryTotal(rows),who:n=>n.def.id,name:n=>st(n).active||st(n).paused,hint:()=>"再開の案内",
    blocked:n=>resumeBlock(rows,st(n),5,manual),canHold:n=>!!st(n).active&&st(n).story!==st(n).active,
    resume:n=>resumeQuest(rows,st(n),5,manual),confirm:async prompt=>{prompts.push(prompt);return true;},
    notify:text=>calls.push(text),cancel:()=>calls.push("cancel"),clearNotice:()=>{},refresh:()=>{},
    persist:()=>{calls.push("save");return true;}};
  const journal=questJournal(root,ctx);
  return {ctx,button,journal,calls,prompts,people};
}

test("依頼一覧は探索中、報告待ち、物語、手動中断、自動休止を区別する",()=>{
  const rows={...full(),r:quest("報告",8,{found:true}),s:quest("物語",9,{story:"物語"}),p:quest("木"),a:quest("花")};
  pauseQuest(rows.p,true);pauseQuest(rows.a);
  const {people,journal}=fakeJournal(rows);
  const active=people.filter(n=>rows[n.def.id].active);
  const paused=people.filter(n=>rows[n.def.id].paused).map(n=>({n,name:rows[n.def.id].paused}));
  const nav=journal.navigation(active,paused);
  for(const name of ["探索中","報告待ち","物語","中断・休止","5/5"])assert(nav.includes(name));
  const parked=journal.parked();
  assert.match(parked,/自分で中断/);
  assert.match(parked,/自動休止/);
  assert.equal((parked.match(/data-swap-hold/g)||[]).length,10);
  assert.doesNotMatch(parked,/data-swap-hold="[rs]"/);
});

test("確認を断った場合、確認中の季節変更や画面の切り替えでは何も保存しない",async()=>{
  for(const stop of ["cancel","season","closed","found","new"]){
    const rows=full();
    const {ctx,button,people,journal,calls}=fakeJournal(rows);
    ctx.confirm=async()=>{
      if(stop==="season")ctx.season=()=>"winter";
      if(stop==="closed")button.isConnected=false;
      if(stop==="found")rows.owner0.found=true;
      if(stop==="new")rows.owner0.at++;
      return stop!=="cancel";
    };
    await journal.change(people[0],"hold",button);
    assert.deepEqual(calls,[]);
    assert.equal(rows.owner0.active,"依頼0");
  }
});

test("満杯でも確認後に入れ替え、発見済みは空きを使わず再開し、確認してから取り消す",async()=>{
  const rows={...full(),a:quest("入替"),b:quest("報告",23,{found:true,fo:14})};
  pauseQuest(rows.a,true);pauseQuest(rows.b,true);
  const {button,people,journal,prompts,calls}=fakeJournal(rows);
  await journal.change(people[5],"swap",button,people[0]);
  assert.match(prompts[0].body,/依頼0.+入替/);
  assert.equal(rows.a.active,"入替");
  assert(isManualPause(rows.owner0));
  await journal.change(people[6],"resume",button);
  assert.equal(rows.b.active,"報告");
  assert.equal(ordinaryTotal(rows),5);
  await journal.change(people[6],"hold",button);
  assert.match(prompts[1].body,/発見と回答は残ります/);
  assert.equal(rows.b.fo,14);
  await journal.change(people[6],"drop",button);
  assert.match(prompts[2].body,/発見と回答が消えます/);
  assert.equal(prompts[2].danger,true);
  assert.equal(calls.filter(x=>x==="cancel").length,1);
  assert(!rows.b.paused);
});

test("探索と報告待ちの案内は全言語で依頼名や件数を保つ",async()=>{
  const {messages}=await import("../src/locale/translations.js");
  for(const key of [
    "探索中",
    "報告待ち",
    "物語",
    "中断・休止",
    "依頼を探す",
    "再開するには中断する依頼を選んでください",
    "中断する",
    "自分で中断",
    "自動休止",
    "報告待ちの依頼は探索中の件数に含みません。",
    "物語の依頼は探索中の件数に含みません。",
    "自分で中断した依頼は「再開」で続けられます。",
    "中断しても写真と回答は残ります。",
    "「{name}」を中断しますか？",
    "発見と回答は残ります。再開すると報告できます。",
    "ほかの依頼を1件受けられます。写真と回答は残ります。",
    "続ける",
    "「{name}」を取り消しますか？",
    "この依頼の発見と回答が消えます。野帳の記録と控えた写真は残ります。",
    "この依頼の進み具合と回答が消えます。野帳の記録と控えた写真は残ります。",
    "依頼を入れ替えますか？",
    "「{old}」を中断して「{next}」を再開します。写真と回答は残ります。",
    "保存できなかったので、依頼は元のままです。端末の空き容量を確認してください。",
    "依頼を取り消しました。",
    "中断しました。クエストの「中断・休止」から再開できます。",
    "再開しました。報告できます。",
    "依頼を再開しました。",
    "依頼一覧を開く",
    "探索中の依頼は{n}件までです。生き物を見つけるか、依頼を中断すると次の依頼を受けられます。",
    "同じ生き物の依頼を報告すると再開できます。",
    "今は対象の写真を確認できません。進み具合は残ります。",
    "もう見つけています。再開すると報告できます。",
    "写真と回答を残したまま、続きから探せます。",
    "依頼を{count}件、自動で休止しました。空きができたら「クエスト」から再開できます。",
    "ほかの季節の依頼",
    "中断した依頼を確認する",
    "いまは5件を探索中です。",
    "5件探索中",
    "「クエスト」で依頼を確認できます。探索中の依頼は5件までです。報告待ちの依頼は探索中の件数に含みません。"
  ]) {
    assert.equal(messages[key]?.length,6,key);
    for(const text of messages[key]){
      assert.ok(text.trim(),key);
      assert.deepEqual(text.match(/{\w+}/g)?.sort(),key.match(/{\w+}/g)?.sort(),key);
    }
  }
});

test("旧版の控えと現在の写真が一致するときだけ同じ記録で報告できる",async()=>{
  const {readFileSync}=await import("node:fs");
  const {mediaOf}=await import("../src/exploration/records.js");
  const {observations}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url),"utf8"));
  const record=observations.find(o=>mediaOf(o)>0);
  assert(record);
  const media=mediaOf(record),s=quest(record.name,20,{found:true,fo:record.id});
  const field={byId:new Map([[record.id,record]])};
  const match=ledger=>matchingDiscovery(s,s.active,field,ledger,new Set());
  assert(match({seen:{[s.fo]:{media}}}));
  assert(!match({held:{[s.fo]:{media:media+1}}}));
  s.foundMedia=media;
  assert(match({}));
  s.foundMedia++;
  assert(!match({}));
});

test("地図から戻ると元の一覧が開き、報告待ちの表示中に探索中の行は操作できない",()=>{
  const rows={...full(),bird:quest("報告",12,{found:true})};
  const {ctx,people}=fakeJournal(rows);
  const groups=["search","ready","paused"].map(questGroup=>({dataset:{questGroup},
    setAttribute(k,v){this[k]=v;}}));
  const tasks=["search","ready","paused"].map(questState=>({dataset:{questState}}));
  const root={hidden:true,
    querySelectorAll:selector=>selector==="[data-quest-group]"?groups:selector==="[data-quest-state]"?tasks:[],
    querySelector:()=>null};
  const journal=questJournal(root,ctx);
  journal.navigation(people,[]);
  journal.connect();
  root.hidden=false;
  assert.equal(groups[1]["aria-pressed"],"true");
  assert.deepEqual(tasks.map(t=>t.hidden),[true,false,true]);
  groups[0].onclick();
  const restore=journal.remember();
  groups[1].onclick();
  restore();
  assert.equal(groups[0]["aria-pressed"],"true");
  assert.deepEqual(tasks.map(t=>t.hidden),[false,true,true]);
});

test("取り消し後の保存に失敗すると依頼を復旧し、物語の取り消しを呼ばない",async()=>{
  const rows=full(),before=structuredClone(rows);
  const {ctx,people,button,journal,calls}=fakeJournal(rows);
  let attempts=0;
  ctx.persist=()=>++attempts===2;
  await journal.change(people[0],"drop",button);
  assert.equal(attempts,2);
  assert.deepEqual(rows,before);
  assert.equal(calls.length,1);
  assert.match(calls[0],/元のまま/);
});


test("中断中の控えを開いても名前は明かさず、再開前には報告できない",async()=>{
  const {readLetter}=await import("../src/observations/people/connections.js");
  const n={def:{id:"minori"}},root={minori:quest("鳥",17,{found:true})};
  const ctx={st:()=>root.minori,season:()=>"all",visible:()=>true,allow:()=>true};
  const letter={kind:"notice",who:n.def.id,name:"鳥",season:"all",reference:17};
  const read=changes=>readLetter({...letter,...changes},n,ctx);
  const original=structuredClone(root);
  assert.equal(read().open,true);
  assert.equal(read().paused,false);
  assert(pauseQuest(root.minori,true));
  const before=structuredClone(root);
  assert.equal(read().paused,true);
  assert.equal(read().open,false);
  assert.equal(read().available,false);
  assert.equal(read().lines.join("").includes(letter.name),false);
  assert.deepEqual(root,before);
  for (const patch of [{reference:16},{season:"summer"},{name:"花"}]) {
    assert.equal(read(patch).paused,false);
    assert.equal(read(patch).open,false);
  }
  assert(resumeQuest(root,root.minori,5,manual));
  assert.deepEqual(root,original);
  assert.equal(read().open,true);
  assert.equal(read().paused,false);
});

test("探索が5件でも自分で控えた写真は受けられ、共有だけの写真や中断中の依頼は二重に受けられない",async()=>{
  const {readFileSync}=await import("node:fs");
  const {connectParked}=await import("../src/observations/request-pages.js");
  const {fieldIndex}=await import("../src/progress/field-index.js");
  const {fieldLedger}=await import("../src/progress/field-ledger.js");
  const {observations}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url),"utf8"));
  const field=fieldIndex(observations.map((o,i)=>({...o,x:i,z:0}))),ledger=fieldLedger(field,()=>({}));
  const o=field.byId.values().next().value;
  const rows=full(),person={};
  let paused=false;
  const ctx={
    desk:()=>({person,busy:paused,paused}),who:()=>"依頼主",where:()=>"並木道",list:()=>[o],
    full:record=>ordinaryTotal(rows)>=5&&!ledger.entry("seen",record),
  };
  const draw=key=>{
    const body={querySelectorAll:()=>[],querySelector:()=>null};
    const pane={open:true,dataset:{saved:key},querySelector:()=>body};
    connectParked({querySelectorAll:()=>[pane]},ctx,()=>{});
    return body.innerHTML;
  };
  ledger.share(o);
  assert.doesNotMatch(draw("shared"),/rq-start/);
  ledger.openNearby(o,2,20);
  assert(ledger.hold(o));
  assert.match(draw("held"),/rq-start/);
  paused=true;
  const stopped=draw("held");
  assert.doesNotMatch(stopped,/rq-start/);
  assert.match(stopped,/中断・休止/);
});

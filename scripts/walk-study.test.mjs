import test from "node:test";
import assert from "node:assert/strict";
import { samplePhoto } from "./photo-fixture.mjs";
import {createStudyLog,choicesFor,validStudy,STUDY_KEY} from "../src/study/records.js";
import {readProgress,unsaved,writeProgress} from "../src/progress/write.js";
import {studyPaper} from "../src/study/paper.js";
import {createStudy} from "../src/study/page.js";

// テスト専用。端末や本編の保存先、写真の配信先には触れない。
function setup(n=6) {
  const disk = new Map([["fieldbook1","{}"],["quests3","{}"]]);
  const storage = {getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
  const records = Array.from({length:n},(_,i)=>({
    id:i+1,photo:samplePhoto.replace(/\/\d+\//, "/"+(i+51)+"/"),
    photoRestricted:false,photoCredit:"no rights reserved",obscured:false,user:"author",
    name:"テスト"+i,group:"Aves",iconic:"Aves",sci:"Testus example",taxonId:101+i
  }));
  let time=1700000000000;
  const avoids=[], hidden=new Set();
  const options = {records,storage,avoid:()=>avoids,hidden:()=>hidden,now:()=>++time};
  const log=createStudyLog(options);
  const change = (id,action,value)=>{
    const v=log.snapshot();
    return log.change(v,action,v.pending.find(x=>x.id===id),value);
  };
  const all=()=>records.forEach(o=>log.discover(o));
  return {options,disk,storage,records,log,all,change,avoids,hidden};
}

test("散歩の控えは上限なし。再発見・再開でも日付や選んだ目印を保つ",()=>{
  const {options,records,log,all,change,disk}=setup(128);
  all();
  assert.deepEqual(log.summary(),{pending:128,reported:0,selected:0});
  assert.ok(change(1,"cue","shape"));
  assert.equal(log.discover(records[0]),false);
  assert.equal(log.discover({...records[0]}),false);
  const saved=createStudyLog(options).snapshot();
  assert.equal(saved.pending.at(-1).seen,1700000000001);
  assert.equal(saved.pending.at(-1).cue,"shape");
  assert.equal(saved.pending.length,128);
  assert.doesNotMatch(disk.get(STUDY_KEY),/https:|author|テスト|lat|lng/);
  assert.equal(disk.get("fieldbook1"),"{}");
  assert.equal(disk.get("quests3"),"{}");
});

test("写真の入口は控え・報告を問わず、観察番号と写真番号が一致する一枚だけを開く",()=>{
  const {records,log,change,hidden}=setup();
  const [a,b]=records;
  assert.equal(log.hasPhoto(a),false);
  log.discover(a);
  assert.equal(log.hasPhoto(a),true);
  assert.equal(log.hasPhoto({...a}),true);
  assert.equal(log.hasPhoto({...a,photo:b.photo}),false);
  assert.equal(log.hasPhoto({...b,photo:a.photo}),false);
  assert.equal(log.hasPhoto({...a,private:true}),false);
  assert.equal(log.hasPhoto(null),false);
  assert.ok(change(1,"cue","blue"));
  assert.ok(change(1,"report"));
  assert.equal(log.hasPhoto(a),true);
  hidden.add(a.name);
  assert.equal(log.hasPhoto(a),false);
});

test("特別な依頼は3種。4種目も通常の控えで報告できる。選んだ1種を報告すると1枠空く",()=>{
  const {all,log,change,options}=setup();
  all();
  for (const id of [1,2,3]) assert.ok(change(id,"pick"));
  assert.equal(change(4,"pick"),false);
  assert.equal(change(4,"report"),false);
  assert.ok(change(4,"cue","pattern"));
  assert.ok(change(4,"report"));
  assert.deepEqual(log.summary(),{pending:5,reported:1,selected:3});
  assert.ok(change(1,"cue","color"));
  assert.ok(change(1,"report"));
  assert.deepEqual(log.summary(),{pending:4,reported:2,selected:2});
  assert.ok(change(5,"pick"));
  assert.equal(change(1,"report"),false);
  const {reported,picks}=createStudyLog(options).snapshot();
  assert.deepEqual(reported.map(r=>[r.id,r.special,r.cue]),[[1,true,"color"],[4,false,"pattern"]]);
  assert.deepEqual(picks.map(r=>r.id),[2,3,5]);
});

test("同じ種の別写真・亜種は1枠。入れ替えても両方の目印は残る",()=>{
  const {all,records,log,change}=setup();
  records[1].spId=records[0].taxonId;
  records[2].sci="Testus";
  all();
  assert.ok(change(1,"cue","shape"));
  assert.ok(change(2,"cue","color"));
  assert.ok(change(1,"pick"));
  assert.equal(change(2,"pick"),false);
  assert.ok(change(2,"pick",0));
  assert.equal(log.snapshot().picks[0].id,2);
  assert.equal(change(3,"pick"),false);
  assert.ok(change(3,"cue","pattern"));
  assert.ok(change(3,"report"));
  assert.ok(change(1,"remove",0));
  assert.deepEqual(log.snapshot().pending.filter(x=>x.cue).map(x=>x.cue),["color","shape"]);
});

test("掲載条件や表示設定が変わったら写真と名前を伏せ、下書きは消さない",()=>{
  const {all,log,records,change,hidden,avoids}=setup();
  all();
  assert.ok(change(1,"pick"));
  const before=log.snapshot();
  hidden.add(records[0].name);
  assert.equal(log.snapshot().picks[0],null);
  assert.equal(log.change(before,"cue",before.picks[0],"color"),false);
  assert.equal(log.summary().pending,5);
  hidden.clear();
  avoids.push("Aves");
  assert.equal(log.summary().pending,0);
  avoids.pop();
  assert.equal(log.snapshot().picks[0].id,1);
  for(const [key,value] of Object.entries({geoprivacy:"private",taxon_geoprivacy:"obscured",private:true,
    masked:true,obscured:true,protected:true,revoked:true,sensitive:true,pending:true,hidden:true,excluded:true,
    photoRestricted:true,photoCredit:"all rights reserved",photo:"https://invalid.example/k.jpg"})) {
    const o=records[0],old=o[key];
    o[key]=value;
    assert.equal(log.snapshot().picks[0],null,key);
    assert.equal(change(1,"report"),false);
    o[key]=old;
  }
  assert.equal(log.summary().pending,6);
});

test("写真が差し替わっても古い報告に使わない。別の一枚は改めて見つけてから控える",()=>{
  const {all,log,records,change,options}=setup();
  all();
  assert.ok(change(1,"cue","shape"));
  assert.ok(change(1,"report"));
  records[0].photo=records[0].photo.replace("/51/","/91/");
  assert.equal(log.summary().reported,0);
  assert.ok(log.discover(records[0]));
  assert.equal(log.snapshot().pending[0].cue,"");
  assert.equal(log.snapshot().unavailable,1);
  assert.equal(createStudyLog({...options,records:[...records,records[0]]}).summary().pending,5);
});

test("不明な目印や別写真専用の目印は受け付けない。選び直しは一枚ずつ",()=>{
  const {all,change,log}=setup();
  all();
  assert.ok(choicesFor({id:324694190,media:587736910}).includes("blackWhite"));
  assert.equal(choicesFor({id:324694190,media:587736911}).includes("blackWhite"),false);
  assert.equal(change(1,"cue","blackWhite"),false);
  assert.equal(change(1,"cue","<script>"),false);
  assert.ok(change(1,"cue","shape"));
  assert.ok(change(2,"cue","pattern"));
  assert.ok(change(1,"cue","color"));
  assert.deepEqual(log.snapshot().pending.filter(x=>x.cue).map(x=>x.cue),["pattern","color"]);
});

test("別タブの更新と読めない保存を上書きしない。容量不足でも書き出し用の記録が残る",()=>{
  const {options,records,log,all,storage,disk,change}=setup();
  all();
  const old=log.snapshot();
  assert.ok(change(1,"cue","shape"));
  assert.equal(log.change(old,"cue",old.pending[0],"color"),false);
  disk.set(STUDY_KEY,"broken");
  assert.equal(log.snapshot().damaged,true);
  assert.equal(log.discover(records[0]),false);
  assert.equal(disk.get(STUDY_KEY),"broken");
  disk.delete(STUDY_KEY);
  const blocked=createStudyLog({...options,storage:{getItem:storage.getItem,setItem(){throw Error("full");}}});
  assert.ok(blocked.discover(records[0]));
  assert.ok(blocked.discover(records[1]));
  assert.ok(blocked.snapshot().temporary);
  assert.equal(blocked.summary().pending,2);
  assert.equal(unsaved()[STUDY_KEY],readProgress(STUDY_KEY,storage));
  assert.ok(writeProgress(unsaved(),storage));
  assert.equal(log.snapshot().temporary,false);
  assert.equal(log.summary().pending,2);
});

test("復元は指定した値だけ受け付け、未知の項目、重複、壊れた選択を拒む",()=>{
  const {all,log,change}=setup();
  all();
  assert.ok(change(1,"pick"));
  const raw=log.snapshot().raw;
  assert.ok(validStudy(JSON.parse(raw)));
  for (const mutate of [
    v=>v.photos[0].url="https://example.invalid",v=>v.photos[0].id=-1,v=>v.photos[0].seen=Infinity,
    v=>v.photos[0].cue="other",v=>v.photos[0].reported=v.photos[0].seen,v=>v.photos[0].special=true,
    v=>v.photos.push(v.photos[0]),v=>v.picks.push({...v.picks[0],kind:900}),
    v=>v.picks.push({id:2,media:52,kind:101}),v=>v.picks[0].media=888,v=>v.picks[0].kind=0,
    v=>v.picks.push(...[2,3,4].map(id=>({id,media:id+50,kind:id+100}))),v=>v.v=2
  ]) {
    const data=JSON.parse(raw);
    mutate(data);
    assert.equal(validStudy(data),false);
  }
});

test("写真を出す前に一覧を絞る。ひらがな、カタカナ、学名で探せ、伏せた写真は検索にも出ない",()=>{
  const {all,records,log,hidden}=setup(41);
  const first=records[0];
  first.name="アカゲラ";
  first.sci="Sample unique";
  all();
  const list=(query,page=0)=>studyPaper(log.snapshot(),{tab:"pending",page,query});
  assert.equal((list("").match(/data-ws-thumb/g)||[]).length,12);
  assert.ok(list("").includes("data-ws-page"));
  assert.ok(!list("").includes(first.photo));
  assert.ok(list("",3).includes(first.photo));
  for (const q of ["アカゲラ","あかげら","ｱｶｹﾞﾗ","UNIQUE"]) {
    const mark=list(q);
    assert.ok(mark.includes(first.photo));
    assert.equal((mark.match(/data-ws-thumb/g)||[]).length,1);
  }
  hidden.add(first.name);
  assert.ok(!list("unique").includes(first.photo));
  assert.ok(!list("unique").includes(first.name));
  assert.ok(!list('"><script>').includes("<script>"));
});

test("報告した一枚、選んだ目印、日付、出典を示す。別の写真に差し替えず、相談も非表示にする",()=>{
  const {records,log,change,all}=setup();
  const o=records[0];
  o.date="2022-03-12";
  o.user='撮影者<test>';
  all();
  const render=()=>studyPaper(log.snapshot(),{tab:"pending",id:1,page:0},{consult:()=>"<details>相談</details>"});
  const before=render();
  assert.ok(before.includes("data-ws-photo"));
  assert.ok(before.includes("2022/03/12"));
  assert.ok(before.includes("2023/11/15"));
  assert.ok(before.includes("撮影者&lt;test&gt;"));
  assert.ok(before.includes("CC0"));
  assert.ok(before.includes("相談"));
  assert.ok(change(1,"cue","rounded"));
  assert.ok(change(1,"report"));
  const report=render();
  assert.ok(report.includes("丸いところ"));
  assert.ok(!report.includes('data-ws="report"'));
  assert.ok(report.includes(o.photo));
  o.revoked=true;
  const after=render();
  assert.ok(!after.includes(o.photo));
  assert.ok(!after.includes("相談"));
  assert.ok(!after.includes("丸いところ"));
});

test("入れ替えを決めるまで写真と回答はそのまま。入れ替え後も元の写真に目印が残る",()=>{
  const {all,change,log}=setup();
  all();
  for (const id of [1,2,3]) assert.ok(change(id,"pick"));
  assert.ok(change(1,"cue","dark"));
  const original=log.snapshot();
  const state={tab:"special",page:0,id:4};
  assert.ok(studyPaper(original,state).includes('data-ws="replace"'));
  state.swapping=true;
  assert.equal((studyPaper(original,state).match(/data-ws="swap"/g)||[]).length,3);
  state.replace=0;
  const confirmation=studyPaper(original,state);
  assert.ok(confirmation.includes('data-ws="cancel"'));
  assert.ok(confirmation.includes('data-ws="confirm"'));
  assert.equal(log.snapshot().raw,original.raw);
  assert.ok(change(4,"pick",0));
  assert.deepEqual(log.snapshot().picks.map(r=>r.id),[4,2,3]);
  assert.equal(log.snapshot().pending.find(r=>r.id===1).cue,"dark");
});

test("公開する操作の入口も同じ保存先を使用し、閲覧専用では更新しない",()=>{
  const {options,log,records,disk}=setup();
  const study=createStudy(options);
  assert.equal(typeof study.mount,"function");
  assert.equal(typeof study.open,"function");
  assert.equal(study.hasPhoto(records[0]),false);
  assert.ok(study.discover(records[0]));
  assert.equal(study.hasPhoto(records[0]),true);
  assert.equal(study.summary().pending,log.summary().pending);
  const before=disk.get(STUDY_KEY);
  const readOnly=createStudyLog({...options,canWrite:()=>false});
  assert.equal(readOnly.discover(records[1]),false);
  const snapshot=readOnly.snapshot();
  assert.equal(readOnly.change(snapshot,"cue",snapshot.pending[0],"shape"),false);
  assert.equal(disk.get(STUDY_KEY),before);
});

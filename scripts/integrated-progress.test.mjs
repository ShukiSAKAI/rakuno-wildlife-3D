import test from "node:test";
import assert from "node:assert/strict";
import { samplePhoto } from "./photo-fixture.mjs";
import { collectSave, makeFile, rawSave, readFileSave, rollbackPoint, summarize } from "../src/progress/save-data.js";
import { restoreCopy, savedCopies, startBackups } from "../src/progress/save-vault.js";
import { retrySave, unsaved, writeProgress } from "../src/progress/write.js";
import { fieldLedger, LEAVES_KEY } from "../src/progress/field-ledger.js";
import { fieldIndex } from "../src/progress/field-index.js";
import { createShioriWalk } from "../src/shiori/shiori-walk.js";
import { createStudyLog, STUDY_KEY } from "../src/study/records.js";
import { petKey, readPet, savePet } from "../src/pets/choice.js";

// 旧版の書き出し処理に架空の記録を渡した結果。現行の makeFile で作り直すと互換性の退行を見逃す。
const legacy = {
  fieldbook1:'{"試験鳥":{"o":31,"t":1700000001000,"n":1,"npc":"shiori"},"試験草":{"n":1,"t":0}}',
  quests3:'{"spring":{"birds":{"done":["試験鳥"],"active":"試験草","found":false}}}',
  "walk-notes-v1":'{"dates":{"31":["2022-03-05"]}}',
  playDays:'["2023-11-15"]', tutorialDone:"1", avatarStyle:"junkan",
};
const legacyFile = JSON.stringify({
  game:"ikimono-sanpo", version:1, at:1700000002000, values:legacy, check:"3fc7e980",
});
const records = ["試験鳥","試験草","試験属","試験甲","試験乙","試験丙"].map((name,i)=>({
  id:31+i, name, spId:i===2 ? undefined : 101+i, x:i, z:i,
  photo:samplePhoto.replace(/\/\d+\//, "/"+(71+i)+"/"),
  photoCredit:"no rights reserved", user:"dummy", obscured:false, photoRestricted:false,
}));
const first = records[2];
const time = 1700000010000;
const study = storage=>createStudyLog({records,storage,now:()=>time});
const walk = (storage,obs=records)=>createShioriWalk({storage,obs});
function memory(seed={}) {
  const data=new Map(Object.entries(seed));
  return {
    get length(){return data.size;}, key:i=>[...data.keys()][i], getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k),
  };
}

// 端末の控えをメモリ内に限定。読み取り完了後の追記を含め、取引が完了したときだけ反映する。
function backups(entries) {
  function transaction(){
    const next=new Map(entries), reads=[];
    const store={
      get(key){
        const read={result:structuredClone(next.get(key))};
        reads.push(read);
        return read;
      },
      put:(value,key)=>next.set(key,structuredClone(value)),
      delete:key=>next.delete(key),
    };
    let stopped=false;
    const tx={objectStore:()=>store,abort(){stopped=true;}};
    queueMicrotask(()=>{
      if(stopped)return tx.onabort();
      for(const read of reads)read.onsuccess?.();
      entries.clear();
      for(const [key,value] of next)entries.set(key,value);
      tx.oncomplete();
    });
    return tx;
  }
  return {open(){
    const request={result:{close(){},transaction}};
    queueMicrotask(()=>request.onsuccess());
    return request;
  }};
}
function device(t,seed={},entries=new Map()) {
  const storage=memory(seed);
  for(const [key,value] of Object.entries({localStorage:storage,indexedDB:backups(entries),BroadcastChannel:undefined})) {
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>prior ? Object.defineProperty(globalThis,key,prior) : Reflect.deleteProperty(globalThis,key));
  }
  // 失敗を再現した試験が途中で止まっても次の試験に持ち越さない。
  t.after(()=>writeProgress(unsaved(),memory()));
  return storage;
}

function exportFile(storage) {
  const {values,broken}=collectSave(storage,unsaved());
  assert.deepEqual(broken,[]);
  return makeFile(values,time);
}
function startDiary(storage) {
  const guide=walk(storage);
  guide.begin(true);
  guide.observe(first,[],2,false);
  guide.report(()=>assert.fail("属までの写真は種数に入れない"));
  assert.equal(guide.firstNote,first);
}
function addStudy(storage) {
  const log=study(storage);
  for(const o of records)assert.ok(log.discover(o));
  const edit=(id,action,value)=>{
    const view=log.snapshot();
    assert.ok(log.change(view,action,view.pending.find(p=>p.id===id),value));
  };
  edit(34,"pick");
  edit(34,"cue","red");
  edit(34,"report");
  edit(35,"cue","dots");
  edit(35,"pick");
  edit(36,"cue","tree");
  edit(36,"report");
}

test("旧版の野帳と日付を引き継ぎ、写真台帳・調査・犬猫を追加しても原簿は変わらない",async t=>{
  const storage=device(t);
  assert.deepEqual(readFileSave(legacyFile).values,legacy);
  await restoreCopy(storage,legacyFile);
  assert.deepEqual(rawSave(storage),legacy);
  assert.equal(readPet(),"solo");
  assert.deepEqual(study(storage).summary(),{pending:0,reported:0,selected:0});
  assert.ok(walk(storage).legacy);
  const book=JSON.parse(storage.getItem("fieldbook1"));
  const leaves=fieldLedger(fieldIndex(records),()=>book,null,()=>time);
  assert.ok(leaves.registered("試験草"));
  assert.deepEqual(leaves.collected("試験草"),[]);
  assert.deepEqual(leaves.collected("試験鳥"),[records[0]]);
  assert.equal(leaves.data.photos[31].t,book.試験鳥.t);
  leaves.write("試験鳥","枝の下");
  assert.ok(writeProgress({[LEAVES_KEY]:JSON.stringify(leaves.data)}));
  addStudy(storage);
  assert.ok(savePet("dog"));
  const file=exportFile(storage);
  const {values}=readFileSave(file);
  for(const [key,value] of Object.entries(legacy))assert.equal(values[key],value);
  assert.equal(summarize(values).species,2);
  assert.doesNotMatch(file,/dummy|https:/);
  await restoreCopy(storage,legacyFile);
  assert.deepEqual(rawSave(storage),legacy);
  assert.equal(readPet(),"solo");
  const [prior]=await savedCopies();
  assert.deepEqual(prior.values,values);
  await restoreCopy(storage,prior.text);
  assert.deepEqual(rawSave(storage),values);
  const restored=fieldLedger(fieldIndex(records),()=>book,JSON.parse(storage.getItem(LEAVES_KEY)),()=>time);
  assert.equal(restored.read("試験鳥"),"枝の下");
  assert.equal(restored.cover("試験鳥"),records[0]);
  assert.equal(readPet(),"dog");
});

test("新版同士で最初の日記、未報告の目印、特別な依頼、同行相手を移し、直前の状態にも戻せる",async t=>{
  const local={online:"device-only","online-fields":'{"access":"all","count":true}'};
  const storage=device(t,local);
  startDiary(storage);
  addStudy(storage);
  const paused={done:[],paused:"試験甲",manualPause:"試験甲",found:true,fo:34,foundMedia:74};
  assert.ok(writeProgress({quests3:JSON.stringify({spring:{birds:paused}})}));
  assert.ok(savePet("cat"));
  const file=exportFile(storage);
  assert.doesNotMatch(file,/device-only|online-fields|dummy|https:/);
  assert.ok(savePet("dog"));
  const log=study(storage), view=log.snapshot();
  assert.ok(log.change(view,"report",view.picks[0]));
  assert.ok(writeProgress({quests3:"{}"}));
  const before=rawSave(storage);
  await restoreCopy(storage,file);
  assert.equal(storage.getItem("online"),local.online);
  assert.deepEqual(JSON.parse(storage.getItem("online-fields")),{access:"self",count:true});
  assert.equal(walk(storage).firstNote,first);
  assert.equal(walk(storage).reported,true);
  assert.deepEqual(JSON.parse(storage.getItem("quests3")).spring.birds,paused);
  assert.equal(readPet(),"cat");
  const after=study(storage).snapshot();
  assert.deepEqual(after.picks.map(p=>[p.id,p.cue]),[[35,"dots"]]);
  assert.deepEqual(after.reported.map(p=>[p.id,p.special,p.cue]),[[34,true,"red"],[36,false,"tree"]]);
  assert.equal(after.pending.length,4);
  assert.equal(storage.getItem("fieldbook1"),null);
  const [prior]=await savedCopies();
  assert.equal(prior.reason,"before");
  await restoreCopy(storage,prior.text);
  assert.deepEqual(rawSave(storage),before);
  assert.equal(readPet(),"dog");
  assert.deepEqual(study(storage).summary(),{pending:3,reported:3,selected:0});
});

test("報告済みの一枚が一時的に掲載されなくても、別の出会いで置き換えず、同じ写真が戻るまで伏せる",t=>{
  const storage=device(t);
  startDiary(storage);
  addStudy(storage);
  const missing=records.filter(o=>o!==first);
  const later=walk(storage,missing);
  assert.equal(later.firstNote,null);
  assert.equal(createStudyLog({records:missing,storage}).snapshot().unavailable,1);
  later.observe(records[0],[],2,true);
  assert.equal(later.firstNote,null);
  const copy=memory(readFileSave(exportFile(storage)).values);
  for(const change of [{photo:samplePhoto},{photoRestricted:true},{private:true},{photoCredit:""}]){
    const replaced=[...missing,{...first,...change}];
    assert.equal(walk(copy,replaced).firstNote,null);
    assert.equal(createStudyLog({records:replaced,storage:copy}).snapshot().unavailable,1);
  }
  assert.equal(walk(copy).firstNote,first);
  assert.equal(study(copy).snapshot().unavailable,0);
});

test("容量不足で報告が中断したら依頼と野帳を丸ごと戻し、新しい進捗は書き出しと再保存に残す",t=>{
  const prior={
    quests3:'{"spring":{"birds":{"done":[],"active":"試験鳥","found":true,"sh":[30,20,10],"fo":31,"foundMedia":71}}}',
    fieldbook1:"{}",walkLeaves1:"{}",
  };
  const changes={
    quests3:'{"spring":{"birds":{"done":["試験鳥"]}}}',
    fieldbook1:'{"試験鳥":{"o":31,"t":1700000001000,"n":1,"npc":"shiori"}}',
    walkLeaves1:'{"photos":{"31":{"name":"試験鳥","media":71,"t":1700000001000,"source":"report"}}}',
  };
  const storage=device(t,prior), write=storage.setItem;
  // 小さくなった依頼の分だけ野帳を更新できる。写真台帳で空きが尽きる。
  const size=values=>Object.values(values).join("").length;
  storage.setItem=(key,value)=>{
    if(size({...rawSave(storage),[key]:value})>size(prior))throw Error("quota");
    write(key,value);
  };
  assert.equal(writeProgress(changes),false);
  assert.deepEqual(rawSave(storage),prior);
  addStudy(storage);
  assert.equal(savePet("cat"),false);
  assert.equal(readPet(),"cat");
  assert.equal(study(storage).snapshot().temporary,true);
  const {values}=readFileSave(exportFile(storage));
  assert.deepEqual(values,{...changes,"walk-pet-v1":"cat",walkStudy1:study(storage).snapshot().raw});
  assert.deepEqual(rawSave(storage),prior);
  storage.setItem=write;
  assert.ok(retrySave());
  assert.deepEqual(unsaved(),{});
  assert.deepEqual(rawSave(storage),values);
  assert.equal(study(storage).snapshot().temporary,false);
});

test("旧版に戻す前の控えには、端末にまだ書き込めていない調査と同行相手も入る",async t=>{
  const storage=device(t,{...legacy,[petKey]:"dog"});
  const write=storage.setItem;
  storage.setItem=()=>{throw Error("quota");};
  addStudy(storage);
  assert.equal(savePet("cat"),false);
  assert.equal(storage.getItem(petKey),"dog");
  assert.equal(storage.getItem(STUDY_KEY),null);
  const expected=readFileSave(exportFile(storage)).values;
  storage.setItem=write;
  await restoreCopy(storage,legacyFile);
  assert.deepEqual(rawSave(storage),legacy);
  const [prior]=await savedCopies();
  assert.deepEqual(prior.values,expected);
  assert.equal(prior.values[petKey],"cat");
  const saved=JSON.parse(prior.values[STUDY_KEY]);
  assert.equal(saved.photos.length,6);
  assert.equal(saved.picks[0].id,35);
});

test("旧版を復元する途中で容量が尽きても削除済みの調査と同行相手、公開範囲を元に戻す",async t=>{
  const entries=new Map(), access='{"access":"group"}';
  const storage=device(t,{"online-fields":access},entries);
  addStudy(storage);
  assert.ok(savePet("dog"));
  const before=rawSave(storage), write=storage.setItem;
  let removed=false;
  storage.setItem=(key,value)=>{
    if(key==="fieldbook1"){
      removed=storage.getItem(STUDY_KEY)===null && storage.getItem(petKey)===null;
      throw Error("quota");
    }
    write(key,value);
  };
  await assert.rejects(restoreCopy(storage,legacyFile),/quota/);
  assert.equal(removed,true);
  assert.deepEqual(rawSave(storage),before);
  assert.equal(storage.getItem("online-fields"),access);
  assert.equal(entries.has("pending"),false);
  assert.deepEqual((await savedCopies())[0].values,before);
});

test("復元中に終了しても次の起動で野帳・日記・調査と犬猫を一緒に復旧し、二度目には戻さない",async t=>{
  const entries=new Map(), storage=device(t,legacy,entries);
  startDiary(storage);
  addStudy(storage);
  assert.ok(savePet("dog"));
  const before=rawSave(storage);
  entries.set("pending",rollbackPoint(before));
  for(const key of ["fieldbook1","shioriWalk1",STUDY_KEY,petKey])storage.removeItem(key);
  const write=storage.setItem;
  storage.setItem=(key,value)=>{
    if(key===STUDY_KEY)throw Error("quota");
    write(key,value);
  };
  const blocked=await startBackups(storage);
  assert.equal(blocked.blocked,true);
  assert.equal(blocked.recovered,false);
  assert.equal(entries.has("pending"),true);
  storage.setItem=write;
  const boot=await startBackups(storage);
  assert.equal(boot.recovered,true);
  assert.equal(boot.blocked,false);
  assert.deepEqual(rawSave(storage),before);
  assert.deepEqual((await savedCopies())[0].values,before);
  assert.ok(savePet("cat"));
  assert.equal((await startBackups(storage)).recovered,false);
  assert.equal(readPet(),"cat");
});

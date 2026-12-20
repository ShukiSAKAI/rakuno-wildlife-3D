import {test} from "node:test";
import assert from "node:assert/strict";
import {fieldIndex} from "../src/progress/field-index.js";
import {fieldLedger,validLedger} from "../src/progress/field-ledger.js";
import {practice,answer} from "../src/observations/field-review.js";
import {answerRecord,recordedRange,recordWindow,firstEncounter,studyMarks,branchOf,firstBranches,recordQuestion} from "../src/observations/species-learning.js";
import {birdGroup,collectionThemes,firstCards,memoriesPage} from "../src/observations/field-collections.js";
import {noteFor} from "../src/exploration/field-notes.js";
import {campusCalendar} from "../src/observations/fieldbook.js";
const now=Date.parse("2026-12-19T18:00Z");
const a={name:"キビタキ",taxonId:13128,iconic:"Aves",id:70,x:5,z:5,obscured:false,photoRestricted:false,
  photo:"https://inaturalist-open-data.s3.amazonaws.com/photos/81/small.jpg",user:"学内記録",photoCredit:"no rights reserved",date:"2025-05-10"};
const b={...a,id:71,date:"2023-05-20",added:"2026-06-01",photo:a.photo.replace("81/","87/")};
const book={[a.name]:{t:now,n:1,o:a.id}};
const earned=j=>studyMarks(j,a.name).map(([,v])=>v);
function notebook(rows=[a],entries=book,save={}) {return fieldLedger(fieldIndex(rows),()=>entries,save,()=>now);}

test("one photo is enough for all four marks; name recall and calendar reading are independent",()=>{
  const j=notebook();
  assert.deepEqual(earned(j),[true,true,false,false]);
  assert.equal(answerRecord(j,a.name,b.id,0,now),null);
  assert.equal(answerRecord(j,a.name,a.id,3,now),false);
  assert.equal(answerRecord(j,a.name,a.id,0,now),true);
  assert.equal(answerRecord(j,a.name,a.id,0,now+4000),true);
  assert.equal(j.data.knowledge[a.name],now);
  assert.deepEqual(earned(j),[true,true,true,false]);
  const r=practice(j,()=>true,"hide","",a.id);
  assert(answer(j,r,true));assert(!answer(j,r,true));
  assert.deepEqual(earned(j),[true,true,true,true]);
  assert(validLedger(j.data));
  assert(!validLedger({...j.data,knowledge:{[a.name]:-1}}));
  assert.deepEqual(earned(notebook([],book,j.data)),[true,true,true,true]);
  assert.equal(recordQuestion({...a,date:"2026-11-31"}),null);
});
test("dates use valid observation days, not additions or hidden records, with the update day in Japan",()=>{
  assert.deepEqual(recordedRange([a,b,{date:"2021-02-29"},{date:""}]),{first:b.date,last:a.date});
  const calendar=campusCalendar([a,b,{...a,id:15,obscured:true,date:"2026-04-01"}]);
  assert.deepEqual(recordWindow(calendar,"2026-12-17T23:29:30Z"),{first:b.date,last:a.date,updated:"2026-12-18"});
});
test("the first nearby entry retains its date but cannot reveal an area after withdrawal",()=>{
  const j=notebook([a,b],{});
  j.openNearby(b,1,3);
  assert.equal(firstEncounter(j,a.name).day,"2026-12-20");
  assert.deepEqual(firstEncounter(notebook([],{},j.data),a.name),{day:"2026-12-20",area:""});
  assert.equal(firstEncounter(notebook(),a.name),null);
});
test("commemorative photos require known first registrations, matching media and current visibility",()=>{
  const j=notebook();
  assert.equal(firstCards(j,()=>true)[0].o,a);
  assert.equal(firstCards(j,()=>false).length,0);
  const prior=notebook([a,b],{[a.name]:{n:2,t:now,o:a.id}});
  assert.equal(firstCards(prior,()=>true).length,0);
  const updated=notebook([{...a,photo:b.photo}],book,j.data);
  const list=memoriesPage(updated,()=>true,"cards",0,[]);
  assert(!list.includes("<img"));
  assert(memoriesPage(updated,()=>true,"postage",0,[]).includes(a.name));
  assert(!memoriesPage(updated,()=>false,"postage",0,[]).includes(a.name));
});
test("差し替え後に同じ目印を訪れても、新しい写真を最初の一枚にしない",()=>{
  const before=notebook();
  const changed={...a,photo:b.photo};
  const j=notebook([changed],book,structuredClone(before.data));
  assert.equal(j.available(changed),false);
  assert.equal(j.openNearby(changed,1,2),null);
  assert.equal(j.available(changed),true);
  assert.deepEqual(j.data.completed,before.data.completed);
  assert.equal(firstCards(j,()=>true).length,0);
  assert.equal(j.data.photos[a.id].first,false);
  assert(validLedger(j.data));
  const reload=notebook([changed],book,JSON.parse(JSON.stringify(j.data)));
  assert.equal(firstCards(reload,()=>true).length,0);
  assert.equal(reload.data.photos[a.id].firstMedia,81);
  assert(!validLedger({photos:{[a.id]:{...j.data.photos[a.id],firstMedia:"81"}}}));
  const again=notebook([a],book,structuredClone(reload.data));
  assert.equal(firstCards(again,()=>true).length,0);
  assert.equal(again.openNearby(a,1,2),null);
  assert.deepEqual(firstCards(again,()=>true),[{o:a,t:now}]);
  assert.deepEqual(again.data.completed,before.data.completed);
  const older=notebook([a],{[a.name]:{t:now,n:2,o:a.id}});
  const reissued=notebook([changed],{[a.name]:{t:now,n:2,o:a.id}},older.data);
  reissued.openNearby(changed,1,2);
  assert.equal(firstCards(reissued,()=>true).length,0);
});
test("野帳の科と属は登録日で振り返り、再報告や同じ日の別の写真では重ねない",()=>{
  const one={...a,name:"ハシボソガラス",taxonId:204496},two={...b,name:"ハシブトガラス",taxonId:355745};
  const entries={[one.name]:{o:one.id,t:now-1,n:2},[two.name]:{o:two.id,t:now,n:1}};
  const j=notebook([one,two],entries);
  assert.deepEqual(firstBranches(j,entries,one.name),["カラス科","カラス属"]);
  assert.deepEqual(firstBranches(j,entries,two.name),[]);
  entries[one.name].t=now;
  assert.deepEqual(firstBranches(j,entries,one.name),[]);
  entries[one.name].shown=true;
  assert.deepEqual(firstBranches(j,entries,one.name),[]);
  assert.deepEqual(firstBranches(j,entries,two.name),["カラス科","カラス属"]);
  assert.deepEqual(firstBranches(notebook([{...a,taxonId:0}]),book,a.name),[]);
});
test("the branch, themes and bird arrival groups share only supplied classifications",()=>{
  const j=notebook();
  assert.deepEqual(branchOf(j,a.name,"ヒタキ科"),["鳥","スズメ目","ヒタキ科"]);
  assert.equal(branchOf(j,a.name,"カラス科"),null);
  assert.equal(birdGroup(a.name),"夏鳥");
  assert.equal(birdGroup("ツグミ"),"冬鳥");
  assert.equal(birdGroup("コハクチョウ"),"旅鳥");
  assert.equal(birdGroup("カラス属"),undefined);
  assert(!collectionThemes(j,()=>false).includes(a.name));
  assert(collectionThemes(j,()=>true).includes('data-field-note="キビタキ"'));
});

test("野帳に載せる観察のヒントには出典を添え、非表示の種は一覧からも除く",()=>{
  for(const name of ["シラカンバ","ナナカマド","クジャクチョウ","エゾシカ","キタキツネ"]){
    const tip=noteFor(name);
    assert(tip.text.length>0&&tip.source.length>0);
    assert.match(tip.url,/^https:\/\//);
    assert.equal(noteFor(name,new Set([name])),undefined);
  }
  const leaves={registered:name=>name==="キタキツネ",rows:()=>[a]};
  const allow=name=>name==="キタキツネ"||name==="エゾシカ";
  const north=collectionThemes(leaves,allow);
  assert.match(north,/北海道らしい生き物　1 \/ 2種/);
  assert.equal(north.match(/西おこっぺの動物/g).length,1);
  assert.doesNotMatch(collectionThemes(leaves,name=>name==="キタキツネ"),/エゾシカ|エゾリス/);
});

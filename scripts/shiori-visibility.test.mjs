import test from "node:test";
import assert from "node:assert/strict";
import { samplePhoto } from "./photo-fixture.mjs";
import {dailyRequest,firstQuestHint,shioriFilter} from "../src/observations/quest-limit.js";
import {createShioriWalk} from "../src/shiori/shiori-walk.js";
import {createShioriNotes} from "../src/shiori/shiori-notes.js";
import {homePage} from "../src/shiori/shiori-home.js";
import {createStudyLog} from "../src/study/records.js";

const make = (id,name,iconic) => ({
  id,name,group:iconic,iconic,user:"test",photoCredit:"no rights reserved",
  obscured:false,photoRestricted:false,date:"2026-06-01",
  photo:samplePhoto.replace(/\/\d+\//, "/"+id+"/")
});
const bug=make(301,"ナミテントウ","Insecta"), bird=make(302,"ツグミ","Aves");
const memory=()=>{
  const values=new Map();
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
};
const photoAttrs=url=>'src="'+url+'"';
function setup(records=[bug,bird]) {
  const storage=memory(), avoid=new Set(), hidden=new Set();
  const load=(obs=records)=>{
    const walk=createShioriWalk({storage,obs});
    walk.setVisibility(()=>shioriFilter(avoid,hidden));
    return walk;
  };
  const study=createStudyLog({storage,records,avoid:()=>avoid,hidden:()=>hidden});
  return {storage,avoid,hidden,load,study};
}
function page(walk,id="first") {
  const previous=globalThis.document;
  const root={querySelector:()=>({focus(){}}),querySelectorAll:()=>[]};
  let text="";
  try {
    globalThis.document={getElementById:()=>root};
    const api={walk,photoAttrs,place:()=>"並木",observationLink:()=>"",candidate:()=>bird};
    createShioriNotes({api,esc:String,wire(){},paint:html=>{text=html;},back:""}).page(id);
    return text;
  } finally {
    if(previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
}
test("季節のお題でも件数順でも、苦手な分類と依頼の伏せ名をシオリのおすすめに出さない",()=>{
  const records=new Map([[bug.name,[bug,{...bug,id:303}]],[bird.name,[bird]]]);
  const {avoid,hidden}=setup();
  const select=seasonal=>dailyRequest(records,{},seasonal,shioriFilter(avoid,hidden),()=>1);
  assert.equal(select().rec,bug);
  avoid.add("Insecta");
  for(const event of [undefined,bug.name]) {
    const pick=select(event);
    assert.deepEqual(pick,{name:bird.name,rec:bird,event:false});
    const html=homePage({api:{photoAttrs},pick,esc:String,greeting:""});
    assert.ok(html.includes(bird.photo));
    assert.doesNotMatch(html,/ナミテントウ|photos\/301\//);
  }
  hidden.add(bird.name);
  assert.equal(select(),null);
  avoid.clear();
  assert.equal(select(bug.name).event,true);
  assert.equal(shioriFilter(new Set(["Insecta"]),hidden)({...bug,iconic:"Other"}),false);
});
test("最初の報告前に隠すと案内・観察記録・報告から伏せ、解除で同じ一枚に戻る",()=>{
  const {storage,avoid,load,study}=setup();
  const start=load();
  start.begin(true); start.observe(bug,[],1); study.discover(bug);
  const saved=storage.getItem("shioriWalk1");
  avoid.add("Insecta");
  const next=load();
  assert.equal(next.seen,false);
  assert.match(firstQuestHint(next),/探/);
  assert.deepEqual(next.pending(),[]);
  assert.equal(study.hasPhoto(bug),false);
  assert.doesNotMatch(page(next),/ナミテントウ|photos\/301\/|data-note="say:/);
  assert.match(page(next),/data-note="guide:first"/);
  next.report(()=>assert.fail("隠した写真を登録しない"));
  assert.equal(next.reported,false);
  assert.equal(storage.getItem("shioriWalk1"),saved);
  avoid.clear();
  assert.ok(page(next).includes(bug.photo));
  assert.equal(next.photo("first"),bug);
  assert.equal(study.hasPhoto(bug),true);
  assert.deepEqual(next.pending(),[bug]);
});
test("非表示中に別の一枚で初報告を進めても、元の控えは消さない",()=>{
  const {load,avoid,study}=setup();
  const start=load();
  start.observe(bug,[],1);study.discover(bug);
  avoid.add("Insecta");
  start.observe(bird,[],1);
  const next=load();
  assert.equal(next.photo("first"),bird);
  const seen=[];
  next.report(o=>seen.push(o.id));
  assert.deepEqual(seen,[bird.id]);
  assert.equal(firstQuestHint(next),"");
  assert.deepEqual(next.pending(),[]);
  avoid.clear();
  const after=load();
  assert.equal(study.hasPhoto(bug),true);
  assert.deepEqual(after.pending(),[bug]);
  after.report(o=>seen.push(o.id));
  assert.deepEqual(seen,[bird.id,bug.id]);
  assert.deepEqual(load().pending(),[]);
});
test("初回報告後に伏せた写真を直近の別種で代用しない。見に行く候補にも出さない",()=>{
  const {load,avoid}=setup();
  const walk=load();
  walk.observe(bug,[],1);walk.report(()=>true);
  walk.observe(bird,[],1);
  avoid.add("Insecta");
  for(const current of [load(),load([bird])]) {
    assert.equal(current.seen,true);
    assert.doesNotMatch(page(current),/ナミテントウ|ツグミ|<img|data-note="say:/);
    assert.doesNotMatch(page(current,"wish"),/ナミテントウ|photos\/301\//);
    assert.equal(current.find(bug.id),null);
  }
  avoid.clear();
  assert.equal(load().photo("first"),bug);
});
test("保留十枠が埋まった場合も選び直した一枚で進め、未報告は上限で消さない",()=>{
  const rows=Array.from({length:10},(_,i)=>make(400+i,"試験種"+i,"Insecta"));
  const obs=[...rows,bird];
  const {storage,avoid}=setup(obs);
  const book=new Set();
  const walk=createShioriWalk({storage,obs,known:name=>book.has(name),count:()=>book.size});
  walk.setVisibility(()=>shioriFilter(avoid,new Set()));
  for(const o of rows)walk.observe(o,[],1);
  avoid.add("Insecta");
  walk.observe(bird,[],1);
  assert.deepEqual(walk.pending(),[bird]);
  walk.report(o=>book.add(o.name));
  avoid.clear();
  assert.equal(walk.pending().length,9);
  walk.report(o=>book.add(o.name));
  assert.equal(book.size,10);
  assert.deepEqual(JSON.parse(storage.getItem("shioriWalk1")).pending,[rows[9].id]);
});

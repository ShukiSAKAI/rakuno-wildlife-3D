import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fieldIndex} from "../src/progress/field-index.js";
import {fieldLedger} from "../src/progress/field-ledger.js";
import {leaflets} from "../src/progress/leaflets.js";
import {createAtlas} from "../src/map/survey.js";
import {checkSection} from "../src/progress/save-data.js";
import {rewardsUpTo} from "../src/shiori/shiori-requests.js";
import {fieldFacts,chapters,byId,requests,oldIds} from "../src/shiori/request-chapters.js";
import {preserveRequests,validTrail,validRequestSave} from "../src/shiori/request-log.js";
import {honours} from "../src/progress/honours.js";

const {bbox:b,observations}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
const lat=(b.north+b.south)/2,lng=(b.east+b.west)/2;
const index=fieldIndex(observations.map(o=>({...o,x:(o.lng-lng)*111320*Math.cos(lat*Math.PI/180),z:(lat-o.lat)*111320})));
const now=1760000000000;
function data(all=false){
  const book=all?Object.fromEntries(index.names.map(n=>[n,{n:1,t:now}])):{};
  const leaves=fieldLedger(index,()=>book,null,()=>now);
  if(all)for(const o of index.list)leaves.register(o.name,o);
  const atlas=createAtlas(leaves,()=>"",undefined,()=>{});
  const f=()=>fieldFacts(leaves,atlas);
  const ctx={
    bookCount:index.names.length,doneTotal:40,badges:{bird:3,plant:3},posters:0,
    seen:[],friends:[{id:"rin",call:"リンさん",count:10,tier:4},{id:"sora",call:"ソラさん",count:10,tier:4}],
    friendNeed:t=>[0,1,3,6,10][t],friendOf:id=>ctx.friends.find(x=>x.id===id),nearestNpc:()=>null,
    stamps:8,stampsAll:true,letters:1,stats:{},get showable(){return this.facts.showable;},facts:f(),
  };
  return {leaves,book,atlas,ctx,refresh:()=>ctx.facts=f()};
}
function run(s,ctx,awards=honours({})){
  let on=true,changes=0;
  const flow=preserveRequests(s,{
    enabled:()=>on,context:()=>ctx,clock:()=>now,
    grant:r=>{if(r.points)awards.special("shiori."+r.id,r.points);},
    save:()=>{changes++;assert.ok(checkSection("shiori",JSON.stringify(s)));},
  });
  flow.restore();
  return {...flow,awards,off:()=>{on=false;},get changes(){return changes;}};
}

test("the eight chapters preserve all fifteen old keys, with a three-stop path and optional pages",()=>{
  assert.equal(byId.size,70);
  assert.equal(requests.length,70);
  assert.deepEqual(chapters.map(c=>requests.filter(q=>q.chapter===c.n).length),[10,10,10,10,5,10,10,5]);
  assert.equal(requests.filter(q=>q.main).length,24);
  assert.deepEqual(requests.filter(r=>r.old!=null).sort((a,b)=>a.old-b.old).map(r=>r.id),oldIds);
  assert.ok(requests.every(r=>!r.points||r.points>=20&&r.points<=100));
  for(const r of requests)assert.ok(r.title&&r.thanks&&r.rule&&r.ask({}),r.id);
});
test("every previous stopping point is imported once without inventing dates or losing gifts",()=>{
  const {ctx}=data();
  for(let i=0;i<=oldIds.length;i++){
    let raw={reqN:i};
    if(i<oldIds.length)raw.req={i,st:{t:now-1234},shown:true};
    const flow=run(raw,ctx);
    assert.equal(flow.total(),i);
    assert.deepEqual(flow.rewards(),rewardsUpTo(i));
    assert.deepEqual(Object.values(flow.log.done),Array(i).fill(0));
    assert.equal(flow.log.active,oldIds[i]||"");
    const again=run(JSON.parse(JSON.stringify(raw)),ctx,flow.awards);
    assert.deepEqual(again.log,flow.log);
    assert.equal(again.changes,0);
    assert.equal(again.awards.points,requests.filter(r=>oldIds.slice(0,i).includes(r.id)).reduce((a,r)=>a+r.points,0));
  }
  const old=run({veteran:true},ctx);
  assert.deepEqual(old.rewards(),rewardsUpTo(15));
  assert.equal(old.total(),0);
  assert.equal(old.awards.points,0);
});
test("a previously accepted walk keeps its evidence even if older locations no longer match",()=>{
  const {ctx}=data();
  const save={reqN:2,req:{i:2,st:{t:50},shown:true},seen:[{t:52,group:"Aves",places:["pond"]}]};
  ctx.bookCount=0;
  const flow=run(save,ctx);
  assert.equal(flow.mark(),"?");
  assert.equal(flow.rewards().items.length,0);
  assert.ok(flow.report("pond"));
  assert.deepEqual(flow.rewards().items,["boots"]);
  assert.equal(flow.report("pond"),false);
  assert.equal(save.reqN,3);
  assert.equal(save.seen.length,0);
});
test("report after accepting, switch to an optional page and back, preserve named person",()=>{
  const {ctx}=data();
  ctx.bookCount=0;
  ctx.friends=[{id:"rin",call:"リンさん",count:0,tier:0}];
  const raw={},flow=run(raw,ctx);
  assert.equal(flow.mark(),"!");
  assert.equal(flow.focus("quest1"),false);
  assert.equal(flow.report("trees"),false);
  assert.ok(flow.firstPage());
  assert.ok(!flow.firstPage());
  assert.ok(flow.focus("quest1"));
  assert.equal(flow.mark(),null);
  assert.ok(!flow.report("quest1"));
  assert.ok(flow.focus("friend1"));
  assert.equal(flow.assess("friend1").start.target,"rin");
  ctx.doneTotal++;
  assert.ok(flow.report("quest1"));
  assert.equal(flow.log.active,"friend1");
  const resumed=run(structuredClone(raw),ctx);
  assert.equal(resumed.log.active,"friend1");
  ctx.friends[0].tier=1;
  assert.equal(resumed.mark(),"?");
  assert.ok(resumed.report("friend1"));
  assert.ok(!resumed.report("friend1"));
  assert.equal(resumed.suggested(ctx),"third");
});
test("only new evidence writes a location and preview never grants credit",()=>{
  const {ctx}=data();
  const flow=run({reqN:2},ctx);
  flow.focus("twoViews");
  ctx.facts.areas=2;
  flow.report("twoViews");
  assert.ok(flow.focus("pond"));
  const before=flow.changes;
  const sight=(places,t=now+5)=>flow.noteSeen({places,t,group:"Aves"});
  sight(["pond"],now-5);
  sight(["forest"]);
  assert.equal(flow.changes,before);
  sight(["pond"]);sight(["pond"]);
  assert.equal(flow.changes,before+1);
  assert.ok(flow.assess("pond").ready);
  flow.off();
  assert.equal(flow.mark(),null);
  assert.ok(!flow.report("pond")&&!flow.focus("friend1"));
  assert.equal(flow.awards.points,0);
});
test("invalid request histories cannot replace a good save",()=>{
  const {ctx}=data();
  const flow=run({},ctx);
  flow.focus("see1");
  for(const bad of [{answers:{see1:1}},{active:"poster"},{done:{see1:20}},{plans:{see1:{t:30,target:"<a>"}}},
      {done:{constructor:45}},{plans:{see1:{t:-1}}}]){
    assert.equal(validTrail({...flow.log,...bad}),false);
  }
  for(const s of [{reqN:-1},{req:{i:0,st:null}},{seen:[{group:"",places:3,t:now}]}]){
    assert.equal(validRequestSave(s),false);
  }
});

test("every request including all conversation choices can be filed without posting or playing online",()=>{
  const {leaves,ctx,refresh}=data(true);
  const books=leaflets(leaves,()=>true,()=>{});
  const ids=index.list.slice(0,6).map(o=>o.id);
  const key=books.create("お気に入り",ids);
  assert.ok(key);
  const {data:d}=leaves;
  for(const name of index.names.slice(0,3))d.memo[name]="気になるところ";
  for(const id of ids)d.learned[id]=1;
  const photo=index.list[0];
  d.favorites[photo.name]=true;
  d.cover[photo.name]=photo.id;
  d.albums[key].pages[0].show=true;
  refresh();
  const flow=run({},ctx);
  for(const r of requests){
    assert.ok(flow.focus(r.id),r.id);
    if(r.fresh){
      assert.ok(!flow.assess(r.id).ready);
      if(r.id==="quest1")ctx.doneTotal++;
      else flow.noteSeen({group:r.id==="forest"?"Fungi":"Aves",t:now+10,places:[r.id]});
    }
    assert.ok(flow.assess(r.id).ready,r.id);
    if(r.talk)assert.equal(flow.report(r.id),false);
    assert.equal(flow.report(r.id,1),true,r.id);
    assert.equal(flow.report(r.id,0),false);
  }
  assert.equal(flow.total(),70);
  assert.equal(flow.mark(),null);
  assert.equal(flow.awards.points,requests.reduce((a,b)=>a+b.points,0));
  assert.ok(Object.values(flow.log.answers).every(a=>a===1));
  assert.equal(flow.rewards().posters,3);
  assert.deepEqual(flow.rewards(),rewardsUpTo(15));
  assert.doesNotMatch(flow.gifts().join("、"),/準備中/);
});

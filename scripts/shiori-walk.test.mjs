import assert from "node:assert/strict";
import test from "node:test";
import { birchSpace, createShioriWalk, guidePhoto, walkAccess, recallQuestion } from "../src/shiori/shiori-walk.js";

test("思い出す一問は自分の写真を出し、他の記録がある場所を誤答にしない",()=>{
  const record = id=>({id, name:id<3?"ツグミ":"学内の鳥", user:"observer", photoCredit:"no rights reserved",
    photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/small.jpg`,
    obscured:false,photoRestricted:false,place:"地点"+id});
  const campus=Array.from({length:15},(_,i)=>record(i+1));
  // 13か所から毎回、異なる2か所を選ぶ。答えの候補が少ない日は休む。
  const one=campus[1],day="2026-12-19",near=o=>o.place;
  const q=recallQuestion([one],campus,near,day);
  assert.equal(q.record,one);
  assert.equal(q.answer,one.place);
  assert.ok(q.choices.includes(q.answer));
  assert.equal(new Set(q.choices).size,3);
  assert.ok(!q.choices.includes(campus[0].place));
  assert.deepEqual(q,recallQuestion([one],campus,near,day));
  assert.equal(recallQuestion([one],campus.slice(0,3),near,day),null);
  for(const extra of [{moved:true},{photoRestricted:true},{obscured:true},{place:""}]){
    const bad={...record(20),...extra};
    assert.equal(recallQuestion([bad],[...campus,bad],near,day),null);
  }
});

function memory(data = {}) {
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}
const birch = { id: 24, name: "シラカンバ", group: "Plantae", date: "2026-12-10", photo: "x", x: 26, z: 0 };
const bird = { ...birch, id: 28, name: "ヤマガラ", group: "Aves", x: 5 };
const obs = [bird, birch];
const make = (storage, options = {}) => createShioriWalk({ storage, obs, ...options });

test("写真図鑑の対象外の最初の出会いも覚えて、写真の変更・非公開後は出さない",()=>{
  const o={...bird,name:"カラス属",photo:"https://inaturalist-open-data.s3.amazonaws.com/photos/419/small.jpg",
    user:"例",photoCredit:"no rights reserved",obscured:false,photoRestricted:false};
  const storage=memory(), start=make(storage,{obs:[o,birch]});
  start.begin(true);start.observe(o,[],2,false);
  assert.equal(start.firstNote,o);
  assert.equal(start.report(()=>assert.fail("種の登録を求めない")),0);
  assert.equal(start.reported,true);
  start.observe(birch,[],2,true);
  const again=make(storage,{obs:[o,birch]});
  assert.equal(again.firstNote,o);
  assert.deepEqual(again.pending(),[birch]);
  for(const change of [{photo:o.photo.replace("419","219")},{geoprivacy:"private"},{name:"別の仲間"},{photoRestricted:true}]){
    assert.equal(make(storage,{obs:[{...o,...change}]}).firstNote,null);
  }
  const regular=make(memory(),{obs:[o]});
  regular.observe(o,[],2,true);
  assert.equal(regular.firstNote,null);
});

test("シラカンバの初報告で、次の写真は観察月だけを教える",()=>{
  const leaf=(id,date)=>({...birch,id,date,photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/medium.jpg`,
    user:"example",photoCredit:"no rights reserved",photoRestricted:false,obscured:false});
  const spring=leaf(3,"2026-05-20"),snow=leaf(4,"2026-12-10");
  const book={rows:()=>[spring,snow],available:()=>true,owns:()=>false};
  assert.deepEqual(birchSpace(spring,book),{month:5,missing:12});
  assert.deepEqual(birchSpace(snow,book),{month:12,missing:5});
  for(const first of [bird,undefined,leaf(6,"2026-01-01")])assert.equal(birchSpace(first,book),null);
  assert.equal(birchSpace(snow,{...book,owns:()=>true}),null);
  assert.equal(birchSpace(snow,{...book,available:()=>false}),null);
  assert.equal(birchSpace(snow,{...book,rows:()=>[snow]}),null);
  assert.equal(birchSpace(snow,book,o=>o!==spring),null);
  assert.equal(birchSpace(snow,book,o=>o!==snow),null);
  spring.photoRestricted=true;
  assert.equal(birchSpace(snow,book),null);
});

test("授業用URLでは最初から遊べる。通常版の初回案内や報告の実績は変えない", () => {
  const storage = memory();
  const w = make(storage, { classroom:true });
  assert.ok(w.classMode && w.freeStart && w.map && w.buddy);
  assert.ok(!w.first && !w.legacy && !w.seen && !w.reported);
  for (const game of ["tag","hunt"]) assert.equal(w.access(game), "full");
  assert.equal(storage.getItem("tutorialDone"), null);
  const normal = make(storage);
  assert.ok(normal.first && !normal.freeStart && normal.map && !normal.buddy);
  assert.equal(normal.access("tag"), "full");
  assert.equal(normal.access("hunt"), "full");
});

test("授業でも実際の写真を報告でき、練習途中の端末や体験会と区別する", () => {
  const storage = memory();
  make(storage).begin(true);
  const w = make(storage, { classroom:true });
  assert.ok(w.map && w.buddy && !w.reported);
  w.observe(bird, ["central"], 5);
  assert.equal(w.report(o => o === bird), 1);
  const normal = make(storage);
  assert.ok(normal.reported && !normal.freeStart && !normal.buddy);
  assert.equal(normal.access("hunt"), "full");
  const event = make(storage, { classroom:true, event:true });
  assert.ok(event.first && !event.classMode && !event.map);
  assert.equal(event.access("hunt"), "locked");
});

test("並木の写真は近い候補の中で優先し、遠い写真や場所が不確かなものへ誘導しない", () => {
  const pick = rows => guidePhoto(rows, {x:0,z:0});
  assert.equal(pick(obs),birch);
  assert.equal(pick([{...birch,x:110},bird]),bird);
  assert.equal(pick([{...birch,moved:true},{...bird,obscured:true},{...bird,x:210}]),null);
  assert.equal(pick([{...birch,photo:""},bird]),bird);
});
test("飛ばして再開しても初回のまま。近くで一枚見て、報告は一度だけ", () => {
  const storage = memory();
  let w = make(storage);
  assert.ok(w.first);
  w.begin(false);
  storage.setItem("tutorialDone","1");
  w = make(storage);
  assert.ok(!w.first && !w.legacy && !w.active);
  w.begin(true);
  w.observe(birch, [], 31);
  assert.ok(!w.seen);
  w.observe(birch, [], 26);
  w.observe(birch, [], 12);
  assert.ok(w.seen && !w.reported);
  w = make(storage);
  const names=[];
  w.report(o=>names.push(o.name));
  w.report(o=>names.push(o.name));
  assert.deepEqual(names,["シラカンバ"]);
  assert.ok(make(storage).reported);
});
test("観察場所と別の記録を覚える。分類が違う場合と同じ池の写真は重ねない", () => {
  const storage = memory(), w=make(storage);
  w.begin(true);
  w.observe(birch,["pond","central"],8);
  w.observe(birch,["pond"],8);
  assert.ok(!w.photo("central") && !w.photo("shore"));
  w.observe(bird,["central","shore"],8);
  assert.equal(w.photo("central"),bird);
  assert.equal(w.photo("shore"),bird);
  w.answer("wish",bird.id);
  assert.equal(make(storage).answers.wish,bird.id);
});
test("古い散歩の進捗と体験会を分離する。端末が保存を拒んでも続けられる", () => {
  for(const old of [{tutorialDone:"1"},{shiori:'{"reqN":3}'},{fieldbook1:'{"鳥":{}}'}]) assert.ok(make(memory(old)).legacy);
  const storage=memory({tutorialDone:"1"});
  const w=make(storage,{event:true});
  w.begin(true);
  w.observe(bird,[],2);
  assert.equal(w.access("hunt"),"event");
  assert.ok(!make(storage).seen && make(storage).legacy);
  assert.ok(make(storage,{event:true}).first);
  const a=make({getItem(){throw Error()},setItem(){throw Error()}});
  a.begin(true);
  a.observe(bird,[],2);
  assert.ok(a.seen);
});
test("通常の散歩は写真も招待も不要。体験会だけ一枚目を待つ",()=>{
  const w=make(memory());
  assert.ok(w.first && w.map && !w.seen && !w.reported && !w.buddy);
  for(const [mode,n] of [["tag",5],["hunt",10]]){
    assert.equal(w.access(mode),"full");
    assert.equal(walkAccess(mode,{seen:true,count:n-1}),"full");
    assert.equal(walkAccess(mode,{seen:true,count:n}),"full");
    assert.equal(walkAccess(mode,{legacy:true}),"full");
    assert.equal(walkAccess(mode,{event:true,count:50}),"locked");
  }
});
test("一緒に探すのは十種類まで。同種の別の写真や、他の人に報告した記録を二重に数えない",()=>{
  const saved=memory(), other={...bird,id:42}, known=new Set();
  const w=make(saved,{obs:[...obs,other],known:name=>known.has(name), count:()=>8+known.size});
  w.observe(bird,["central"],8);
  w.observe(other,["central"],6);
  assert.deepEqual(w.pending(),[bird]);
  known.add(bird.name);
  assert.deepEqual(w.pending(),[]);
  w.observe(birch,[],11);
  assert.equal(w.report(o=>known.add(o.name)),1);
  assert.equal(w.access("hunt"),"full");
});
test("更新で一枚目や中央館の写真が消えても、今ある写真で続きができる",()=>{
  const saved=memory(), before=make(saved);
  before.begin(true);
  before.observe(bird,["central"],8);
  before.answer("first","shape");
  const next={...bird,id:29};
  const after=make(saved,{obs:[next]});
  assert.ok(!after.seen && !after.answers.first);
  after.observe(next,["central"],9);
  assert.deepEqual(after.pending(),[next]);
  assert.equal(after.photo("central"),next);
  assert.equal(after.photo("first"),next);
});
test("体験会では前の持ち主の保存を読み替えず、写真の閲覧や終了でも書き戻さない",()=>{
  const saved=memory(), before=make(saved);
  before.begin(false);
  const value=saved.getItem("shioriWalk1");
  const event=make(saved,{event:true});
  event.begin(true);
  assert.equal(event.access("tag"),"locked");
  event.observe(bird,["central"],1);
  assert.equal(event.access("hunt"),"event");
  assert.equal(event.report(()=>assert.fail()),0);
  assert.equal(value,saved.getItem("shioriWalk1"));
  assert.equal(make(saved).access("hunt"),"full");
});

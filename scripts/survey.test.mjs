import assert from "node:assert/strict";
import test from "node:test";
import {chartFrame} from "../src/map/chart-paint.js";
import {chooseMini,defaultAtlas,district,districtAt,districts,validAtlas} from "../src/map/districts.js";
import {atlasPauseMessage,canApplyAtlasFilter,createAtlas,distribution,mapReveal,passesFilter,precisePin} from "../src/map/survey.js";
import {tripInfo,neighbors,fieldHints,tripLocation} from "../src/observations/field-itinerary.js";

const records=[
  {name:"春の鳥",x:-534,z:-99,date:"2025-05-01",id:1},
  {name:"春の鳥",x:-529,z:-98,date:"2025-06-01",id:2},
  {name:"冬の鳥",x:-538,z:-99,date:"2023-06-01",id:3},
  {name:"花",x:-531,z:-98,date:"2025-06-20",id:4,moved:true},
  {name:"池の鳥",x:-190,z:-90,date:"2024-04-01",id:5},
].map(o=>({photo:"sample",iconic:"Aves",group:"鳥",obscured:false,photoRestricted:false,...o}));
const [a,b,c,d,e]=records;
function sample() {
  const writes=[];
  const have=new Set([1]);
  const leaves={index:{list:records},owns:o=>have.has(o.id),registered:n=>n===a.name,entry:(_,o)=>o===e,available:o=>have.has(o.id)};
  const state=o=>({registered:leaves.registered(o.name),seen:o===e,eligible:true,inspected:leaves.owns(o)});
  const atlas=createAtlas(leaves,()=>"forest",defaultAtlas(),values=>writes.push(structuredClone(values)));
  return {writes,have,state,atlas};
}

test("自由散歩は報告前から春の未登録の鳥に絞れ、班と練習がともに終わると元に戻る",()=>{
  const {atlas,state,writes}=sample();
  const walk=Object.freeze({freeStart:false,reported:false,event:false});
  const filter={progress:"new",season:"0",group:"Aves"};
  assert.ok(atlas.set({filter}));
  const visible=(team,practicing)=>{
    const apply=canApplyAtlasFilter(walk,"free",{team,practicing});
    return records.filter(o=>!apply||atlas.passes(o,state(o)));
  };
  assert.deepEqual(visible(false,false),[e]);
  assert.deepEqual(visible(false,true),records);
  assert.deepEqual(visible(true,true),records);
  assert.deepEqual(visible(true,false),records);
  assert.deepEqual(visible(false,false),[e]);
  assert.deepEqual(atlas.data.filter,filter);
  assert.equal(writes.length,1);
  assert.ok(atlas.set({filter:{}}));
  assert.deepEqual(visible(false,false),records);
});

test("初回案内・授業・旧版・報告済み・体験会の地図条件を区別する",()=>{
  const fresh={freeStart:false,reported:false,event:false};
  for(const guidance of ["auto","full","known","free"]){
    assert.equal(canApplyAtlasFilter(fresh,guidance,{}),guidance==="free");
    assert.equal(canApplyAtlasFilter({...fresh,event:true},guidance,{}),false);
    for(const ready of [{...fresh,freeStart:true},{...fresh,reported:true}]){
      assert.equal(canApplyAtlasFilter(ready,guidance,{}),true);
      assert.equal(canApplyAtlasFilter(ready,guidance,{team:true}),false);
      assert.equal(canApplyAtlasFilter(ready,guidance,{practicing:true}),false);
    }
  }
});

test("条件を休む理由と再開の案内は、練習と班の両方を終えたときだけ消える",()=>{
  const walk={freeStart:false,reported:false,event:false};
  const note=(team,practicing)=>atlasPauseMessage(walk,"free",{team,practicing});
  assert.equal(note(false,false),"");
  assert.match(note(true,false),/班を抜けると/);
  assert.match(note(true,true),/両方/);
  assert.match(note(false,true),/練習中.*再開/);
  assert.match(atlasPauseMessage(walk,"auto",{practicing:true}),/最初の報告/);
  assert.equal(atlasPauseMessage({...walk,event:true},"free",{practicing:true}),"");
});

test("学内地図は拡大・回転・平行移動後に同じ地点を指し、表示外には出過ぎない",()=>{
  const {frame,view,project,inverse,anchor,limit}=chartFrame([[-1000,-600],[500,800]]);
  frame();
  const u=[91,151],vp=[136,141],old=inverse(...u);
  anchor(u,vp,1.7,.51);
  assert(Math.hypot(...project(...old).map((x,i)=>x-vp[i]))<1e-8);
  const pt=inverse(...project(-34,344));
  assert(Math.hypot(pt[0]+34,pt[1]-344)<1e-8);
  view.x=-5000;view.scale=99;limit();
  assert(view.x>=-1080&&view.scale<=6);
});
test("全地域に基点があり、一度訪ねると同じ位置では保存し直さない",()=>{
  const {atlas,writes,have}=sample();
  for(const d of districts)assert.equal(districtAt(d.x,d.z),d);
  assert.equal(districtAt(Infinity,0),null);
  assert.equal(atlas.summary("birch").registered,1);
  assert.deepEqual(atlas.summary("birch").groups,{});
  assert.equal(atlas.visit(a.x,a.z).id,"birch");
  assert.equal(atlas.visit(b.x,b.z),undefined);
  assert.equal(writes.length,1);
  assert.equal(atlas.summary("birch").groups.Aves,4);
  assert.equal(atlas.summary("birch").found,1);
  assert.equal(atlas.summary("pond").found,1);
  assert.equal(atlas.summary("birch").owned,1);
  assert.deepEqual(atlas.review(),[]);
  for(const id of [2,3,4])have.add(id);
  assert.deepEqual(atlas.review(),["birch"]);
  have.delete(3);
  assert.ok(atlas.data.completed.birch);
  assert.equal(atlas.summary("birch").owned,3);
  assert.equal(district("pond").short,"成池");
});
test("訪問後は100m区画で示し、未訪問・発見済み・伏せた依頼は混ぜない",()=>{
  const {atlas,state}=sample();
  assert.deepEqual(distribution(records,state,atlas,{}).ranges,[]);
  atlas.visit(b.x,b.z);
  const s=o=>({...state(o),hidden:o===c,goal:o===d,active:false});
  const r=distribution(records,s,atlas,{});
  assert.deepEqual(r.counts,{birch:2,pond:1});
  assert.deepEqual(r.ranges.map(({x,z,n})=>[x,z,n]),[[-550,-50,1]]);
});
test("月別の件数は地図の条件を守り、月不明は通年にだけ含める",()=>{
  const {atlas,state}=sample();
  const rows=[a,b,c,d,{...e,date:""}];
  const filtered=o=>({...state(o),hidden:o===c,goal:o===d,active:false});
  const {months,counts}=distribution(rows,filtered,atlas,{});
  assert.equal(months[0],1);
  assert.equal(months[4],0);
  assert.equal(months[5],1);
  assert.equal(months[6],1);
  assert.equal(months.reduce((n,x)=>n+x,0),Object.values(counts).reduce((n,x)=>n+x,0));
  assert.equal(distribution([a,b],filtered,atlas,{}).months[0],0);
});
test("野帳・クイズの範囲は登録した種だけ。点や表示枠から未確認、非公開、移動した元の場所は分からない",()=>{
  const {atlas,state}=sample(),ok=()=>true;
  const view=mapReveal([...records,b,e],atlas,state,ok);
  assert.deepEqual(view.recs.map(p=>p.id),[1,5]);
  assert.deepEqual(view.areas,[{x:-560,z:-80,r:115}]);
  assert(!view.bounds.some(pt=>pt.x===b.x||pt.z===b.z));
  for(const mod of [{hidden:true},{eligible:false},{goal:true,active:false}]) {
    assert.deepEqual(mapReveal(records,atlas,o=>({...state(o),...mod}),ok).bounds,[]);
  }
  assert.deepEqual(mapReveal(records,atlas,state,()=>false).bounds,[]);
  for(const key of ["obscured","photoRestricted","moved"]) {
    const p={...a,[key]:true};
    assert.equal(precisePin(p,state(p),true),false);
    assert.deepEqual(mapReveal([p],atlas,state,ok).bounds,[]);
  }
});
test("未登録と未収集は別。保存した条件の再利用、5件の上限、名前を伏せる依頼を守る",()=>{
  const {atlas,state}=sample(),r=atlas.details.get(b.id);
  const info={...state(b),level:3,favorite:true};
  assert.equal(passesFilter({progress:"more"},r,info),true);
  assert.equal(passesFilter({progress:"new"},r,info),false);
  assert.equal(passesFilter({progress:"record",level:"3",month:"6",star:"1",zone:"birch",year:"2025",place:"forest"},r,info),true);
  assert.equal(passesFilter({progress:"new"},r,{eligible:true,hidden:true}),false);
  assert.equal(passesFilter({month:"5"},r,info),false);
  assert(!atlas.addPreset({unknown:"x"}));
  for(let i=0;i<5;i++)assert(atlas.addPreset({month:String(i+1)}));
  assert(atlas.addPreset({month:"2"}));assert(!atlas.addPreset({month:"6"}));
  assert(!atlas.set({mini:"guess"}));assert(validAtlas(atlas.data));
  assert(atlas.set({filter:atlas.data.saved[0]}));assert(!atlas.passes(b,info));
  assert(atlas.set({filter:{}}));assert(atlas.passes(b,info));
  assert.equal(chooseMini("off",{team:true}),"off");
  assert.equal(chooseMini("auto",{team:true}),"group");
  assert.equal(chooseMini("auto",{tasks:true}),"tasks");
});
test("見に行く候補は現実の月とエリアが重なるものだけ。既に選んだ種、他の月、移動した写真は除く",()=>{
  const {atlas}=sample();
  const rows=name=>records.filter(o=>o.name===name);
  const trip=tripInfo([a,b],atlas,6);
  assert.deepEqual(trip.months,[5,6]);
  assert.equal(trip.now,1);
  assert.deepEqual(neighbors([a.name],rows,atlas,6,()=>true).map(p=>p.o),[c]);
  assert.deepEqual(neighbors([a.name],rows,atlas,4,()=>true),[]);
  assert.deepEqual(neighbors([a.name],rows,atlas,6,o=>o!==c),[]);
});
test("現地向けに詳しい場所を案内しない対象は、登録後も分布や近隣の候補に使わない",()=>{
  const {atlas}=sample();
  const normal=tripInfo([a,b],atlas,6);
  assert.match(fieldHints({name:a.name,trip:normal,registered:true,mayMap:true}),/data-trip-map/);
  for(const name of ["エゾアカガエル","オオワシ"]){
    const rows=[{...a,name},{...b,name}];
    assert(!rows.some(tripLocation));
    const trip=tripInfo(rows,atlas,6);
    assert.deepEqual(trip.months,[5,6]);
    assert.deepEqual(trip.places,[]);
    assert.deepEqual(trip.zones,[]);
    assert.deepEqual(neighbors([name],()=>rows,atlas,6,()=>true),[]);
    const html=fieldHints({name,trip:normal,registered:true,mayMap:true});
    assert.match(html,/詳しい場所は案内していません/);
    assert.doesNotMatch(html,/data-trip-map|data-land/);
  }
});

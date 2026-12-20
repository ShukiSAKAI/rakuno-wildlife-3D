import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fieldIndex} from "../src/progress/field-index.js";
import {fieldLedger} from "../src/progress/field-ledger.js";
import {account,validHonours,honours,HONOURS_KEY,rankAt,steps,mementos,fieldLevel,fieldTarget} from "../src/progress/honours.js";
import {achievements} from "../src/progress/achievements.js";
import {awardNumber,findAward} from "../src/community/card-publication.js";
import {checkSection} from "../src/progress/save-data.js";

const at=Date.UTC(2026,11,18);
const source=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url),"utf8")).observations;
const index=fieldIndex(source.map(o=>({...o,x:0,z:0})));
const [a,b]=index.byName.get("シラカンバ");
const solo=index.list.find(o=>index.byName.get(o.name).length===1);
const run=(s=[],book={},raw=null,notes=null)=>{
  const leaves=fieldLedger(fieldIndex(s),()=>book,notes,()=>at);
  const saves=[];
  const h=honours({raw,evaluate:achievements,clock:()=>at,save:entries=>saves.push(entries[HONOURS_KEY])});
  const atlas={data:{visits:{},completed:{}}};
  const refresh=(metrics={})=>h.refresh({leaves,atlas,book,...metrics});
  const add=o=>{
    const row=book[o.name]??={n:0,t:at};
    row.o=o.id;row.n++;
    return leaves.register(o.name,o,"report",row.n===1);
  };
  refresh();return {book,h,leaves,atlas,refresh,add,saves};
};
test("a held, seen, or shared photo is not a registered species",()=>{
  const {h,leaves,refresh,add}=run([a,b,solo]);
  leaves.openNearby(a,0,30);leaves.hold(a);leaves.share(a);refresh();
  assert.equal(h.points,0);
  add(a);refresh();
  assert.equal(h.data.totals.names,10);assert.equal(h.data.totals.extra,0);
  add(a);assert.equal(refresh(),0);
  add(b);const change=refresh();assert.equal(change,6);
  assert.equal(h.data.totals.extra,4);assert.equal(h.data.totals.finished,2);
  add(b);add(a);assert.equal(refresh(),0);
  add(solo);refresh();
  assert.equal(h.data.totals.finished,4);
  assert.equal(h.data.totals.names,20);
  assert.equal(h.data.legacy,null);
});
test("old books retain species, rank, anonymous dates and one catch-up receipt",()=>{
  const {h,refresh,saves,leaves,book}=run(index.list,{[a.name]:{n:8},[solo.name]:{o:solo.id,n:3}});
  assert.equal(h.data.legacy.names,2);assert.equal(h.data.legacy.records,1);
  assert.equal(leaves.data.photos[solo.id].t,0);assert.equal(h.data.earned["species.1"],0);
  refresh({minimum:11});refresh();assert.equal(h.data.rank,11);assert.equal(h.metrics.rank.name,"キャンパス博士");
  h.dismiss();assert.equal(h.data.legacy,null);
  const prev=structuredClone(h.data);
  const newer=run(index.list,book,JSON.parse(saves.at(-1)),leaves.data);
  assert.deepEqual(newer.h.data,prev);
  assert.equal(newer.saves.length,0);
  newer.add(a);newer.refresh();
  assert.equal(newer.h.data.totals.extra,0);
  newer.add(b);newer.refresh();
  assert.equal(newer.h.data.totals.extra,4);
});
test("ranks and automatic gifts respect exact thresholds and omit unreachable goals",()=>{
  for(const [i,[n,name]] of steps.entries()){
    if(!Number.isFinite(n))continue;
    assert.equal(rankAt(n,820,false).name,name);
    if(i)assert.equal(rankAt(n-1,820,false).index,i-1);
  }
  assert.equal(rankAt(600,624,false).goal,624);
  assert.equal(rankAt(600,624,false).last,true);
  assert.equal(rankAt(624,624,true).index,steps.length-1);
  const {h,refresh,add}=run(index.list);
  let got=0;
  const next=()=>add(index.byName.get(index.names[got++])[0]);
  for(const [n,key] of mementos){
    while(got<Math.min(n-1,index.names.length-1))next();
    refresh();
    assert.equal(h.has(key),false,key+" before");
    next();refresh();
    assert.equal(h.has(key),true,key);
  }
  assert.equal(got,index.names.length);
});
test("new, removed and replaced photographs preserve the earned seal and spent balance",()=>{
  const {leaves,h,add,refresh,book}=run([a,solo]);
  add(a);add(solo);refresh();
  assert.ok(h.has("final"));
  const old=h.points;
  const expanded=run(index.list,book,structuredClone(h.data),structuredClone(leaves.data));
  assert.equal(expanded.h.points,old);
  assert.equal(expanded.h.data.totals.finished,4);
  assert.equal(expanded.h.has("final"),true);
  assert.equal(expanded.h.data.levels.Plantae,5);
  expanded.add(b);expanded.refresh();
  assert.equal(expanded.h.points,old+4);
  assert.equal(expanded.h.buy({key:"book.02",price:20}),true);
  const reduced=run([b],book,structuredClone(expanded.h.data),expanded.leaves.data);
  assert.equal(reduced.h.points,old+4-20);
});
test("no double spending or extra gift from invalid prices, rapid clicks and repeat requests",()=>{
  const {h,atlas,leaves,refresh,saves}=run([a,b]);
  for(const price of [-1,0,10,NaN,undefined,Number.MAX_VALUE])assert.equal(h.buy({key:"coat",price}),false);
  atlas.data.completed.birch=at;refresh();
  assert.equal(h.points,50);assert.equal(h.special("chapter5",20),true);
  assert.equal(h.special("chapter5",100),false);
  leaves.data.challenges[a.id]=5;
  refresh();assert.equal(h.points,75);
  assert.equal(h.buy({key:"coat",price:50}),true);
  assert.equal(h.buy({key:"coat",price:10}),false);
  assert.equal(h.buy({key:"constructor",price:5}),false);
  assert.deepEqual(account(h.data),{points:25,gained:75,spent:50});
  assert.ok(saves.every(x=>checkSection(HONOURS_KEY,x)));
  assert.ok(!validHonours({...h.data,purchases:{bag:5000}}));
  assert.ok(!validHonours({...h.data,stats:{tag:-1}}));
  assert.ok(!validHonours({...h.data,levels:{Aves:6}}));
});
test("every volume, including a one-species volume, has five attainable rewards",()=>{
  for(const m of [1,2,6,8,211,300]) {
    assert.equal(fieldLevel(0,m),0);
    for(let i=0;i<5;i++){
      const n=fieldTarget(m,i);
      assert.ok(fieldLevel(n,m)>=i+1);
      assert.ok(fieldLevel(n-1,m)<=i);
    }
  }
});
test("achievement ids and titles are unique, optional prizes never block solo completion",()=>{
  const {h,refresh,add,leaves}=run(index.list);
  for(const o of index.list)add(o);
  refresh();
  assert.equal(h.has("final"),true);assert.equal(h.metrics.full,true);
  assert.equal(leaves.counts().complete.got,index.names.length);
  assert.equal(h.data.totals.extra,4*(index.list.length-index.names.length));
  assert.equal(h.data.totals.finished,index.names.length*2);
  const ids=h.rows.map(x=>x.id);
  assert.equal(new Set(ids).size,ids.length);
  assert.equal(new Set(ids.map(awardNumber)).size,ids.length);
  for(const r of h.rows)assert.equal(findAward(h.rows,awardNumber(r.id)),r.title);
  assert.equal(new Set(h.rows.map(x=>x.title)).size,ids.length);
  assert.ok(ids.length>=150&&ids.length<=200);
  for(const r of h.rows.filter(r=>r.group==="kind"||r.group==="calendar"))assert.ok(r.done,r.id);
  assert.equal(h.title("teamBingo.1"),false);
  assert.equal(h.title("all.species"),true);
  const label=h.label;h.hide(true);assert.equal(h.label,label);
  h.event("tag");h.event("buddy",5);h.event("other");refresh();
  assert.equal(h.title("buddy.5"),true);
  assert.equal(h.data.earned["tag.1"],at);assert.equal(h.data.stats.other,undefined);
  assert.ok(checkSection(HONOURS_KEY,JSON.stringify(h.data)));
});

import {exchange,products,owns,clothing} from "../src/progress/keepsakes.js";
import {stationery} from "../src/progress/paper-stock.js";

test("a single player can exchange the entire catalog without time, district or online awards",()=>{
  const {refresh,add,h}=run(index.list);
  const unique=[...index.byName.values()].map(row=>row[0]);
  for(const o of unique.slice(0,5))add(o);
  refresh();
  assert.equal(h.data.totals.names,50);
  assert.ok(products.some(o=>o.key.startsWith("outfit.")&&o.price<=h.data.totals.names));
  for(const o of index.list)add(o);
  refresh();
  const earned=h.points,rank=h.data.rank,total=products.reduce((n,o)=>n+o.price,0);
  const {names,extra,finished}=h.data.totals;
  assert.ok(total<=names+extra+finished);
  // 全種を登録しても、依頼・研究・季節の手紙は報告を済ませるまで未達のまま。
  const needsReport=new Set(["shiori.pond","shiori.stamps","project.campus","project.thesis",
    "season.spring","season.summer","season.autumn","season.winter"]);
  const gifts=[...stationery,...clothing].filter(o=>o.gift);
  for(const gift of gifts)assert.equal(owns(h,gift),!needsReport.has(gift.gift),gift.name);
  for(const condition of needsReport)assert.ok(gifts.some(o=>o.gift===condition),condition);
  for(const o of products){
    assert.equal(exchange(h,o.key),true,o.key);
    assert.equal(exchange(h,o.key),false,o.key);
  }
  assert.equal(h.points,earned-total);
  const saved=structuredClone(h.data);
  assert.ok(validHonours(saved));
  const next=honours({raw:saved});
  assert.equal(next.data.rank,rank);
  for(const o of products)assert.ok(owns(next,o)&&!exchange(next,o.key));
  assert.equal(next.points,h.points);
  // 先輩の二つのお礼は野帳を埋めるだけでは出ず、報告後に受け取れる。
  for(const [id,points] of [["shiori.pond",20],["shiori.stamps",100]]){
    assert.ok(next.special(id,points));
    for(const item of gifts.filter(o=>o.gift===id)){
      assert.ok(owns(next,item));
      assert.ok(owns(honours({raw:structuredClone(next.data)}),item));
    }
  }
});

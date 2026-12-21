import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { fieldIndex, fieldCounts, searchWord, searchLevel, seasonIndex, weekStart } from "../src/progress/field-index.js";
import { fieldLedger, validLedger, LEAVES_KEY } from "../src/progress/field-ledger.js";
import { leaflets, albumLimit, pageLimit } from "../src/progress/leaflets.js";
import { checkSection } from "../src/progress/save-data.js";
import { inSlice, ledgerStrip, progressPage, recentPhotos, sliceLabel, taxonomy } from "../src/observations/field-shelf.js";

test("表紙は非表示・掲載終了・日付不明の写真を飛ばし、必要な枚数を確認したら止まる",()=>{
  const checked=[];
  const leaves={
    data:{photos:{1:{t:0},2:{t:9},3:{t:7},4:{t:13},5:{t:11},6:{t:10},7:{t:17},8:{t:4}}},
    index:{byId:new Map([1,2,3,4,5,6,8].map(id=>[id,{id,name:String(id)}]))},
    available:o=>{checked.push(o.id);return o.id!==5;},
  };
  const visible=name=>name!=="4";
  assert.deepEqual(recentPhotos(leaves,visible).map(o=>o.id),[6,2,3]);
  assert.deepEqual(checked,[5,6,2,3]);
  checked.length=0;
  assert.equal(recentPhotos(leaves,visible,1)[0].id,6);
  assert.deepEqual(checked,[5,6]);
  assert.deepEqual(recentPhotos(leaves,visible,10).map(o=>o.id),[6,2,3,8]);
  assert.deepEqual(recentPhotos(leaves,visible,0),[]);
});

const now=Date.parse("2026-12-18T14:10Z");
const row=(id,name,date,extra={})=>({
  id,name,date,x:-400,z:40,iconic:"Aves",added:"2026-12-15",obscured:false,photoRestricted:false,
  photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${id*10}/small.jpg`,
  user:"monitor", photoCredit:"no rights reserved",...extra,
});
const a=row(1,"ヒガラ","2024-06-21"),b=row(2,"ヒガラ","2026-01-08",{z:-210});
const c=row(3,"シラカンバ","2025-05-01",{iconic:"Plantae",x:-120,added:"2025-07-25"});
const make=(records,book={},raw)=>fieldLedger(fieldIndex(records),()=>book,raw,()=>now);

test("集計から開く一覧には今の対象だけを出し、以前の登録と全記録の残りは別に示す",()=>{
  const entries={"ヒガラ":{o:a.id,n:1,t:now},"シラカンバ":{o:c.id,n:1,t:now},"過去の一種":{o:99,n:1,t:now}};
  const j=make([a,b,c],entries);
  assert.equal(j.counts().species.got,2);
  assert.equal(j.registered("過去の一種"),true);
  assert.deepEqual(Object.keys(entries).filter(n=>inSlice(j,n,"registered")),["ヒガラ","シラカンバ"]);
  assert.match(ledgerStrip(j,"名誉調査員","次",3),/集計外の1種.*残りの観察記録は1件/s);
  j.openNearby(b,1,30);
  assert.match(ledgerStrip(j,"名誉調査員","次",3),/全種と全記録を達成/);
  assert.match(ledgerStrip(j,"名誉調査員","体験会",3,true),/体験会/);
});
test("実地メモは少しずつ表示し、ゲームに未登録でも元の日付を読める",()=>{
  const names=Array.from({length:40},(_,i)=>"観察"+i);
  const dates=Object.fromEntries(names.map(n=>[n,["2025-02-03"]]));
  const j=make([],Object.fromEntries(names.slice(0,39).map(n=>[n,{t:now}])));
  const page=i=>progressPage(j,()=>true,dates,"physical",i);
  assert.equal(page(0).match(/data-field-note/g).length,18);
  assert.equal(page(1).match(/data-field-note/g).length,18);
  assert.equal(page(2).match(/data-field-note/g).length,3);
  assert.match(page(2),/観察39　実地メモのみ<\/summary>2025-02-03/);
  assert.doesNotMatch(page(0),/観察39/);
});

test("collect only after a report, only at this marker and only once",()=>{
  const book={}, j=make([a,b,c],book);
  assert.equal(j.state(a.name),"unknown");
  j.identify(a.name);
  assert.equal(j.state(a.name),"named");
  assert.equal(j.openNearby(a,33,30),null);
  assert.equal(j.state(a.name),"named");
  assert.equal(j.openNearby(a,30,30),null);
  assert.equal(j.state(a.name),"seen");
  assert.equal(j.hold(a),true);
  assert.equal(j.register(a.name,a),null);
  assert.deepEqual(j.counts().species,{got:0,total:2});
  book[a.name]={t:now,n:1,o:a.id};
  assert.equal(j.register(a.name,a,"report",true).first,true);
  assert.equal(j.entry("held",a),false);
  assert.equal(j.state(a.name),"registered");
  assert.equal(j.openNearby(a,4,30),null);
  assert.equal(j.openNearby(b,31,30),null);
  assert.equal(j.openNearby({...b,name:c.name},1,30),null);
  assert.equal(j.openNearby({...b,private:true},1,30),null);
  assert.equal(j.counts().records.got,1);
  assert.equal(j.openNearby(b,2,30).completed,true);
  assert.equal(j.openNearby(b,1,30),null);
  assert.equal(j.state(a.name),"complete");
  assert.deepEqual(j.counts().records,{got:2,total:3});
  assert.deepEqual(j.counts().species,{got:1,total:2});
  assert.deepEqual(j.summary(a.name).season.map(s=>s.got),[0,1,0,1]);
  assert.equal(j.counts().week.got,2);
  assert.equal(j.counts().area[1].got,1);
  assert.equal(j.counts().volume.Aves.got,1);
  assert.equal(j.counts().year[2024].got,1);
  assert.equal(j.counts().month[1].got,1);
  assert.equal(j.data.milestones["groupRecords.Aves"].t,now);
});

test("single record, newly added observations, removed or replaced images",()=>{
  const book={}, j=make([a],book);
  book[a.name]={o:1,t:now,n:1};
  assert.equal(j.register(a.name,a,"report",true).completed,true);
  assert.deepEqual(j.summary(a.name).stamp,{n:1,t:now});
  assert.deepEqual(j.data.milestones.records,{n:1,t:now});
  const later=make([a,b],book,j.data);
  assert.equal(later.summary(a.name).added,1);
  assert.equal(later.summary(a.name).state,"registered");
  assert.deepEqual(later.summary(a.name).stamp,{n:1,t:now});
  assert.equal(later.openNearby(b,2,30).completed,false);
  const replaced={...a,photo:c.photo}, j2=make([replaced,{...b,obscured:true}],book,later.data);
  assert.equal(j2.counts().records.got,1);
  assert.equal(j2.cover(a.name),undefined);
  assert.equal(j2.openNearby(replaced,1,30),null);
  assert.equal(j2.cover(a.name),replaced);
  const removed=make([],book,later.data);
  assert.equal(removed.registered(a.name),true);
  assert.equal(removed.counts().records.total,0);
  assert.equal(removed.summary(a.name).stamp.t,now);
});
test("migration preserves a species without inventing an id or the first date",()=>{
  const j=make([a,b,c],{ヒガラ:{t:5,n:2,o:b.id},シラカンバ:{t:0,n:1}});
  assert.equal(j.data.photos[b.id].t,0);
  assert.equal(j.data.photos[b.id].first,false);
  assert.equal(j.counts().records.got,1);
  assert.equal(j.cover(c.name),undefined);
  assert.equal(j.summary(c.name).stamp,undefined);
  const older=make([a,b,c],{ヒガラ:{t:now,n:1,o:b.id},シラカンバ:{t:0,n:1,o:a.id}});
  assert.equal(older.data.photos[b.id].t,now);
  assert.equal(older.owns(a),false);
  assert.equal(older.counts().species.got,2);
  assert.ok(validLedger(j.data));
});
test("shared photos never give credit, personal covers cannot select uncollected images",()=>{
  const book={},j=make([a,b,c],book);
  assert.equal(j.share(a),true);
  assert.equal(j.state(a.name),"shared");
  assert.equal(j.hold(a),false);
  assert.equal(j.choose(a),false);
  j.write(a.name,"ignored");
  assert.equal(j.read(a.name),"");
  book[a.name]={t:now,n:1,o:1};
  j.register(a.name,a,"report",true);
  assert.equal(j.entry("shared",a),false);
  j.toggle(a.name);
  j.write(a.name,"<script> 新緑のころ、2羽 & 1羽");
  assert.equal(j.choose(b),false);
  j.openNearby(b,8,30);
  assert.equal(j.choose(b),true);
  const saved=JSON.stringify(j.data);
  assert.ok(checkSection(LEAVES_KEY,saved));
  assert.ok(!saved.includes("https://"));
  assert.ok(!saved.includes("<script>"));
  const again=make([a,b,c],book,JSON.parse(saved));
  assert.equal(again.cover(a.name),b);
  assert.equal(again.read(a.name),"<script> 新緑のころ、2羽 & 1羽");
  assert.ok(again.data.favorites[a.name]);
  assert.equal(validLedger({photos:{1:{name:a.name,t:now,media:-2}}}),false);
});
test("search levels and years are based on the usable local records",()=>{
  const index=fieldIndex([a,b,c,b,{...c,id:90,x:NaN}, {...c,id:80,photoCredit:"protected"},
    {...c,id:81,private:true}, {...c,id:82,name:"カエル目"}, {...c,id:84,name:"Corvus"}],new Set([a.name]));
  assert.deepEqual(index.names,[c.name]);
  assert.equal(index.list.length,1);
  assert.equal(searchWord(" ｼﾗカンバ "),"しらかんば");
  assert.deepEqual([0,1,2,3,4,5,9,12].map(searchLevel),[0,5,4,3,3,2,2,1]);
  assert.deepEqual(Array.from({length:12},(_,i)=>seasonIndex(i+1)),[3,3,0,0,0,1,1,1,2,2,2,3]);
  assert.equal(weekStart(Date.parse("2026-12-13T15:05Z")),"2026-12-14");
  assert.equal(fieldCounts(index,()=>true,()=>true,now).week.total,0);
});
test("an entire public campus catalogue has no unattainable singletons or double credits",()=>{
  const rows=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url))).observations;
  const book={}, j=make(rows.map(o=>({...o,x:o.lng,z:o.lat})),book);
  assert.ok(j.index.names.length>500);
  for(const [name,rs] of j.index.byName){
    const [first,...others]=rs;
    book[name]={t:now,n:1,o:first.id};
    j.register(name,first,"report",true);
    for(const o of others)assert.ok(j.openNearby(o,0,30));
    assert.equal(j.state(name),"complete");
  }
  assert.equal(j.counts().records.got,j.index.list.length);
  assert.equal(Object.keys(j.data.completed).length,j.index.names.length);
  assert.ok(checkSection(LEAVES_KEY,JSON.stringify(j.data)));
});

import { practice, answer, reviewPage } from "../src/observations/field-review.js";
test("the reader opens the right volume and remembers a wrong answer until a correct retry",()=>{
  const visible=()=>true;
  const j=make([a,b,c],{ヒガラ:{n:1,t:now,o:1},シラカンバ:{n:1,t:now,o:3}});
  assert.equal(inSlice(j,"ヒガラ","volume.Aves"),true);
  assert.equal(inSlice(j,"ヒガラ","season.3"),true);
  assert.equal(inSlice(j,"ヒガラ","area.1"),true);
  assert.equal(sliceLabel("volume.Plantae"),"植物");
  assert.match(taxonomy(j.index.names,j,[],n=>n),/data-branch="鳥"/);
  assert.match(taxonomy(j.index.names,j,["植物"],n=>n),/シラカンバ/);
  const drill=practice(j,visible,"hide","Aves",1);
  assert.equal(drill.queue.length,1);
  assert.doesNotMatch(reviewPage(j,visible,drill),/ヒガラ/);
  assert.equal(answer(j,drill,false),true);
  assert.equal(answer(j,drill,true),false);
  assert.match(reviewPage(j,visible,drill),/ヒガラ/);
  const retry=practice(j,visible,"review");
  assert.deepEqual(retry.queue.map(q=>q.id),[1]);
  assert.equal(answer(j,retry,true),true);
  assert.equal(practice(j,visible,"review").queue.length,0);
  assert.equal(practice(j,name=>name!==a.name,"quiz").queue.length,1);
});
test("cropped images are restricted to current public domain photos",()=>{
  const o={...a,photoCredit:"(c) Campus, some rights reserved (CC BY-NC)"};
  const j=make([o],{ヒガラ:{n:1,t:now,o:1}});
  assert.equal(practice(j,()=>true,"crop").queue.length,0);
  assert.equal(practice(j,()=>true,"quiz").queue.length,1);
});

test("a booklet saves only collected media, in order, with no pages shown by default",()=>{
  const book={ヒガラ:{},シラカンバ:{}},leaves=make([a,b,c],book);
  let blocked=false,changes=0;
  const volumes=leaflets(leaves,name=>!blocked||name!==a.name,()=>changes++,()=>now);
  leaves.openNearby(a,2,30);
  leaves.openNearby(c,1,30);
  assert.equal(volumes.create("まだ",[1,2]),undefined);
  leaves.openNearby(b,5,30);
  leaves.toggle(a.name);
  leaves.write(a.name,"手元のメモ");
  assert.equal(volumes.create("二重",[1,1]),undefined);
  assert.equal(volumes.create("空",[]),undefined);
  const key=volumes.create("　 春 と 冬　",[1,2]);
  assert.equal(changes,1);
  assert.equal(volumes.title(key),"春 と 冬");
  assert.deepEqual(volumes.find({query:"ひがら",star:true}).map(o=>o.id),[1,2]);
  assert.deepEqual(volumes.rows(key,true),[]);
  assert.equal(volumes.create("",[3,2],key),undefined);
  assert.equal(volumes.create("",[3],key),key);
  assert.equal(volumes.edit(key,"before",0),false);
  assert.equal(volumes.edit(key,"after",0),true);
  assert.deepEqual(volumes.rows(key).map(p=>p.o.id),[2,1,3]);
  volumes.edit(key,"show",1);
  assert.deepEqual(volumes.rows(key,true).map(p=>p.o.id),[1]);
  volumes.edit(key,"before",1);
  assert.equal(volumes.rows(key,true)[0].i,0);
  blocked=true;
  assert.deepEqual(volumes.rows(key,true),[]);
  assert.equal(volumes.rows(key)[0].o,null);
  assert.equal(volumes.edit(key,"show",1),false);
  assert.deepEqual(volumes.find().map(o=>o.id),[3]);
  assert.equal(volumes.create("",[2]),undefined);
  assert.equal(volumes.edit(key,"name",null,"<四季>の一枚"),true);
  assert.equal(volumes.title(key),"四季の一枚");
  const data=JSON.stringify(leaves.data);
  assert.ok(checkSection(LEAVES_KEY,data));
  assert.doesNotMatch(JSON.stringify(leaves.data.albums),/http|photoCredit|observ|user|memo/);
  const again=make([{...a,photo:c.photo},b,c],book,JSON.parse(data));
  const changed=leaflets(again,()=>true,()=>{});
  assert.equal(changed.rows(key)[0].o,null);
  assert.deepEqual(changed.rows(key,true),[]);
  assert(changed.edit(key,"remove",0));
  assert(changed.edit(key,"erase"));
  assert.deepEqual(changed.list(),[]);
  assert.equal(again.read(a.name),"手元のメモ");
  assert.equal(again.counts().records.got,3);
});
test("bound the number and size of booklets and ignore malformed imports",()=>{
  const sample=Array.from({length:pageLimit+1},(_,i)=>row(i+5,"ヒガラ","2026-05-11"));
  const ledger=make(sample,{ヒガラ:{}});
  for(const o of sample)ledger.openNearby(o,2,30);
  const books=leaflets(ledger,()=>true,()=>{},()=>now);
  const ids=sample.map(o=>o.id);
  assert(!books.create("",ids));
  ids.pop();
  for(let i=0;i<albumLimit;i++)assert(books.create("",ids));
  assert(!books.create("",[5]));
  assert(validLedger(ledger.data));
  const t=books.get(books.list()[0]);
  const valid=album=>validLedger({albums:{17:album}});
  assert(!valid({...t,title:"%broken"}));
  assert(!valid({...t,pages:[null]}));
  assert(!valid({...t,pages:[...t.pages,t.pages[0]]}));
  assert(!valid({...t,pages:[{...t.pages[0],show:1}]}));
  assert(!validLedger({albums:{name:t}}));
  assert(!validLedger({albums:{...ledger.data.albums,1:t}}));
});

test("練習の入口には登録済みの分冊の写真を一種につき一枚まで出し、名前と未取得の写真を伏せる",()=>{
  const j=make([a,b,c],{ヒガラ:{n:1,t:now,o:1},シラカンバ:{n:1,t:now,o:3}});
  const birds=reviewPage(j,()=>true,null,"Aves");
  assert.match(birds,/fl-specimens/);
  assert.equal(birds.match(/<img /g)?.length,1);
  assert.ok(birds.includes(a.photo) && !birds.includes(c.photo) && !birds.includes(b.photo));
  assert.doesNotMatch(birds,/ヒガラ/);
  assert.match(birds,/写真の出典と利用条件/);
  const hidden=reviewPage(j,n=>n!=="ヒガラ",null,"");
  assert.ok(!hidden.includes(a.photo) && hidden.includes(c.photo));
  assert.doesNotMatch(reviewPage(j,()=>false,null,""),/fl-specimens|<img /);
});

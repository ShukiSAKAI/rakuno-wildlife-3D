import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateOrganizations,checkPublished} from "./check-walk-organizations.mjs";
import {photoLicense,makeArchive,validDay,dateInJapan,fieldOf,cleanTitle} from "../src/exploration/records.js";
import {loadNotes,saveNotes} from "../src/exploration/storage.js";
import {credit,photo,photoSource,dayLimits,when,setWhen} from "../src/exploration/elements.js";
import {obtained,noteDay,dayOfWeekStart,fieldCounts,saveComparison,savedPairs,gameDay,validMark,
  sameKind,questionFor,lineagePages,lineageHint,fieldLocations,monthSeries,nameMatches} from "../src/exploration/collections.js";

test("ひらがな、半角カナと英字を含む名前から探せる",()=>{
  assert.ok(nameMatches("シラカンバ"," しらかんば "));
  assert.ok(nameMatches("ナナカマド","ｶﾏﾄﾞ"));
  assert.ok(nameMatches("Aves","ａｖ"));
  assert.ok(!nameMatches("キアゲハ","クジャク"));
});
test("公開用の案内ファイルに確認前の原稿や許可のない写真を入れない",()=>{
  assert.ok(checkPublished()>=0);
  assert.ok(validateOrganizations([{status:"pending"}],()=>null).length);
});
import {LETTERS,offerLetter,validLetter,fitsLetter,createSeasons} from "../src/exploration/seasons.js";
import {unlocked,createOutfit} from "../src/exploration/outfit.js";
import {takeHome,earnStamp} from "../src/exploration/visits.js";
import {reviewedGroups,example,edition} from "../src/exploration/organizations.js";
import {records} from "../server/src/walk-records.js";
import {createStudy} from "../src/exploration/study.js";
import {firstSpread,openPair,comparePage} from "../src/exploration/compare.js";
import {meetingTime,bearingHint,letterLevel,teamPage,notifyLetters} from "../src/exploration/group-page.js";
import {renderBingo,souvenirs} from "../src/exploration/bingo-page.js";
import {blankCard} from "../src/exploration/bingo.js";

const json=p=>JSON.parse(readFileSync(new URL("../data/"+p+".json",import.meta.url)));
const obs=json("observations").observations;
const excluded=new Set(json("excluded-observations").ids);
const coords=new Map(records.map(o=>[o.id,o]));
const full=obs.filter(o=>!excluded.has(o.id)).map(o=>({...o,x:coords.get(o.id)?.x,z:coords.get(o.id)?.z}));
const archive=makeArchive(full);
const a=archive.item(361042497),b=archive.item(419489364),now=Date.parse("2026-12-16T12:00:00Z");
const book={[a.name]:{t:now,o:a.id,n:1}};
const marks={[a.id]:[25,88],[b.id]:[25,75]};

test("最初の手紙と途中参加。返事済み・自分の一枚・通知を絞った時には知らせない",()=>{
  const sent=[],state={filter:0};
  const ctx={state,archive,ui:{showToast:t=>sent.push(t)},canOpen:()=>true,net:()=>({myId:"me"}),wanted:()=>[]};
  const n={id:a.id,from:"sender",replies:{}};
  const packet={g:"a",notes:[n]};
  notifyLetters(ctx,null,packet);
  assert.equal(sent.length,1);
  assert.match(sent[0],/手紙があります/);
  notifyLetters(ctx,packet,packet);
  notifyLetters(ctx,null,{...packet,notes:[{...n,from:"me"}]});
  notifyLetters(ctx,null,{...packet,notes:[{...n,replies:{me:0}}]});
  for(state.filter of [1,2])notifyLetters(ctx,null,packet);
  assert.equal(sent.length,1);
  state.filter=0;
  notifyLetters(ctx,{g:"a",notes:[]},packet);
  assert.match(sent[1],/手紙が届いた/);
});

test("退出後の手紙には今の人数と送り主の退出を示し、保存の選択は残す",()=>{
  const net={myId:"me",groupKey:"g",groupSize:1,groupIds:["peer"]};
  const notes=[{id:a.id,from:"me",replies:{}},{id:b.id,from:"peer",replies:{}}];
  const ctx={archive,net:()=>net,live:{notes},ui:{position:()=>({x:0,z:0})},
    person:id=>id,state:{filter:2,picks:[]},value:a.id,level:2};
  const inbox=()=>teamPage(ctx,"inbox"), detail=()=>teamPage(ctx,"note");
  assert.match(inbox(),/返事を待っています/);
  assert.match(inbox(),/peerからのお誘い/);
  net.groupSize=0; net.groupIds=[];
  assert.doesNotMatch(inbox(),/返事を待っています|からのお誘い/);
  assert.match(inbox(),/peer（退出済み）/);
  assert.match(detail(),/今は班に自分だけです/);
  ctx.value=b.id;
  assert.match(detail(),/送り主は班を抜けました/);
  assert.match(detail(),/あとで見る/);
  assert.doesNotMatch(detail(),/手紙を返せます/);
  net.groupSize=1; net.groupIds=["peer"]; notes[0].replies.peer=1;
  assert.match(inbox(),/peer「あとで見る」/);
  assert.match(detail(),/手紙を返せます/);
});

test("発見の手紙には北を上にした方角だけを出す。近くなら方向を決めつけない",()=>{
  const p={x:18,z:10};
  assert.equal(bearingHint(p,{x:19,z:16}),"すぐ近く");
  assert.equal(bearingHint(p,{x:-42,z:-50}),"ここから北西の方");
  assert.equal(bearingHint(p,{x:90,z:10}),"ここから東の方");
  assert.equal(bearingHint(p,{x:18,z:999}),"ここから南の方");
  assert.equal(bearingHint(p,{}),"");
});

test("手紙で選ぶまでは、届いた写真が共有盤や記念切手にも答えを出さない",()=>{
  const card=blankCard(Array(9).fill("any"));
  card.photos[0]=a.id;
  const r={card,mode:"shared",winners:[]};
  const ctx={archive,net:()=>({myId:"me"}),live:{host:"sender",notes:[{id:a.id,from:"sender",replies:{}}]},
    ui:{touch:true},revealed:new Set(),peeked:new Set(),
    state:{souvenirs:[{mode:"shared",photos:[a.id,-1,-1],date:"2026-12-15"}]},
    play:{current:()=>r,team:()=>r,pending:()=>0,held:()=>0,user:()=>"me"}};
  const html=()=>renderBingo(ctx,"")+souvenirs(ctx);
  assert.equal(letterLevel(ctx,a.id),0);
  assert.match(html(),/cardNote/);
  assert.ok(!html().includes(a.name) && !html().includes(a.photo));
  ctx.peeked.add(a.id);
  assert.ok(!html().includes(a.name) && html().includes(a.photo));
  assert.doesNotMatch(html(),/href="[^"]*\/(observations|photos)\//);
  assert.match(html(),/wx-credit/);
  ctx.revealed.add(a.id);
  assert.ok(html().includes(a.name));
  ctx.revealed.clear();
  ctx.live.notes[0].from="me";
  assert.equal(letterLevel(ctx,a.id),2);
  assert.equal(letterLevel(ctx,b.id),2);
  // 掲載先の写真だけが新しくなったとき、別の写真を以前の手紙や盤に載せない。
  card.media=[1];ctx.state.souvenirs[0].media=[1];ctx.live.notes[0].media=1;
  assert.ok(!html().includes(a.photo) && !html().includes(a.name));
  ctx.value=a.id;ctx.level=2;
  assert.match(teamPage(ctx,"note"),/差し替え/);
});

test("あとで読む手紙は解散後も一段ずつ開く。写真を差し替えたら仮登録しない",()=>{
  const id=a.id, learned=[], media=Number(a.photo.split("/").at(-2));
  const ctx={value:id,archive,net:()=>null,live:null,ui:{position:()=>null},
    state:{picks:[id],pickMedia:{[id]:media}},learnedFromGroup:o=>learned.push(o.id),
    peeked:new Set(),revealed:new Set()};
  const note=()=>teamPage(ctx,"note");
  ctx.level=0;assert.equal(letterLevel(ctx,id),0);
  assert.ok(!note().includes(a.name));
  ctx.level=1;ctx.peeked.add(id);assert.equal(letterLevel(ctx,id),1);
  const peek=note();
  assert.ok(!peek.includes(a.name));
  assert.match(peek,/wx-credit/);
  assert.doesNotMatch(peek,/href="[^"]*\/(observations|photos)\//);
  assert.deepEqual(learned,[]);
  ctx.level=2;ctx.revealed.add(id);
  assert.equal(letterLevel(ctx,id),2);
  assert.ok(note().includes(a.name));
  assert.deepEqual(learned,[id]);
  ctx.state.pickMedia[id]=1;
  assert.match(note(),/差し替え/);
  assert.deepEqual(learned,[id]);
});

test("見開きの入口は未発見の写真を伏せ、別の月の一枚を見つけたら直接並べられる",()=>{
  const state=loadNotes(null), show=new Set([a.id,b.id]);
  const ctx={book:()=>book,archive:makeArchive([a,b],o=>show.has(o.id)),state,available:()=>true};
  const before=firstSpread(ctx);
  assert.match(before,/data-wx="map"/);
  assert.ok(before.includes(a.photo) && !before.includes(b.photo));
  ctx.available=()=>false;
  assert.doesNotMatch(firstSpread(ctx),/data-wx="map"/);
  state.seen[b.id]=now;
  const pair=firstSpread(ctx);
  assert.ok(pair.includes(a.photo) && pair.includes(b.photo));
  assert.match(pair,/data-wx="pair"/);
  assert.match(pair,/月と\d+月/);
  show.delete(b.id);
  assert.ok(!firstSpread(ctx).includes(b.photo));
  show.add(b.id);
  assert.ok(saveComparison(state,book,a,b,marks,now));
  const saved=firstSpread(ctx);
  assert.match(saved,/見開きを開く/);
  assert.ok(saved.includes(`data-v="${a.id},${b.id}"`));
  assert.ok(saved.includes(a.photo) && saved.includes(b.photo));
  assert.match(saved,/写真の出典と利用条件/);
  show.delete(b.id);
  const removed=firstSpread(ctx);
  assert.ok(!removed.includes(b.photo));
  assert.doesNotMatch(removed,/data-wx="pair"/);
});

test("通知だけの種や未登録の写真を、見開きの入口で見せない",()=>{
  const state=loadNotes(null);
  state.seen[a.id]=state.seen[b.id]=now;
  const ctx={book:()=>({[a.name]:{shown:true,o:a.id}}),archive,state,available:()=>true};
  const page=firstSpread(ctx);
  assert.match(page,/報告/);
  assert.ok(!page.includes(a.photo) && !page.includes(b.photo) && !page.includes(a.name));
  assert.doesNotMatch(page,/data-wx="(?:pair|map)"|srcset=|https?:\/\//);
  const images=[...page.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(images.length,3);
  for (const src of images) assert.match(src,/^assets\/ui\/guide-[a-z]+\.webp$/);
});

test("班の全写真の権利、公開範囲、日付、除外リストと照合する",()=>{
  const ids=new Set();
  for(const o of records) {
    const full=archive.item(o.id);
    assert.ok(full && !ids.has(o.id) && !excluded.has(o.id));
    ids.add(o.id);
    assert.equal(o.iconic,full.iconic);assert.equal(o.taxonId,full.taxonId);
    const right=photoLicense(full),card=credit(full,true);
    assert.ok(card.includes(right.url) && card.includes("（部分）") && card.includes("/photos/"+full.photo.split("/").at(-2)));
    assert.ok(card.includes("/observations/"+o.id));
    assert.equal(o.day,Number(full.date?.slice(8,10))||0);
    assert.equal(o.month,Number(full.date?.slice(5,7))||0);
    for(const field of ["user","name","lat","lng","photo","photoCredit"])assert.equal(Object.hasOwn(o,field),false);
  }
  assert.ok(records.length>1000);
});
test("写真ごとに利用条件を判定する。位置の秘匿、権利不明、外部URL、許容外の加工を避ける",()=>{
  for (const bad of [{id:0},{photo:null},{photoRestricted:true},{photoRestricted:undefined},{obscured:true},
    {private:true},{geoprivacy:"private"},{masked:true},{photoCredit:null},{photoCredit:"(c) 写真家, some rights reserved (CC BY-NC-ND)"},
    {user:" ",photoCredit:"no rights reserved"},{photo:"javascript:alert(1)"},{photo:a.photo+"?private"},{photoCredit:""}]) {
    const o={...a,...bad};
    assert.equal(photoLicense(o),null);assert.equal(credit(o),"");assert.equal(photoSource(o),"");assert.ok(!photo(o).includes("<img"));
  }
  const safe=credit({...a,photoCredit:'(c) <name & "guest">, some rights reserved (CC BY-NC)'});
  assert.ok(!safe.includes("<name") && safe.includes("&lt;name &amp; &quot;guest&quot;&gt;"));
  const unknown={...a,name:"不明",photoCredit:"no rights reserved",user:"<bird> & sky"};
  const source=photoSource(unknown,"Photo");
  assert.equal(credit(unknown),"");
  assert.match(source,/>Photo<\/a> <bdi translate="no">&lt;bird&gt; &amp; sky<\/bdi>/);
  const named=credit({...a,photoCredit:"(c) 木と鳥, some rights reserved (CC BY-NC)"});
  assert.match(named,/<bdi translate="no">木と鳥<\/bdi>/);
  assert.match(source,/publicdomain\/zero\/1.0\/">CC0/);
  assert.doesNotMatch(source,/no rights reserved|\/observations\//);
  let hide=false;
  const filtered=makeArchive([a,a,b],()=>!hide);
  assert.equal(filtered.all.length,2);hide=true;
  assert.equal(filtered.item(a.id),null);assert.equal(filtered.others(a).length,0);
});
test("パソコンの年月日は閏年、最短日、当日に収める。集合時刻の翌日は日本時間で判定する",()=>{
  const min="2024-01-08", max="2026-03-18";
  assert.deepEqual(dayLimits("2024-02",min,max),[1,29]);
  assert.deepEqual(dayLimits("2025-02",min,max),[1,28]);
  assert.deepEqual(dayLimits("2024-01",min,max),[8,31]);
  assert.deepEqual(dayLimits("2026-03",min,max),[1,18]);
  const field={min,max,type:"date"};
  const list=[{value:"2026",options:[]},{value:"12",options:[{value:"03"},{value:"04"}]},
    {value:"31",options:[{value:"08"},{value:"19"}]}];
  const box={querySelector:()=>field,querySelectorAll:()=>list};
  setWhen(box);
  assert.equal(field.value,max);
  assert.deepEqual(list[1].options.map(o=>o.disabled),[false,true]);
  assert.deepEqual(list[2].options.map(o=>o.disabled),[false,true]);
  list[0].value="2024";list[1].value="01";list[2].value="06";
  setWhen(box);
  assert.equal(field.value,min);
  field.type="time";list.shift();list[0].value="00";list[1].value="09";
  setWhen(box);
  assert.equal(field.value,"00:09");
  const evening=Date.parse("2026-12-31T23:58:00+09:00");
  assert.equal(meetingTime(evening,evening),"23:58");
  assert.equal(meetingTime(evening+660000,evening),"明日 00:09");
  assert.match(when("日","date",max,min,max),/type="date"/);
});
test("表紙の着替えでは推しの付箋を消さず、写真を開いたときだけ既読にする",()=>{
  const state=loadNotes(null);
  state.friend={name:a.name,known:[a.id]};
  const notes=[];
  const study=createStudy({archive,state,book:()=>book,save(){},go:(...args)=>notes.push(args),coverName:()=>a.name});
  study.favorite(a);
  assert.match(study.label(a),/新しい写真/);
  study.action("fresh",String(a.id));
  assert.equal(notes[0][0],"study/fresh");
  assert.ok(!notes[0][1].includes(a.id));
  assert.equal(study.label(a),"");
});
test("端末にだけ残す観察日と野帳の登録日は別。日付は日本の暦で重複させない",()=>{
  const s=loadNotes(null);
  assert.equal(dateInJapan(Date.parse("2026-12-16T15:00:00Z")),"2026-12-17");
  assert.equal(dayOfWeekStart(Date.parse("2026-12-13T15:00:00Z")),"2026-12-14");
  assert.equal(dayOfWeekStart(Date.parse("2026-12-13T14:59:59Z")),"2026-12-07");
  for(const invalid of ["2026-12-17","2026-02-29","2026-04-31","2026-2-2","","0000-00-00"])assert.equal(validDay(invalid,now),false);
  assert.ok(noteDay(s,a.name,"2024-02-29",now));assert.ok(!noteDay(s,a.name,"2024-02-29",now));
  assert.ok(noteDay(s,a.name,"2026-10-15",now));
  assert.deepEqual(s.dates[a.name],["2026-10-15","2024-02-29"]);
  assert.equal(gameDay(a,book,s),"2026-12-16");
  s.leaves[b.id]=true;
  assert.equal(gameDay(b,book,s),"");
  assert.equal(book[a.name].t,now);
  assert.deepEqual(loadNotes({getItem(){throw Error();}}),loadNotes(null));
  assert.ok(!saveNotes({setItem(){throw Error();}},s));
});

test("寄せられた一枚だけでは登録しない。別記録の二枚と両方の印がそろって初めて見開きになる",()=>{
  const s=loadNotes(null);
  assert.ok(sameKind(a,b));assert.ok(!sameKind(a,a));
  assert.ok(!sameKind(a,{...b,photo:a.photo}));
  assert.ok(!sameKind(a,{...b,taxonId:null}));
  assert.ok(!obtained({[a.name]:{shown:true}},a.name));
  for(const p of [[.5,1],[1,101],["a",1],[-1,2],[1],null])assert.ok(!validMark(p));
  assert.equal(saveComparison(s,{},a,b,marks),null);
  assert.equal(saveComparison(s,book,a,b,{[a.id]:[50,50]}),null);
  const first=saveComparison(s,book,a,b,marks);
  assert.ok(first.newPair && first.first && first.entry.letter);
  first.entry.answer="赤い実はどこにある？";
  const next=saveComparison(s,book,b,a,marks);
  assert.ok(!next.newPair && !next.first && next.entry.letter);
  assert.equal(next.entry.answer,first.entry.answer);
  assert.match(questionFor(a,marks[a.id]),/左下/);
  assert.equal(savedPairs(s,archive).length,1);
  assert.equal(savedPairs(s,makeArchive([a])).length,0);
  const replace={...a,photo:a.photo.replace(/photos\/\d+\//,"photos/101/")};
  const ctx={state:s,book:()=>book,archive:makeArchive([replace,b]),go:(_,v)=>{ctx.value=v;}};
  const entry=firstSpread(ctx);
  assert.match(entry,/写真が差し替えられました/);
  assert.ok(!entry.includes(a.photo) && !entry.includes(replace.photo));
  openPair(ctx,[a.id,b.id]);
  assert.equal(ctx.marks[a.id],undefined);
  assert.deepEqual(ctx.marks[b.id],marks[b.id]);
  const page=comparePage(ctx,"pair");
  assert.match(page,/差し替え/);
  assert.ok(page.includes(first.entry.answer));
  s.correct[a.name]=a.id;
  const scores=fieldCounts(s,book,archive)[fieldOf(a)];
  assert.deepEqual([scores.gathered,scores.compared,scores.recognized],[1,1,1]);
  assert.ok(unlocked(scores));assert.ok(!unlocked({gathered:2,compared:0,recognized:1}));
  assert.equal(cleanTitle("Plantae"),"Plantae");
  for(const k of ["",{},null,"toString","<img>"])assert.equal(cleanTitle(k),"");
});
test("季節と場所を写真から拾う。写真がない月は完成条件に含めない",()=>{
  const area=makeArchive([a,b]);
  assert.equal(monthSeries([b,a])[0][0],5);
  const seen={[a.id]:now};
  assert.ok(!fieldLocations(area,()=>"大学",seen)[0].done);
  seen[b.id]=now;
  const loc=fieldLocations(area,()=>"大学",seen)[0];
  assert.ok(loc.done);assert.equal(loc.found,2);
  const allBook=Object.fromEntries(archive.all.map(o=>[o.name,{n:1}]));
  const groups=lineagePages(allBook,archive);
  assert.ok(groups.length>50);
  assert.ok(groups.every(([key,set])=>/[科属]$/.test(key) && set.size>1));
  const other=archive.all.find(o=>o.taxonId!==a.taxonId && o.name!==a.name);
  const synthetic={[a.taxonId]:["見本科"],[other.taxonId]:["見本科"]};
  assert.equal(lineagePages(allBook,archive,synthetic).length,1);
});

test("四季のお願いは実際の学内写真で完成し、報告後に同じ写真で再度完了しない",()=>{
  for(const key of Object.keys(LETTERS)){
    const d=LETTERS[key],l={at:now,ids:d.label.map(()=>0),names:[],colors:[]};
    for(const i of d.label.keys()){
      const o=archive.all.find(o=>fitsLetter(key,i,o) && (key!=="autumn" || !l.names.includes(o.name)));
      assert.ok(o,d.name);
      assert.equal(offerLetter(key,l,o),i);
      assert.equal(offerLetter(key,l,o),-1);
    }
    if(key==="spring" || key==="autumn")assert.ok(!validLetter(key,l,archive));
    l.front=1;l.colors=[1,3,4];
    assert.ok(validLetter(key,l,archive),d.name);
    l.sent=now;assert.ok(!validLetter(key,l,archive));
  }
  assert.ok(!fitsLetter("winter",0,{...b,photo:a.photo}));
});
test("夏の見本は春に参加していなくても届き、夏の報告前に図鑑を変更しない",()=>{
  const state=loadNotes(null),reports=[];
  const ctx={archive,state,book:()=>({}),preview:()=>false,go(){},notice(){},refresh(){},save(){},ui:{
    season:()=>"summer",walk:{reported:true},showToast(){}},seasonReport:o=>reports.push(o)};
  const s=createSeasons(ctx);
  s.action("se-accept","summer");
  const entry=state.seasonal.summer;
  assert.ok(entry.ids[0] && !entry.ids[1]);assert.equal(Object.keys(state.seen).length,0);
  s.action("se-report");assert.equal(reports.length,0);
  s.offer(archive.all.find(o=>fitsLetter("summer",1,o)));
  s.action("se-report");s.action("se-report");
  assert.equal(reports.length,1);assert.equal(reports[0].id,entry.ids[1]);
  assert.equal(gameDay(archive.item(entry.ids[0]),{},state),"");
});

test("報告と正解の実績から選んだ装いは対戦に影響しない。開発用プレビューでは送らない",()=>{
  const state=loadNotes(null),calls=[];
  let preview=false,near=false;
  const ctx={archive,state,obs:full,book:()=>book,allowed:()=>true,preview:()=>preview,go(){},notice(){},refresh(){},save(){},
    read:k=>({thread:"s."+a.name,title:"Plantae"})[k],coverName:()=>"",ui:{withBuddy:()=>near,showToast(){},setStitch:(...p)=>calls.push(p)}};
  ctx.study=createStudy(ctx);ctx.outfit=createOutfit(ctx);
  ctx.outfit.report(a);assert.ok(!state.reports[a.name]);
  near=true;ctx.outfit.report(a);ctx.outfit.action("wear-thread");assert.equal(ctx.outfit.thread().word,a.name);
  ctx.outfit.action("wear-title");assert.equal(state.title,"");
  saveComparison(state,book,a,b,marks);
  ctx.outfit.milestone(b);ctx.outfit.action("wear-title");assert.equal(state.title,"Plantae");
  assert.equal(state.growth.Plantae,b.id);
  preview=true;ctx.outfit.apply();assert.equal(calls.at(-1)[1],"");assert.equal(calls.at(-1)[2],true);
});
test("試合の順位にかかわらず一つの報告で切手は一枚。写真がない試合、別種の報告は対象外",()=>{
  const s=loadNotes(null);
  for(const hunt of [true,false]){
    const third=archive.all.find(o=>o.name!==a.name);
    const match=takeHome([{record:a},{record:b},{record:a},{record:third},{}],"campus",hunt,archive,now);
    // 別の日のナナカマドを二度取っても、選ぶのは一種につき一枚。
    assert.deepEqual(match.ids,[a.id,third.id]);
    s.match=[match];assert.equal(earnStamp(s,archive,"その他",now),null);
    const stamp=earnStamp(s,archive,a.name,now);
    assert.equal(stamp.venue,3);assert.equal(stamp.hunt,hunt);
    assert.equal(earnStamp(s,archive,a.name,now),null);
  }
  assert.equal(takeHome([],"central",true,archive),null);
  assert.equal(takeHome([{record:a}],"bad",false,archive),null);
});
test("クイズで初めて知った種を見分けた回数に含めても図鑑の登録には数えない",()=>{
  const state=loadNotes(null),empty={};
  const sameGroup=[...new Map(archive.all.filter(o=>o.iconic==="Aves").map(o=>[o.name,o])).values()].slice(0,2);
  for(const o of sameGroup)state.correct[o.name]=o.id;
  const aves=fieldCounts(state,empty,archive).Aves;
  assert.equal(aves.gathered,0);
  assert.equal(aves.recognized,2);
  assert.ok(unlocked(aves) && aves.example);
  assert.deepEqual(empty,{});
});
test("寄り道に選んだ試合の切手を優先し、次の報告で別の試合の切手を渡す",()=>{
  const s=loadNotes(null);
  const recent=takeHome([{record:a}],"north",true,archive,now-2000);
  const chosen=takeHome([{record:a}],"central",false,archive,now-5000);
  chosen.chosen=a.id;
  s.match=[recent,chosen];
  assert.equal(earnStamp(s,archive,a.name,now).venue,0);
  assert.ok(!recent.stamped);
  assert.equal(earnStamp(s,archive,a.name,now+1000).venue,2);
  assert.equal(earnStamp(s,archive,a.name,now+2000),null);
});
test("団体の掲載内容が変わったら、写真の順や問いの答えに応じて読み直せる",()=>{
  const post={title:"野帳",items:[{id:a.id,media:1,look:"葉"},{id:b.id,media:2,look:"実"}]};
  assert.equal(edition(post),edition({...post,website:"https://example.org"}));
  assert.notEqual(edition(post),edition({...post,items:post.items.slice().reverse()}));
  assert.notEqual(edition(post),edition({...post,title:"季節"}));
  const q={id:a.id,media:1,prompt:"写真に注目",choices:["葉","実"],answer:"葉"};
  assert.notEqual(edition(q),edition({...q,answer:"実"}));
});
test("部室は掲載確認済みのみ。未確認原稿や差し替えた写真、危険な連絡先は掲載しない",()=>{
  const sample={...example,id:"test",demo:false,activity:"試験",name:"試験",photo:a.id,visit:"案内",contact:"https://example.org",
    media:Number(a.photo.split("/").at(-2)),confirmed:"2026-10-12",approved:true,status:"checked",question:{...example.question,checked:true},feature:{...example.feature,checked:true}};
  for(const change of [{approved:false},{status:"pending"},{id:"example"},{photo:-1},{confirmed:"2029-06-01"},
    {media:12},{media:undefined},{contact:"http://example.org"},{contact:"javascript:alert(0)"},{contact:"https://user:pass@example.org"}]){
    assert.deepEqual(reviewedGroups([{...sample,...change}],archive.item,now),[]);
  }
  const visible=reviewedGroups([sample,sample],archive.item,now);
  const {demo, ...checked}=sample;
  assert.deepEqual(validateOrganizations([checked],archive.item,now),[]);
  for (const suspicious of [{personal:""},{feature:{...checked.feature,checked:false}},{question:{...checked.question,choices:["同じ","同じ"]}}]){
    assert.ok(validateOrganizations([{...checked,...suspicious}],archive.item,now).length>0);
  }
  assert.equal(visible.length,1);
  assert.ok(visible[0].question && visible[0].feature);
  const swapped=reviewedGroups([{...sample,question:{...sample.question,media:1},feature:{...sample.feature,
    items:sample.feature.items.map((it,i)=>i===1?{...it,media:1}:it)}}],archive.item,now)[0];
  assert.equal(swapped.question,null);
  assert.equal(swapped.feature,null);
  const [hidden]=reviewedGroups([{...sample,question:example.question,feature:example.feature}],archive.item,now);
  assert.ok(!hidden.question && !hidden.feature);
});

test("名前の隣人は登録済みの一枚から、表示してよい別種を探す",()=>{
  const ranks={1:["例目","森科"],2:["例目","波科"],3:["例目","森科"],4:["例目","森科"]};
  const a={name:"甲",taxonId:1},b={name:"乙",taxonId:2},c={name:"丙",taxonId:3},d={name:"丁",taxonId:4};
  const book={"甲":{o:1}};
  const find=(list,got,ok=()=>true)=>lineageHint(book,list,got,ok,ranks);
  assert.equal(find([a,b,c],()=>false),null);
  assert.deepEqual(find([a,b],()=>true),{found:a});
  assert.deepEqual(find([a,{...a,name:"別名"},b,c,d],o=>o===a,o=>o!==c),{found:a,rank:"森科",next:d});
  assert.deepEqual(find([a,b,c,d],o=>o===a,()=>false),{found:a});
  assert.deepEqual(find([a,d],o=>o===a),{found:a,rank:"森科",next:d});
});

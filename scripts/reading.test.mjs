import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { campusWeek, weekPhotos, weekPreview, weekPeriod, weekHero, dailyPhoto } from "../src/community/campus-week.js";
import { photoLicense } from "../src/exploration/records.js";
import { collectionCounts, createReader, dayInJapan, pageOf, reportEntries } from "../src/observations/book-reader.js";
import { campusCalendar, monthPhoto, seasonIdeas } from "../src/observations/fieldbook.js";
import { readPractice, savePractice, practiceBest } from "../src/games/tag/practice-record.js";
import { readPreferences } from "../src/ui/reading-settings.js";

const sample = JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url))).observations.find(o=>photoLicense(o));
const entry = (id, date, name="鳥", props={}) => ({...sample,id,date,added:date,name,iconic:"Aves",...props});
const ids = list=>list.map(o=>o.id);

test("今日の一枚は学内の暦で選び、昨日追加された昔の記録と、昨日の観察を区別する",()=>{
  const now=Date.parse("2026-12-31T15:00:00Z");
  const old=entry(1,"2024-06-20","木",{added:"2026-12-31"});
  const recent=entry(2,"2026-12-31");
  const winter=entry(3,"2025-01-10"), spring=entry(4,"2025-03-10");
  const rows=[old,winter,spring,recent];
  assert.deepEqual(dailyPhoto(rows,undefined,now),{obs:recent,reason:"昨日の観察記録"});
  assert.deepEqual(dailyPhoto(rows,o=>o!==recent,now),{obs:old,reason:"昨日追加された記録"});
  assert.equal(dailyPhoto(rows,undefined,now-1).obs,recent);
  assert.equal(dailyPhoto(rows,undefined,now+86400000).obs,winter);
  assert.equal(dailyPhoto([winter,spring],undefined,now-1).obs,winter);
  assert.equal(dailyPhoto([old],()=>false,now),null);
  for(const invalid of [{masked:true},{obscured:true},{date:"2026-02-29"},{date:"2029-10-05"},{photoRestricted:true}])
    assert.equal(dailyPhoto([{...old,...invalid}],undefined,now),null);
});

test("写真がない記録を読込中の表示から区別し、利用できない写真を取得しない",()=>{
  const day="2026-12-16";
  const missing=weekPhotos([entry(1,day,"ヒガラ",{photo:null}),entry(2,day,"クロツグミ",{photoRestricted:true})]);
  assert.equal(missing.match(/写真なし/g)?.length,2);
  assert.doesNotMatch(missing,/<img|amazonaws/);
  assert.match(missing,/ヒガラ/);
  assert.match(weekPhotos([entry(1,day)]),/<img loading="eager"/);
  const unidentified=entry(3,day,"不明",{photoCredit:"(c) 撮影者, some rights reserved (CC BY-NC)"});
  const markup=weekPhotos([unidentified,unidentified]);
  assert.equal(markup.match(/撮影者/g)?.length,1);
  assert.match(markup,/CC BY-NC/);
  assert.match(markup,/observations\/3"/);
  const week=campusWeek([unidentified,{...unidentified,id:4,date:"2025-12-16"}],undefined,Date.parse("2026-12-16T08:00:00Z"));
  assert.deepEqual(ids(week.field),[3]);
  assert.deepEqual(week.first,[]);
});

test("掲示板の写真から、今週と過去の同じ月を取り違えずに記録を開ける",()=>{
  const now=Date.parse("2026-12-24T04:00:00Z");
  const rows=[entry(1,"2025-12-03"),entry(2,"2024-12-25"),entry(3,"2026-12-01")];
  const preview=()=>weekPreview(campusWeek(rows,undefined,now));
  assert.match(preview(),/data-period="past"[\s\S]*過去の12月の記録[\s\S]*2件を見る/);
  rows.push(entry(4,"2026-12-23"));
  assert.match(preview(),/data-period="field"[\s\S]*今週の記録[\s\S]*1件を見る/);
  assert.equal(weekPreview(campusWeek([],undefined,now)),"");
  const waiting=campusWeek(rows,undefined,now,"2026-12-19T11:00:00Z");
  assert.match(weekHero(waiting),/更新待ち/);
  assert.doesNotMatch(weekHero(waiting),/今週 0件/);
  assert.match(weekPreview(waiting,true),/data-week="past"/);
});

test("日本で月曜日になる瞬間に今週を切り替え、日付をまたぐ年末年始にも対応する",()=>{
  const when=Date.parse("2026-12-27T15:00:00Z");
  const old=campusWeek([],undefined,when-1);
  assert.equal(old.from,"2026-12-21");
  assert.equal(old.until,"2026-12-27");
  assert.equal(dayInJapan(when-1),old.today);
  const records=[
    entry(1,"2026-12-27","蝶",{added:"2026-12-28"}),entry(2,"2026-12-28"),
    entry(3,"2026-12-29"), entry(4,"2027-01-01"), entry(5,"2026-12-30")
  ];
  const week=campusWeek(records,undefined,when);
  assert.equal(week.from,"2026-12-28");
  assert.equal(week.until,"2027-01-03");
  assert.equal(week.season,"winter");
  assert.deepEqual(ids(week.field),[2]);
  assert.deepEqual(ids(week.added),[2,1]);
  const jan=campusWeek(records,undefined,Date.parse("2026-12-31T15:00:00Z"));
  assert.deepEqual(ids(jan.field),[4,5,3,2]);
  assert.deepEqual(ids(jan.first),[4]);
  assert.equal(jan.month,1);
  assert.match(weekPeriod(week,"field"),/2026\/12\/28 – 2027\/01\/03/);
  assert.match(weekPeriod(week,"past"),/過去の12月の記録/);
  assert.match(weekPeriod(jan,"first"),/2027\/01\/01</);
  assert.match(weekPeriod(jan,"newNames"),/2026\/12\/03 – 2027\/01\/01/);
  assert.match(weekPeriod(jan,"previous"),/2025\/12\/27 – 2026\/01\/02/);
});

test("実際に観察した日と登録日を区別し、非公開の記録や存在しない日を除く",()=>{
  const now=Date.parse("2026-04-02T15:00:00Z");
  const records=[entry(1,"2026-03-31"),entry(2,"2025-04-02","花",{added:"2026-04-02"}),
    entry(3,"2026-04-02","花"),entry(4,"2026-04-01","花"),
    entry(5,"2026-04-01","木",{masked:true}),entry(6,"2026-04-01","虫",{obscured:true}),
    entry(7,"2026-04-01","苔",{private:true}),entry(8,"2026-04-02","菌"),
    entry(9,"2026-04-31","鳥"),entry(10,"2026-04-04"),entry(11,"2026-04-02","苔",{geoprivacy:"private"})];
  const week=campusWeek(records,o=>o.id!==8,now);
  assert.equal(week.season,"spring");
  assert.deepEqual(ids(week.field),[3,4,1]);
  assert.deepEqual(ids(week.added),[3,2,4,1]);
  assert.deepEqual(ids(week.past),[2]);
  assert.deepEqual(ids(week.previous),[2]);
  assert.deepEqual(ids(week.first),[4]);
  assert.deepEqual(ids(week.photos),[3,1]);
  const sparse=campusWeek([records[1]],undefined,now);
  assert.equal(sparse.field.length,0);
  assert.deepEqual(ids(sparse.photos),[2]);
});

test("その月の公開写真から季節の候補を選び、未登録の違う仲間を優先する",()=>{
  const when=Date.parse("2026-04-01T11:00:00Z");
  const records=[entry(1,"2025-04-16"),entry(2,"2025-05-04"),entry(3,"2026-04-08"),
    entry(4,"2026-04-01","鳥",{photoCredit:""}),entry(5,"2025-04-15","鳥2"),
    entry(6,"2025-04-14","花",{iconic:"Plantae"}),entry(7,"2025-04-12","蝶",{iconic:"Insecta"}),
    entry(8,"2025-04-30","登録済み"),entry(9,"2025-04-22","非表示")];
  const calendar=campusCalendar(records);
  assert.equal(monthPhoto(calendar.get("鳥"),4,when).id,1);
  assert.equal(monthPhoto(calendar.get("鳥"),3,when),undefined);
  assert.deepEqual(ids(seasonIdeas(calendar,{"登録済み":{}},4,n=>n!=="非表示",when)),[1,6,7]);
  assert.deepEqual(ids(seasonIdeas(calendar,{},5,undefined,when)),[2]);
});

function memory(){
  const map=new Map();
  return {getItem:key=>map.get(key)??null, setItem:(key,value)=>map.set(key,value)};
}
test("今日の表紙と続きの場所を別に覚え、写真の見かたと既読を保持する",()=>{
  const store=memory();
  const r=createReader(store);
  assert.equal(r.today(),false);
  r.visit("zukan");r.setView("missing",true);r.visit("cover");r.mark("花");r.mark("花");
  const next=createReader(store);
  assert.ok(next.today());
  assert.equal(next.last,"zukan");
  assert.equal(next.view,"missing");
  assert.equal(next.hint,true);
  assert.equal(next.seen.size,1);
  const denied=createReader({getItem(){throw Error()},setItem(){throw Error()}});
  denied.setView("guide");denied.visit("season");denied.setView("bad");
  assert.equal(denied.view,"guide");
  assert.equal(denied.last,"season");
});

test("写真図鑑を24件ずつめくる。絞り込んだ後も空の最終ページを表示しない",()=>{
  const list=Array.from({length:771},(_,i)=>i);
  assert.deepEqual(pageOf([],15),{page:0,pager:"",rows:[]});
  assert.equal(pageOf(list).rows.length,24);
  assert.deepEqual(pageOf(list,1000).rows,[768,769,770]);
  assert.equal(pageOf(list.slice(0,22),18).page,0);
  assert.deepEqual(Array.from({length:33},(_,i)=>pageOf(list,i).rows).flat(),list);
});

test("練習の設定と自己ベストはルール別に保存し、部屋の情報を保存しない", t=>{
  const storage=memory();
  const before=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:storage});
  t.after(()=>before?Object.defineProperty(globalThis,"localStorage",before):Reflect.deleteProperty(globalThis,"localStorage"));
  const prefs={rule:"grow",areaId:"campus",fill:32,count:7,level:4,duration:421,bird:2,want:true};
  savePractice({...prefs,room:"123456",password:"abc"});
  assert.deepEqual(readPractice("tag"),prefs);
  assert.equal(readPractice("hunt"),undefined);
  savePractice({...prefs,rule:"hunt",level:1,count:0,fill:16});
  assert.equal(readPractice("hunt").want,false);
  assert.deepEqual(readPractice("tag"),prefs);
  savePractice({...prefs,areaId:"central",fill:9});
  assert.equal(readPractice("tag"),undefined);
  assert.equal(practiceBest("campus","grow",421,381),null);
  assert.equal(practiceBest("campus","grow",421,21),381);
  assert.equal(practiceBest("campus","grow",421),381);
  assert.equal(practiceBest("campus","normal",421),null);
  assert.equal(practiceBest("campus","grow",420),null);
  for(let i=0;i<81;i++)practiceBest("central","grow",300+i,i);
  assert.equal(practiceBest("campus","grow",421),null);
  storage.setItem("uiPrefs",JSON.stringify({scale:1.2,text:1.3,cursorSpeed:10000,cursorSize:75,alwaysCover:true,bgm:0,bright:0}));
  const read=readPreferences();
  assert.deepEqual([read.scale,read.text,read.cursorSpeed,read.cursorSize,read.alwaysCover,read.bgm,read.bright],[1.2,1.3,100,75,true,0,100]);
});

test("過去の登録が現在の写真一覧から外れても、全体と分類別の進み具合は100%を超えない",()=>{
  const catalog=new Map([["ハシブトガラス","鳥"],["ノビタキ","鳥"]]);
  const book={"ハシブトガラス":{},"ヒバリ":{},"キアゲハ":{}};
  const result=collectionCounts(catalog,book,name=>name==="キアゲハ"?"虫":"鳥");
  assert.equal(result.total,4);
  assert.equal(result.found,3);
  assert.deepEqual(result.groups["鳥"],{found:2,total:3});
  assert.deepEqual(result.groups["虫"],{found:1,total:1});
});

test("まとめとレポートで非表示の種と依頼の答えを伏せ、野帳の登録は変えない",()=>{
  const book = {オシドリ:{t:4}, ツユクサ:{t:1}, ヒヨドリ:{t:3}, ヤマゲラ:{t:2,shown:true}};
  const before = structuredClone(book);
  const rows = reportEntries(book, name=>name!=="オシドリ", new Set(["ヒヨドリ"]));
  assert.deepEqual(rows.map(([name])=>name),["ヤマゲラ","ツユクサ"]);
  assert.deepEqual(book,before);
  assert.equal(reportEntries(book, ()=>false, new Set()).length,0);
  assert.equal(reportEntries(book, ()=>true, new Set()).length,4);
});

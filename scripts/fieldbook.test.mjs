import test from "node:test";
import assert from "node:assert/strict";
import { journalDays, journalLength, registrationDay, registrationOrder, campusCalendar, seasonalEntries, fieldbookRecord, sortCollection } from "../src/observations/fieldbook.js";
import { createFieldbookPages } from "../src/observations/fieldbook-pages.js";

test("未収集順は表示対象の写真を1回ずつ調べ、追加後には数え直す", () => {
  const photos = {アカゲラ:[1,2], エゾリス:[3,4,5], シラカンバ:[6], 非表示:[7]};
  const owned = new Set([1,5]);
  const seen = [];
  const leaves = {rows:n=>photos[n] || [], owns:o=>{seen.push(o);return owned.has(o);}};
  const names = ["旧名","シラカンバ","エゾリス","アカゲラ"];
  const sorted = () => sortCollection(names.slice(), "missing", {leaves});
  assert.deepEqual(sorted(), ["エゾリス","アカゲラ","シラカンバ","旧名"]);
  assert.deepEqual(seen.sort(), [1,2,3,4,5,6]);
  owned.add(3);
  owned.add(4);
  assert.deepEqual(sorted(), ["アカゲラ","シラカンバ","エゾリス","旧名"]);
  assert.equal(seen.length, 12);
});

test("図鑑の並び順は同点の五十音順と日付のない古い登録を保つ", () => {
  const names = ["アサ","エゾリス","シラカンバ","イチイ"];
  const leaves = {rows:n=>n==="エゾリス"?[1,2]:[3]};
  const field = {level:n=>n==="シラカンバ"?3:2};
  const book = {アサ:{t:0}, エゾリス:{t:2}, イチイ:{t:3}};
  const sort = order => sortCollection(names.slice(),order,{leaves,field,book,recsByName:new Map()});
  assert.deepEqual(sort("kana"), ["アサ","イチイ","エゾリス","シラカンバ"]);
  assert.deepEqual(sort("many"), ["エゾリス","アサ","イチイ","シラカンバ"]);
  assert.deepEqual(sort("level"), ["シラカンバ","アサ","イチイ","エゾリス"]);
  assert.deepEqual(sort("latest"), ["イチイ","エゾリス","アサ","シラカンバ"]);
  assert.deepEqual(sort("oldest"), ["エゾリス","イチイ","アサ","シラカンバ"]);
});

test("日本時間の初回登録日でまとめ、同じ日で最新の写真を先頭にする", () => {
  const t = Date.parse("2026-03-31T15:00:00Z");
  const book = { 鳥: {t, n: 9}, 虫: {t: t+1, hunt: true}, 花: {t: t+2, coop: true},
    木: {t: t-1}, 草: {t, shown: true}, 非表示: {t: t+4} };
  const before = structuredClone(book);
  const days = journalDays(book, name => name !== "非表示", name => name !== "花");
  assert.deepEqual(days, [
    {day: "2026-04-01", names: ["虫", "花", "鳥"]}, {day: "2026-03-31", names: ["木"]}
  ]);
  assert.deepEqual(book, before);
  assert.equal(journalLength(book, name => name !== "非表示"), days.length);
  assert.equal(journalLength(book), journalDays(book).length);
  book.草 = {t: t+5, n:1};
  assert.equal(journalDays(book)[0].names[0], "草");
});

test("最初の登録日で並べ、写真を増やしても順番は変えない。日付不明の種で始めない", () => {
  const t = Date.parse("2026-04-03T19:20:16+09:00");
  const old = {t, n:11, o:390}, later = {t:t+1, n:2}, same = {t:t+1, n:4};
  const unknown = [{t:0}, {}, {t:-1}, {t:"3"}, {t:Infinity}, {t:Date.UTC(10000,0,1)}, {t:t-1,shown:true}];
  const list = [...unknown, later, old, same];
  assert.deepEqual([...list].sort((a,b)=>registrationOrder(a,b,true)), [old,later,same,...unknown]);
  old.n++; old.o=410;
  assert.deepEqual([...list].sort((a,b)=>registrationOrder(a,b)), [later,same,old,...unknown]);
  for(const row of unknown.slice(0,-1))assert.equal(registrationDay(row.t),"");
});

test("文字の一覧は写真を読み込まずに、件数と印と登録日を読める", () => {
  const {pages} = example();
  const card=pages.card("アカゲラ",{textOnly:true,status:{state:"complete",total:2,got:2},
    note:"2026年4月3日 登録", physical:true, favorite:true});
  assert.doesNotMatch(card,/<img|photo|src=|data-preview/);
  for(const text of ["アカゲラ","実地","2 / 2件","2026年4月3日 登録","完成","見に行く"])assert.ok(card.includes(text),text);
  const added=pages.card("シラカンバ",{textOnly:true,status:{total:2,got:1,added:true},fresh:true});
  assert.equal(added.match(/新着/g)?.length,1);
  assert.doesNotMatch(added,/完成|見に行く/);
});

function example() {
  const o = {name:"アカゲラ", date:"2023-04-02", photo:"bird.jpg", sci:"Dendrocopos major"};
  const calendar = campusCalendar([o, {...o, date:"2024-04-09"}, {...o, date:"2026-02-10", obscured:true}]);
  const book = {アカゲラ:{t: Date.parse("2026-05-19T00:00:00Z")}, シラカンバ:{t:0}};
  const pages = createFieldbookPages({esc:String, photoAttrs:url=>'src="'+url+'"', calendar, visible:()=>true,
    saved:name=>name===o.name, record:name=>calendar.get(name)?.records[0]});
  return {book,pages};
}

test("日記の写真は一度だけ見せる。登録日と観察月は別で、どちらにもリストの印が付く", () => {
  const {book,pages} = example();
  const diary = pages.diary(pages.days(book),0);
  assert.equal(diary.match(/data-name="アカゲラ"/g).length,1);
  assert.match(diary,/2026年5月19日/);
  assert.match(diary,/fb-saved/);
  assert.match(diary,/Dendrocopos major/);
  const april = pages.season(book,4);
  assert.match(april,/2件の記録/);
  assert.match(april,/fb-saved/);
  assert.equal(pages.monthStrip("アカゲラ").match(/class="recorded"/g).length,1);
});

test("観察記録がない月から年をまたいで次の月に移れる。記録が全くなければ日記に戻れる", () => {
  const {book,pages} = example();
  assert.match(pages.season(book,12),/data-month="4"/);
  assert.match(pages.season(book,2),/data-month="4"/);
  assert.match(pages.season({},2),/data-to-diary/);
  assert.match(pages.diary([],0),/シオリさん/);
  assert.match(pages.diary(pages.days(book),1),/日付不明/);
});

test("最初に見た写真は先輩に見せる。体験会と通常の依頼で案内を分ける", () => {
  const walk={photo:id=>id==="first" ? {name:"シラカンバ"} : null};
  const pages=createFieldbookPages({esc:s=>s, walk});
  const entry=pages.diary([],0);
  assert.match(entry,/fb-steps-first/);
  assert.match(entry,/シラカンバ/);
  assert.match(entry,/data-first-desk="shiori"/);
  assert.match(entry,/シオリさんに写真を見せる/);
  walk.event=true;
  assert.doesNotMatch(pages.firstPage(),/写真を見せる|気づいたことを話す|クエストを開く/);
  walk.event=false;
  walk.freeStart=true;
  assert.match(pages.firstPage(),/data-first-desk="journal"/);
  assert.match(pages.firstPage(),/お願いを受ける/);
});

test("古い記録は日付を補わず最後にまとめ、空でも開ける", () => {
  for (const value of [0, -1, null, undefined, "2026", Infinity, 1e30]) assert.equal(registrationDay(value), "");
  assert.deepEqual(journalDays({}), []);
  assert.deepEqual(journalDays({鳥:{}, 虫:{t:0}, 草:{t:1000}}, undefined, () => false), [
    {day:"1970-01-01", names:["草"]}, {day:"", names:["鳥","虫"]}
  ]);
});

test("学内の月別件数は複数年をまとめ、不正な日付や非公開の記録を除く", () => {
  const a = {name: "鳥", date:"2024-02-29"};
  const records = [a, {...a,date:"2025-02-20"}, {...a,date:"2025-02-29"}, {...a,date:null},
    ...[{obscured:true},{private:true},{geoprivacy:"obscured"},{masked:true},{photoRestricted:true}].map(o=>({...a,...o})),
    {...a,name:"花"}, {...a,name:"未登録"}, {...a,name:"非表示"}, {...a,name:"虫",date:"2026-03-20"}];
  const calendar = campusCalendar(records);
  const book = {花:{t:1}, 鳥:{t:1}, 虫:{}, 非表示:{}};
  assert.deepEqual(seasonalEntries(calendar,book,2,n=>n!=="非表示"),[{name:"鳥",count:2},{name:"花",count:1}]);
  assert.equal(calendar.get("鳥").records.length, 4);
  assert.equal(calendar.get("鳥").counts[1], 2);
  assert.deepEqual(seasonalEntries(calendar,book,12), []);
});

test("写真は保存した記録を優先し、残っていないときだけ参考写真を選ぶ", () => {
  const saved={id:2,photo:"b"}, other={id:3,photo:"c",grade:"research"};
  const rows=[{id:1},saved,other];
  assert.equal(fieldbookRecord(rows,2), saved);
  assert.equal(fieldbookRecord(rows,1), other);
  assert.equal(fieldbookRecord(rows,undefined), other);
  assert.equal(fieldbookRecord([],2), undefined);
});

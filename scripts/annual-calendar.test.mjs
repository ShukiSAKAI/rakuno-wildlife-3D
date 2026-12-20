import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {annualCalendar,annualPicks,observationPeriod,seasonStart} from "../src/exploration/annual-calendar.js";
import {campusPoints,photoLicense,weekStart} from "../src/exploration/records.js";
import {fieldIndex} from "../src/progress/field-index.js";
import {campusWeek,weekGuide,weekPhotos} from "../src/community/campus-week.js";
import {seasonReview} from "../src/observations/field-review.js";
import {weeklyPicks} from "../src/observations/request-pages.js";
import {outingCard,neighbors} from "../src/observations/field-itinerary.js";

const sample=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
const rows=campusPoints(sample.observations).map(o=>({...o,x:50,z:20}));
const index=fieldIndex(rows);
const names=p=>p.map(({o})=>o.name);
const when=day=>Date.parse(day+"T10:00:00+09:00");
const include=()=>true;
function eligible(name,id,date,added=date){
  const o=index.byName.get(name)[0];
  return {...o,id,date,added};
}

test("monthly themes are distinct from observed dates, and scheduled records still require valid rights and names",()=>{
  const themes=new Set(annualCalendar.map(s=>s.theme));
  assert.deepEqual([...themes].sort(),["夏鳥","冬鳥","旅鳥","開花","芽吹き","結実","昆虫の出現","両生類の繁殖期","キノコの発生"].sort());
  for(const s of annualCalendar){
    assert(s.tip.length>5&&s.tip.length<68,s.name);
    assert(Number.isInteger(s.id)&&s.id>0);
  }
  for(let i=0;i<53;i++){
    const date=Date.UTC(2027,0,4+7*i);
    const offers=annualPicks(index,include,date);
    assert(offers.length<=3);
    assert.equal(new Set(names(offers)).size,offers.length);
    for(const {o,subject} of offers){
      assert(photoLicense(o));
      assert.equal(o.taxonId,subject.id);
      assert(observationPeriod(subject,weekStart(date)));
    }
    assert.deepEqual(annualPicks(index,include,date+518400000),offers);
  }
});

test("manual entries take the first slots for one JST week, with visibility, deduplication and replacement",()=>{
  const start="2027-05-17",t=when(start);
  const plan={[start]:["シラカンバ","シラカンバ","アオジ","エゾアカガエル"]};
  const pick=(time,accept=include)=>annualPicks(index,accept,time,plan);
  assert.deepEqual(names(pick(t)),["シラカンバ","アオジ","エゾアカガエル"]);
  assert.equal(pick(t)[0].o.date.slice(5,7),"05");
  assert.deepEqual(pick(Date.parse("2027-05-23T14:59:59Z")),pick(t));
  const next=Date.parse("2027-05-23T15:00:00Z");
  assert.deepEqual(pick(next),annualPicks(index,include,next));
  assert.deepEqual(pick(when("2027-05-16")),annualPicks(index,include,when("2027-05-16")));
  const alternate=pick(t,o=>o.name!=="アオジ");
  assert(!names(alternate).includes("アオジ"));
  assert.equal(new Set(alternate.map(p=>p.subject.group)).size,3);
  assert.deepEqual(pick(t,()=>false),[]);
  assert.deepEqual(names(pick(t,o=>o.name==="アオジ")),["アオジ"]);
  assert(!names(pick(t)).includes("ツグミ"));
});

test("the selected Monday is stable even when a photo is added on Wednesday or a name is corrected",()=>{
  const a=eligible("ツグミ",1,"2026-12-27"),b=eligible("ツグミ",2,"2026-12-30");
  const c=eligible("ツグミ",3,"2026-12-27","2026-12-30");
  const fake=[a,b,c,{...a,id:4,taxonId:1},{...a,id:5,obscured:true}];
  for(const d of ["2026-12-28","2026-12-31","2027-01-01","2027-01-03"]){
    assert.deepEqual(annualPicks(fieldIndex(fake),include,when(d)).map(p=>p.o.id),[1]);
  }
  assert.equal(annualPicks(fieldIndex(fake),include,when("2027-01-04"))[0].o.id,2);
  assert.equal(annualPicks(fieldIndex(fake),include,when("2027-07-04")).length,0);
});

test("winter is one visit across New Year, spring and autumn passage have separate windows",()=>{
  const winter=annualCalendar.find(s=>s.name==="ツグミ");
  const winterVisit=observationPeriod(winter,"2026-10-02");
  assert.deepEqual(winterVisit,{from:"2026-09-01",until:"2027-05-31"});
  assert.deepEqual(winterVisit,observationPeriod(winter,"2027-01-01"));
  assert(!observationPeriod(winter,"2027-06-03"));
  const [spring,autumn]=annualCalendar.filter(s=>s.name==="コハクチョウ");
  assert.notDeepEqual(observationPeriod(spring,"2027-04-01"),observationPeriod(autumn,"2027-11-01"));
  const early=eligible("ツグミ",1,"2026-10-01","2026-12-31");
  const late=eligible("ツグミ",2,"2026-12-17");
  const other=eligible("ツグミ",3,"2026-05-19");
  const data=[late,early,other,{...early,id:4,obscured:true,date:"2026-09-15"}];
  const first=day=>seasonStart(campusWeek(data,include,when(day)).range.get(winter.name).rows,winter,day).first;
  assert.equal(first("2026-12-20"),late.date);
  assert.equal(first("2027-01-02"),early.date);
});

test("a late upload, the first record this calendar year, and the first in the dataset are distinct",()=>{
  const earlier=eligible("ナナカマド",1,"2024-12-12","2026-12-18");
  const a=eligible("ナナカマド",2,"2026-12-15");
  const b=eligible("アトリ",3,"2026-12-16");
  const c={...eligible("ツグミ",4,"2026-12-10"),name:"ツグミ属"};
  const d={...b,id:5,date:"2026-11-01",added:"2026-12-19"};
  const w=campusWeek([earlier,a,b,c,d],include,when("2026-12-20"),"2026-12-17T23:30:00Z");
  assert.deepEqual(w.first,[a]);
  assert.deepEqual(w.newNames,[b]);
  const sub={...b,id:9,taxonId:b.taxonId+1,date:"2026-12-17"};
  assert.deepEqual(campusWeek([sub,b],include,when("2026-12-20")).newNames,[b]);
  assert.equal(w.asOf,"2026-12-18");
  assert.match(weekGuide(w,"newNames"),/2024-12-12〜2026-12-18/);
  assert.match(weekPhotos(w.added,true,w.from),/過去の観察を追加/);
  assert.match(weekPhotos([a]),/2026\/12\/15/);
  assert(!campusWeek([b,d],include,when("2026-12-20")).newNames.length);
});

test("a frog can go on the list without publishing a precise breeding site, photo links or map",()=>{
  const choices=annualPicks(index,o=>o.name==="エゾアカガエル",when("2027-05-17"));
  const {o}=choices[0];
  const week=campusWeek(rows,include,when("2027-05-17"));
  const view=weeklyPicks({choices,regions:[],month:5},week,()=>true,()=>false);
  assert.match(view,/data-row-keep/);
  assert.doesNotMatch(view,/data-row-view|\/observations\/|\/photos\/\d+"|5月の生き物\s*<span>\d/);
  const card=outingCard({name:o.name,record:o,label:o.name,trip:{months:[],zones:[]},month:5,dates:[],saved:true,mayMap:true});
  assert.match(card,/data-noted/);
  assert.deepEqual(neighbors([o.name],()=>assert.fail("no neighbor lookup by a breeding site"),{},5,include),[]);
  assert.doesNotMatch(card,/data-trip-map|data-trace|\/observations\//);
});

test("season review selects a collected current-month photo, then a current-season one, never a future or hidden one",()=>{
  const a=eligible("ツグミ",1,"2024-12-20"),b=eligible("ツグミ",2,"2025-01-11");
  const c=eligible("ツグミ",3,"2025-08-01");
  const t=when("2026-12-20");
  assert.equal(seasonReview([b,a,c],t),a);
  assert.equal(seasonReview([b,c],t),b);
  assert.equal(seasonReview([c,{...a,photoRestricted:true},{...b,date:"2027-01-01"}],t),undefined);
});

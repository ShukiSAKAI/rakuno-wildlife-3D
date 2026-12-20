import {test} from "node:test";
import assert from "node:assert/strict";
import {infoPage,nextAdvice,guidanceModes} from "../src/ui/walk-information.js";
import {readPreferences} from "../src/ui/reading-settings.js";

test("初めての一枚は、写真を見る、報告する、野帳で見る、次の依頼の順で提案する",()=>{
  const first={first:true,nearby:"ワカバさん"};
  assert.equal(nextAdvice(first).key,"basics");
  assert.equal(nextAdvice({...first,seen:true}).key,"shiori");
  assert.equal(nextAdvice({unread:"カモ",lesson:"地図"}).key,"first");
  assert.equal(nextAdvice({nearby:"ワカバさん"}).key,"journal");
  assert.equal(nextAdvice({event:true,seen:true,lesson:"地図"}).key,"shiori");
});
test("引き受けた依頼は答えを明かさず、報告はほかの練習より先に出す",()=>{
  assert.equal(nextAdvice({active:true,waiting:true,nearby:"ワカバさん"}).key,"journal");
  assert.equal(nextAdvice({lesson:"地図",nearby:"ワカバさん"}).key,"resume");
  const report=nextAdvice({active:true,reportTo:"ワカバさん",lesson:"地図",unread:"カモ"});
  assert.equal(report.key,"journal");
  assert.match(report.note,/ワカバさん/);
  assert.doesNotMatch(report.note,/カモ/);
  assert.equal(nextAdvice({waiting:true,able:true}).key,"journal");
  assert.equal(nextAdvice({able:true}).key,"go");
});
test("案内は5行。目的は8つにまとめ、初めての写真を見る前に地図や野帳を開かせない",()=>{
  const render=(view,ready)=>infoPage(view,{touch:true,topic:"walk",advice:nextAdvice({first:true}),ready,able:ready},key=>key+"|").split("|").filter(Boolean);
  assert.deepEqual(render("info"),["do-basics","purpose","how","controls","learn"]);
  assert.equal(render("purpose",true).length,8);
  assert.equal(new Set(render("purpose",true)).size,8);
  assert.deepEqual(render("purpose",false).filter(k=>/journal|study|map|campus|go/.test(k)),[]);
  assert.equal(Object.keys(guidanceModes).length,4);
});
test("旧設定や無効な値からでも案内を開ける。もとの表示設定を保つ",t=>{
  const prev=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  t.after(()=>{if(prev)Object.defineProperty(globalThis,"localStorage",prev);else delete globalThis.localStorage;});
  const saved={miniSize:"small",bgm:43};
  Object.defineProperty(globalThis,"localStorage",{value:{getItem:()=>JSON.stringify(saved)},configurable:true});
  for (const guidance of [null, "", 1,"constructor","unknown","auto","free","known","full"]) {
    Object.assign(saved,{guidance,hideWalkInfo:"false"});
    const p=readPreferences(true);
    assert.equal(p.miniSize,"small");
    assert.equal(p.bgm,43);
    assert.equal(p.hideWalkInfo,false);
    assert.equal(p.guidance,Object.hasOwn(guidanceModes,guidance)?guidance:"auto");
  }
});

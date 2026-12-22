import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { groups, pages, spread } from "../src/ui/feature-pages.js";
import { illustration } from "../src/ui/field-art.js";
import { FIELD_NAMES } from "../src/exploration/records.js";
import { registeredRecord, speciesLink } from "../src/exploration/compare.js";

test("8分類の全項目に重複のない入口がある。絵は手元の配布用素材を使う", () => {
  const counts=[6,12,5,6,6,8,5,6];
  assert.deepEqual(groups.map(([, , g])=>g).sort(),counts.map((_,g)=>g));
  for (const [g,n] of counts.entries()) {
    const ids=pages[g].flatMap(([,order])=>order);
    assert.deepEqual(ids.slice().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i));
    const rows=ids.map((_,i)=>({title:"項目"+i,key:"K",lock:i===0?"条件を確認":""}));
    for (const touch of [false,true]) {
      const html=spread(g,rows,0,6,touch);
      assert.doesNotMatch(html,/undefined|docs\//);
      assert.equal((html.match(/data-item="/g)||[]).length,n);
      assert.match(html,/data-locked aria-description="条件を確認"/);
      if(touch)assert.doesNotMatch(html,/<kbd>/);
      for (const [,path] of html.matchAll(/src="([^"]+)"/g)) {
        assert.ok(existsSync(new URL("../"+path,import.meta.url)),path);
      }
    }
  }
});

test("仲間の設定で、名前を変える入口はボタンを見て分かる",()=>{
  const rows=Array.from({length:8},(_,i)=>({title:i===7?"名前・オンライン設定":"項目"+i}));
  for(const touch of [false,true]) {
    const html=spread(5,rows,1,0,touch);
    assert.match(html,/data-item="7" aria-label="名前・オンライン設定"/);
    assert.match(html,/<span class="pg-label">名前・オンライン設定<\/span>/);
  }
});

test("オンラインの電波はすべて同じ点を中心にした円弧",()=>{
  const svg=illustration("meet");
  const [,x,y]=svg.match(/<circle cx="(\d+)" cy="(\d+)"/).map(Number);
  const arcs=Array.from(svg.matchAll(/M(\d+) (\d+)A(\d+) (\d+) 0 0 1 (\d+) (\d+)/g));
  assert.ok(arcs.length>=2);
  for(const match of arcs){
    const [,a,b,r,s,c,d]=match.map(Number);
    assert.equal(b,d);
    assert.equal((a+c)/2,x);
    assert.equal(r,s);
    assert.equal(Math.hypot(x-a,y-b),r);
  }
  assert.ok(new Set(arcs.map(m=>m[3])).size>=2);
});

test("和名が同じでも図鑑から見比べ・実地メモへは登録した写真で進む",()=>{
  const name="ヤマガラ",book={[name]:{o:52}},rows=[{id:13,taxonId:5,name},{id:52,taxonId:9,name}];
  const ctx={archive:{of:()=>rows},book:()=>book,state:{dates:{}}};
  assert.equal(registeredRecord(ctx,name),rows[1]);
  assert.match(speciesLink(ctx,name),/data-v="52"/);
  book[name].o=900;
  assert.equal(registeredRecord(ctx,name),rows[0]);
  rows.length=0;
  assert.equal(speciesLink(ctx,name),"");
});


test("実地メモで過去の日を記した直後も、その日を入力欄に残す。連打で今日を記録しない",async()=>{
  const {comparePage,compareAction}=await import("../src/exploration/compare.js");
  const o={id:1,name:"キタキツネ",taxonId:3},day="2020-03-08",entries=[];
  const ctx={
    archive:{of:()=>[o],item:()=>o},book:()=>({[o.name]:{t:0}}),state:{dates:{}},value:1,
    read:()=>day,save:()=>entries.push(day),refresh(){},notice(){},
  };
  compareAction(ctx,"addDay",o.id);
  assert.match(comparePage(ctx,"dates"),/type="date" value="2020-03-08"/);
  compareAction(ctx,"addDay",o.id);
  assert.deepEqual(entries,[day]);
  assert.deepEqual(ctx.state.dates[o.name],[day]);
});



test("今週の分野と成長帳で、すべての分野を別の絵で見分けられる", () => {
  const keys=Object.keys(FIELD_NAMES);
  const art=new Set(keys.map(illustration));
  assert.equal(art.size,keys.length);
  assert.ok(!art.has(illustration("info")));
  for(const svg of art) {
    assert.match(svg,/^<svg .*aria-hidden="true">/);
    assert.doesNotMatch(svg,/undefined|NaN|<image |<script/);
  }
});

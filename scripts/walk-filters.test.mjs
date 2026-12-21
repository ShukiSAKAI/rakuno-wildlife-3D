import {test} from "node:test";
import assert from "node:assert/strict";
import {filterRecords} from "../src/ui/walk-filters.js";

const records = [
  {id:1,group:"Aves",season:"summer",owned:false},
  {id:2,group:"Plantae",season:"winter",owned:false},
  {id:3,group:"Plantae",season:"summer",owned:true},
  {id:4,group:"Plantae",season:"summer",owned:false},
  {id:5,group:"Aves",season:"summer",owned:false}
];
const wanted = record=>record.season==="summer"&&!record.owned;

test("非表示の分類も季節と地図の条件に合う件数が分かり、元の順で戻せる",()=>{
  const enabled=new Set(["Aves"]);
  const result=filterRecords(records,enabled,wanted);
  assert.deepEqual(result.visible.map(o=>o.id),[1,5]);
  assert.deepEqual(result.counts,new Map([["Aves",2],["Plantae",1]]));
  enabled.add("Plantae");
  assert.deepEqual(filterRecords(records,enabled,wanted).visible.map(o=>o.id),[1,4,5]);
});
test("選択がない場合と条件に合う記録がない場合は件数を区別する",()=>{
  const empty=filterRecords(records,new Set(),wanted);
  assert.equal(empty.visible.length,0);
  assert.equal(empty.counts.size,2);
  const none=filterRecords(records,new Set(["Aves"]),()=>false);
  assert.equal(none.visible.length,0);
  assert.equal(none.counts.size,0);
});

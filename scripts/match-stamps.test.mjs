import test from "node:test";
import {samplePhoto} from "./photo-fixture.mjs";
import assert from "node:assert/strict";
import {makeStamp,stampRecord,stampDate} from "../src/games/tag/match-stamps.js";

const record={name:"エゾリス",id:10,user:"author",photoCredit:"no rights reserved",obscured:false,photoRestricted:false,
  photo:samplePhoto};
const match={at:Date.UTC(2026,11,17,15),reason:"time",records:[record],room:["エゾリス",10],rule:"normal",area:"north",
  rows:[{me:true,id:"a",name:"same",n:3,points:18,rank:2},{id:"b",name:"same",n:4,points:20,rank:1}]};

test("同名の選手の賞を混ぜず、日付は日本時間で残す",()=>{
  const s=makeStamp(match);
  assert.deepEqual(s.medals,[]);
  assert.equal(stampDate(s.at),"2026.12.18");
  assert.equal(s.rank,2);
  assert.equal(s.media,17);
  assert.ok(!JSON.stringify(s).includes("same"));
});
test("中断では発行せず、全員捕獲と観戦では成績を区別する",()=>{
  assert.equal(makeStamp({...match,reason:"alone"}),null);
  const s=makeStamp({...match,reason:"caught",rows:match.rows.slice(1)});
  assert.equal(s.rank,undefined);
  assert.equal(s.points,undefined);
  assert.equal(s.id,10);
});
test("掲載条件や写真が変わった記録を切手に再表示しない",()=>{
  const s=makeStamp(match);
  for(const patch of [{obscured:true},{photoRestricted:true},{photoCredit:"unknown"},{photo:record.photo.replace("/17/","/43/")}]){
    assert.equal(stampRecord(s,new Map([[10,{...record,...patch}]])),null);
  }
  assert.equal(stampRecord(s,new Map([[10,record]])),record);
});
test("部屋がなければ取得した写真を使い、札がゼロでも試合を残す",()=>{
  assert.equal(makeStamp({...match,room:null,finds:[{record}]}).id,10);
  assert.equal(makeStamp({...match,room:null}).media,0);
});

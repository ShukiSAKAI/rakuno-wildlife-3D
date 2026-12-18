import { test } from "node:test";
import assert from "node:assert/strict";
import { standings, checkpoints, validStandings } from "../src/games/tag/tag-standings.js";
import { rankRows } from "../src/games/tag/tag-match.js";

const rows=[["me",75,5],["a",80,3],["b",75,8],["c",75,8],["d",50,9]]
  .map(([id,points,n])=>({id,points,n,name:id}));
test("中間順位は最終結果と同じ得点順・札順。同点同枚は同順位で自分も残す",()=>{
  const x=standings(rows,"me");
  assert.deepEqual(x.top.map(p=>[p.name,p.rank]),[["a",1],["b",2],["c",2]]);
  assert.deepEqual(x.self,{rank:4,points:75});
  assert.equal(rows[0].id,"me");
  for (const r of rankRows(rows,"normal","time"))assert.equal(standings(rows,r.id).self.rank,r.rank);
});
test("準備を含まない折り返しと残り60秒。2分以下では重複なし",()=>{
  assert.deepEqual(checkpoints(300),[["half",150000],["last",240000]]);
  for(const duration of [60,90,120])assert.deepEqual(checkpoints(duration),[["half",duration*500]]);
});
test("名簿にない人、重複、非整数、不足、不明な発表は受け付けない",()=>{
  const members=new Set(rows.map(p=>p.id));
  const valid=(list,at="half")=>validStandings({at,rows:list},members);
  assert.ok(valid(rows));assert.ok(valid(rows,"last"));
  assert.ok(!valid(rows,"end")&&!valid(rows.slice(1))&&!valid(null));
  for(const mod of [{id:"b"},{id:"?"},{points:1.2},{n:-1},{points:"100"},{n:2**54}])assert.ok(!valid([{...rows[0],...mod},...rows.slice(1)]));
});

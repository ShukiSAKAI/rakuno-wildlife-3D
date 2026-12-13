import test from "node:test";
import assert from "node:assert/strict";
import { rankRows, scoreRow } from "../src/games/tag/tag-match.js";
import { rankHunt } from "../src/games/hunt/hunt-match.js";
import { describeFinish, huntPoints } from "../src/games/tag/tag-results.js";

test("成績の内訳で注目の札の得点を二重に数えない", () => {
  assert.deepEqual(huntPoints({sets:1, points:54, prizePoints:24},12),{cards:18, sets:12});
});

test("増え鬼で最後に捕まった人の総得点が高いとき、最初の鬼を優勝者にしない", () => {
  const rows = rankRows([
    scoreRow({me:false,name:"カケル",n:51,unique:47,ms:0,initial:true,it:true,catches:3}),
    scoreRow({me:true,name:"さかい",n:66,unique:61,ms:86800,initial:false,it:true,catches:0}),
  ], "grow", "caught");
  const {me,heading,verdict} = describeFinish(rows, "grow", "caught");
  assert.equal(me.points,436);
  assert.match(heading,/1位.*優勝/);
  assert.match(verdict,/74点差/);
});

test("同点の決め手をルールごとに説明する", () => {
  const entries = [{name:"ハヤト",points:30,sets:1,n:8}, {name:"自分",me:true,points:30,sets:0,n:5}];
  const hunt = describeFinish(rankHunt(entries,"time"),"hunt","time");
  assert.match(hunt.heading,/2位/);
  assert.match(hunt.verdict,/ハヤト/);
  assert.match(hunt.verdict,/組数/);
  const tag = describeFinish(rankRows(entries,"normal","time"),"normal","time");
  assert.match(tag.verdict,/札の枚数/);
});

test("全員同時優勝でも見出しに16人分の名前を並べない", () => {
  const rows = Array.from({length:16},(_,i)=>({me:i===15,name:"参加者"+i,points:0,sets:0,n:0}));
  const result = describeFinish(rankHunt(rows,"time"),"hunt","time");
  assert.match(result.heading,/同時優勝/);
  assert.match(result.verdict,/16人/);
  assert.doesNotMatch(result.verdict,/参加者/);
});

test("途中退出で終了した試合には順位も優勝も付けない", () => {
  for (const reason of ["alone","disband"]) {
    const rows = rankRows([{me:true,name:"自分",points:20,n:6}],"grow",reason);
    const result = describeFinish(rows,"grow",reason);
    assert.equal(result.stopped,true);
    assert.doesNotMatch(result.heading+result.verdict,/位|優勝/);
  }
});

test("争奪戦の完成ボーナスを二重に加算せず、残りは札の得点として表示する", () => {
  assert.deepEqual(huntPoints({points:62,sets:2},12),{cards:38,sets:24});
  assert.deepEqual(huntPoints({points:4,sets:0},8),{cards:4,sets:0});
});

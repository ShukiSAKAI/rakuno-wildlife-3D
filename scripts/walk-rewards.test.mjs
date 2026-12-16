import test from "node:test";
import assert from "node:assert/strict";
import { rewardProgress, rewardPage, rewardEntry } from "../src/walk/walk-rewards.js";
import { createGrowth } from "../src/observations/growth.js";

test("最初の写真を開いたら報告を案内する。報告前は登録数に含めない", () => {
  assert.equal(rewardProgress({count:0}).text,"最初の一枚を見つけよう");
  const ready=rewardProgress({count:0, firstSeen:true});
  assert.equal(ready.text,"一枚目を報告しよう");
  assert.equal(ready.next.count,1);
  assert.equal(ready.steps[0].done,false);
  assert.equal(rewardProgress({count:0, firstSeen:true, event:true}).text,"体験会で遊ぶ");
});

test("一括登録でも最新の種類数から次の目標を一つだけ示す", () => {
  for (const [count, target] of [[0,1],[1,5],[4,5],[5,10],[9,10],[10,30],[30,75],[75,100],[100,150],[149,150]]) {
    const {next, steps} = rewardProgress({count});
    assert.equal(next.count, target);
    assert.equal(steps.filter(s => s.done).length, steps.indexOf(next));
    assert.equal(rewardPage({count}).match(/aria-current="step"/g)?.length, 1);
  }
  assert.match(rewardEntry({count:1}), /あと4種で鬼ごっこ/);
  assert.match(rewardEntry({count:7}), /あと3種で生き物争奪戦/);
  assert.doesNotMatch(rewardEntry({count:150}), /あと\d+種|次の目標/);
});

test("同じ種類を何度報告しても、技の目標は実際に覚える順と一致する", () => {
  const growth = createGrowth(() => "Plantae");
  for (let i=1; i<=151; i++) {
    growth.register("植物"+i);
    assert.equal(growth.register("植物"+i), null);
    if (i >= 10) assert.equal(rewardProgress({count:i}).next?.count, growth.state.mobility.next?.count);
  }
});

test("以前から遊んでいる人と体験会の参加者に未達成の対戦を要求しない", () => {
  const existing = {count:1,tag:true,hunt:true};
  assert.equal(rewardProgress(existing).next.count, 30);
  assert.equal(rewardProgress(existing).steps.filter(s => s.done).length, 1);
  assert.match(rewardEntry(existing), /遊べるよ/);
  assert.doesNotMatch(rewardEntry({...existing,event:true}), /あと\d+種|次の目標/);
  assert.match(rewardEntry({count:0,event:true}), /体験会/);
});

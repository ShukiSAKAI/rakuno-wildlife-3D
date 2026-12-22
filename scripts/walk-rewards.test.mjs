import test from "node:test";
import assert from "node:assert/strict";
import { rewardProgress, rewardPage, rewardEntry } from "../src/walk/walk-rewards.js";
import { createGrowth } from "../src/observations/growth.js";

test("最初の写真を開いたら報告を案内する。報告前は登録数に含めない", () => {
  assert.equal(rewardProgress({count:0}).text,"最初の一枚を見つけよう");
  assert.equal(rewardProgress({count:0,reported:true}).text,"写真図鑑に1種登録しよう");
  const ready=rewardProgress({count:0, firstSeen:true});
  assert.equal(ready.text,"一枚目を報告しよう");
  assert.equal(ready.next.count,1);
  assert.equal(ready.steps[0].done,false);
  assert.equal(rewardProgress({count:0, firstSeen:true, event:true}).text,"体験会で遊ぶ");
});

test("一括登録でも最新の種類数から次の目標を一つだけ示す", () => {
  for (const [count, target] of [[0,1],[1,5],[4,5],[5,10],[9,10],[10,15],[15,30],[30,40],[40,50],[49,50],[50,60],[60,75],[75,90],[90,100],[100,125],[125,150],[149,150],[150,175],[175,200],[200,250],[250,300],[300,400],[400,500],[500,600]]) {
    const {next, steps} = rewardProgress({count});
    assert.equal(next.count, target);
    assert.equal(steps.filter(s => s.done).length, steps.indexOf(next));
    assert.equal(rewardPage({count}).match(/aria-current="step"/g)?.length, 1);
  }
  assert.match(rewardEntry({count:1}), /あと4種で調査員バッジ/);
  assert.match(rewardEntry({count:7}), /あと3種で白樺の表紙/);
  assert.doesNotMatch(rewardEntry({count:600}), /あと\d+種|次の目標/);
});

test("同じ種類を何度報告しても、技の目標は実際に覚える順と一致する", () => {
  const growth = createGrowth(() => "Plantae");
  for (let i=1; i<=601; i++) {
    growth.register("植物"+i);
    assert.equal(growth.register("植物"+i), null);
    if (i >= 10) assert.equal(rewardProgress({count:i}).steps.find(s=>!s.keepsake&&!s.done)?.count,
      growth.state.mobility.next?.count);
  }
});

test("道のりに記念品を示し、以前の掲載分が残っていても今の図鑑を全種集めたときだけ修了する",()=>{
  assert.match(rewardPage({count:2}),/先輩とおそろいのしおり/);
  assert.match(rewardProgress({count:49}).text,/あと1種で名前入りの調査員証/);
  assert.match(rewardPage({count:94}),/フィールドジャケット/);
  assert.match(rewardProgress({count:667,collection:{got:622,total:624}}).text,/あと2種で特別な野帳と修了証/);
  const small=rewardProgress({count:92,collection:{got:82,total:86}});
  assert.equal(small.next.final,true);
  assert.ok(!small.steps.some(s=>s.count===100));
  for(const collection of [{got:624,total:624},{got:624,total:628,finished:true}]){
    assert.equal(rewardProgress({count:624,collection}).next,undefined);
  }
});

test("以前から遊んでいる人と体験会の参加者に未達成の対戦を要求しない", () => {
  const existing = {count:1,tag:true,hunt:true};
  assert.equal(rewardProgress(existing).next.count, 5);
  assert.equal(rewardProgress(existing).text,"あと4種で調査員バッジ");
  assert.equal(rewardProgress({...existing,count:9}).text,"あと1種で白樺の表紙");
  assert.equal(rewardProgress({...existing,count:10}).next.count,15);
  assert.equal(rewardProgress(existing).steps.filter(s => s.done).length, 1);
  assert.doesNotMatch(rewardEntry(existing), /あと\d+種で(鬼ごっこ|生き物争奪戦)/);
  assert.doesNotMatch(rewardEntry({...existing,event:true}), /あと\d+種|次の目標/);
  assert.match(rewardEntry({count:0,event:true}), /体験会/);
});

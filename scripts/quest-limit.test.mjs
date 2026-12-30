import { test } from "node:test";
import assert from "node:assert/strict";
import { activeTotal, ordinaryTotal, excludedQuestLabel, limitActive, QUEST_EXCLUSIONS, firstQuestHint } from "../src/observations/quest-limit.js";

test("最初の写真を見る前と報告する前で案内を分け、解放済みの人は止めない",()=>{
  assert.match(firstQuestHint({}),/メニュー.*依頼.*シオリさん.*探/);
  assert.match(firstQuestHint({},true),/シオリさん.*一緒に探.*報告/);
  for (const menu of [true,false]) {
    assert.match(firstQuestHint({seen:true},menu),/シオリさん.*報告/);
    assert.doesNotMatch(firstQuestHint({seen:true},menu),/探/);
    for (const walk of [null,{reported:true},{freeStart:true}]) assert.equal(firstQuestHint(walk,menu),"");
    for (const seen of [true,false]) assert.doesNotMatch(firstQuestHint({event:true,seen},menu),/報告/);
  }
});

test("止めているお願いは、設定にある分類名で再開の方法を示す",()=>{
  for (const [key,label] of QUEST_EXCLUSIONS) {
    const avoid=new Set([key]);
    assert.equal(excludedQuestLabel([{group:key},{iconic:key}],avoid),label);
    assert.equal(excludedQuestLabel([{iconic:key}],new Set()),"");
  }
});

test("候補なし、別の分類が混在、設定にない分類では解除する項目を決めつけない",()=>{
  const avoid=new Set(["Insecta","Plantae"]);
  for(const records of [undefined,[],[{group:"Insecta"},{iconic:"Aves"}],[{group:"Plantae"}]])
    assert.equal(excludedQuestLabel(records,avoid),"");
});

const q = (active, at, found = false) => ({ done: [], active, found, at });

test("受けているクエストの数を、保存データから直接数える", () => {
  assert.equal(activeTotal({ a: q("ツグミ", 1), b: q(null), c: q("エゾリス", 2) }), 2);
  assert.equal(activeTotal({}), 0);
  assert.equal(activeTotal({ a: null, b: "崩れた値", c: q("ツグミ", 1) }), 1);
});

test("上限を超えていなければ、何も変えない", () => {
  const root = { a: q("ツグミ", 1), b: q("エゾリス", 2) };
  assert.deepEqual(limitActive(root, 5), []);
  assert.equal(root.a.active, "ツグミ");
});

test("上限を超えたら新しい通常依頼を残し、発見済みは報告待ちにする", () => {
  const root = { a: q("ツグミ", 1), b: q("エゾリス", 5), c: q("ウバユリ", 3, true), d: q("ヒバリ", 4) };
  const moved = limitActive(root, 2);
  assert.deepEqual(moved, ["ツグミ"]);
  assert.equal(root.c.active, "ウバユリ"); // 見つけ済みは残す
  assert.equal(root.b.active, "エゾリス"); // いちばん新しいものを残す
  assert.equal(root.a.active, null);
  assert.equal(root.a.paused, "ツグミ"); // あとで続けられるよう、止めておく
  assert.equal(root.d.found, false);
  assert.equal(root.d.active, "ヒバリ");
  assert.equal(ordinaryTotal(root), 2);
  assert.equal(activeTotal(root), 3);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { activeTotal, limitActive } from "../src/observations/quest-limit.js";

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

test("上限を超えていたら、見つけ済みと新しいものを残し、残りは止めておく（消さない）", () => {
  const root = { a: q("ツグミ", 1), b: q("エゾリス", 5), c: q("ウバユリ", 3, true), d: q("ヒバリ", 4) };
  const moved = limitActive(root, 2);
  assert.deepEqual(moved.sort(), ["ツグミ", "ヒバリ"]);
  assert.equal(root.c.active, "ウバユリ"); // 見つけ済みは残す
  assert.equal(root.b.active, "エゾリス"); // いちばん新しいものを残す
  assert.equal(root.a.active, null);
  assert.equal(root.a.paused, "ツグミ"); // あとで続けられるよう、止めておく
  assert.equal(root.d.found, false);
  assert.equal(activeTotal(root), 2);
});

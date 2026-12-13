// シオリさんのお願いの判定（shiori-requests.js）のテスト。node --test scripts/shiori-requests.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { REQUESTS, startRequest, isDone, pickFriend, rewardsUpTo } from "../src/shiori/shiori-requests.js";

const base = (over = {}) => ({
  bookCount: 0, doneTotal: 0, badges: {}, posters: 0, seen: [],
  friends: [], friendNeed: (t) => [0, 1, 3, 6, 10][t], friendOf: () => null, nearestNpc: () => null,
  ...over,
});

test("お願いは15こで、1番は生き物を1つ見ること", () => {
  assert.equal(REQUESTS.length, 15);
  assert.equal(REQUESTS[0].id, "see1");
});

test("1: 受けたあとに生き物を見たらかなう。受ける前に見たものは数えない", () => {
  const st = startRequest(0, base({ seen: [{ t: 5, places: [], group: "Aves" }] }), 10);
  assert.equal(isDone(0, st, base({ seen: [{ t: 5, places: [], group: "Aves" }] })), false);
  assert.equal(isDone(0, st, base({ seen: [{ t: 12, places: [], group: "Aves" }] })), true);
});

test("6: 中央館のそばで鳥を見たらかなう。植物ではかなわない", () => {
  const st = startRequest(5, base(), 0);
  assert.equal(isDone(5, st, base({ seen: [{ t: 1, places: ["central"], group: "Plantae" }] })), false);
  assert.equal(isDone(5, st, base({ seen: [{ t: 1, places: ["central"], group: "Aves" }] })), true);
});

test("8: 頼みごとをあわせて10かなえたら（受ける前の分も数える）", () => {
  const st = startRequest(7, base({ doneTotal: 9 }), 0);
  assert.equal(isDone(7, st, base({ doneTotal: 9 })), false);
  assert.equal(isDone(7, st, base({ doneTotal: 10 })), true);
});

test("12: ゴールド（5段階の3）のバッジが2つでかなう", () => {
  const st = startRequest(11, base(), 0);
  assert.equal(isDone(11, st, base({ badges: { bird: 3, plant: 2 } })), false);
  assert.equal(isDone(11, st, base({ badges: { bird: 3, plant: 4 } })), true);
});

test("仲良しのお願いは、次の段階にいちばん近い人を名指しする", () => {
  const friends = [
    { id: "a", call: "Aさん", count: 0, tier: 0 },
    { id: "b", call: "Bさん", count: 2, tier: 1 },
    { id: "c", call: "Cさん", count: 4, tier: 2 },
  ];
  const ctx = base({ friends });
  assert.equal(pickFriend(2, ctx).id, "b"); // なかよし（3回）まで、あと1回
  assert.equal(pickFriend(3, ctx).id, "c"); // 親友（6回）まで、あと2回
});

test("まだ誰とも話していなければ、近くの人を名指しする", () => {
  const ctx = base({ nearestNpc: () => ({ id: "z", call: "Zさん", count: 0, tier: 0 }) });
  assert.equal(pickFriend(1, ctx).id, "z");
});

test("仲良しのお願いは、名指しした人の段階でかなう", () => {
  const ctx = base({ friends: [{ id: "b", call: "Bさん", count: 2, tier: 1 }] });
  const st = startRequest(9, ctx, 0);
  assert.equal(st.target, "b");
  assert.equal(isDone(9, st, base({ friendOf: () => ({ tier: 1 }) })), false);
  assert.equal(isDone(9, st, base({ friendOf: () => ({ tier: 2 }) })), true);
});

test("ここまでの報酬をまとめる（今遊んでいる人には全部）", () => {
  const r = rewardsUpTo(4);
  assert.deepEqual(r.titles, ["見習い調査員"]);
  assert.equal(r.posters, 2);
  assert.ok(r.items.includes("boots"));
  const all = rewardsUpTo(15);
  assert.equal(all.posters, 3);
  assert.deepEqual(all.titles, ["見習い調査員", "一人前の調査員", "シオリさんの助手"]);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { stampHere, allStamped } from "../src/observations/stamps.js";

const SPOTS = [
  { id: "birch", name: "白樺並木", pts: [[0, 0]], r: 18 },
  { id: "forest", name: "森の散策路", pts: [[100, 0], [120, 0]], r: 15 },
];

test("場所の範囲に入ったら、まだ押していないスタンプを返す", () => {
  assert.equal(stampHere(SPOTS, 5, 5, {})?.id, "birch");
  assert.equal(stampHere(SPOTS, 50, 0, {}), null);
});

test("道のような場所は、どの点の近くでも押される", () => {
  assert.equal(stampHere(SPOTS, 121, 3, {})?.id, "forest");
});

test("もう押したスタンプは返さない", () => {
  assert.equal(stampHere(SPOTS, 0, 0, { birch: "2026-12-10" }), null);
});

test("全部押したかどうか", () => {
  assert.equal(allStamped(SPOTS, { birch: "x" }), false);
  assert.equal(allStamped(SPOTS, { birch: "x", forest: "y" }), true);
  assert.equal(allStamped([], {}), false);
});

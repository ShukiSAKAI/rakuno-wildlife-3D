// バッジの段階の数え方の試し（node --test scripts/badges.test.mjs）
import { test } from "node:test";
import assert from "node:assert/strict";
import { stepsFor, levelOf, tierLabel, tierClass, masterStep } from "../src/observations/badges.js";

const all = () => stepsFor([1, 10, 30, 80, 150], 760);

test("stepsFor all", () => assert.deepEqual([...all()], [1, 10, 30, 47, 64, 80, 104, 127, 150]));
test("stepsFor bird", () => assert.deepEqual([...stepsFor([2, 5, 12, 25, 45], 68)], [2, 5, 12, 17, 21, 25, 32, 39, 45]));
test("small group dedupes", () => {
  const s = [...stepsFor([1, 2, 4, 6, 8], 6)];
  assert.equal(new Set(s).size, s.length);
  assert.equal(s.at(-1), 6);
});
test("zero total", () => {
  assert.deepEqual([...stepsFor([1, 2, 4, 6, 8], 0)], []);
  const r = levelOf(0, stepsFor([1, 2, 4, 6, 8], 0), 0);
  assert.equal(r.level, 0);
  assert.equal(r.next, null);
});
test("master", () => {
  const s = all();
  assert.equal(masterStep(760), 38);
  assert.equal(levelOf(150 + 38 * 2, s, 760).level, 11);
  assert.equal(tierLabel(11, s), "マスター 2");
  assert.equal(tierClass(11, s), "master");
});
test("levelOf keeps best", () => assert.equal(levelOf(5, all(), 760, 4).level, 4));
test("labels", () => {
  const s = all();
  assert.equal(tierLabel(4, s), "プラチナ 1");
  assert.equal(tierLabel(9, s), "ダイヤ 3");
  assert.equal(tierLabel(0, s), "まだ");
  assert.equal(tierClass(4, s), "platinum");
});

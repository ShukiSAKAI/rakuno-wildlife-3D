import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campusTrees, splitBySeason } from "../campus-trees.js";

const options = {
  toXZ: (x, z) => [x, z],
  inCampus: (x) => x >= 0,
  blocked: (x) => x === 40,
  avenue: [[0, 0], [20, 0]],
  fields: [{ kind: "field", pts: [[50, 0], [60, 0], [60, 10], [50, 10]] }],
  pointInPoly: (x, z, poly) => x >= poly[0][0] && x <= poly[2][0] && z >= 0 && z <= 10,
  noise: () => 0.5,
  trail: [],
};

test("学外、並木の両端と道沿い、建物や農地を避ける", () => {
  const cells = [-20, 0, 10, 25, 40, 55, 70].map(x => [x * 1e6, 5e6, 30]);
  const trees = campusTrees({ ...options, canopy: { cells } });
  assert.deepEqual(trees.map(p => [p.x, p.z]), [[70, 5]]);
});

test("散策路の木は重ねず、最も近い画素から緑の残り方を読み取る", () => {
  const trail = [{ x: 80, z: 0 }];
  const cells = [[78e6, 0, 93], [89e6, 0, 50]];
  assert.deepEqual(campusTrees({ ...options, trail, canopy: { cells } }), []);
  assert.equal(trail[0].rank, 93);
});

test("画像のデータが欠けたり壊れたりしたら従来の配置を残す", () => {
  for (const canopy of [null, {}, { cells: [] }, { cells: [[70e6, 0, 80], [1, 2, 101]] }]) {
    assert.deepEqual(campusTrees({ ...options, canopy }), []);
  }
});

test("常緑の傾向が強い場所を優先して、針葉樹を2割にする", () => {
  const points = [30, 10, 90, 50, 70].map(rank => ({ rank }));
  const [conifers, broadleaves] = splitBySeason(points, 1, options.noise);
  assert.deepEqual(conifers, [{ rank: 90 }]);
  assert.equal(broadleaves.length, 4);
  assert.equal(new Set([...conifers, ...broadleaves]).size, points.length);
});

test("配信用の樹林データには重複がなく、全地点で順位を読める", () => {
  const { cells } = JSON.parse(readFileSync(new URL("../data/canopy.json", import.meta.url)));
  assert.ok(cells.length > 0);
  assert.equal(new Set(cells.map(([i, j]) => i + "," + j)).size, cells.length);
  for (const [i, j, rank] of cells) {
    assert.ok(i > 141e6 && i < 142e6 && j > 43e6 && j < 44e6);
    assert.ok(Number.isInteger(rank) && rank >= 0 && rank <= 100);
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campusTrees, coniferLookup } from "../src/world/campus-trees.js";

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
  const cells = [-20, 0, 10, 25, 40, 55, 70].map(x => [x * 1e6, 5e6]);
  const trees = campusTrees({ ...options, canopy: { cells } });
  assert.deepEqual(trees.map(p => [p.x, p.z]), [[70, 5]]);
});

test("散策路の木に重ねて植えない", () => {
  const trail = [{ x: 80, z: 0 }];
  const cells = [[78e6, 0], [89e6, 0]];
  assert.deepEqual(campusTrees({ ...options, trail, canopy: { cells } }), []);
});

test("画像のデータが欠けたり壊れたりしたら従来の配置を残す", () => {
  for (const canopy of [null, {}, { cells: [] }, { cells: [[70e6, 0], [1, 2, 101]] }]) {
    assert.deepEqual(campusTrees({ ...options, canopy }), []);
    assert.equal(coniferLookup(canopy, options.toXZ), null);
  }
});

test("斜めの格子を読み、本数にかかわらず幹の位置で針葉樹を決める", () => {
  const conifer = { width: 5, height: 2, axes: [[0, 0], [10, 1], [-1, 10]], bits: btoa("\xf8\x40") };
  const lookup = coniferLookup({ conifer }, options.toXZ);
  for (let i = 0; i < 5; i++) {
    assert.equal(lookup(10 * i + 4, i + 5), true);
    assert.equal(lookup(10 * i + 3, i + 15), i === 4);
  }
  assert.equal(lookup(-10, 0), false);
  assert.equal(coniferLookup({ conifer: { ...conifer, bits: "" } }, options.toXZ), null);
});

test("配信用のデータに積雪期の2時点を含み、散策路と池の周辺で異なる樹林を読み取れる", () => {
  const data = JSON.parse(readFileSync(new URL("../data/canopy.json", import.meta.url)));
  const { cells } = data;
  assert.equal(data.scenes.filter(s => /_20260[12]/.test(s)).length, 2);
  const lookup = coniferLookup(data, options.toXZ);
  assert.equal(lookup(141.51123, 43.07261), true);
  assert.equal(lookup(141.51113, 43.07237), false);
  assert.equal(lookup(141.51176, 43.07458), true);
  assert.ok(cells.length > 0);
  assert.equal(new Set(cells.map(([i, j]) => i + "," + j)).size, cells.length);
  for (const [i, j] of cells) {
    assert.ok(i > 141e6 && i < 142e6 && j > 43e6 && j < 44e6);
  }
});

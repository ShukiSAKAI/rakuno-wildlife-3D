import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parkingLots } from "../src/world/parking-lots.js";

const { coordinates } = JSON.parse(readFileSync(new URL("../data/boundary.json", import.meta.url)));
const { bbox } = JSON.parse(readFileSync(new URL("../data/observations.json", import.meta.url)));
const mx = 111320 * Math.cos((bbox.north + bbox.south) * Math.PI / 360);

function inside([x, z], polygon) {
  let result = false;
  for (let i = 0; i < polygon.length; i++) {
    const [a, b] = polygon[i], [c, d] = polygon[(i + 1) % polygon.length];
    if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) result = !result;
  }
  return result;
}

test("駐車場の区画が学内に収まる", () => {
  for (const { pts } of parkingLots) {
    assert.ok(pts.length >= 3);
    assert.ok(pts.every(p => coordinates.some(([ring]) => inside(p, ring))));
  }
});

test("車の四隅が駐車場の外にはみ出さない", () => {
  for (const { pts, rows } of parkingLots) {
    for (const [lon, lat, angle, count] of rows) {
      const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      assert.ok(Number.isInteger(count) && count > 0);
      for (let i = 0; i < count; i++) {
        for (const x of [-1, 1]) {
          for (const z of [-2.2, 2.2]) {
            const u = (i + 0.5) * 2.55 + x;
            assert.ok(inside([lon + (c * u - s * z) / mx, lat - (s * u + c * z) / 111320], pts));
          }
        }
      }
    }
  }
});

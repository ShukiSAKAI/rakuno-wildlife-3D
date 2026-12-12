import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grounds, levelGrounds } from "../sports-grounds.js";

function inside(x, z, pts) {
  let result = false;
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length];
    if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) result = !result;
  }
  return result;
}

test("各施設は学内に収まり、本塁は球場内にある", () => {
  const { coordinates } = JSON.parse(readFileSync(new URL("../data/boundary.json", import.meta.url)));
  for (const f of grounds) {
    assert.ok(f.pts.every(p => coordinates.some(([ring]) => inside(...p, ring))));
    if (f.kind === "baseball") assert.ok(inside(...f.home, f.pts));
  }
  assert.equal(grounds.reduce((n, f) => n + (f.count ?? 0), 0), 14);
});

test("競技面の高さは一定で、離れた場所の標高は変えない", () => {
  const project = (lon, lat) => [(lon - 141.51) * 81400, (43.07 - lat) * 111320];
  const elevation = (x, z) => x * 0.01 + z * 0.02;
  const height = levelGrounds(project, elevation, inside);
  for (const f of grounds.filter(f => f.kind !== "paddock")) {
    const pts = f.pts.map(p => project(...p));
    const center = [0, 1].map(k => pts.reduce((sum, p) => sum + p[k], 0) / pts.length);
    const y = height(...center);
    assert.ok(Number.isFinite(y));
    for (const p of pts) assert.equal(height((p[0] + center[0]) / 2, (p[1] + center[1]) / 2), y);
  }
  assert.equal(height(1500, 1500), elevation(1500, 1500));
});

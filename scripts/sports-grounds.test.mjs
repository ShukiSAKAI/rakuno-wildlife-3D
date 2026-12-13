import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grounds } from "../src/world/sports-grounds.js";
import { parkingLots } from "../src/world/parking-lots.js";
import { createTerrain } from "../src/world/terrain.js";
import { ROAD_W, roadSurface } from "../src/world/road-surface.js";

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

const read = name => JSON.parse(readFileSync(new URL("../data/" + name + ".json", import.meta.url)));
const dem = read("dem"), { roads } = read("osm"), { bbox } = read("observations");
const lon0 = (bbox.west + bbox.east) / 2, lat0 = (bbox.north + bbox.south) / 2;
const toXZ = (lon, lat) => [(lon - lon0) * 111320 * Math.cos(lat0 * Math.PI / 180), (lat0 - lat) * 111320];
const terrain = createTerrain({ dem, toXZ, roads, widths: ROAD_W, inside });
const height = terrain.heightAt;

test("競技面と駐車場は端まで水平で、地図の端は元の標高を保つ", () => {
  assert.ok(terrain.heights.every(Number.isFinite));
  assert.equal(height(terrain.x0, terrain.z0), Math.fround(dem.data[0]));
  assert.equal(height(terrain.x1, terrain.z1), Math.fround(dem.data.at(-1)));
  for (const f of [...grounds.filter(f => f.kind !== "paddock"), ...parkingLots]) {
    const pts = f.pts.map(p => toXZ(...p));
    const y = height(...pts[0]);
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      for (let n = 0; n <= 100; n++) {
        assert.equal(height(x + (bx - x) * n / 100, z + (bz - z) * n / 100), y);
      }
    }
    for (const [lon, lat, angle, count] of f.rows ?? []) {
      const [x, z] = toXZ(lon, lat), a = angle * Math.PI / 180;
      for (let i = 0; i <= count; i++) for (const side of [-2.35, 2.35]) {
        assert.equal(height(x + i * 2.55 * Math.cos(a) - side * Math.sin(a),
          z + i * 2.55 * Math.sin(a) + side * Math.cos(a)), y);
      }
    }
  }
});

test("北側のテニスコートと隣の野球場には高低差を残す", () => {
  const lower = height(...toXZ(141.5139, 43.0766));
  const upper = height(...toXZ(141.5147, 43.0758));
  assert.ok(upper - lower > 0.5 && upper - lower < 4);
});

test("白樺並木と希望寮脇の長い道には緩やかな高低差がある", () => {
  const elevation = (lon, lat) => height(...toXZ(lon, lat));
  const avenue = elevation(141.5091391, 43.0744222) - elevation(141.506867, 43.0763135);
  const hill = elevation(141.5070766, 43.0699989) - elevation(141.5057744, 43.0729968);
  assert.ok(avenue > 4.5 && avenue < 6.5);
  assert.ok(hill > 18 && hill < 22);
});

test("テニスコートへ上る道で一歩に高低差が集中しない", () => {
  const [x, z] = toXZ(141.5133964, 43.077299);
  const [endX, endZ] = toXZ(141.51438, 43.0765164);
  const steps = Math.ceil(Math.hypot(endX - x, endZ - z) / 0.75);
  let previous = height(x, z);
  for (let i = 1; i <= steps; i++) {
    const y = height(x + (endX - x) * i / steps, z + (endZ - z) * i / steps);
    assert.ok(Math.abs(y - previous) < 0.14);
    previous = y;
  }
});

test("斜めの直線道路を格子や対角線で分割しても、路面の面積が変わらない", () => {
  const pts = [[-120, 43], [143, -96]];
  const { positions: p, indices } = roadSurface(terrain, [{ kind: "service", pts }], ROAD_W, (x, z) => [x, z], true);
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
    area += ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2])) / 2;
  }
  const expected = Math.hypot(263, 139) * ROAD_W.service * 1.04;
  assert.ok(Math.abs(area - expected) < 1e-6);
});

for (const paved of [true, false]) {
  test((paved ? "車道" : "歩道") + "の端と内部が地面の折れ目に沿う", () => {
    const { positions, uvs, indices } = roadSurface(terrain, roads, ROAD_W, toXZ, paved);
    const p = new Float32Array(positions);
    assert.ok(indices.length > 0 && uvs.length * 3 === p.length * 2 && uvs.every(Number.isFinite));
    const lift = paved ? 0.012 : 0.006;
    function check(x, y, z) {
      assert.ok(Math.abs(y - height(x, z) - lift) < 0.001);
    }
    for (let i = 0; i < p.length; i += 3) check(p[i], p[i + 1], p[i + 2]);
    for (let i = 0; i < indices.length; i += 3) {
      const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
      const mean = k => (p[a + k] + p[b + k] + p[c + k]) / 3;
      check(mean(0), mean(1), mean(2));
    }
  });
}

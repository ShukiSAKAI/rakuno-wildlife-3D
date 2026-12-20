import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";
import { campusElevation, decodeElevation } from "./elevation.mjs";
import { ridges } from "../src/world/hill-profile.js";

test("空の稜線は西端でつながり、西から南西の山は北西の平野より高い", () => {
  const rays=Buffer.from(ridges,"base64"), n=rays.length/3;
  assert.equal(n,3072);
  function highest(start,end) {
    return Math.max(...rays.subarray(3*start,3*end))/4096;
  }
  assert.ok(highest(n/12,n/8)<.017);
  assert.ok(highest(n/8-40,n/8+40)<.005);
  assert.ok(highest(7*n/8,n)>.028);
  assert.ok(highest(0,n)<.05);
  for (let k=0;k<3;k++) assert.ok(Math.abs(rays[k]-rays[rays.length-3+k])<10);
});

// 小さな規則的な斜面を、地理院標高タイルと同じ形式の画像にする。
function chunk(type, body) {
  const b = Buffer.alloc(body.length + 12);
  b.writeUInt32BE(body.length);
  b.write(type, 4);
  body.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
  return b;
}

function tile(cm, withFilters = false) {
  const stride = 3 * 256 + 1, raw = Buffer.alloc(stride * 256);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(256);
  header.writeUInt32BE(256, 4);
  header.set([8, 2], 8);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    raw.writeIntBE(cm(x, y) ?? -8388608, y * stride + x * 3 + 1, 3);
  }
  if (withFilters) for (let y = 255; y >= 0; y--) {
    const filter = y % 5;
    raw[y * stride] = filter;
    for (let x = stride - 1; x >= 1; x--) {
      const k = y * stride + x;
      const l = x > 3 ? raw[k - 3] : 0, u = y ? raw[k - stride] : 0;
      const ul = y && x > 3 ? raw[k - stride - 3] : 0;
      const p = l + u - ul, d = Math.min(Math.abs(p-l), Math.abs(p-u), Math.abs(p-ul));
      const paeth = Math.abs(p-l) === d ? l : Math.abs(p-u) === d ? u : ul;
      raw[k] -= [0, l, u, Math.floor((l+u)/2), paeth][filter];
    }
  }
  const data = deflateSync(raw);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk("IHDR", header), chunk("IDAT", data.subarray(0,5)), chunk("IDAT", data.subarray(5)),
    chunk("IEND", Buffer.alloc(0))]);
}

test("5方式の差分、負の標高、0m、欠測を区別し、破損したタイルを捨てる", () => {
  const value = (x, y) => x === 31 ? null : x * 53 - y * 97;
  const png = tile(value, true);
  const data = decodeElevation(png);
  for (let i = 0; i < data.length; i++) {
    const cm = value(i % 256, i >> 8);
    assert.equal(data[i], cm === null ? NaN : cm/100);
  }
  assert.throws(() => decodeElevation(png.subarray(0, -1)));
  png[44] ^= 16;
  assert.throws(() => decodeElevation(png));
});

const bbox = { west: 0.001, east: 0.012, north: -0.001, south: -0.012 };
test("A→B→C→10mの優先順で欠測を補い、親タイルは4区画で共有する", async () => {
  const hits = [];
  const a = tile(x => x < 10 ? 1250 : null);
  const b = tile(x => x < 20 ? 1300 : null);
  const parent = tile((x,y) => (20 + (x >= 128 ? 2 : 0) + (y >= 128 ? 4 : 0))*100);
  const g = await campusElevation(bbox, async key => {
    hits.push(key);
    return { dem5a_png:a, dem5b_png:b, dem_png:parent }[key.split("/")[0]] ?? null;
  }, 256);
  assert.equal(hits.filter(k => k.startsWith("dem_png/14/")).length, 1);
  assert.equal(g.w, 513);
  assert.equal(g.h, 513);
  assert.ok(g.data.every(Number.isFinite));
  assert.deepEqual([8, 15, 70, 290].map(i => g.data[i]), [12.5, 13, 20, 22]);
  assert.deepEqual([70, 290].map(i => g.data[350*g.w+i]), [24, 26]);
  assert.equal(g.data[256*g.w+70], 22);
  await assert.rejects(() => campusElevation(bbox, async () => null), /欠測/);
});

test("隣接タイルの境界は両側の画素中心から対称に補間する", async () => {
  const img = tile(x => x * 100);
  const g = await campusElevation(bbox, async key => {
    assert.ok(key.startsWith("dem5a_png/15/"));
    return img;
  }, 128);
  assert.equal(g.data[0], 0);
  assert.equal(g.data[127], 253.5);
  assert.equal(g.data[128], 127.5);
  assert.equal(g.data[129], 1.5);
  assert.equal(g.data.at(-1), 255);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function readCow(name) {
  const file = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  const end = 20 + file.readUInt32LE(12);
  const json = JSON.parse(file.toString("utf8", 20, end));
  const bytes = json.bufferViews.map(({ byteOffset = 0, byteLength }) => {
    const start = end + 8 + byteOffset;
    return file.subarray(start, start + byteLength);
  });
  const mesh = json.meshes[0].primitives[0];
  const channel = index => bytes[json.accessors[index].bufferView];
  const indices = channel(mesh.indices);
  return { json, bytes, indices, data: field => channel(mesh.attributes[field]) };
}
const original = readCow("cow"), walk = readCow("cow-walk");

test("軽量化した牛は全ての面の位置、模様、骨の割り当てを保つ", () => {
  assert.equal(walk.indices.length, original.indices.length);
  assert.ok(walk.data("POSITION").length < original.data("POSITION").length);
  for (const [key, stride] of Object.entries({ POSITION: 12, TEXCOORD_0: 8, JOINTS_0: 4, WEIGHTS_0: 16 })) {
    const source = original.data(key), result = walk.data(key);
    for (let j = 0; j < walk.indices.length; j += 2) {
      const from = original.indices.readUInt16LE(j) * stride, to = walk.indices.readUInt16LE(j) * stride;
      if (source.compare(result, to, to + stride, from, from + stride)) assert.fail(`${key} / ${j / 2}`);
    }
  }
  const n = walk.data("NORMAL");
  for (let j = 0; j < n.length; j += 12) {
    const length = Math.hypot(n.readFloatLE(j), n.readFloatLE(j + 4), n.readFloatLE(j + 8));
    assert.ok(Math.abs(length - 1) < 1e-5);
  }
});

test("牛の画像と動きのデータは原本と同じ", () => {
  for (const key of ["nodes", "skins", "animations", "textures", "images", "materials"])
    assert.deepEqual(walk.json[key], original.json[key]);
  for (const [i,chunk] of original.bytes.entries()) {
    if (original.json.bufferViews[i].target) continue; // 頂点と面は別に調べる
    assert.ok(chunk.equals(walk.bytes[i]));
  }
});

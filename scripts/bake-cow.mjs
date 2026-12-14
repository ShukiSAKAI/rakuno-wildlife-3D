// node scripts/bake-cow.mjs
// 元の牛は面ごとに頂点が分かれている。模様と骨の割り当てを守って滑らかな陰影を焼き、
// 同じ頂点をまとめる。原本とアニメーションは変えず、読み込み時の再計算も不要にする。
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const original = readFileSync(new URL("../assets/models/cow.glb", import.meta.url));
const end = 20 + original.readUInt32LE(12);
const file = JSON.parse(original.toString("utf8", 20, end));
const primitive = file.meshes[0].primitives[0];
const names = ["POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"];
const arrays = [...names.map(k => file.accessors[primitive.attributes[k]]), file.accessors[primitive.indices]];
const chunks = file.bufferViews.map(({ byteOffset = 0, byteLength }) =>
  original.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength));
const stride = [12, 12, 8, 4, 16, 2];
assert.deepEqual(arrays.map(a => a.componentType), [5126, 5126, 5126, 5121, 5126, 5123]);
assert.deepEqual(Object.keys(primitive.attributes).sort(), [...names].sort());
assert.equal(file.meshes.length, 1);
assert.equal(file.meshes[0].primitives.length, 1);
assert.equal(file.buffers.length, 1);
for (const [i, a] of arrays.entries()) {
  assert(!a.byteOffset && !a.sparse && !file.bufferViews[a.bufferView].byteStride);
  assert.equal(chunks[a.bufferView].length, a.count * stride[i]);
}
const src = arrays.map(a => chunks[a.bufferView]);
const [points, normals, , , , indices] = src;
const key = (channel, i) => src[channel].toString("hex", i * stride[channel], (i + 1) * stride[channel]);
const vec = (data, i) => [0, 4, 8].map(d => data.readFloatLE(i * 12 + d));
const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const unit = v => v.map(x => x / Math.hypot(...v));
const sides = new Map();
for (let f = 0; f < indices.length; f += 6) {
  const ids = [0, 2, 4].map(d => indices.readUInt16LE(f + d));
  const p = ids.map(i => vec(points, i));
  // 角度で重みづけし、細い三角形が集まる腹や脚に筋を残さない。
  for (const [c,i] of ids.entries()) {
    const edge = step => unit(p[(c + step) % 3].map((x,d) => x - p[c][d]));
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(edge(1), edge(2)))));
    if (!(angle > 0)) continue;
    const pos = key(0, i);
    if (!sides.has(pos)) sides.set(pos, []);
    sides.get(pos).push({ normal: vec(normals, i), angle });
  }
}
const dest = src.map(a => Buffer.alloc(a.length));
const byVertex = new Map();
const remap = new Uint16Array(arrays[0].count);
for (let i = 0; i < remap.length; ++i) {
  const n = vec(normals, i), sum = [0, 0, 0];
  // ひづめ・耳の縁など、折れ曲がりが60度以上の部分を丸めない。
  for (const { normal, angle } of sides.get(key(0,i)) || []) {
    if (dot(normal,n) <= .5) continue;
    for (let d = 0; d < 3; ++d) sum[d] += normal[d] * angle;
  }
  const normal = Math.hypot(...sum) ? unit(sum) : n;
  const id = [0, 2, 3, 4].map(ch => key(ch,i)).join("") + normal.join(",");
  if (!byVertex.has(id)) {
    const index = byVertex.size;
    byVertex.set(id, index);
    for (const ch of [0, 2, 3, 4]) {
      const s = stride[ch];
      src[ch].copy(dest[ch], index * s, i * s, (i + 1) * s);
    }
    normal.forEach((x,d) => dest[1].writeFloatLE(x, index * 12 + 4 * d));
  }
  remap[i] = byVertex.get(id);
}
for (let i = 0; i < indices.length; i += 2) dest[5].writeUInt16LE(remap[indices.readUInt16LE(i)], i);

for (const [ch,a] of arrays.entries()) {
  if (ch !== 5) a.count = byVertex.size;
  chunks[a.bufferView] = dest[ch].subarray(0, a.count * stride[ch]);
}
const pad = n => (n + 3) & ~3;
let size = 0;
for (const [i,view] of file.bufferViews.entries()) {
  view.byteOffset = size;
  view.byteLength = chunks[i].length;
  size += pad(view.byteLength);
}
file.buffers[0].byteLength = size;
const json = Buffer.from(JSON.stringify(file)), length = pad(json.length);
const out = Buffer.alloc(28 + length + size);
original.copy(out, 0, 0, 20);
out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(length, 12);
json.copy(out, 20);
out.fill(32, 20 + json.length, 20 + length);
out.writeUInt32LE(size, 20 + length);
out.writeUInt32LE(0x004e4942, 24 + length);
chunks.forEach((chunk,i) => chunk.copy(out, 28 + length + file.bufferViews[i].byteOffset));
writeFileSync(new URL("../assets/models/cow-walk.glb",import.meta.url),out);
console.log(`vertices ${remap.length} -> ${byVertex.size}, bytes ${original.length} -> ${out.length}`);

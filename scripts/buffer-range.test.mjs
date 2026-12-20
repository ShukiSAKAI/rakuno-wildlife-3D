import { test } from "node:test";
import assert from "node:assert/strict";
import { queueRange } from "../src/world/buffer-range.js";

function buffer(itemSize) {
  return {
    itemSize, updateRanges: [], version: 0,
    set needsUpdate(v) { if (v) this.version++; },
    clearUpdateRanges() { this.updateRanges.length = 0; },
    addUpdateRange(start,count) { this.updateRanges.push({start,count}); },
  };
}

test("株の行列と色、地面の添字をそれぞれの幅で更新する", () => {
  for (const width of [16,3,1]) {
    const b = buffer(width);
    queueRange(b,12,16);
    assert.deepEqual(b.updateRanges,[{start:12*width,count:4*width}]);
    assert.equal(b.version,1);
    queueRange(b,4,4);
    assert.equal(b.version,1);
    assert.doesNotThrow(() => queueRange(null,0,8));
  }
});

test("画面外の間に増えた未反映の範囲も含めて送り、転送後は差分だけを送る", () => {
  const b = buffer(3);
  b.addUpdateRange(24,9);
  b.addUpdateRange(120,12);
  queueRange(b,25,34);
  assert.deepEqual(b.updateRanges,[{start:24,count:108}]);
  queueRange(b,5,14);
  queueRange(b,45,48);
  assert.deepEqual(b.updateRanges,[{start:15,count:129}]);
  b.clearUpdateRanges();
  queueRange(b,12,16);
  assert.deepEqual(b.updateRanges,[{start:36,count:12}]);
});

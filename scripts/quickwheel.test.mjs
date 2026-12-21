import {test} from "node:test";
import assert from "node:assert/strict";
import {wheelIndex} from "../src/ui/quickwheel.js";

test("上から時計回りに9枚の絵とマウスの向きがそろう", () => {
  for (let i = 0; i < 9; i++) {
    // 項目の中心と、左右の境界の少し手前をなぞる。
    for (const delta of [-19, 0, 19]) {
      const a = (i * 40 + delta) * Math.PI / 180;
      assert.equal(wheelIndex(130 * Math.sin(a), -130 * Math.cos(a), 9), i);
    }
  }
  assert.equal(wheelIndex(-95, -112, 9), 8);
  assert.equal(wheelIndex(-95, 0, 9), 7);
});

test("中心に戻したときと、長押し中に手が小さく動いただけのときは選ばない", () => {
  for (const [x,y] of [[0,0],[-18,18],[0,-27],[27,0]]) assert.equal(wheelIndex(x,y,9),-1);
  assert.equal(wheelIndex(0,-28,9),0);
  assert.equal(wheelIndex(0,140,0),-1);
});

import test from "node:test";
import assert from "node:assert/strict";
import { farmRoof, roofEntry, roofHeight } from "../src/world/farm-roof.js";
import { findHook, tappedHook } from "../src/games/tag/tag-motion.js";

const pts = [[-6,-10],[6,-10],[6,-38],[-6,-38],[-6,-10]];
const house = { pts, minX:-6, maxX:6, minZ:-38, maxZ:-10, top:4, gable:farmRoof(pts) };
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);

test("切妻は棟の両端で分かれ、軒は壁と同じ高さ。輪郭の向きと始点に依存しない", () => {
  for (const ring of [pts, pts.slice().reverse(), pts.slice(1)]) {
    const gable = farmRoof(ring);
    assert.equal(gable.edges.length,6);
    for (const z of [-10,-24,-38]) {
      near(roofHeight({top:4,gable},0,z),4+gable.rise);
      for (const x of [-6,6]) {
        near(roofHeight({top:4,gable},x,z),4);
        near(roofHeight({top:4,gable},x/2,z),4+gable.rise/2);
      }
    }
  }
  const rotated = pts.map(([x,z])=>[.8*x-.6*z+200,.6*x+.8*z-405]);
  near(roofHeight({top:4,gable:farmRoof(rotated)}, 14.4+200,-19.2-405),4+house.gable.rise);
});

test("張り出しのある校舎や小さな物置には傾斜を足さない", () => {
  assert.equal(farmRoof([[0,0],[10,0],[10,5],[5,5],[5,10],[0,10]]),undefined);
  assert.equal(farmRoof([[0,0],[4,0],[4,8],[0,8]]),undefined);
  assert.equal(roofHeight({top:8},3,1),8);
});

test("斜面を横からかすめる視線、真上からの視線、軒の上を通り抜ける視線", () => {
  const from={x:-10,y:4+house.gable.rise/2,z:-20};
  near(roofEntry(house,from,{x:1,y:0,z:0},4,16),7);
  near(roofEntry(house,{x:2,y:10,z:-20},{x:0,y:-1,z:0},0,20),10-roofHeight(house,2,-20));
  assert.equal(roofEntry(house,{...from,y:9},{x:1,y:0,z:0},4,16),Infinity);
  assert.equal(roofEntry(house,from,{x:1,y:0,z:0},4,5),Infinity);
});

test("手動と自動の糸は同じ妻壁の上端に掛かる。屋根の上の空には掛からない", () => {
  const player={x:0,y:1.6,z:0};
  const tap = angle => tappedHook({origin:player,direction:{x:0,y:Math.sin(angle),z:-Math.cos(angle)}},
    [house],null,()=>0,player,80,player,200);
  const auto = findHook([house],null,player,0,.2,80,player,200);
  const aim = tap(.3);
  assert.ok(aim && auto);
  near(aim.y,house.top+house.gable.rise);
  near(aim.z,-10);
  near(auto.y,aim.y);
  assert.equal(tap(.56),null);
});

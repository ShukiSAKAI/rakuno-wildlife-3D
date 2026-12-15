import test from "node:test";
import assert from "node:assert/strict";
import { poseStride, poseCycling } from "../src/characters/stride.js";

const rotation = () => ({ set(x) { this.x = x; } });
const legs = () => [0,1].map(() => ({rotation:rotation(), userData:{knee:{rotation:rotation()}}}));

test("自転車を一周分こぐ間、左右の靴底は水平で各ペダルの上にある", () => {
  const pair = legs();
  pair.forEach((leg, i) => {
    leg.position = { x: i ? .105 : -.105 };
    leg.userData.ankle = { rotation: rotation() };
  });
  for (let i = 0; i < 144; i++) {
    const angle = i * Math.PI / 72;
    poseCycling(pair, { seatZ: .22, y: .32, z: .05, radius: .16, angle });
    for (const leg of pair) {
      const hip = leg.rotation.x, shin = hip + leg.userData.knee.rotation.x;
      const side = Math.sign(leg.position.x);
      const soleY = .88 - .86 + .05 + .88 - .37*Math.cos(hip) - .39*Math.cos(shin) - .119;
      const soleZ = .22 - .37*Math.sin(hip) - .39*Math.sin(shin) - .047;
      assert.ok(Math.abs(shin + leg.userData.ankle.rotation.x) < 1e-8);
      assert.ok(Math.abs(soleY - (.33 + side*.16*Math.cos(angle))) < .002);
      assert.ok(Math.abs(soleZ - (.05 + side*.16*Math.sin(angle))) < .02);
    }
  }
});

// 長靴とスニーカーの外周断面を回転させ、左右の靴のいちばん低い点を調べる。
function floor(pair, y, boot) {
  const sole = boot ? [[.879,.14,.047],[.868,.153,.047],[.841,.153,.047]]
                    : [[.879,.14,.046],[.871,.152,.046],[.844,.153,.046]];
  let low = Infinity;
  for (const leg of pair) {
    const hip = leg.rotation.x, shin = hip+leg.userData.knee.rotation.x;
    const kneeY = y+.88-.37*Math.cos(hip);
    for (const [h,r,offset] of sole) for (const side of [-1,1])
      low = Math.min(low, kneeY-(h-.37)*Math.cos(shin) - (side*r-offset)*Math.sin(shin));
  }
  return low;
}

test("静止から通常の歩幅まで、どちらかの靴底が地面に着く", () => {
  const pair = legs();
  for (const amp of [0,.15,.26,.36,.45,.54]) {
    for (let i=0; i<144; i++) {
      const y = poseStride(pair, i*Math.PI/72, amp, 0, 0, 0, false);
      for (const boot of [true,false]) {
        const h = floor(pair,y,boot);
        assert.ok(h>=0 && h<.003, `${amp}, ${i}, ${h}`);
      }
    }
  }
});

test("走ると左右交互に接地し、空中ではキャラクターの高さを変えない", () => {
  const pair = legs();
  for (let i=0; i<144; i++) {
    const phase = i*Math.PI/72;
    const y = poseStride(pair,phase,.7,0,0,0,false);
    const h = floor(pair,y,true);
    assert.ok(h>=0 && h<.10);
    if (i%72===0) assert.ok(h<.003);
    if (i%72===36) assert.ok(h>.07);
    assert.equal(poseStride(pair,phase,0,1,-6,0,true),0);
  }
});

test("ジャンプから着地する途中も靴が地面に沈まない", () => {
  const pair = legs();
  for (const fps of [20,30,60,120]) {
    for (let i=0; i<fps; i++) {
      const t = i/fps, air = Math.exp(-14*t);
      const y = poseStride(pair,t*12,.54*(1-air),air,0,Math.exp(-11*t),false);
      assert.ok(floor(pair,y,true)>=0);
      assert.ok(floor(pair,y,false)>=0);
    }
  }
});

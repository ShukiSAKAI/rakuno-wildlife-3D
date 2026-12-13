import test from "node:test";
import assert from "node:assert/strict";
import { createStride, snowMask, trailOpacity } from "../src/world/snow-trail.js";

function footprints(frames, running = false) {
  const prints = [];
  const move = createStride((...p) => prints.push(p));
  for (let i=0; i<frames; i++) move(0,-10*i/frames,0,-10*(i+1)/frames,running,true);
  return prints;
}

test("同じ距離なら描画の速さにかかわらず同じ場所に左右の足跡を残す", () => {
  const a = footprints(20), b = footprints(240);
  assert.equal(a.length,15);
  assert.equal(a.length,b.length);
  for (let i=0; i<a.length; i++) {
    assert.ok(Math.abs(a[i][1]-b[i][1]) < 1e-6);
    assert.ok(Math.abs(a[i][1]+.66*(i+1)) < 1e-6);
    assert.equal(a[i][0], i%2 ? .097 : -.097);
  }
  assert.equal(footprints(40,true).length,9);
});

test("停止中と浮いている間は足跡を刻まず、曲がると進行方向につま先が向く", () => {
  const prints = [];
  const move = createStride((...p) => prints.push(p));
  move(0,0,0,0,false,true);
  move(0,0,0,-.7,false,true);
  move(0,-.7,.65,-.7,false,true);
  move(.65,-.7,1.65,-.7,false,false);
  move(1.65,-.7,10,11,false,true);
  assert.deepEqual(prints.map(p=>p.slice(2,4)),[[0,-1],[1,0]]);
  assert.ok(prints[1][3]===0 && prints[1][1]>-.7);
});

test("雪の歩道には足跡がつき、車道と除外区画にはつかない", () => {
  const allowed = snowMask({
    toXZ:(x,z)=>[x,z], widths:{service:4.5},
    roads:[{kind:"service",pts:[[0,0],[12,0]]},{kind:"footway",pts:[[0,4],[12,4]]}],
    excluded:[{pts:[[0,5],[12,5],[12,10],[0,10]]}], inside:()=>true,
  });
  assert.equal(allowed(6,0),false);
  assert.equal(allowed(6,2.3),false);
  assert.equal(allowed(6,4),true);
  assert.equal(allowed(6,7),false);
  assert.equal(allowed(6,12),true);
});

test("足跡は少し残り、時間や歩数に応じて薄れる", () => {
  assert.equal(trailOpacity(10,0),1);
  assert.ok(trailOpacity(25,0) > trailOpacity(40,0));
  assert.equal(trailOpacity(45,0),0);
  assert.equal(trailOpacity(10,176),.5);
  assert.equal(trailOpacity(10,192),0);
});

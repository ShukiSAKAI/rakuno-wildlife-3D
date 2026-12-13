import test from "node:test";
import assert from "node:assert/strict";
import { fieldFrame, spacing, visitPlot } from "../src/world/field-layout.js";

const frame = fieldFrame([[3,5],[33,45],[21,54],[-9,14]]);

test("斜めの区画でも、畝の向きと間隔が作物の列に一致する", () => {
  assert.ok(Math.abs(frame.cos-.6)<1e-8 && Math.abs(frame.sin-.8)<1e-8);
  for (const gap of [spacing.corn,spacing.field]) {
    let count = 0;
    visitPlot(frame,18,25,15,gap,.64,(x,z,row)=>{
      const across = (z-frame.z0)*frame.cos-(x-frame.x0)*frame.sin;
      assert.ok(Math.abs(across-row*gap)<1e-6);
      assert.ok(Math.hypot(x-18,z-25)<15.000001);
      count++;
    });
    assert.ok(count>600);
  }
});

test("カメラが移動しても近景の再描画で株がずれない", () => {
  const area = (x,z) => {
    const plants = new Map();
    visitPlot(frame,x,z,20,spacing.field,.64,(px,pz,r,i)=>plants.set(r+","+i,[px,pz]));
    return plants;
  };
  const first = area(-12,16), next = area(-7,20);
  let shared=0;
  for (const [key,p] of first) if (next.has(key)) {
    assert.deepEqual(p,next.get(key));
    shared++;
  }
  assert.ok(shared>800);
});

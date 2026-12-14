import test from "node:test";
import assert from "node:assert/strict";
import { disposeModel, sharedPart } from "../src/characters/model-resources.js";

const part = (map = null) => ({ map, count:0, dispose() { this.count++; } });
const root = (...nodes) => ({ traverse(visit) { nodes.forEach(visit); } });

test("衣替えでは服だけを一度片づけ、共用の顔と吹き出しの板を残す", () => {
  const face = sharedPart(part()), photo = part(), plate = part(), shirt = part();
  const cloth = part(), expression = part(face), label = part(photo);
  disposeModel(root({geometry:shirt, material:cloth}, {geometry:shirt, material:[cloth,expression]},
    {isSprite:true, geometry:plate, material:label}));
  assert.deepEqual([shirt,cloth,expression,label,photo].map(p => p.count), [1,1,1,1,1]);
  assert.deepEqual([face.count,plate.count], [0,0]);
});

test("乗り換えでは牛の動きのデータを片づけ、ほかの牛と共用の形と模様を残す", () => {
  const geometry = sharedPart(part()), coat = part(), material = sharedPart(part(coat));
  const skeleton = part(), cow = {geometry, material, skeleton};
  disposeModel(root(cow, {...cow}));
  assert.equal(skeleton.count, 1);
  assert.deepEqual([geometry.count,material.count,coat.count], [0,0,0]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { branchPairs, settleBird, betweenBranches } from "../src/observations/birch-perches.js";

const home = {x:0,z:0}, avenue = [0,1];
const row = [0,6,12,90,96,180,186,270,276].map(z => ({x:5,z,y:3}));

test("白樺並木では同じ側の隣の木を使い、三羽の枝を重ねない", () => {
  const pairs = branchPairs(row,home,avenue);
  assert.equal(pairs.length,3);
  const points = pairs.flat();
  assert.equal(new Set(points.map(p=>p.base)).size,6);
  for (const p of points) {
    assert.ok(row.includes(p.base));
    assert.ok(p.x < p.base.x && p.x > 3 && p.y > p.base.y);
  }
  assert.deepEqual(branchPairs([],home,avenue),[]);
  assert.deepEqual(branchPairs([{x:3,z:0,y:3},{x:-3,z:0,y:3}],home,avenue),[]);
  assert.deepEqual(branchPairs([row[0],{...row[1],y:10}],home,avenue),[]);
  const trunk = {x:3.6,z:3,y:10};
  assert.deepEqual(branchPairs([row[0],trunk,row[1]],home,avenue),[]);
});

test("離れているときと動きを減らすときは枝で待ち、飛び始めたら反対の枝まで渡る", () => {
  const [pair] = branchPairs(row,home,avenue);
  const c={ang:0,mesh:{position:{set(x,y,z){this.xyz=[x,y,z];}}}};
  settleBird(c,pair);
  const place = () => [c.x,c.cy,c.z];
  const seat = n => [pair[n].x,pair[n].y,pair[n].z];
  assert.deepEqual(c.mesh.position.xyz,seat(0));
  assert.equal(betweenBranches(c,10,50,false),false);
  assert.equal(betweenBranches(c,10,3,true),false);
  assert.deepEqual(place(),seat(0));
  for (const n of [1,0]) {
    if (n === 0) {
      c.wait = .35;
      const landing = c.yaw;
      assert.equal(betweenBranches(c,.04,2,false),false);
      assert.notEqual(c.yaw,landing);
      assert.deepEqual(place(),seat(1));
    }
    c.wait=.01;
    assert.equal(betweenBranches(c,.04,2,false),true);
    assert.ok(Number.isFinite(c.yaw));
    for(let i=0;i<40;i++) betweenBranches(c,.04,80,false);
    assert.equal(c.route.seconds,0);
    assert.deepEqual(place(),seat(n));
  }
});

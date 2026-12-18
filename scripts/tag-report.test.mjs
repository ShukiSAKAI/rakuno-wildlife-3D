import {test} from "node:test";
import assert from "node:assert/strict";
import {awards,reportFor} from "../src/games/tag/tag-report.js";

test("honors include all ties, omit empty categories and never change scores",()=>{
  const rows=[{name:"a",n:3,air:8,points:10},{name:"b",n:3,ms:4567,points:4}];
  const before=structuredClone(rows);
  const result=awards(rows);
  assert.deepEqual(result.map(a=>a.key),["n","ms","air"]);
  assert.deepEqual(result[0].names,["a","b"]);
  assert.equal(result[1].value,"4.6秒");
  assert.deepEqual(rows,before);
});

test("ground and airborne paths are separate, bounded, and end at official rank",()=>{
  const trace=reportFor([{id:"x",x:0,z:0},{id:"y",spawn:{x:1,z:0}}],300);
  const scores=[{id:"x",points:10,n:1},{id:"y",points:10,n:1}];
  trace.sample(0,scores);
  trace.move("x",{x:3,z:4},false);
  trace.move("x",{x:3,z:14},true);
  for(let ms=1;ms<300000;ms+=100)if(trace.due(ms))trace.sample(ms,scores);
  const [x]=trace.finish([{...scores[0],rank:2},{...scores[1],rank:1}]);
  assert.equal(x.ground,5);assert.equal(x.air,10);
  assert.ok(trace.route("x").length<=37);
  assert.deepEqual(trace.route("x").at(-1),[3,14,2]);
  assert.deepEqual(trace.route("y")[0],[1,0,1]);
});

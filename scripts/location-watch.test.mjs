import test from "node:test";
import assert from "node:assert/strict";
import { locationWatch } from "../src/map/location-watch.js";

test("停止した測位からの通知は、新しい測位の位置や有効状態を変えない",()=>{
  const watch=locationWatch(),calls=[],clear=[],positions=[],errors=[];
  const geo={watchPosition(ok,err){return calls.push({ok,err})-1},clearWatch(id){clear.push(id)}};
  const begin=()=>watch.start(geo,p=>positions.push(p),e=>errors.push(e));
  begin();
  calls[0].ok(1);
  watch.stop();
  begin();
  calls[0].ok(2);
  calls[0].err(3);
  calls[1].ok(4);
  assert.deepEqual(positions,[1,4]);
  assert.equal(watch.active,true);
  assert.deepEqual(clear,[0]);
  calls[1].err(5);
  calls[1].err(6);
  watch.stop();
  assert.deepEqual(errors,[5]);
  assert.deepEqual(clear,[0,1]);
  assert.equal(watch.active,false);
});

test("取得開始時に許可を拒まれても測位を続けない",()=>{
  const watch=locationWatch(),clear=[],errors=[];
  const geo={watchPosition(ok,err){err(1);return 4},clearWatch(id){clear.push(id)}};
  watch.start(geo,assert.fail,e=>errors.push(e));
  assert.equal(watch.active,false);
  assert.deepEqual(clear,[4]);
  watch.start({watchPosition(){throw 2}},assert.fail,e=>errors.push(e));
  assert.equal(watch.active,false);
  assert.deepEqual(errors,[1,2]);
});

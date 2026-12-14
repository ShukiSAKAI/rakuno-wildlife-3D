import test from "node:test";
import assert from "node:assert/strict";
import { encounters } from "../src/observations/encounters.js";

const a = {id:1, name:"シジュウカラ", photo:"a"};
const b = {...a, id:2, photo:"b"};
test("同じ種の別の写真を見ても最初の一枚と日付が残る", () => {
  const data = new Map();
  const store = {getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)};
  const log = encounters(store,[a,b]);
  assert.ok(log.remember(a));
  assert.equal(log.remember(b), false);
  assert.deepEqual([...data.keys()],["walkEncounters1"]);
  const restored = encounters(store,[a,b]);
  assert.deepEqual(restored.seen, log.seen);
  assert.equal(restored.seen.get(a.name).o.id,1);
  assert.equal(encounters(store,[b]).seen.size,0);
});
test("保存できないときも散歩中の初発見は一度だけ", () => {
  const log = encounters({getItem:()=>"{",setItem(){throw Error();}},[a]);
  assert.equal(log.remember({...a,photo:null}),false);
  assert.equal(log.remember(a),true);
  assert.equal(log.remember(a),false);
});

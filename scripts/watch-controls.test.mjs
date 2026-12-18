import test from "node:test";
import assert from "node:assert/strict";
import { watchControls } from "../src/community/watch-controls.js";

test("観戦から別の窓に切り替えたら押下を解除し、復帰のクリックでは選手を変えない", () => {
  const map = new EventTarget();
  const classes = new Set();
  map.classList = { contains: x => classes.has(x) };
  const root = {
    querySelector: () => map, addEventListener() {},
    classList: { ...map.classList, add: x => classes.add(x), remove: x => classes.delete(x) },
  };
  globalThis.document = new EventTarget();
  globalThis.addEventListener = map.addEventListener.bind(map);
  const fire = (type, props) => map.dispatchEvent(Object.assign(new Event(type), props));
  function lock(locked) {
    document.pointerLockElement = locked ? root : null;
    document.dispatchEvent(new Event("pointerlockchange"));
  }
  let restores = 0;
  const actions = [];
  const camera = watchControls(root, op => actions.push(op), () => restores++);
  lock(true);
  fire("keydown", { code:"KeyW" });
  fire("keydown", { key:"Control", ctrlKey:true });
  assert.ok(classes.has("cast-cursor") && camera.held.has("KeyW"));
  fire("blur");
  lock(false);
  assert.ok(!classes.has("cast-cursor") && !camera.held.size);
  fire("mousedown", { button:0, ctrlKey:true });
  assert.equal(restores, 0);
  fire("mousedown", { button:0 });
  assert.equal(restores, 1);
  assert.deepEqual(actions, []);
  lock(true);
  fire("mousedown", { button:0 });
  fire("mousedown", { button:2 });
  assert.deepEqual(actions, ["next", "prev"]);
  for (const mode of ["overhead", "show-table", "cast-cursor"]) {
    classes.add(mode);
    fire("mousedown", { button:0 });
    classes.delete(mode);
  }
  assert.equal(actions.length, 2);
  lock(false);
  // 固定を断られても、二度目からは通常の選手切り替えができる。
  fire("mousedown", { button:2 });
  fire("mousedown", { button:2 });
  assert.deepEqual(actions, ["next", "prev", "prev"]);
  assert.equal(restores, 2);
});

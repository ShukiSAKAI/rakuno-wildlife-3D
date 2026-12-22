import { test } from "node:test";
import assert from "node:assert/strict";
import { createTagInput } from "../src/games/tag/tag-input.js";

const canvas = {}, body = {}, ui = {};
function controls(touch = false) {
  const stick = { x: 0, y: 0 };
  const input = createTagInput(stick, touch);
  const down = (button, target = canvas, locked = null, extra = {}) =>
    input.mouse({ type: "mousedown", button, target, preventDefault() {}, ...extra }, canvas, locked);
  const up = button => input.mouse({ type: "mouseup", button, target: ui });
  const key = (code, held = true, repeat = false) =>
    input.moveKey({ type: held ? "keydown" : "keyup", code, repeat, preventDefault() {} });
  const read = (yaw = 0) => input.readInput(yaw, 0);
  const active = () => {
    const { web, boost } = read();
    return [web, boost];
  };
  return { ...input, stick, down, up, key, read, active };
}

test("ワシは長押し中に乗り降りを繰り返さず、短いタップでも一回だけ反応する", () => {
  const pc = controls(), phone = controls(true);
  pc.key("KeyE");
  assert.ok(pc.read().flightTap);
  pc.key("KeyE",true,true);
  assert.ok(!pc.read().flightTap);
  pc.key("KeyE",false);
  assert.ok(!pc.read().flightTap);
  phone.hold("flight",true);
  phone.hold("flight",false);
  assert.ok(phone.read().flightTap);
  assert.ok(!phone.read().flightTap);
  phone.hold("flight",true);
  phone.clear();
  assert.ok(!phone.read().flightTap);
});

test("最初の押下から糸・加速が使え、固定中も左右同時に押したり片方だけ離したりできる", () => {
  for (const first of [0, 2]) {
    const { down, up, active } = controls();
    assert.equal(down(first), true);
    assert.deepEqual(active(), [first === 0, first === 2]);
    assert.equal(down(2 - first, body, body), true);
    assert.deepEqual(active(), [true, true]);
    up(first);
    assert.deepEqual(active(), [first === 2, first === 0]);
    up(2 - first);
    assert.deepEqual(active(), [false, false]);
  }
});

test("未固定の画面外、操作ボタン、中ボタン、タッチ由来のクリックでは技を出さない", () => {
  const { down, mouse, active } = controls();
  assert.equal(down(0, body), false);
  assert.equal(down(2, ui, body), false);
  assert.equal(down(1), false);
  assert.equal(down(0, canvas, null, { defaultPrevented: true }), false);
  assert.equal(down(0, canvas, null, { sourceCapabilities: { firesTouchEvents: true } }), false);
  assert.equal(mouse({ type: "mousemove", buttons: 3 }), false);
  assert.deepEqual(active(), [false, false]);
  down(0);
  assert.deepEqual(active(), [true, false]);
  mouse({ type: "mouseup", button: 0, sourceCapabilities: { firesTouchEvents: true } });
  assert.deepEqual(active(), [true, false]);
});

test("固定できない対戦開始直後も景色の上だけマウスで曲がれる。技は出さない", () => {
  const {mouse,active}=controls();
  const move=(target,extra)=>mouse({type:"mousemove",target,buttons:0,...extra},canvas);
  assert.equal(move(canvas),true);
  assert.equal(move(ui),false);
  assert.equal(move(canvas,{sourceCapabilities:{firesTouchEvents:true}}),false);
  assert.deepEqual(active(),[false,false]);
});

test("マウス、左右のシフト、F、画面ボタンを別々に離せる", () => {
  const { down, up, key, hold, active } = controls();
  down(0); down(2); key("KeyF"); key("ShiftLeft"); key("ShiftRight");
  assert.deepEqual(active(), [true, true]);
  up(0); key("ShiftLeft", false); key("ShiftRight", false);
  assert.deepEqual(active(), [true, true]);
  hold("web", true); key("ShiftLeft"); key("ShiftRight"); up(2);
  key("KeyF", false); key("ShiftLeft", false);
  assert.deepEqual(active(), [true, true]);
  hold("web", false); key("ShiftRight", false);
  assert.deepEqual(active(), [false, false]);
});

test("短い押下は一度だけ反映し、画面外で離したボタンは再入場時に解除する", () => {
  const { down, up, mouse, active } = controls();
  down(0); up(0);
  assert.deepEqual(active(), [true, false]);
  assert.deepEqual(active(), [false, false]);
  down(0); down(2);
  assert.deepEqual(active(), [true, true]);
  assert.equal(mouse({ type: "mousemove", buttons: 2 }), true);
  assert.deepEqual(active(), [false, true]);
  assert.equal(mouse({ type: "mousemove", buttons: 0 }), false);
  assert.deepEqual(active(), [false, false]);
});

test("キャンセルはマウス分だけ、画面切り替えは全入力と未処理の押下を解除する", () => {
  const { down, key, hold, mouse, clear, active } = controls();
  down(0); down(2); key("KeyF");
  mouse({ type: "pointercancel", pointerType: "touch" });
  assert.deepEqual(active(), [true, true]);
  mouse({ type: "pointercancel", pointerType: "mouse" });
  assert.deepEqual(active(), [true, false]);
  down(2);
  mouse({ type: "pointercancel", pointerType: "mouse" });
  assert.deepEqual(active(), [true, false]);
  down(2); hold("web", true);
  clear();
  key("KeyF", true, true);
  assert.deepEqual(active(), [false, false]);
});

test("移動方向、短いジャンプ、長押し滑空、急降下、スティックの優先を維持する", () => {
  const { key, hold, stick, read } = controls();
  key("KeyW"); key("ArrowRight"); key("Space"); key("Space", false);
  const tap = read();
  assert.ok(Math.abs(tap.x - Math.SQRT1_2) < 1e-6 && tap.x === -tap.z);
  assert.ok(tap.jump && !tap.glide);
  key("Space"); key("KeyC");
  const held = read();
  assert.ok(held.jump && held.glide && held.dive);
  key("Space", false); hold("jump", true);
  stick.x = .5;
  const touch = read(Math.PI / 2);
  assert.ok(touch.glide && Math.abs(touch.x) < 1e-6 && touch.z === -.5);
});

test("スマホだけは常に視点の水平方向に走り、加速は押している間だけ", () => {
  const pc = controls().read();
  assert.equal(Math.hypot(pc.x, pc.z), 0);
  const { stick, hold, readInput, read } = controls(true);
  stick.y = 1;
  for (const yaw of [0, Math.PI / 2, -2.3]) {
    const { x, z } = readInput(yaw, 1.2);
    assert.ok(Math.abs(x + Math.sin(yaw)) < 1e-6 && Math.abs(z + Math.cos(yaw)) < 1e-6);
  }
  assert.equal(read().boost, false);
  hold("boost", true);
  assert.ok(read().boost && read().boost);
  hold("boost", false);
  assert.equal(read().boost, false);
  hold("boost", true); hold("boost", false);
  assert.equal(read().boost, false);
});

test("指ごとのキャンセルは別の技を止めず、画面を離れたら糸も未処理のタップも消す", () => {
  const { hold, active, read, clear } = controls(true);
  hold("boost", true); hold("web", true);
  assert.deepEqual(active(), [true, true]);
  hold("web", false, true);
  assert.deepEqual(active(), [false, true]);
  hold("web", true); hold("web", false); hold("boost", false, true);
  assert.deepEqual(active(), [true, false]);
  hold("jump", true);
  clear();
  const reset = read();
  assert.ok(!reset.web && !reset.webTap && !reset.jump && !reset.glide && !reset.boost);
});

test("準備中に押した糸は試合の開始時に勝手に出ない。PCでは離すまで糸を維持する", () => {
  const touch = controls(true);
  touch.hold("web", true);
  touch.read();
  touch.afterMotion({ hooked: false });
  assert.equal(touch.read().web, false);
  const pc = controls();
  pc.hold("web", true);
  pc.read();
  pc.afterMotion({ hooked: false });
  assert.equal(pc.read().web, true);
  pc.hold("web", false);
  assert.equal(pc.read().web, false);
});

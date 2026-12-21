import { test } from "node:test";
import assert from "node:assert/strict";
import { bindTagControls, guardTagResults } from "../src/games/tag/tag-controls.js";
import { createTagInput } from "../src/games/tag/tag-input.js";

function setup() {
  function surface(skill) {
    const el = new EventTarget(), classes = new Set(), pointers = new Set();
    el.dataset = { skill };
    el.classList = { contains: k => classes.has(k), add: k => classes.add(k), remove: k => classes.delete(k) };
    el.setPointerCapture = id => pointers.add(id);
    el.hasPointerCapture = id => pointers.has(id);
    el.releasePointerCapture = id => pointers.delete(id);
    el.send = (type, pointerId, clientX = 0, clientY = 0) => el.dispatchEvent(Object.assign(
      new Event(type, {cancelable:true}), {pointerId, clientX, clientY, button:0}));
    return el;
  }
  const canvas = surface(), boost = surface("boost"), web = surface("web"), turns = [];
  const doc = new EventTarget();
  doc.defaultView = new EventTarget();
  const hud = {ownerDocument:doc, hidden:false, querySelectorAll:()=>[boost,web]};
  const input = createTagInput({}, true);
  const clear = bindTagControls(hud, { touch:true, canvas, hold:input.hold, tapScene:(x,y)=>input.aimWeb({x,y}), turn:(x,y)=>turns.push([x,y]) });
  return {hud, doc, canvas, boost, web, turns, clear, read:()=>input.readInput(0,0)};
}

test("景色の短いタップだけで糸を掛け外しする。なぞる、取り消す、ダッシュ操作では掛けない",()=>{
  const {boost,canvas,read}=setup();
  boost.send("pointerdown",1);
  canvas.send("pointerdown",2,20,30);
  canvas.send("pointermove",2,45,50);
  canvas.send("pointerup",2,20,30);
  canvas.send("pointerdown",3,10,12);
  canvas.send("pointercancel",3,10,12);
  assert.equal(read().web,false);
  for (const on of [true,false]) {
    canvas.send("pointerdown",4,22,33);
    canvas.send("pointerup",4,24,33);
    const state=read();
    assert.ok(state.boost);
    assert.equal(state.web,on);
    if (on) assert.deepEqual(state.webRay,{x:24,y:33});
    assert.equal(read().webRay,undefined);
  }
});

test("直接狙った糸はボタンで外せる。正面へ掛け直すときは以前のタップ位置を使わない", () => {
  const {canvas, web, read}=setup();
  function tap(el) {
    el.send("pointerdown",1,22,33);
    el.send("pointerup",1,22,33);
  }
  tap(canvas);
  assert.deepEqual(read().webRay,{x:22,y:33});
  tap(web);
  assert.equal(read().web,false);
  // 同じ描画の間に掛け外しした場合にも座標を残さない。
  tap(canvas);
  tap(web);
  tap(web);
  const state=read();
  assert.ok(state.web && state.webTap);
  assert.equal(state.webRay,undefined);
  tap(canvas);
  assert.equal(read().web,false);
});

test("押したまま方向転換し、もう一方の指で糸を掛け外しできる", () => {
  const { boost, web, turns, read } = setup();
  boost.send("pointerdown", 1, 10, 3);
  boost.send("pointermove", 1, 12, 3);
  boost.send("pointermove", 1, 32, 8);
  for (const hooked of [true,false]) {
    web.onclick({ isTrusted:false, detail:0 });
    web.send("pointerdown", 2);
    web.send("pointerup", 2);
    web.send("lostpointercapture", 2);
    const s = read();
    assert.equal(s.web, hooked);
    assert.equal(s.boost, true);
  }
  assert.deepEqual(turns, [[22,5]]);
  boost.send("pointerup", 1);
  assert.equal(read().boost, false);
});

test("景色をなぞる指が優先され、離したときにダッシュ側の移動量が飛ばない", () => {
  const { canvas, boost, turns, read } = setup();
  boost.send("pointerdown", 1);
  canvas.send("pointerdown", 2, 100, 10);
  canvas.send("pointerdown", 3);
  boost.send("pointermove", 1, 48, 21);
  canvas.send("pointermove", 3, 200, 0);
  canvas.send("pointermove", 2, 125, 3);
  canvas.send("pointercancel", 2);
  boost.send("pointermove", 1, 56, 20);
  assert.deepEqual(turns, [[25,-7],[8,-1]]);
  assert.ok(read().boost);
  boost.send("lostpointercapture", 1);
  assert.ok(!read().boost);
});

test("画面切り替えとフォーカス喪失で押下と指の追跡を両方解除する", () => {
  const { hud, doc, canvas, boost, web, turns, clear, read } = setup();
  for (const stop of [clear, () => doc.defaultView.dispatchEvent(new Event("blur")), () => {
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
  }]) {
    boost.send("pointerdown", 1);
    web.send("pointerdown", 2);
    canvas.send("pointerdown", 3);
    stop();
    assert.ok(!read().boost && !read().web);
    assert.ok(!canvas.hasPointerCapture(3));
    canvas.send("pointermove", 3, 50, 0);
  }
  hud.hidden = true;
  canvas.send("pointerdown", 1);
  canvas.send("pointermove", 1, 120, 0);
  assert.deepEqual(turns, []);
});

function resultInputSetup() {
  const panel=new EventTarget(),hud=new EventTarget();
  let time=0;
  panel.closest=()=>panel;
  const open=guardTagResults(panel,hud,()=>time);
  const send=(el,type,at,x=33,detail=1,pointerType="touch")=>{
    time=at;
    return el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
      {detail,pointerType,clientX:x,clientY:720}));
  };
  send(hud,"pointerdown",0);
  time=50;open(true);
  return {open,release:(...a)=>send(panel,"pointerup",...a),click:(...a)=>send(panel,"click",...a),press:(...a)=>send(panel,"pointerdown",...a)};
}

test("ダッシュの長押しを完走後に離しても、結果から勝手に再出発しない",()=>{
  const {press,click}=resultInputSetup();
  assert.equal(click(1052),false);
  press(1150);
  assert.equal(click(1219),true);
});

test("結果の直前と同じ場所の連打だけを除き、別の操作とキーボードを妨げない",()=>{
  const {press,click,open}=resultInputSetup();
  press(180);
  assert.equal(click(275),false);
  press(290,218);
  assert.equal(click(361,218),true);
  assert.equal(click(369,33,0,""),true);
  assert.equal(click(408,33,1,"mouse"),true);
  press(470);
  assert.equal(click(503),true);
  open(false);
  assert.equal(click(519),true);
});

test("連続ジャンプの最後の指が結果表示のあとに離れれば、そこから同じ場所の連打を除く",()=>{
  const {press,release,click}=resultInputSetup();
  release(214);
  assert.equal(click(221),false);
  press(517);
  assert.equal(click(619),false);
  press(638);
  assert.equal(click(720),true);
});

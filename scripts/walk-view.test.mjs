import test from "node:test";
import assert from "node:assert/strict";
import { movementGuide } from "../src/ui/trail-guide.js";
import { illustratedSteps } from "../src/ui/walk-manual.js";
import { readPreferences } from "../src/ui/reading-settings.js";
import { createWalkView, walkPoint, drawTakeoff } from "../src/walk/steady-view.js";
import { createPassageCamera } from "../src/walk/passage-camera.js";
import { createLookDrag } from "../src/walk/look-drag.js";
import { bindMiniMapPress } from "../src/map/mini-press.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " ≠ " + b);
function view(style="steady", touch=false) {
  return createWalkView({cameraStyle:style, lookSpeedX:100, lookSpeedY:100}, touch, () => false);
}

test("PCはマウス固定で始め、保存済みの見回し方とタッチ用の初期値を保つ", () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let saved;
  Object.defineProperty(globalThis, "localStorage", {configurable:true, value:{
    getItem: key => key === "uiPrefs" ? JSON.stringify(saved) : null,
  }});
  try {
    assert.equal(readPreferences().cameraInput, "lock");
    assert.equal(readPreferences().cameraStyle, "steady");
    assert.equal(readPreferences(true).cameraInput, "drag");
    saved = { bgm:35 };
    assert.equal(readPreferences().cameraInput, "lock");
    for (const cameraInput of ["drag", "move", "lock"]) {
      saved = { cameraInput };
      assert.equal(readPreferences().cameraInput, cameraInput);
    }
    saved = { bgm:35, text:1.2, miniSize:"small", cameraInput:["lock"], cameraStyle:"bad",
      lookSpeedX:182, lookSpeedY:16, reverseLook:"false" };
    assert.equal(readPreferences().cameraInput, "lock");
    const p = readPreferences(true);
    assert.deepEqual([p.bgm, p.text, p.miniSize], [35, 1.2, "small"]);
    assert.deepEqual([p.cameraInput, p.cameraStyle, p.lookSpeedX, p.lookSpeedY, p.reverseLook],
      ["drag","steady",100,100,false]);
    saved = {cameraInput:"lock", cameraStyle:"overhead", lookSpeedX:180, lookSpeedY:15, reverseLook:true};
    const q = readPreferences();
    for (const k of Object.keys(saved)) assert.equal(q[k], saved[k]);
  } finally {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  }
});

test("指の小さな動きでは止まり、端にとどまるか端まで倒すと走る", () => {
  const v = view("steady", true);
  assert.equal(v.stickInput(.15), 0);
  assert.ok(v.stickInput(.25) > 0 && v.stickInput(.25) < .25);
  for (let i=0; i<3; i++) assert.equal(v.runEdge(.96,.05,true),false);
  assert.equal(v.runEdge(.96,.05,true),true);
  assert.equal(v.runEdge(.94,.05,true),false);
  assert.equal(v.runEdge(.96,.05,true),false);
  assert.equal(v.runEdge(.98,.01,true),true);
  v.stop();
  assert.equal(v.runEdge(.96,.05,true),false);
});

test("歩き始めの距離は更新頻度によらず、反転と停止はすぐ効く", () => {
  for (const profile of ["steady","standard","quick","slow","overhead"]) {
    const distance = rate => {
      const v = view(profile);
      let d=0;
      for (let i=0; i<rate; i++) d+=v.stepSpeed(5,0,1,1/rate)/rate;
      return d;
    };
    close(distance(30), distance(120));
    const v = view(profile);
    const first = v.stepSpeed(5,0,1,1/60);
    assert.ok(v.stepSpeed(5,0,1,1/60)>first);
    close(v.stepSpeed(5,0,-1,1/60),first);
    assert.equal(v.stepSpeed(5,0,0,1/60),0);
    close(v.stepSpeed(5,0,-1,1/60),first);
  }
});

test("上下反転と左右速度を独立に反映し、大きな入力を次の操作に持ち越さない", () => {
  const prefs={cameraStyle:"standard",lookSpeedX:150,lookSpeedY:50,reverseLook:true};
  const v=createWalkView(prefs,false,()=>false), out={};
  v.look(10,10,.004,0,out,false);
  close(out.x,.060); close(out.y,-.0152);
  v.look(10000,10000,.004,10,out,false);
  assert.ok(Math.hypot(out.x,out.y) <= .36);
  v.look(0,0,.004,20,out,false);
  assert.deepEqual(out,{x:0,y:0});
  v.resetLook();
  prefs.cameraStyle="overhead";
  v.look(10,10,.004,20,out,v.fixed);
  assert.ok(out.x>0);
  assert.equal(out.y,0);
});

test("小さな段差で揺れず、壁から離れるとゆっくり引き、瞬間移動は引きずらない", () => {
  const v=view(), dt=1/60;
  assert.equal(v.eye(null,2,dt,false,false),2);
  assert.equal(v.eye(2,2.01,dt,false,false),2);
  assert.ok(v.eye(2,3,dt,false,false) < 2.08);
  assert.equal(v.eye(2,20,dt,false,false),20);
  assert.equal(v.distance(5,3,5,dt),3);
  assert.ok(v.distance(3,5,5,dt) < 3.11);
  assert.equal(v.courseTurn(1,dt,true),0);
  assert.equal(v.newPlace(0,0),false);
  v.focus(0,0,null,dt,false);
  assert.ok(v.focus(2,0,"horse",dt,false).x < 1);
  v.view(5,1,dt,true);
  assert.equal(v.newPlace(30,5),true);
  assert.deepEqual(v.focus(30,5,null,dt,false),{x:30,z:5});
  assert.deepEqual(v.view(8,2,dt,true),{full:8,lift:2});
});

test("速く移動しても途中の壁を抜けず、手動では壁に沿い、ジャンプ中は地面を追わない", () => {
  const start={x:0,z:0}, blocked=x=> x>.45 && x<.63, hill=x=>x*.5;
  assert.equal(walkPoint(start,1,0,0,blocked,hill),null);
  const side=walkPoint(start,1,1,0,blocked,hill,true);
  assert.ok(side.x <= .45 && side.feet > 0);
  close(side.z,1);
  const air=walkPoint(start,1,1,2,()=>false,hill,true,false);
  assert.equal(air.feet,2);
  assert.deepEqual(start,{x:0,z:0});
  const up=walkPoint(start,1,0,0,(x,z,h)=>hill(x)-h>.1,hill);
  assert.ok(up.feet>.4);
});

function passage(opts={}) {
  return createPassageCamera({
    bridge:{pts:[[-4,-2],[4,-2],[4,2],[-4,2]],base:0,minH:4,
      fp:{minX:-4,maxX:4,minZ:-2,maxZ:2,top:8}},
    obstacles:[],walls:[],camera:{aspect:1.6},cellAt:()=>[],heightAt:()=>0,
    insideBuilding3D:()=>false,roofScreens:new Map(), ...opts,
  });
}
const forward=()=>({ x:0, y:0, z:1, set(x,y,z){Object.assign(this,{x,y,z});} });

test("渡り廊下の下で距離を保ちながら床を避け、細い支柱の手前で止まる", () => {
  assert.equal(passage({bridge:null}),null);
  const dir=forward(), t={x:0,y:1.6,z:0}, near=passage();
  const reach=near.reach(t,dir,5,5,1/60,5,false);
  close(reach,5);
  assert.ok(t.y+5-5*dir.y < 4);
  close(Math.hypot(reach*dir.z,5-reach*dir.y),Math.hypot(5,5));
  const pillar={name:"渡り廊下",x:0,z:-1.2,hx:.1,hz:.05,c:1,s:0,low:0,high:4};
  const blocked=passage({obstacles:[pillar]});
  assert.ok(blocked.reach(t,forward(),5,0,1/60,5,false)<1.15);
  assert.equal(blocked.throughRoof,false);
});

test("透過できる屋根を上から見るときだけ通し、別の視点で元に戻す", () => {
  const t={x:100,y:1.6,z:0};
  const wall={pts:[[99,-3],[101,-3],[101,-1],[99,-1]],minX:99,maxX:101,minZ:-3,maxZ:-1,top:6};
  const screens=new Map();
  const near=passage({cellAt:()=>[wall],insideBuilding3D:(x,y,z)=>z< -1 && z> -3 && y<6,roofScreens:screens});
  const ray=allowed=>near.reach({...t},forward(),12,8,1/60,12,allowed);
  assert.ok(ray(true)<1);
  screens.set(wall,true);
  assert.equal(ray(true),12);
  assert.equal(near.throughRoof,true);
  const tall=passage({cellAt:()=>[wall],insideBuilding3D:(x,y,z)=>z< -1 && z> -3 && y<14,
    roofScreens:screens,roofHeight:()=>14});
  assert.ok(tall.reach({...t},forward(),12,8,1/60,12,true)<1);
  assert.equal(tall.throughRoof,false);
  assert.ok(ray(false)<1);
  assert.equal(near.throughRoof,false);
});

class Clock extends EventTarget {
  jobs=new Set();
  setTimeout(fn, ms) { const job={fn,ms}; this.jobs.add(job); return job; }
  clearTimeout(job) { this.jobs.delete(job); }
  wait(ms) {
    for (const job of this.jobs) {
      job.ms -= ms;
      if (job.ms<=0) { this.clearTimeout(job); job.fn(); }
    }
  }
}
function send(el, type, props={}) {
  const e=new Event(type);
  Object.assign(e,{pointerType:"touch",pointerId:2,button:0,clientX:30,clientY:30,isPrimary:false,detail:1},props);
  el.dispatchEvent(e);
}

test("右ドラッグで歩かず、静止した長押しとボタンを放したことを区別する", () => {
  const win=new Clock();
  let sneak=false, enabled=true;
  const drag=createLookDrag({win,setSneak:s=>sneak=s,canSneak:()=>enabled});
  const at={buttons:2,clientX:8,clientY:4};
  assert.equal(drag.move(at),false);
  drag.begin(at,true);
  assert.equal(drag.move({...at,clientX:20}),true);
  win.wait(800);
  assert.equal(sneak,false);
  drag.begin(at,true);
  win.wait(625);
  assert.equal(sneak,false);
  win.wait(10);
  assert.equal(sneak,true);
  assert.equal(drag.move({...at,buttons:0}),false);
  assert.equal(sneak,false);
  drag.begin(at,true);
  send(win,"mouseout",{relatedTarget:null});
  win.wait(800);
  assert.equal(sneak,false);
  drag.begin(at,true);
  enabled=false;
  win.wait(800);
  assert.equal(sneak,false);
});

function touchMap() {
  const el=new EventTarget(), win=new Clock(), doc=new EventTarget(), events=[];
  let valid=true;
  bindMiniMapPress(el,{win,doc,touch:true,withStick:()=>valid,
    open:()=>events.push("open"),change:()=>events.push("change")});
  return {el,win,doc,events,send:(type, props)=>send(el,type,props),disable:()=>valid=false};
}
test("スティックを倒したまま地図を押しても学内地図を一度だけ開く", () => {
  const m=touchMap();
  m.send("pointerdown");
  m.send("pointermove",{pointerId:1,clientX:110});
  m.send("pointerup");
  assert.deepEqual(m.events,["open"]);
  m.send("click");
  assert.deepEqual(m.events,["open"]);
  m.send("pointerdown",{isPrimary:true});
  m.send("pointerup",{isPrimary:true});
  m.send("click",{isPrimary:true});
  assert.deepEqual(m.events,["open","open"]);
});

test("地図の長押しは表示の切り替えだけ、指を滑らせたときや中断したときはどちらもしない", () => {
  const m=touchMap();
  m.send("pointerdown");
  m.win.wait(530);
  m.send("pointerup");
  m.send("click");
  assert.deepEqual(m.events,["change"]);
  for (const event of ["pointermove","pointerleave","pointercancel","lostpointercapture","blur","visibilitychange"]) {
    m.send("pointerdown");
    if(event==="blur") send(m.win,event);
    else if(event==="visibilitychange") send(m.doc,event);
    else m.send(event,{clientY:42});
    m.win.wait(550);
    m.send("pointerup");
    m.send("click");
  }
  m.disable();
  m.send("pointerdown");
  m.send("pointerup");
  m.send("click");
  assert.deepEqual(m.events,["change"]);
  m.send("click",{pointerType:"",detail:0});
  assert.deepEqual(m.events,["change","open"]);
});

test("練習用の挿絵は選んだマウス操作を示し、タッチでは景色をなぞる案内を保つ", () => {
  const old=Object.getOwnPropertyDescriptor(globalThis,"document");
  const dataset={};
  Object.defineProperty(globalThis,"document",{configurable:true,value:{documentElement:{dataset}}});
  try {
    for (const [mode,expected] of [["drag","右ドラッグ"],["move","マウス移動"],["lock","マウスを動かす"],["","右ドラッグ"]]) {
      dataset.cameraInput=mode;
      assert.ok(movementGuide(false).includes(expected));
      assert.ok(illustratedSteps("walk",false).includes(expected));
      assert.ok(movementGuide(true).includes("景色をなぞる"));
      assert.ok(illustratedSteps("walk",true).includes("景色をなぞる"));
    }
  } finally {
    if (old) Object.defineProperty(globalThis,"document",old);
    else delete globalThis.document;
  }
});

test("離陸時の相棒と乗り手は同じ高さだけ補正し、描画を中断しても座標を戻す", () => {
  const model=y=>({position:{y},updates:0,updateMatrixWorld(){this.updates++;}});
  const mount=model(10), rider=model(11.4);
  for (const [age,expected] of [[0,2.2],[.12,.55],[.24,0]]) {
    drawTakeoff(mount,rider,age,()=>{
      close(mount.position.y,10-expected);
      close(rider.position.y,11.4-expected);
    });
    assert.deepEqual([mount.position.y,rider.position.y],[10,11.4]);
  }
  assert.throws(()=>drawTakeoff(mount,rider,.05,()=>{throw Error("中断");}),/中断/);
  assert.deepEqual([mount.position.y,rider.position.y],[10,11.4]);
  assert.equal(mount.updates,3);
  assert.equal(rider.updates,3);
});

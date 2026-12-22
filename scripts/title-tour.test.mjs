import test from "node:test";
import assert from "node:assert/strict";
import { createTitleTour } from "../src/ui/title-tour.js";
import { reduceGameMotion } from "../src/ui/motion.js";

function title(t) {
  let now = 100, frames = 0;
  const noop = () => {};
  const page = Object.assign(new EventTarget(), {
    hidden:false, createElement:()=>({getContext:()=>null, remove:noop}),
  });
  const env = {window:new EventTarget(),document:page,innerWidth:1366,innerHeight:768};
  Object.assign(globalThis,env);
  t.mock.method(performance,"now",()=>now);
  const canvas = new EventTarget(), button = {setAttribute:noop};
  const tour = createTitleTour({
    camera:{clone:()=>({}),position:{set:noop,copy:noop},quaternion:{copy:noop},lookAt:noop,
      setViewOffset:noop,clearViewOffset:noop,updateProjectionMatrix:noop},
    scene:{fog:{near:0,far:0}},renderer:{domElement:canvas,render:()=>frames++},
    env:{update:noop},lamps:{update:noop},followSun:noop,heightAt:()=>0,toXZ:()=>[0,0],
    updateLook:noop,hideLabels:()=>noop,button,icon:k=>k,t:s=>s,
  });
  t.after(()=>{
    tour.stop();
    reduceGameMotion(false);
    for (const k in env) delete globalThis[k];
  });
  function step(ms,ready=true){now+=ms;tour.render(.016,ready);return frames;}
  return {step,button,canvas,page};
}

test("タイトルの準備中や一時的な遅れでは止めず、遅れが続いたときだけ一時停止する", t=>{
  const {step,button,canvas}=title(t);
  for(let i=0;i<5;i++)step(650,false);
  for(const gap of [16,510,510,16,300,16,520,531])step(gap);
  assert.equal(button.title,"動きを止める");
  step(522);
  assert.equal(button.title,"動きを再開");
  const stopped=step(16);
  assert.equal(step(16),stopped);
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  assert.equal(step(16),stopped+1);
  assert.equal(step(16),stopped+1);
  button.onclick();
  const resumed=step(500);
  for(let i=0;i<6;i++)step(500);
  assert.equal(step(500),resumed+7);
  assert.equal(button.title,"動きを止める");
});

test("別のタブでは表紙の描画を休み、戻ったときに一度だけの遅れを数えない", t=>{
  const {step,button,page}=title(t);
  const shown=step(16);
  page.hidden=true;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(step(900),shown);
  page.hidden=false;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(step(4500),shown+1);
  step(510);step(510);step(16);
  assert.equal(button.title,"動きを止める");
  reduceGameMotion(true);
  const paused=step(16);
  assert.equal(step(16),paused);
  assert.equal(button.title,"動きを再開");
});

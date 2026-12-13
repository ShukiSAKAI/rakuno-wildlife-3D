import { test } from "node:test";
import assert from "node:assert/strict";
import { createTagMotion, createTreeHooks } from "../src/games/tag/tag-motion.js";
import { createTagInput } from "../src/games/tag/tag-input.js";

const ahead = { x: 0, y: 10, z: -35 };
function building(distance, top, width=9) {
  const a=-distance, b=a-10;
  return {solid:true, top, minX:-width, maxX:width, minZ:b, maxZ:a,
    pts:[[-width,a],[width,a],[width,b],[-width,b]]};
}
function arena(hooks, roofs=[], radius=200, start=0) {
  const eye=1.6;
  const player={x:0,y:start+eye,z:0};
  const inside=(x,z,b)=>x>b.minX && x<b.maxX && z>b.minZ && z<b.maxZ;
  const motion=createTagMotion({
    player, eye, center:{x:0,z:0}, radius, buildingFootprints:roofs,
    treeHooks:createTreeHooks(null,{hooks}),
    blockedAt:(x,z,y)=>roofs.some(b=>inside(x,z,b) && b.top>y+.6),
    groundAt:(x,z,y)=>Math.max(0,...roofs.map(b=>inside(x,z,b) && b.top<=y+.6 ? b.top : 0)),
  });
  function frame(input={web:true},stats={}) {
    return motion.step(1/60,input,stats);
  }
  function pull(input={web:true}) {
    let result=frame(input);
    assert.ok(result.hooked);
    for (let i=0;i<200 && result.hooked;i++) result=frame(input);
    assert.ok(!result.hooked);
    return result;
  }
  return {player,frame,pull};
}

test("並木と森の糸の候補を合わせ、近くの木の区画だけ調べる",()=>{
  const near=createTreeHooks({hooks:[ahead]}, {hooks:[{x:-45,y:14,z:18}]}, {hooks:[{x:600,y:7,z:-700}]});
  const hits=[];
  near(0,0,78,p=>hits.push(p));
  assert.equal(hits.length,2);
  assert.ok(hits.includes(ahead));
});

test("正面の枝にタップで糸を掛け、もう一度タップで外す。空中で次の木も狙える",()=>{
  const a=arena([ahead,{x:0,y:13,z:-85}]);
  const input=createTagInput({x:0,z:0},true);
  function run() {
    const s=a.frame(input.readInput(0,0));
    input.afterMotion(s);
    return s;
  }
  function tap() { input.hold("web",true); input.hold("web",false); }
  assert.ok(run().canHook);
  tap();
  for(let i=0;i<35;i++) assert.ok(run().hooked);
  tap();
  const released=run();
  assert.ok(!released.hooked && released.speed>18 && released.vy>0);
  for(let i=0;i<46;i++) assert.ok(!run().hooked);
  assert.ok(a.player.z<ahead.z);
  tap();
  assert.ok(run().hooked);
});

test("木に引き寄せられた後も勢いを保ち、木の上に留まらない",()=>{
  const a=arena([ahead]);
  const released=a.pull({web:true,autoRun:true,z:-1});
  assert.ok(released.speed>18 && !released.grounded && a.player.y>ahead.y);
  for(let i=0;i<160;i++) a.frame({});
  assert.ok(a.player.z<ahead.z-10 && a.frame({}).grounded);
});

test("真後ろ、足元、会場外、射程外の木は選ばず、糸の力で射程が伸びる",()=>{
  for(const a of [arena([{...ahead,z:22}]),arena([{...ahead,z:-1}]),arena([ahead],[],25),arena([{...ahead,z:-90}])]) {
    const s=a.frame();
    assert.ok(!s.canHook && !s.hooked && s.energy===s.maxEnergy);
  }
  assert.ok(arena([{...ahead,z:-90}]).frame({web:true},{web:1.8}).hooked);
});

test("壁に隠れた木には届かない。飛び越せる低い屋上の向こうは狙える",()=>{
  assert.ok(!arena([ahead],[building(12,100)]).frame().hooked);
  const over=arena([ahead],[building(23,2)]);
  over.pull({web:true,pitch:.26});
  assert.ok(over.player.z<-32 && over.player.y>ahead.y);
  // 自分が屋上にいるときは、縁より下へ壁を通り抜けて撃てない。
  assert.ok(!arena([ahead],[building(-2,19)],200,19).frame().hooked);
});

test("屋上を狙ったときは横の木が邪魔をしない。木を向けばその木を使う",()=>{
  const roof=building(35,12);
  const tree={x:7,y:10,z:-19};
  const forward=arena([tree],[roof]);
  const right=arena([tree],[roof]);
  forward.pull({web:true,pitch:.27});
  assert.ok(Math.abs(forward.player.x)<.1 && forward.player.z<-32);
  right.pull({web:true,yaw:-.35,pitch:.40});
  assert.ok(right.player.x>5 && right.player.z>-22);
});

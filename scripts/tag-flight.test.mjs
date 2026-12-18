import { test } from "node:test";
import assert from "node:assert/strict";
import { createTagMotion } from "../src/games/tag/tag-motion.js";
import { FLIGHT_SPEED, FLIGHT_SECONDS, FLIGHT_WAIT } from "../src/games/tag/tag-flight.js";

function flight({id="campus", radius=1500, roof, fps=60}={}) {
  const eye=1.6, player={x:0,y:eye,z:0};
  const inside = z => roof && z<=-roof.from && z>=-roof.to;
  const blockedAt=(x,z,y)=>inside(z) && y+.6<roof.top;
  const model=createTagMotion({player,eye,center:{x:0,z:0,id},radius,buildingFootprints:[],
    groundAt:(x,z,y=-Infinity)=>inside(z) && y+.6>=roof.top ? roof.top : 0,
    blockedAt,treeHooks:(x,z,d,visit)=>visit({x:0,z:-20,y:9})});
  let now=100;
  function fly(frames,input={}) {
    let state;
    for (let i=0;i<frames;i++) {
      // 通常の歩行にはゲーム側で最大0.05秒に抑えた時間が渡る。
      state=model.step(Math.min(.05,1/fps),{...input,flightTap:!!input.flightTap && !i,now}, {});
      now+=1/fps;
      assert.ok(!blockedAt(player.x,player.z,player.y-eye));
      assert.ok(Math.hypot(player.x,player.z)<=radius+.001);
      assert.ok(Math.hypot(state.speed,state.vy)<=58.001);
    }
    return state;
  }
  return {fly,player,feet:()=>player.y-eye,skip:seconds=>{now+=seconds;}};
}

test("中央館ではワシを呼べず、広い会場では向いた方に糸より速く進む",()=>{
  assert.equal(flight({id:"central"}).fly(1,{flightTap:true}).flying,false);
  for (const id of ["southwest","north","campus"]) {
    const {fly,player}=flight({id});
    const go=fly(30,{flightTap:true,boost:true,yaw:-Math.PI/2});
    assert.ok(go.flying && !go.boosting && !go.grounded);
    assert.ok(go.flightLeft>7 && go.flightLeft<8 && player.x>15);
    const turn=fly(60);
    assert.ok(turn.speed>FLIGHT_SPEED-1 && player.z<-40);
  }
});

test("飛行は8秒で400m以上。次に呼べるのは降りてから30秒後",()=>{
  for (const fps of [10,20,60,120]) {
    const {fly,player}=flight({fps});
    fly(FLIGHT_SECONDS*fps,{flightTap:true});
    const down=fly(2);
    assert.ok(!down.flying && down.flightLeft===0 && down.flightCooldown>29.8);
    assert.ok(player.z<-400);
    assert.ok(fly((FLIGHT_WAIT-1)*fps,{flightTap:true}).grounded);
    assert.equal(fly(1,{flightTap:true}).flying,false);
    fly(fps);
    assert.ok(fly(1,{flightTap:true}).flying);
  }
});

test("糸を外して飛び、再度のタップか急降下で降りられる。屋根と外周を越えない",()=>{
  for (const input of [{flightTap:true},{dive:true}]) {
    const {fly,feet,player}=flight({radius:115,roof:{from:30,to:150,top:28}});
    assert.ok(fly(6,{web:true}).hooked);
    const high=fly(192,{flightTap:true,web:true,glide:true});
    assert.ok(high.flying && !high.hooked && !high.canHook && !high.gliding && feet()>28);
    assert.ok(player.z<-114);
    assert.equal(fly(1,input).flying,false);
    assert.ok(fly(120).grounded);
    assert.equal(feet(),28);
  }
});

test("画面を離れている間も飛行時間が進み、復帰でワシが残らない",()=>{
  const {fly,skip}=flight();
  fly(1,{flightTap:true});
  skip(10);
  const state=fly(1);
  assert.ok(!state.flying && state.flightCooldown>27 && state.flightCooldown<29);
});

test("第11版の通常鬼だけは、前の役割の待ちも連続飛行の制限もない",async()=>{
  const {freeFlight}=await import("../src/games/tag/tag-flight.js");
  for(const [v,rule,it,expected] of [[11,"normal",true,true],[10,"normal",true,false],[11,"grow",true,false],[11,"normal",false,false],[11,"hunt",true,false]])
    assert.equal(freeFlight(v,rule,it),expected);
  const {fly}=flight();
  fly(3,{flightTap:true});
  assert.ok(Math.abs(fly(1,{flightTap:true}).flightCooldown-30)<1e-6);
  const oni={flightTap:true,freeFlight:true};
  assert.ok(fly(600,oni).flying);
  assert.equal(fly(1,oni).flightCooldown,0);
  assert.ok(fly(1,oni).flying);
  assert.ok(Math.abs(fly(1).flightLeft-8)<1e-6);
  assert.ok(fly(470).flying);
  assert.ok(!fly(12).flying);
  assert.ok(fly(1).flightCooldown>29);
});

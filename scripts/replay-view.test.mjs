import test from "node:test";
import assert from "node:assert/strict";
import {recordRound,recordView,sampleView} from "../src/community/replay.js";
import {poseAt,timeline} from "../src/community/broadcast.js";

function session(){
  const me={id:"me",x:0,y:1,z:0,yaw:0,vy:0,f:0,score:{points:0}};
  const replay={self:me.id,duration:300,frames:[],picks:[]};
  const game={me,replay,times:{prep:3000},round:{members:[me]}};
  const camera={position:{x:0,y:3,z:4},quaternion:{x:0,y:0,z:0,w:1},fov:60};
  function record(time,yaw=0,mode=1){
    recordRound(game,time,0,null);
    const pose={amp:.6,jump:.24,landing:.3,lookX:.02,lookY:.01,breath:-.55};
    recordView(game,camera,yaw,time/100,pose,me.vy>0,.25,mode);
  }
  return {game,me,replay,camera,record};
}

test("最初の描画を時刻0にそろえ、対戦の更新間隔より細かく足元と視点を残す",()=>{
  const {me,replay,camera,record}=session();
  record(90,3.1);
  record(95);
  camera.quaternion.w=-1;
  me.x=camera.position.x=1;
  record(110,-3.1);
  me.x=camera.position.x=2;
  record(190);
  assert.deepEqual(replay.frames.map(f=>f.t),[0,100]);
  assert.deepEqual(replay.track.map(r=>r[0]),[0,20,100]);
  assert.equal(timeline(replay,10).at,100);
  const at=sampleView(replay.track,10,{});
  assert.equal(at.x,.5);
  assert.equal(at.cy,2);
  assert.equal(at.qw,1);
  assert.equal(at.phase,1);
  assert.deepEqual([at.amp,at.jump,at.landing,at.lookX,at.lookY,at.breath],[.6,.24,.3,.02,.01,-.55]);
  assert(Math.abs(at.yaw-Math.PI)<.001);
  assert.equal(sampleView(replay.track,50,{}).swoopPose,.25);
  assert.equal(sampleView(null,100,{}),null);
});

test("飛行中の傾きと羽ばたきは巻き戻しても同じ。視点変更とワープは混ぜない",()=>{
  const {game,me,replay,camera,record}=session();
  me.f=2;me.vy=6;
  game.mount={rotation:{x:.12,z:-.35},userData:{phase:1,wingState:{open:.8,flap:.25,wingTime:30}}};
  record(20);
  game.mount.userData.phase=2;
  game.mount.userData.wingState.open=1;
  camera.position.z=0;
  record(60,0,0);
  me.x=90;
  record(100,0,0);
  const data=JSON.parse(JSON.stringify(replay.track)),out={};
  assert.equal(sampleView(data,79,out).x,0);
  assert.equal(sampleView(data,80,out).x,90);
  const pose=sampleView(data,20,out);
  assert.deepEqual([pose.f,pose.tilt,pose.bank,pose.wing,pose.cz,pose.mode],[2,.12,-.35,1.5,4,1]);
  assert.deepEqual([pose.open,pose.flap,pose.wingTime],[.9,.25,30]);
  assert.equal(sampleView(data,40,out).mode,0);
});

test("過去の録画で折り返しと停止の境目を滑らかにつなぎ、停止点を通り過ぎない",()=>{
  const tape={frames:[0,1,4,3,3].map((x,i)=>({t:i*100,rows:[["a",x,0,0,0,0,"a",x,0,i*100]]}))};
  function at(t){
    const path=timeline(tape,t),out={};
    poseAt(path,0,tape.frames[path.index].rows[0],out,false);
    return out;
  }
  assert(Math.abs(at(99.99).vy-at(100).vy)<.1);
  assert.equal(at(200).vy,0);
  for(let t=0;t<=400;t++)assert(at(t).x<=4);
  assert.equal(at(350).x,3);
});

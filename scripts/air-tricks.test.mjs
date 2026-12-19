import test from "node:test";
import assert from "node:assert/strict";
import {createGrowth} from "../src/observations/growth.js";
import {walkJumpSpeed,walkFall,scanDirection} from "../src/walk/air-tricks.js";
import {compassName} from "../src/walk/binoculars.js";

const skills=count=>createGrowth(()=>"Fungi",Array.from({length:count},(_,i)=>"菌"+i)).state.mobility.air;
test("双眼鏡と糸の成長を保ち、散歩は常時有効な技だけを解放する",()=>{
  for(const [n,key] of [[15,"lens"],[40,"scan"],[175,"reach"],[250,"chain"],[600,"leap"]]) {
    assert.ok(!skills(n-1)[key]);
    assert.ok(skills(n)[key]);
  }
  assert.deepEqual(Object.keys(skills(600)),["lens","scan","reach","chain","leap"]);
});

test("600種からどの段でも大ジャンプ。鳥の効果は落下だけに効く",()=>{
  assert.equal(walkJumpSpeed(skills(599),1.1),5.5);
  assert.equal(walkJumpSpeed(skills(600),1.1),11.8);
  assert.equal(walkFall(.05,2,.8),walkFall(.05,2,1));
  assert.ok(walkFall(.05,-2,.8)>walkFall(.05,-2,1));
});

test("下見は既知の写真・表示対象外・位置を動かした札・伏せた依頼を飛ばして方角だけ示す",()=>{
  const spot={x:0,z:0},info=o=>({eligible:true,...o});
  const photos=[{x:1,z:0,moved:true},{x:2,z:0,hidden:true},{x:3,z:0,owns:true},{x:4,z:0,eligible:false},
    {x:5,z:0,goal:true},{x:181,z:0}];
  assert.equal(scanDirection(photos,info,spot),null);
  const far=scanDirection([...photos,{x:0,z:-158,goal:true,active:true}],info,spot);
  assert.equal(compassName(far.yaw),"北");assert.equal(far.close,false);
  const near=scanDirection([...photos,{x:17,z:10}],info,spot);
  assert.equal(compassName(near.yaw),"南東");assert.equal(near.close,true);
  assert.deepEqual(Object.keys(near).sort(),["close","yaw"]);
});

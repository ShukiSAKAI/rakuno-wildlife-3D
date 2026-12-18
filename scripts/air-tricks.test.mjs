import test from "node:test";
import assert from "node:assert/strict";
import {createGrowth} from "../src/observations/growth.js";
import {airTricks,scanDirection} from "../src/walk/air-tricks.js";
import {compassName} from "../src/walk/binoculars.js";

const skills=count=>createGrowth(()=>"Fungi",Array.from({length:count},(_,i)=>"菌"+i)).state.mobility.air;
const power=skills(600);

test("野帳で順に使えるようになる。糸と多段ジャンプは従来の判定に任せる",()=>{
  for(const [n,key] of [[15,"lens"],[40,"scan"],[60,"dive"],[90,"glide"],[125,"dash"],[175,"reach"],
    [250,"chain"],[300,"lift"],[400,"fast"],[500,"hold"],[600,"leap"]]) {
    assert.ok(!skills(n-1)[key]);
    assert.ok(skills(n)[key]);
  }
  assert.equal(skills(199).dash,1);
  assert.equal(skills(200).dash,2);
  assert.ok(!power.jumps&&!power.web);
});

test("地面からの大ジャンプと空中での上昇は別。技を切り替えても回数が戻らない",()=>{
  const a=airTricks();
  assert.equal(a.activate("lift",skills(599),true,0),null);
  for(const name of ["glide","dive","hold","dash"])assert.equal(a.activate(name,power,true,0),null);
  assert.ok(a.activate("lift",power,true,0)>10);
  assert.ok(a.activate("lift",power,false,-5)>10);
  a.cancel();
  assert.equal(a.activate("lift",power,false,-2),null);
  assert.equal(a.activate("dash",power,false,0),0);
  assert.equal(a.activate("dash",power,false,0),null);
  a.activate("glide",power,false,0);
  assert.equal(a.activate("dash",power,false,-3),0);
  a.cancel();
  assert.equal(a.activate("dash",power,false,0),null);
  a.land();
  assert.equal(a.activate("dash",power,false,-4),0);
  assert.equal(a.left.lift,true);
});

test("描画頻度にかかわらずダッシュは8.84m。静止は累計4秒まで",()=>{
  for(const dt of [.05,1/60,1/120]){
    const a=airTricks();a.activate("dash",power,false,0);
    let distance=0;
    for(let i=0;i<1/dt;i++){distance+=dt*a.velocity(dt,power,true);a.vertical(dt,0,1);}
    assert.ok(Math.abs(distance-8.84)<.001);
    assert.equal(a.current,"");
    assert.equal(a.activate("hold",power,false,-20),0);
    for(let i=0;i<2/dt;i++)assert.equal(a.vertical(dt,0,1),0);
    a.cancel();
    assert.equal(a.activate("hold",power,false,-1),0);
    for(let i=0;i<=2/dt;i++)a.vertical(dt,0,1);
    assert.equal(a.current,"");
    assert.equal(a.activate("hold",power,false,-1),null);
  }
});
test("急降下から滑空に切り替え、前進で高速滑空。通常時の重力に戻せる",()=>{
  const a=airTricks();let v=a.activate("dive",power,false,4);
  for(let i=0;i<12;i++)v=a.vertical(.05,v,1);
  assert.ok(v < -23);
  a.activate("glide",power,false,v);
  for(let i=0;i<12;i++)v=a.vertical(.05,v,1);
  assert.ok(v>=-2.12&&v<0);
  assert.equal(a.velocity(.05,power,false),a.velocity(.05,skills(399),true));
  assert.ok(a.velocity(.05,power,true)>a.velocity(.05,power,false));
  a.activate("glide",power,false,v);
  assert.equal(a.velocity(.05,power,true),0);
  assert.ok(a.vertical(.05,v,1)<v);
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

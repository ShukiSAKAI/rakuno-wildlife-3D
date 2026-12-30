import test from "node:test";
import assert from "node:assert/strict";
import { createCampusStride } from "../src/characters/campus-stride.js";
import { drawWalkFace, drawGuideFace, replyFace } from "../src/characters/portrait-eyes.js";
import { facePlayer, residentGround, talkDistance } from "../src/observations/people/ground.js";
import { createNameplates, measureWalkControls } from "../src/observations/people/nameplates.js";

const point = (x = 0, y = 0, z = 0) => ({ x, y, z, set(a,b,c) {this.x=a; this.y=b; this.z=c;} });
const part = x => ({position:point(x), rotation:point(), userData:{}});
function walker() {
  const rig = {body:part(), head:part(), upper:part(), arms:[], legs:[]};
  for (const side of [-1,1]) {
    const arm=part(.2*side), leg=part(.105*side);
    arm.userData.elbow = part();
    leg.userData.knee = part();
    leg.userData.ankle = part();
    rig.arms.push(arm);
    rig.legs.push(leg);
  }
  const p=part();
  p.userData={rig, walkPose:{lookX:0,lookY:0,breath:0,amp:0}};
  return p;
}
// 本体の靴底を横から見たとき、かかとからつま先までに路面と接する頂点（ミリ）。
const soles = {
  shoes:[[119,94],[119,-186],[112,-196],[110,-197],[98,152]],
  boots:[[119,95],[119,-187],[107,-198]],
  zori:[[111.1,87.6],[113.5,82.8],[114.5,76.5],[114.5,-156.5],[113.5,-162.8],
        [111.1,-167.6],[108.6,-170.6],[105.6,-173.1],[100.8,-175.5]],
};
function floorY(leg,hipHeight,profile) {
  const hip=leg.rotation.x, calf=hip+leg.userData.knee.rotation.x;
  const sole=calf+leg.userData.ankle.rotation.x;
  const y=hipHeight-.37*Math.cos(hip)-.39*Math.cos(calf);
  return y-Math.max(...profile
    .map(([height,edge])=>height*Math.cos(sole)+edge*Math.sin(sole)))/1000;
}

test("散歩中と停止後の靴底は路面に接し、入力が途切れても座標を変えない",()=>{
  for (const [shoes,profile] of Object.entries(soles)) for (const fps of [24,60]) for (const speed of [.8,2.6,4.5]) {
    const p=walker(), rig=p.userData.rig, walk=createCampusStride(()=>0,()=>.012);
    rig.shoes=shoes;
    let phase=0;
    for (let frame=0;frame<fps*5;frame++) {
      const move=frame < fps*4 && frame!==fps && frame!==fps*2;
      const step=move ? speed/fps : 0;
      p.position.z-=step;
      const before=p.position.z;
      const pose=walk(p,phase,1/fps,step,move?speed:0,true,false);
      phase=pose.phase;
      pose(p);
      assert.equal(p.position.z,before);
      for(const leg of rig.legs)assert.ok(Number.isFinite(leg.userData.knee.rotation.x));
      const low=Math.min(...rig.legs.map(leg=>floorY(leg,.88+rig.body.position.y,profile)))-.012;
      assert.ok(low>-.001 && low<.002, shoes+" と路面の距離 "+low);
    }
    for(const arm of rig.arms)assert.equal(arm.userData.elbow.rotation.x,.08);
  }
});

test("早足で停止と再開を繰り返しても膝を急に伸ばさない",()=>{
  const p=walker(), walk=createCampusStride(()=>0), fps=24;
  let phase=0, previous;
  for (let i=0;i<fps*18;i++) {
    const frame=i%fps, pause=[1,2,3,5,9,13][Math.floor(i/fps)%6];
    const speed=(frame<13 || frame>=13+pause) ? 4.5 : 0;
    const pose=walk(p,phase,1/fps,speed/fps,speed,true,false);
    phase=pose.phase;
    pose(p);
    const knees=p.userData.rig.legs.map(leg=>leg.userData.knee.rotation.x);
    if(previous)knees.forEach((v,j)=>assert.ok(Math.abs(v-previous[j])<.7));
    previous=knees;
  }
});

test("斜面の傾きを騎乗、走行、身振りに持ち越さず、動きを減らすと上体の横揺れが止まる",()=>{
  const p=walker(), rig=p.userData.rig, walk=createCampusStride(x=>.12*x);
  for(let i=0;i<12;i++)walk(p,0,1/30,.1,3,true,true)(p);
  assert.ok(Math.abs(rig.legs[0].userData.ankle.rotation.z)>.01);
  assert.ok(Math.abs(rig.upper.rotation.z)<1e-9);
  assert.equal(walk(p,0,1/30,.1,3,false,false),undefined);
  assert.equal(rig.legs[0].userData.ankle.rotation.z,0);
  assert.equal(walk(p,0,1/30,.3,9,true,false),undefined);
  p.userData.gesture={id:"wave"};
  assert.equal(walk(p,0,1/30,0,0,true,false),undefined);
});

test("段を往復できる経路を選び、頭上の渡り廊下や壁を通る道は選ばない",()=>{
  for (const count of [7,11]) {
    const stairs={surface(x,z,y,g){
      const top=Math.max(0,Math.min(count,Math.floor(x/.36)))*.17;
      return top<=y+.55 ? top : g;
    },blocked:()=>false};
    const path=residentGround(()=>0,stairs);
    assert.equal(path.footAt(8,0),0);
    assert.ok(path.walkable(0,0,.36*(count+1),0));
    stairs.blocked=(x,z,y)=>x>1.05 && x<1.26 && y>.3;
    assert.ok(!path.walkable(0,0,.36*(count+1),0));
  }
  const wall=residentGround(()=>0,{surface:(x,z,y,g)=>g,blocked:x=>x>.5 && x<.7});
  assert.equal(wall.solidAt(.62,0),true);
  assert.equal(wall.walkable(0,0,2,0),false);
  const plain=residentGround(()=>3);
  assert.equal(plain.footAt(0,0),3);
  assert.equal(plain.walkable(0,0,1,1),true);
  // 一歩目の途中だけ建物に近づきすぎる場合も、通れる経路から外す。
  assert.equal(plain.walkable(0,0,5,0,x=>x<.1 || x>.55),false);
});

test("会話距離は足元の高低差を含め、すれ違う瞬間は急に振り向かない",()=>{
  const p={x:1,z:1,y:12};
  assert.equal(talkDistance(p,4,5,0),13);
  assert.equal(talkDistance(p,4,5),5);
  assert.equal(facePlayer(.04,.02,1.2),1.2);
  assert.equal(facePlayer(1,0,1.2),-Math.PI/2);
});

test("主人公と案内役の目を描き分け、案内役は返事の合間に普段の顔に戻る",()=>{
  const shapes=[];
  const grad=()=>({addColorStop(){}});
  const g=new Proxy({ellipse(...args){shapes.push(args)},createRadialGradient:grad,createLinearGradient:grad},
    {get:(o,k)=>o[k]??(()=>{})});
  for (const [draw,w,h] of [[drawWalkFace,20.5,28],[drawGuideFace,21,31]]) {
    shapes.length=0;
    draw(g,"normal");
    assert.equal(shapes.filter(s=>s[2]===w && s[3]===h).length,2);
    shapes.length=0;
    draw(g,"blink");
    assert.ok(!shapes.some(s=>s[2]===w));
  }
  assert.equal(replyFace(.57,0,false),"happy");
  assert.equal(replyFace(.33,1,false),"focus");
  assert.equal(replyFace(.33,2,false),"happy");
  assert.equal(replyFace(2,2,false),null);
  assert.equal(replyFace(.33,2,true),"normal");
});

test("狭い画面でも名札は顔と操作を避け、撮影のための一時変更を元に戻す",()=>{
  const label={visible:true,position:point(0,2.35),center:point(.5,.5),scale:point(1,1,1),
    material:{map:{image:{width:340,height:48}}}};
  const mesh={parent:{},visible:true,position:point(0,-1.6,-4.5),userData:{}};
  const mark={visible:false};
  const plates=createNameplates([{label,mesh,marks:{"!":mark,"?":mark}}]);
  const cam={near:.05,far:600,matrixWorldInverse:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},
    projectionMatrix:{elements:[2.1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};
  for (const [width,height] of [[320,658],[390,844],[844,390],[1440,900]]) {
    const left={left:0,right:62,top:0,bottom:height},right={left:width-46,right:width,top:0,bottom:height};
    const face={left:width*.36,right:width*.64,top:height*.5,bottom:height*.64};
    plates.layout(cam,width,height,[left],[right],face);
    const {head,box}=plates.inView[0];
    assert.ok(label.visible && box.left>=left.right && box.right<=right.left);
    assert.ok(box.bottom<=face.top && box.bottom<=head.top);
    assert.ok(box.bottom-box.top<=27.01);
    const before=[label.scale.x,label.scale.y,label.center.x,label.center.y];
    const restore=plates.forPhoto();
    assert.equal(label.center.x,.5);
    assert.equal(label.scale.x,340/110);
    restore();
    assert.deepEqual([label.scale.x,label.scale.y,label.center.x,label.center.y],before);
  }
  plates.layout(cam,390,844,[{left:0,right:390,top:0,bottom:844}],[],null);
  assert.equal(label.visible,false);
  assert.equal(label.scale.x,0);
});

test("近道を共有欄と二重に数えず、景観ボタンを隠すと名札を置ける範囲が戻る",()=>{
  const css=globalThis.getComputedStyle;
  const boxes=[];
  let height=46;
  const doc={querySelectorAll(selector){
    const element=(id,w,h)=>({id,getBoundingClientRect:()=>({width:w,height:h})});
    return selector.split(",").flatMap(key=>{
      if(key==="#walk-shortcuts")return [element("walk-shortcuts",180,82)];
      if(key==="#t-scenery")return [element("t-scenery",46,height)];
      if(key==="#hint")return [element("hint",0,0)];
      return [];
    });
  }};
  try {
    globalThis.getComputedStyle=()=>({visibility:"visible"});
    const photo=measureWalkControls(doc,boxes);
    assert.equal(photo.width,46);
    assert.deepEqual(boxes.map(r=>r.height),[46]);
    height=0;
    assert.equal(measureWalkControls(doc,boxes),null);
    assert.deepEqual(boxes,[]);
  } finally {
    if(css)globalThis.getComputedStyle=css;
    else delete globalThis.getComputedStyle;
  }
});

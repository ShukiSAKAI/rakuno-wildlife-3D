import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mammalMotion} from "../src/observations/wildlife-motion.js";

const mammals=["fox","tanuki","araiguma","squirrel","yukiusagi","yachinezumi"];
const birds=["ezofukuro","shimafukuro","tsugumi","kamome"];
const feet=["BR","BL","FR","FL"];

function load(id) {
  const file=readFileSync(new URL("../assets/models/wildlife/"+id+".glb",import.meta.url));
  const g=JSON.parse(file.toString("utf8",20,20+file.readUInt32LE(12)));
  const root=g.nodes[g.scenes[0].nodes[0]];
  assert.equal(root.name,id);
  return {g,root,bytes:file.length};
}

test("散歩の10種に模様と動かす部位がそろい、軽量なデータに収まる",()=>{
  let total=0;
  for (const id of [...birds,...mammals]) {
    const {g,root,bytes}=load(id);
    total+=bytes;
    const parts=root.children.map(i=>g.nodes[i].name);
    const limbs=birds.includes(id)?["WingL","WingR"]:feet;
    for(const name of ["Head","Body","Tail",...limbs,...(id==="tsugumi"?["LegL","LegR"]:[])]) {
      assert.ok(parts.includes(id+"."+name),id+"."+name);
    }
    let triangles=0;
    for(const {primitives} of g.meshes) for(const p of primitives){
      assert.notEqual(p.attributes.COLOR_0,undefined,id);
      triangles+=g.accessors[p.indices].count/3;
    }
    assert.ok(triangles<=20000,id+" "+triangles);
  }
  assert.ok(total<3500000,total+" bytes");
});

// 配信ファイルの関節を使う。描画なしで、足首の位置と季節を替えたときの動きを調べる。
function skeleton(joints) {
  assert.equal(joints.length,6);
  const bones=[{}, {position:{y:0,z:0},rotation:{}}];
  for(let i=0;i<6;i+=2) {
    const y=joints[i]-(joints[i-2]??0),z=joints[i+1]-(joints[i-1]??0);
    assert.ok(y<0 && Number.isFinite(z));
    bones.push({position:{y,z},rotation:{}});
  }
  return {bones};
}
function rig(id) {
  const {g,root}=load(id);
  const nodes=g.nodes.map(({name,translation=[0,0,0],extras})=>{
    const [x,y,z]=translation;
    return {name:name.replaceAll(".",""),position:{x,y,z},
      rotation:{set(x,y,z){Object.assign(this,{x,y,z});}},
      skeleton:extras?.joints?skeleton(extras.joints):undefined};
  });
  const getObjectByName=name=>nodes.find(n=>n.name===name);
  const body=Object.assign(getObjectByName(id),{getObjectByName,scale:{y:1},children:root.children.map(i=>nodes[i])});
  return {body,part:s=>getObjectByName(id+s),...mammalMotion(body,0)};
}
function ankle(body,leg) {
  let y=body.position.y,angle=body.rotation.x;
  for(const {position:p,rotation} of [leg,...leg.skeleton.bones.slice(1)]) {
    y+=p.y*Math.cos(angle)-p.z*Math.sin(angle);
    angle+=rotation.x??0;
  }
  return y;
}

for(const id of mammals) test(id+" の歩行、走行、停止、冬毛の切り替え",()=>{
  const {body,part,setSeason,animate}=rig(id);
  const winter=["yukiusagi","squirrel"].includes(id);
  let t=0;
  for(const season of ["winter","summer"]) {
    const snowy=winter&&season==="winter",coat=snowy?"Winter":"";
    setSeason(season);
    assert.equal(part("Body").visible,!snowy);
    if(winter) assert.equal(part("WinterBody").visible,snowy);
    const legs=feet.map(key=>part(coat+key));
    const advance=speed=>{
      animate(0,0,t+=1/60,false,false,speed);
      return legs.map(leg=>ankle(body,leg));
    };
    const rest=advance(0);
    for(const speed of [1.2,9]) {
      const lift=legs.map(()=>[]);
      for(let i=0;i<120;i++) {
        advance(speed).forEach((y,j)=>lift[j].push(y-rest[j]));
      }
      for(const h of lift) {
        assert.ok(Math.min(...h)>-.001 && Math.min(...h)<.001);
        assert.ok(Math.max(...h)>.003);
      }
    }
    for(let i=0;i<90;i++)advance(0);
    advance(0).forEach((h,j)=>assert.ok(Math.abs(h-rest[j])<.0001));
  }
});

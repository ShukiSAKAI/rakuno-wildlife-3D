import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindCompanion, seatRider } from "../src/characters/companion-motion.js";

// 実際に配信するファイルの支点を使い、描画環境なしでも足と背中の動きを確かめる。
function rig(kind) {
  const file = readFileSync(new URL(`../assets/models/companions/${kind}.glb`, import.meta.url));
  const g = JSON.parse(file.toString("utf8",20,20+file.readUInt32LE(12)));
  assert.equal(g.scenes[0].nodes.length,1);
  const xyz = ([x=0,y=0,z=0]=[]) => ({ x,y,z,set(x,y,z){Object.assign(this,{x,y,z});return this;} });
  const nodes = {};
  let triangles = 0;
  for (const n of g.nodes) {
    assert.ok(n.name.startsWith(kind+"_"));
    const primitive = g.meshes[n.mesh].primitives[0];
    assert.ok(primitive.attributes.COLOR_0 != null, n.name+" の模様");
    triangles += g.accessors[primitive.indices].count/3;
    const node = nodes[n.name.slice(kind.length+1)] = {position:xyz(n.translation),rotation:xyz(),scale:xyz([1,1,1])};
    if (n.extras?.joints) {
      assert.equal(n.extras.joints.length,6);
      const offsets = [0,0,0,0,...n.extras.joints];
      node.skeleton = {bones:Array.from({length:5},(_,i) => {
        const k=2*i;
        const delta=j=>offsets[j]-(offsets[j-2]??0);
        return {position:xyz([0,delta(k),delta(k+1)]),rotation:xyz()};
      })};
    }
  }
  assert.ok(triangles<20000);
  const data = {};
  bindCompanion(data,kind,nodes,0);
  return {nodes,data};
}

function ankle(body,leg) {
  let y=body.position.y, z=0, a=body.rotation.x;
  for(const joint of [leg,...leg.skeleton.bones]){
    const p = joint.position;
    y+=p.y*Math.cos(a)-p.z*Math.sin(a);
    z+=p.y*Math.sin(a)+p.z*Math.cos(a);
    a+=joint.rotation.x;
  }
  return {y,z,a};
}

const feet = ["BR","BL","FR","FL"];
for (const [kind,slow,fast] of [["cow",5,14],["horse",7,22],["bear",5,16],["deer",6,18]]) {
  test(kind+" の常歩・速歩・疾走・停止で足先と座る位置を追う", () => {
    const {nodes,data} = rig(kind);
    const {body} = nodes;
    const base = data.saddleY;
    const rest = feet.map(k=>ankle(body,nodes[k]));
    const dt = 1/120;
    let phase=0, time=0;
    data.animate(0,0,0,dt);
    for(const speed of [1.5,slow,fast,0]){
      const previous=[], contacts=[], steps=[0,0,0,0];
      for(let i=0;i<360;i++){
        time+=dt;
        phase+=speed*1.6*dt;
        data.animate(phase,Math.min(.5,speed*.06),time,dt);
        assert.equal(base,data.saddleY);
        const pitch=body.rotation.x;
        const saddle=body.position.y+(base-1)*Math.cos(pitch)-data.seatZ*Math.sin(pitch);
        assert.ok(Math.abs(saddle-base-data.seatBob)<1e-6);
        for(const [j,k] of feet.entries()){
          const foot=ankle(body,nodes[k]);
          const rise=foot.y-rest[j].y;
          assert.ok(rise>=-1e-6 && rise<.51,k+" "+rise);
          const last=previous[j];
          if(i>140 && speed>0){
            const down=f=>Math.abs(f.a)<1e-7;
            if(down(foot)){
              assert.ok(Math.abs(rise)<1e-6,"接地中は水平");
              if(!down(last))contacts.push(k);
              else {
                assert.ok(Math.abs(foot.z-last.z-speed*dt)<1e-5,k+" 接地中の滑り");
                steps[j]++;
              }
            }
          }
          if(!speed && i===359){
            assert.ok(Math.abs(rise)+Math.abs(foot.z-rest[j].z)<1e-6);
          }
          previous[j]=foot;
        }
      }
      if (speed>0) assert.ok(steps.every(n=>n>=6),"四肢すべての着地");
      if (speed===fast) {
        const start=contacts.indexOf("BR");
        assert.deepEqual(contacts.slice(start,start+8),[...feet,...feet]);
      }
    }
  });
}

for(const kind of ["ojiro","oowashi"]){
  test(kind+" の離陸・羽ばたき・滑空・着陸",()=>{
    const {nodes,data} = rig(kind);
    const second = (air,amp) => {
      data.flying=air;
      let peak=0;
      for(let j=1;j<=60;j++){
        data.animate(j*(amp>.1?9:2.5)/60,amp,j/60,1/60);
        assert.ok(Math.abs(data.seatBob)<.147);
        assert.equal(nodes.wingR.rotation.z,-nodes.wingL.rotation.z);
        if(j>35) peak=Math.max(peak,Math.abs(nodes.wingR.rotation.z));
      }
      return peak;
    };
    second(false,0);
    assert.ok(nodes.wingR.scale.z<.5);
    assert.equal(data.rider.boarding,1);
    assert.ok(data.seatZ>.5);
    assert.ok(second(true,.45)>.53);
    assert.equal(nodes.wingR.scale.z,1);
    assert.equal(data.rider.boarding,0);
    assert.ok(nodes.talonR.rotation.x< -1);
    assert.ok(second(true,.05)<.16);
    second(false,0);
    assert.ok(nodes.wingR.scale.z<.5);
  });
}

test("乗り手にだけ上下動を伝え、自転車はペダルの位置を使う",()=>{
  let args;
  const rider={userData:{seatOffset:.86,animate(...a){args=a}},position:{
    set(x,y,z){Object.assign(this,{x,y,z}); return this},applyQuaternion(){return this},add(){}},rotation:{copy(){}}};
  const data={saddleY:1.54,seatBob:.074,seatZ:.247,halfWidth:.41};
  seatRider(rider,{userData:data});
  assert.equal(rider.position.z,data.seatZ);
  assert.ok(Math.abs(rider.position.y-.804)<1e-7);
  const cycle={seatZ:-.09};
  seatRider(rider,{userData:{cycle,saddleY:.88,halfWidth:.08}});
  assert.equal(rider.position.z,cycle.seatZ);
  assert.equal(args[3],cycle);
});

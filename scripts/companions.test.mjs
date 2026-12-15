import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindCompanion, seatRider } from "../src/characters/companion-motion.js";

// 実際に配信するファイルの支点を使い、描画環境なしでも足と背中の動きを確かめる。
function rig(kind) {
  const file = readFileSync(new URL(`../assets/models/companions/${kind}.glb`, import.meta.url));
  const g = JSON.parse(file.toString("utf8",20,20+file.readUInt32LE(12)));
  assert.equal(g.scenes[0].nodes.length,1);
  function vectors(attribute, width) {
    const a=g.accessors[attribute], view=g.bufferViews[a.bufferView];
    const packed = a.componentType===5123 && a.normalized;
    if (!packed) assert.equal(a.componentType,5126);
    const bytes=packed ? 2 : 4;
    const offset=28+file.readUInt32LE(12)+(view.byteOffset??0)+(a.byteOffset??0);
    const stride=view.byteStride??(bytes*width);
    const read=packed ? at=>file.readUInt16LE(at)/65535 : at=>file.readFloatLE(at);
    return Array.from({length:a.count},(_,i)=>Array.from({length:width},(_,j)=>
      read(offset+i*stride+j*bytes)));
  }
  const xyz = ([x=0,y=0,z=0]=[]) => ({ x,y,z,set(x,y,z){Object.assign(this,{x,y,z});return this;} });
  const nodes = {};
  let triangles = 0;
  for (const n of g.nodes) {
    assert.ok(n.name.startsWith(kind+"_"));
    const primitive = g.meshes[n.mesh].primitives[0];
    const color = g.accessors[primitive.attributes.COLOR_0];
    assert.equal(color.componentType,5121,n.name+" の色は8ビット");
    assert.ok(color.normalized);
    const uv = g.accessors[primitive.attributes.TEXCOORD_0];
    assert.equal(uv.count,g.accessors[primitive.attributes.POSITION].count);
    assert.equal(color.count,uv.count);
    assert.equal(uv.componentType,5123,n.name+" の毛の座標は16ビット");
    assert.ok(uv.normalized);
    if (n.name.endsWith("_body")) {
      const points=vectors(primitive.attributes.TEXCOORD_0,2);
      assert.ok(new Set(points.map(([u,v])=>u+","+v)).size>100,n.name+" の毛並みが一点に潰れていない");
    }
    triangles += g.accessors[primitive.indices].count/3;
    const node = nodes[n.name.slice(kind.length+1)] = {position:xyz(n.translation),rotation:xyz(),scale:xyz([1,1,1])};
    if (n.name.endsWith("_pad")) {
      assert.ok(g.nodes.find(b=>b.name===kind+"_body").children.includes(g.nodes.indexOf(n)));
      assert.ok(vectors(primitive.attributes.POSITION,3).some(([x,y,z])=>
        Math.abs(x-.166)<.04 && Math.hypot(y,z)<.035), "持ち手が鞍敷きの原点を通る");
    }
    if (/_(wing|tip)[LR]$/.test(n.name)) {
      assert.equal(g.meshes[n.mesh].extras.targetNames[0],"Perch");
      assert.ok(primitive.targets[0].POSITION != null);
      node.morphTargetInfluences = [0];
    }
    if (n.name.endsWith("_ankleR")) node.toes=vectors(primitive.attributes.POSITION,3);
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

test("相棒の毛と羽は共通の濃淡画像を使う",()=>{
  const a=readFileSync(new URL("../assets/models/companions/fibres.png", import.meta.url));
  assert.equal(a.toString("ascii",1,4),"PNG");
  assert.ok(a.readUInt32BE(16)<=1024 && a.readUInt32BE(20)<=1024);
  assert.equal(a[25],0,"グレースケール");
  assert.ok(a.length<256*1024);
});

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
            const pivot=nodes[k].skeleton.bones[1].position;
            assert.ok(Math.hypot(pivot.y,pivot.z)<.14,k+" の付け根が胴から外れない");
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
        if (nodes.wingR.morphTargetInfluences[0]===1) {
          assert.equal(Math.abs(nodes.tipR.rotation.z),0,"靴の下を通るまで手首を開かない");
        }
        for(const [x0,y0,z0] of nodes.ankleR.toes){
          let x=x0,y=y0,z=z0;
          // 爪から胴まで各支点をたどり、足を折りたたむ途中の高さも確認する。
          for (const joint of [nodes.ankleR,nodes.talonR,nodes.body]) {
            const a=joint.rotation.x,roll=joint.rotation.z;
            [x,y]=[joint.position.x+x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll)];
            [y,z]=[joint.position.y+y*Math.cos(a)-z*Math.sin(a),joint.position.z+z*Math.cos(a)+y*Math.sin(a)];
          }
          assert.ok(y>=0,"離着陸で爪が地面に入らない");
        }
        if(j>35) peak=Math.max(peak,Math.abs(nodes.wingR.rotation.z));
      }
      return peak;
    };
    second(false,0);
    assert.ok(nodes.wingR.scale.z<.5);
    assert.equal(nodes.tipL.morphTargetInfluences[0],1);
    assert.equal(data.rider.boarding,1);
    assert.ok(data.seatZ>.5);
    assert.ok(second(true,.45)>.53);
    assert.equal(nodes.wingR.scale.z,1);
    assert.equal(nodes.wingR.morphTargetInfluences[0],0);
    assert.ok(nodes.ankleR.rotation.x<-.45);
    assert.equal(data.rider.boarding,0);
    assert.ok(nodes.talonR.rotation.x< -1);
    assert.ok(second(true,.05)<.16);
    second(false,0);
    assert.ok(nodes.wingR.scale.z<.5);
    assert.ok(Math.abs(nodes.ankleL.rotation.x)<1e-6);
    assert.equal(nodes.wingL.morphTargetInfluences[0],1);
  });
}

function mockRider() {
  return {userData:{seatOffset:.86,animate(_p,_a,_w,pose){this.pose=pose}},position:{
    set(x,y,z){Object.assign(this,{x,y,z}); return this},applyQuaternion(){return this},add(){}},rotation:{copy(){}}};
}

test("鞍敷きは騎乗中だけ見え、疾走や離着陸の間も手が持ち手を追う",()=>{
  const rider=mockRider();
  for (const kind of ["cow","horse","bear","deer","ojiro","oowashi"]) {
    const {nodes:{body,pad},data}=rig(kind);
    for (let i=0;i<180;i++) {
      data.flying=i>=40 && i<120;
      data.animate(i*.18,data.flying ? .5 : 0,i/60,1/60);
      assert.equal(pad.visible,false);
      seatRider(rider,{userData:data});
      assert.equal(pad.visible,true);
      // 乗り手から見た手の目標を、相棒の胴体の座標系に戻す。
      const {gripY,gripZ}=rider.userData.pose;
      const y=rider.position.y+gripY-body.position.y;
      const z=rider.position.z+gripZ-body.position.z;
      const a=body.rotation.x;
      assert.ok(Math.abs(y*Math.cos(a)+z*Math.sin(a)-pad.position.y)<1e-6,kind);
      assert.ok(Math.abs(z*Math.cos(a)-y*Math.sin(a)-pad.position.z)<1e-6,kind);
    }
  }
});

test("乗り手にだけ上下動を伝え、自転車はペダルの位置を使う",()=>{
  const rider=mockRider();
  const data={saddleY:1.54,seatBob:.074,seatZ:.247,halfWidth:.41};
  seatRider(rider,{userData:data});
  assert.equal(rider.position.z,data.seatZ);
  assert.ok(Math.abs(rider.position.y-.804)<1e-7);
  const cycle={seatZ:-.09};
  seatRider(rider,{userData:{cycle,saddleY:.88,halfWidth:.08}});
  assert.equal(rider.position.z,cycle.seatZ);
  assert.equal(rider.userData.pose,cycle);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pondRoute, traceVisitor, visitors, wildlifeSites} from "../src/observations/wildlife-sites.js";

const read=path=>readFileSync(new URL("../"+path,import.meta.url));

test("鳥14種と蝶4種に動かせる左右の翼があり、ゲーム用の容量に収まる",()=>{
  const list=[...Object.values(visitors),...["shijukara","gojukara","snowtit","sparrowhawk"].map(asset=>({asset}))];
  assert.equal(new Set(list.map(t=>t.asset)).size,18);
  let bytes=0;
  for(const {asset,move} of list){
    const file=read("assets/models/wildlife/"+asset+".glb");
    bytes+=file.length;
    const g=JSON.parse(file.toString("utf8",20,20+file.readUInt32LE(12)));
    const root=g.nodes[g.scenes[0].nodes[0]];
    assert.equal(root.name,asset);
    const parts=root.children.map(i=>g.nodes[i]);
    for(const name of (move==="flutter"?["Body","WingL","WingR"]:["Body","WingL","WingR","Head","Tail"])){
      const node=parts.find(p=>p.name===asset+"."+name);
      assert.ok(node,asset+" "+name);
      if(name.startsWith("Wing")) assert.ok(node.translation[0]*(name==="WingL"?-1:1)>0);
      const attr=g.meshes[node.mesh].primitives[0].attributes;
      if(move==="flutter" && name!=="Body"){
        assert.notEqual(attr.TEXCOORD_0,undefined);
        assert.ok(g.images[0].bufferView>=0);
      }else assert.notEqual(attr.COLOR_0,undefined);
    }
    const triangles=g.meshes.flatMap(m=>m.primitives).reduce((total,p)=>total+g.accessors[p.indices].count/3,0);
    assert.ok(triangles<11000,asset);
  }
  assert.ok(bytes<3500000);
});

function inside(x,z,pts){
  let inWater=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [a,b]=pts[i],[c,d]=pts[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a) inWater=!inWater;
  }
  return inWater;
}
function mock(t,[hx,hz]){
  return {t,hx,hz,ang:0,phase:0,mesh:{position:{set(x,y,z){this.y=y;}},rotation:{set(){}},userData:{animate(){}}}};
}
test("成池のオシドリは一周しても岸を越えず、池が狭ければ配置しない",()=>{
  const pond=JSON.parse(read("data/osm.json")).water.find(w=>w.pts.some(([x,z])=>Math.abs(x-141.51215)<.00001&&Math.abs(z-43.07498)<.00001));
  const pts=pond.pts.map(([x,y])=>[(x-141.51215)*81500,(43.07498-y)*111000]);
  const center=pondRoute(pts,inside);
  assert.ok(center);
  const duck=mock(visitors.mandarin,center);
  for(let i=0;i<2200;i++){
    traceVisitor(duck,1/60,i/60,()=>11,false);
    assert.ok(inside(duck.x,duck.z,pts));
    assert.ok(Math.abs(duck.mesh.position.y-11.022)<.01);
  }
  assert.equal(pondRoute([[0,0],[2,0],[2,3],[0,3]],inside),null);
  assert.equal(pondRoute([],inside),null);
});
test("林縁の蝶は夏の演出。昆虫の表示設定に従い、動きを抑えると静止する",()=>{
  const opts={toXZ:()=>[0,0],grass:()=>true,clear:()=>true,avenue:[1,0],home:{x:0,z:0}};
  const site=wildlifeSites(opts);
  assert.equal(wildlifeSites({...opts,grass:()=>false})("edge",1),null);
  assert.deepEqual(visitors.maackii.seasons,["summer"]);
  assert.match(visitors.maackii.note,/演出/);
  for(const t of Object.values(visitors).filter(t=>t.move==="flutter"))assert.equal(t.group,"Insecta");
  for(let i=0;i<2;i++){
    const c=mock(visitors.maackii,site("edge",i));
    for(let j=0;j<300;j++){
      traceVisitor(c,1/30,j/30,()=>2,false);
      assert.ok(Math.abs(c.x-c.hx)<1.33&&Math.abs(c.z-c.hz)<.75);
    }
    const before=[c.x,c.z,c.phase,c.mesh.position.y];
    traceVisitor(c,.1,100,()=>2,true);
    assert.deepEqual([c.x,c.z,c.phase,c.mesh.position.y],before);
  }
});

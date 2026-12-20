import {test} from "node:test";
import assert from "node:assert/strict";
import {buildingShells,canopyPosts,entranceWalls,shelterWalls} from "../src/world/building-shell.js";
import {buildingSpace, cameraReach, clearCameraWall} from "../src/world/building-space.js";

test("背中側の壁まで80cmを切っても、三人称視点は壁の手前に収まる",()=>{
  const dir={x:-1,y:0,z:0};
  const target={x:0,y:1.5,z:0};
  for(let n=5;n<525;n++){
    const wall=n/100;
    const reach=cameraReach(target,dir,5,.3,x=>x>=wall);
    assert.ok(reach<wall && reach>0);
    assert.ok(Math.abs(reach-Math.max(.02,wall-.24)) < .005);
  }
  assert.equal(cameraReach(target,dir,5.17,3,(x,y)=>x>2&&y<2),5.17);
  assert.equal(cameraReach(target,dir,42.375,2,()=>false),42.375);
});

test("一人称の視点が区画境界にある壁へ寄っても、手前の面が欠けない",()=>{
  const pts=[[50,-5],[58,-5],[58,5],[50,5],[50,-5]];
  for(const ring of [pts,[...pts].reverse()]){
    const fp={pts:ring,minX:50,maxX:58,minZ:-5,maxZ:5,top:7,solid:true};
    const {cellAt,insideBuilding}=buildingSpace({roads:[]},()=>{},[fp]);
    for (const x of [49.9,49.99,50,50.01]){
      const eye={x,y:2,z:0};
      clearCameraWall(eye,cellAt,f=>f.top);
      assert.ok(Math.abs(eye.x-49.77)<1e-6);
      assert.equal(insideBuilding(eye.x,eye.z),false);
    }
    const eye={x:49.95,y:10,z:0};
    clearCameraWall(eye,cellAt,f=>f.top);
    assert.equal(eye.x,49.95);
  }
});

const rect = [[-2,-3],[2,-3],[2,3],[-2,3],[-2,-3]];
test("車寄せにつながる同じ辺だけに入口を置く。向きや座標の丸めは問わない", () => {
  const joined = shelterWalls([{kind:"roof",pts:rect}], (x,z)=>[x+1,z+1]);
  const wall = {x:1,z:-2,nx:0,nz:1,span:4};
  assert.equal(joined(wall),true);
  assert.equal(joined({...wall,x:1.00004,nz:-1}),true);
  assert.equal(joined({...wall,z:-1}),false);
  assert.equal(joined({...wall,nx:1,nz:0}),false);
  assert.equal(joined({...wall,span:3}),false);
});
test("C1号館のように中央に点がある玄関も全幅を使い、別棟の壁までつなげない", () => {
  const left = { x:-1.35, z:0, nx:0,nz:1,span:2.7 };
  const right = { x:1.3, z:0, nx:0,nz:1,span:2.6 };
  const other = { x:8, z:0, nx:0,nz:1,span:3.5 };
  const doors = entranceWalls([left,other,right]);
  assert.equal(doors.length,2);
  assert.equal(doors[1],other);
  const door = doors[0];
  assert.ok(Math.abs(door.x+.05)<.001 && Math.abs(door.span-5.3)<.001);
  assert.equal(entranceWalls([left,other,{...right,z:.3}])[0],other);
  assert.equal(entranceWalls([left,{...right,nz:-1}])[0],left);
  assert.deepEqual(entranceWalls([]),[]);
});

const fail = () => assert.fail("四角い建物に一般の分割処理は不要");
function checkFaces(shell) {
  const {positions:p,normals:n} = shell;
  for (let i=0; i<3*shell.count; i+=9) {
    const dx=p[i+3]-p[i], dy=p[i+4]-p[i+1], dz=p[i+5]-p[i+2];
    const ex=p[i+6]-p[i], ey=p[i+7]-p[i+1], ez=p[i+8]-p[i+2];
    const cross = [dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex];
    const len = Math.hypot(...cross);
    assert.ok(len>0);
    for (let j=0; j<9; j++) assert.ok(Math.abs(cross[j%3]/len-n[i+j])<1e-5);
  }
}

test("四角い棟は時計回りでも反時計回りでも外向き、廊下は下面も描く", () => {
  for (const ring of [rect, rect.slice().reverse(),rect.slice(0,4)]) {
    const m = buildingShells([{pts:ring},{pts:ring,kind:"roof"}],fail);
    const first = m.append(ring, 4,15,false), next = m.append(ring,7.5,8,true);
    assert.equal(m.count,66);
    assert.equal(m.capacity,m.count);
    assert.deepEqual(first.map(g=>g.count),[6,24]);
    assert.deepEqual(next.map(g=>g.count),[12,24]);
    assert.equal(next[0].start,30);
    assert.equal(next[1].start,42);
    checkFaces(m);
    for (let i=0; i<3*m.count; i+=3) {
      const p=m.positions, n=m.normals;
      if (n[i+1]<0) assert.equal(p[i+1],7.5);
      if (n[i+1]===0) assert.ok(p[i]*n[i]+p[i+2]*n[i+2]>0);
    }
  }
});

test("くぼみのある輪郭は三角形の切り分けを委ね、長さゼロの辺を除く", () => {
  const pts=[[0,0],[0,3],[1,1],[4,0]], repeated=[...pts,pts[3],pts[0]];
  let count=0;
  const m=buildingShells([{pts},{pts:repeated}],() => { count++; return [[0,1,2],[2,3,0]]; });
  for(const ring of [pts,repeated]) m.append(ring,-3.8,10,false);
  assert.equal(count,2);
  assert.equal(m.count,60);
  checkFaces(m);
});

test("支柱は屋根の内側に置き、中央の通路と横切る車道を空ける", () => {
  const free = () => false;
  const test = canopyPosts(rect,true,free);
  assert.equal(test.length,4);
  assert.ok(test.every(p=>Math.abs(p.x)<2 && Math.abs(p.x)>1 && Math.abs(p.z)<3));
  assert.equal(canopyPosts(rect,false,free).length,0);
  const bridge = rect.map(([x,z])=>[x*6,z]);
  const posts = canopyPosts(bridge,false,(x,z)=>Math.abs(x)<4);
  assert.equal(posts.length,4);
  assert.ok(posts.every(p=>Math.abs(p.x)>10 && Math.abs(p.z)>2));
});

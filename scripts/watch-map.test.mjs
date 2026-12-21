import { test } from "node:test";
import assert from "node:assert/strict";
import { watchLabels, tiedPlace } from "../src/community/watch-map.js";

test("同点の次は同点の人数分をあけた順位になる",()=>{
  const rows=[0,15,20,15,0].map(points=>["",0,0,false,points]);
  assert.deepEqual(rows.map(p=>tiedPlace(rows,p[4])),[4,2,1,2,4]);
});

function verify(points){
  const labels=watchLabels(points);
  assert.equal(labels.length,points.length);
  labels.forEach((r,i)=>{
    assert.ok(r.x-r.width/2>=0 && r.x+r.width/2<=560 && r.y>=17 && r.y<=483);
    for(const s of labels.slice(i+1))assert.ok(Math.abs(s.y-r.y)>=34||Math.abs(s.x-r.x)>=(s.width+r.width)/2);
    for(const s of points)assert.ok(Math.abs(s.y-r.y)>=31||Math.abs(s.x-r.x)>=r.width/2+14);
  });
}
test("スタート時に8人が一か所にいても名前が地図に収まる",()=>{
  for(const [x,y] of [[280,250],[58,250],[502,250],[280,28],[280,472]])
    verify(Array.from({length:8},()=>({x,y,width:170})));
});
test("縦に散らばる選手の印を名前で隠さない",()=>{
  verify(Array.from({length:8},(_,i)=>({x:280,y:40+i*58,width:124})));
});

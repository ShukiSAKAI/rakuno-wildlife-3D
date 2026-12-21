import test from "node:test";
import assert from "node:assert/strict";
import { portraitPositions, portraitDistance, portraitLabels, photoRatios } from "../src/observations/group-photo.js";

test("集合写真はどの並び方でも全員に立ち位置があり、二列では後列をずらす",()=>{
  for(let n=1;n<=8;n++){
    for(const line of ["row","pair","arc"]){
      const positions=portraitPositions(n,line);
      assert.equal(positions.length,n);
      for(const [i,{x,z,lift}] of positions.entries()){
        const back=line==="pair" && i>=Math.ceil(n/2);
        assert.equal(back,z<0);
        assert.equal(back,lift>0);
        if(line==="arc"&&x)assert.ok(z>0);
        assert.ok(positions.slice(0,i).every(p=>Math.abs(p.x-x)>.58));
      }
    }
  }
});

test("横長、縦長、正方形と画面のままのすべてで、端と後列まで写真に入れる",()=>{
  for(const aspect of [320/568,390/844,16/9,844/390]){
    for(const format of ["original",...Object.keys(photoRatios)]){
      for(const line of ["row","pair","arc"]){
        const positions=portraitPositions(8,line),cam={aspect,fov:58,zoom:1.1};
        const d=portraitDistance(positions,cam,format);
        assert.ok(Number.isFinite(d));
        const ratio=photoRatios[format]||aspect;
        for(const {x,z,lift} of positions){
          const half=(d-z)*Math.tan(cam.fov*Math.PI/360)/cam.zoom;
          assert.ok(Math.abs(x)+.55 < half*Math.min(aspect,ratio));
          assert.ok(1.46+lift < half*Math.min(1,aspect/ratio));
        }
      }
    }
  }
});

test("名札は重ねず、頭上に足りなければ写真の下へ。名前を出さないときには余白を足さない",()=>{
  const w=1000,h=562;
  assert.deepEqual(portraitLabels([],w,h),{labels:[],extra:0});
  const names=Array.from({length:2},(_,i)=>({name:"白樺並木で遊ぶ人"+i,x:220+560*i,y:259,em:9}));
  for(const y of [259,31]){
    const {extra,labels}=portraitLabels(names.map(o=>({...o,y})),w,h);
    assert.equal(extra>0,y===31);
    assert.deepEqual(labels.map(r=>r.name),names.map(r=>r.name));
    for(const [i,a] of labels.entries()){
      assert.ok(a.x>=0&&a.x+a.width<=w&&a.y>=0&&a.y+a.height<=h+extra);
      assert.ok(extra ? a.y>=h : a.y+a.height<y);
      for(const b of labels.slice(i+1)){
        assert.ok(a.x+a.width<b.x || b.x+b.width<a.x || a.y+a.height<b.y || b.y+b.height<a.y);
      }
    }
  }
});

test("後列まで重なる8人分の名札は、文字を潰さず撮影範囲の外へ並べる",()=>{
  const names=Array.from({length:8},(_,i)=>({name:"白樺並木を歩く観察仲間"+i,x:102+i*107,y:i<4?308:187,em:12}));
  const {labels,extra}=portraitLabels(names,1000,1300);
  assert.ok(extra>0);
  assert.deepEqual(labels.map(l=>l.name),names.map(l=>l.name));
  assert.equal(labels[0].y,labels[3].y);
  assert.equal(labels[0].x,labels[4].x);
  for(const a of labels)assert.ok(a.y>=1300&&a.y+a.height<=1300+extra&&a.font>=18);
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {packPattern} from "./blender/pattern-code.mjs";
import {readPattern} from "../src/characters/pattern-code.js";

test("型紙の圧縮で位置・糸の色・面の向きを一つも変えない",()=>{
  for(const n of [3,251,256,257,932,65535]){
    const points=Array.from({length:n},(_,i)=>[i%2?-31896:31895,((i*977)%65536)-32768,-i%2048||0,i%16,(12*i+7)%256]);
    const faces=[0,1,n-1,n-1,1,0,2,0,1];
    const {coords,faces:out,color,shade}=readPattern(packPattern(points,faces));
    assert.deepEqual([...out],faces);
    assert.equal(coords.length,3*n);
    assert(points.every(([x,y,z,c,v],i)=>coords[3*i]===x&&coords[3*i+1]===y&&coords[3*i+2]===z&&color[i]===c&&shade[i]===v));
  }
});
test("型紙の途中切れや不正な面は読み込まない",()=>{
  assert.throws(()=>readPattern("AAAA"),/大きさ/);
  assert.throws(()=>readPattern(packPattern([[0,0,0,0,0]],[0,0,9])),/面/);
});

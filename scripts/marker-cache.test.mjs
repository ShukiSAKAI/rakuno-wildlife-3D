import test from "node:test";
import assert from "node:assert/strict";
import { markerCache } from "../src/observations/marker-cache.js";
import { PHOTO } from "../src/observations/marker-photo.js";

const o=(id,url=id)=>({id,photo:"/photos/"+url+"/small.jpg"});
function yard() {
  let now=10,live=0;
  const requests=[];
  const image=()=>{
    const img={removeAttribute(name){delete this[name];}};
    requests.push(img);
    return img;
  };
  const pool=markerCache((o,img)=>{
    live++;
    return {image:{width:320,height:320},id:o.id,img,dispose(){live--;}};
  },{touch:true,image,clock:()=>now});
  function turn(...rows) {
    const views=rows.map(r=>pool.pick(r));
    pool.finish();
    return views;
  }
  return {requests,turn,preview:pool.preview,advance:n=>now+=n,live:()=>live};
}
test("a thumbnail coming in after a move stays available without a board",()=>{
  const {turn,requests,live,preview}=yard();
  const [a]=turn(o(1));turn();
  const img=requests[0];
  img.onload();
  assert.equal(live(),0);
  assert.equal(a.preview,img);
  assert.equal(preview(1),img);
  const [b]=turn(o(1));
  assert.equal(live(),1);
  assert.equal(b.texture.img,img);
  assert.equal(requests.length,1);
  assert.equal(a,b);
  assert.equal(img.onload,null);
});
test("a failed placeholder retries without an endless request loop",()=>{
  const {turn,requests,advance,live}=yard();
  const [failed]=turn(o(1));
  requests[0].onerror();
  assert.equal(failed.texture.img,null);
  assert.equal(live(),1);
  advance(44999);
  assert.equal(turn(o(1))[0],failed);
  assert.equal(requests.length,1);
  advance(1);
  const [fresh]=turn(o(1));
  assert.notEqual(fresh,failed);
  assert.equal(failed.texture,null);
  assert.equal(live(),0);
  requests[1].onload();
  assert.equal(fresh.preview,requests[1]);
  assert.equal(live(),1);
});
test("on changing a photo the old response cannot repaint the marker",()=>{
  const {turn,requests,live}=yard();
  const [old]=turn(o(4,2));
  const late=requests[0].onload;
  const [updated]=turn(o(4,3));
  assert.equal(requests[0].src,undefined);
  late();
  assert.equal(live(),0);
  requests[1].onload();
  assert.equal(live(),1);
  assert.equal(updated.texture.img,requests[1]);
  assert.equal(old.preview,null);
});
test("a full set of nearby fronts and backs remains intact while old canvases are released",()=>{
  const {turn,requests,live}=yard();
  const v=Array.from({length:PHOTO.max+6},(_,i)=>o(i+1));
  const active=turn(...v);
  requests.forEach(img=>img.onload());
  const first=active[0].texture;
  active[0].status="marked";
  for(let n=0;n<PHOTO.cache*2;n++){
    turn(...v.slice(1),o(n+100));
    requests.at(-1).onload();
    assert.ok(live()<=PHOTO.max+12);
    assert.ok(active.slice(1).every(a=>a.texture?.image.width===320&&a.preview));
    if(n===10){
      assert.equal(first.image.width,0);
      assert.equal(active[0].status,null);
      assert.equal(turn(...v)[0].texture.img,requests[0]);
    }
  }
  turn();
  assert.equal(live(),6);
  assert.equal(turn(o(1))[0].preview,null);
});
test("a late response for an evicted request cannot attach to a new one",()=>{
  const {turn,requests,live}=yard();
  turn(o(0));
  const late=requests[0].onload;
  for(let n=1;n<=PHOTO.cache;n++)turn(o(n));
  assert.equal(requests[0].onload,null);
  const [last]=turn(o(0));
  late();assert.equal(live(),0);assert.equal(last.texture,null);
  requests.at(-1).onload();assert.equal(live(),1);
});

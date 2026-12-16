import test from "node:test";
import assert from "node:assert/strict";
import { createPhotoShelf, warmPhoto, showWalkPhoto, photoSize, showDetailPhoto, canvasPhoto } from "../src/walk/walk-photos.js";

test("写真札には通常表示と別のキャッシュを使い、ローカル素材や署名つきのURLは変更しない",()=>{
  const url="https://inaturalist-open-data.s3.amazonaws.com/photos/17/small.jpg";
  assert.notEqual(canvasPhoto(url),url);
  assert.equal(canvasPhoto(canvasPhoto(url)),canvasPhoto(url));
  assert.equal(canvasPhoto("/small.jpg"),"/small.jpg");
  assert.equal(canvasPhoto(url+"?token=1"),url+"?token=1");
});

function images() {
  const requests=[];
  const make=()=>{
    const el={
      getAttribute(k) { return this[k]; },
      removeAttribute(k) { delete this[k]; },
      done() { this.naturalWidth=500; this.onload?.(); },
      decode: async()=>{}
    };
    requests.push(el);
    return el;
  };
  return {requests,make};
}

test("同じ写真の読み込みを共用し、表示するときだけ優先度を上げる",async()=>{
  const {requests,make}=images(), shelf=createPhotoShelf(make);
  const pending=shelf.prepare("a");
  assert.equal(pending,shelf.prepare("a",true));
  assert.equal(requests.length,1);
  assert.equal(requests[0].fetchPriority,"high");
  requests[0].done();
  assert.equal(shelf.ready("a"),undefined);
  assert.equal(await pending,requests[0]);
  assert.equal(shelf.ready("a"),requests[0]);
});
test("先読みは3件まで。表示中の写真を優先し、失敗したら再試行できる",async()=>{
  const {requests,make}=images(), shelf=createPhotoShelf(make);
  const pending=["a","b","c"].map(k=>shelf.prepare(k));
  assert.equal(await shelf.prepare("d"),null);
  const urgent=shelf.prepare("d",true);
  requests[3].onerror();
  assert.ok(!await urgent);
  const retry=shelf.prepare("d",true);
  for(const img of requests) img.done();
  await Promise.all(pending);
  assert.equal(await retry,requests[4]);
  for(let k=0;k<14;k++){
    const p=shelf.prepare(String(k));
    requests.at(-1).done();
    await p;
  }
  assert.ok(!shelf.ready("a"));
  assert.ok(shelf.ready("13"));
});
test("通信が遅くても連続で開いた写真を14枚までに抑え、同じ写真を読み直せる",async()=>{
  const {requests,make}=images(), shelf=createPhotoShelf(make);
  const pending=Array.from({length:50},(_,i)=>shelf.prepare(String(i),true));
  assert.equal(requests.filter(img=>img.onload).length,14);
  for(const img of requests) img.done();
  const result=await Promise.all(pending);
  assert.equal(result.filter(Boolean).length,14);
  assert.equal(shelf.ready("49"),requests[49]);
  assert.ok(!shelf.ready("0"));
  const retry=shelf.prepare("0",true);
  requests.at(-1).done();
  assert.equal(await retry,requests[50]);
});

test("写真の大きさを切り替えても拡張子や引数は維持する",()=>{
  assert.equal(photoSize("/a/small.jpeg?q=1","medium"),"/a/medium.jpeg?q=1");
  assert.equal(photoSize("/b/medium.png","large"),"/b/large.png");
  assert.equal(photoSize("/no-photo.webp","large"),"/no-photo.webp");
  assert.equal(photoSize(null,"large"),"");
});
test("遅れて届いた写真は、次の生き物にも閉じた拡大画面にも出さない",async t=>{
  const {requests,make}=images();
  const original=globalThis.Image;
  globalThis.Image=function(){return make();};
  t.after(()=>{if(original) globalThis.Image=original;else delete globalThis.Image;});
  const slot=make(), a="/1/small.jpg", b="/2/small.jpg";
  showWalkPhoto(slot,a);
  showWalkPhoto(slot,b);
  assert.equal(slot.src,b);
  requests[1].done();
  await warmPhoto(a);
  assert.equal(slot.src,b);
  requests[2].done();
  await warmPhoto(b);
  assert.equal(slot.src,"/2/medium.jpg");
  showWalkPhoto(slot,b,"large");
  slot.removeAttribute("src");
  requests[3].done();
  await warmPhoto(b,"large");
  assert.ok(!slot.src);
});
test("印から開くときは元の写真をすぐ見せ、大きい写真の表示後に外す",()=>{
  const {make}=images(), el=make(), preview=make();
  let layer;
  el.parentElement={querySelector:()=>layer};
  el.after=img=>{layer=img;};
  preview.remove=()=>{layer=null;};
  preview.src="/3/small.jpg";
  preview.done();
  showDetailPhoto(el,preview.src,preview);
  assert.equal(layer,preview);
  assert.equal(el.src,"/3/medium.jpg");
  el.done();
  assert.equal(layer,null);
  showDetailPhoto(el,null);
  assert.ok(!el.src);
});
test("全画面の記録は印から大きな写真に切り替え、次の記録に前の写真を残さない",async t=>{
  const {requests,make}=images();
  const original=globalThis.Image;
  globalThis.Image=function(){return make();};
  t.after(()=>{if(original) globalThis.Image=original;else delete globalThis.Image;});
  const el=make(), url="/4/small.jpg";
  el.parentElement={querySelector:()=>null};
  showDetailPhoto(el,url,null,"large");
  assert.equal(el.src,url);
  requests.at(-1).done();
  await warmPhoto(url,"large");
  assert.equal(el.src,"/4/large.jpg");
  const next="/5/small.jpg";
  showDetailPhoto(el,next,null,"large");
  showDetailPhoto(el,null);
  requests.at(-1).done();
  await warmPhoto(next,"large");
  assert.ok(!el.src);
});

test("印の画像が別の記録なら表示せず、失敗を伝えて再試行できる",()=>{
  const {make}=images(), el=make(), wrong=make(), states=[];
  el.parentElement={querySelector:()=>null};
  wrong.src="/other/small.jpg";
  wrong.done();
  const show=()=>showDetailPhoto(el,"/retry/small.jpg",wrong,"small",s=>states.push(s));
  show();
  el.onerror();
  show();
  el.done();
  assert.deepEqual(states,["loading","failed","loading","ready"]);
});

test("印が表示できているときは拡大画像が届かなくてもエラーで覆わない",()=>{
  const {make}=images(), el=make(), preview=make(), states=[];
  let layer;
  el.parentElement={querySelector:()=>layer};
  el.after=img=>{layer=img;};
  preview.src="/preview/small.jpg";
  preview.done();
  showDetailPhoto(el,preview.src,preview,"medium",s=>states.push(s));
  el.onerror();
  el.onerror();
  assert.equal(layer,preview);
  assert.deepEqual(states,["preview"]);
});

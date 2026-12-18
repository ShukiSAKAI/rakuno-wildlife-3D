// 通信の代役で、ポスター以外の写真を取りに行かずに確認する。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const code=readFileSync(new URL("../sw-photos.js",import.meta.url),"utf8");
const photo=(n=123)=>`https://inaturalist-open-data.s3.amazonaws.com/photos/${n}/medium.jpg?view=exhibit`;
function board(){
  const hooks={},photos=new Map(),requests=[];
  const cache={
    match:req=>photos.get(req.url)?.clone(),keys:()=>[...photos.keys()],
    delete:key=>photos.delete(key.url??key),put:(q,r)=>photos.set(q.url,r),
  };
  let status=200;
  runInNewContext(code,{
    self:{addEventListener:(key,f)=>{hooks[key]=f;}},
    caches:{open:async()=>cache},Response,
    fetch:async req=>{
      requests.push(req.url);
      if(!status)throw Error("offline");
      return new Response("photo",{status,headers:{"content-type":"image/jpeg"}});
    },
  });
  async function request(url=photo(),options={}){
    let reply=null;
    const promises=[];
    hooks.fetch({request:{url,destination:"image",method:"GET",...options},
      respondWith:p=>{reply=p;},waitUntil:p=>promises.push(p)});
    await Promise.all(promises);
    return reply;
  }
  return {requests,request,photos,setStatus:s=>{status=s;}};
}
test("企画展で実際に開いた写真だけを、1回の通信で保存する",async()=>{
  const t=board();
  assert.equal(await t.request(photo().split("?")[0]),null);
  assert.equal(await t.request(photo(),{destination:"script"}),null);
  assert.equal(await t.request(photo(),{method:"POST"}),null);
  assert.equal(await t.request(photo().replace("medium","small")),null);
  assert.equal(await t.request(photo()+"&query=1"),null);
  assert.equal(await t.request(photo().replace(".com/",".com.invalid/")),null);
  assert.equal(t.requests.length,0);
  assert.equal((await t.request()).status,200);
  assert.equal(t.requests.length,1);
  assert.equal(t.photos.size,1);
});
test("通信断のときは保存した写真を使い、掲載を取り下げたものは残さない",async()=>{
  for(const status of [401,403,404,410]){
    const t=board();
    await t.request();
    t.setStatus(0);
    assert.equal(await (await t.request()).text(),"photo");
    assert.equal((await t.request(photo(7))).type,"error");
    t.setStatus(status);
    assert.equal((await t.request()).status,status);
    assert.equal(t.photos.size,0);
    t.setStatus(0);
    assert.equal((await t.request()).type,"error");
  }
});
test("同時に開いても保管は200枚以内",async()=>{
  const t=board();
  await Promise.all(Array.from({length:207},(_,i)=>t.request(photo(i+1))));
  assert.equal(t.photos.size,200);
  assert.equal(t.requests.length,207);
  assert(!t.photos.has(photo(7)));
  assert(t.photos.has(photo(8)));
});

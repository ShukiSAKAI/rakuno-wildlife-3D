// 企画展を開いて実際に読み込んだ写真だけを残す。ゲーム本体の更新には関与しない。
// 一覧や新着の確認では写真に触れない。保存のために同じ写真をもう一度取りに行かない。
const CACHE = "exhibit-photos-v1", MAX = 200;
const isPhoto = url => /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/medium\.(?:jpe?g|png|webp)\?view=exhibit$/i.test(url);
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

let writing=Promise.resolve();
async function retain(key, copy){
  const c=await caches.open(CACHE);
  await c.put(key,copy);
  const keys=await c.keys();
  for(const old of keys.slice(0,Math.max(0,keys.length-MAX)))await c.delete(old);
}

self.addEventListener("fetch", e => {
  const q=e.request;
  if(q.method!=="GET" || q.destination!=="image" || !isPhoto(q.url))return;
  // オフラインのときだけ保存版を返す。404や掲載取り下げを古い写真で補わない。
  const online=fetch(q);
  const reply=online.catch(async()=>{
    const c=await caches.open(CACHE);
    return (await c.match(q)) || Response.error();
  });
  e.waitUntil(online.then(r=>{
    if([401,403,404,410].includes(r.status)){
      writing=writing.then(async()=>{const c=await caches.open(CACHE);await c.delete(q);}).catch(()=>{});
      return writing;
    }
    if(!r.ok || r.type==="opaque" || !r.headers.get("content-type")?.startsWith("image/"))return;
    const copy=r.clone();
    writing=writing.then(()=>retain(q,copy)).catch(()=>{});
    return writing;
  }).catch(()=>{}));
  e.respondWith(reply);
});

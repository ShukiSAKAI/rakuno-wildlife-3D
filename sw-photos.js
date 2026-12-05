// 写真の保存係（サービスワーカー）: 企画展で読みこんだ観察写真だけを残し、つながらないときも見返せるようにする。
// ゲームの本体のファイル（html・js・css など）は扱わない（古い版が残って更新されない事故を防ぐため）。
// ページから { t: "keep", urls } を受け取った写真だけを残す。残すのは200枚まで（古いものから消す）。
const CACHE = "exhibit-photos-v1", MAX = 200;
const isPhoto = (url) => /^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\/photos\//.test(url);

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  if (e.data?.t !== "keep" || !Array.isArray(e.data.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const url of e.data.urls.slice(0, MAX)) {
      if (typeof url !== "string" || !isPhoto(url) || (await c.match(url))) continue;
      try { const r = await fetch(url, { mode: "no-cors" }); await c.put(url, r); } catch { /* つながらないときは残さない */ }
    }
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX))) await c.delete(k);
  })());
});

// 残してある写真だけ、ネットにつながらないときに出す（ふだんはネットから読む）
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !isPhoto(e.request.url)) return;
  e.respondWith(fetch(e.request).catch(async () => (await caches.open(CACHE)).match(e.request.url) || Response.error()));
});

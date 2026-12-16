// 散歩で次に見る写真だけを先読みする。3D の台紙と違い、画面用の画像は描画に使わない。
export function photoSize(url, size) {
  return url?.replace(/\/(small|medium|large)\.(?=jpe?g|png|webp)/i, "/" + size + ".") || "";
}

// 同じ一枚を先に通常の img で表示すると、描画の許可が付かない応答が再利用されることがある。
// 3D の札同士だけで同じキャッシュを使い、出典や写真そのものの URL は変えない。
export function canvasPhoto(url) {
  return /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/small\.\w+$/i.test(url)
    ? url+"?view=card" : url;
}

// 先読みを近い数枚に絞る。表示中の写真は、離れても読み込みの取り消し対象にしない。
export function createPhotoShelf(make = () => new Image()) {
  const cache = new Map();
  const limit = 14;
  const ready = url => cache.get(url)?.image;
  function prepare(url, urgent = false) {
    if (!url) return Promise.resolve(null);
    const old = cache.get(url);
    if (old) {
      cache.delete(url);
      cache.set(url, old);
      if (urgent) old.request.fetchPriority = "high";
      return old.promise;
    }
    if (!urgent && [...cache.values()].filter(e => !e.settled).length >= 3) return Promise.resolve(null);
    if (cache.size >= limit) {
      // 画面の img とは別の先読み用画像だけを整理する。通信が詰まったときも待ち続けない。
      const entries = [...cache.values()];
      const oldest = entries.find(e => e.settled) || entries.find(e => e.request.fetchPriority === "low") || entries[0];
      if (oldest.settled) cache.delete(oldest.url);
      else oldest.cancel();
    }
    const request = make();
    const item = {request,url};
    cache.set(url, item);
    item.promise = new Promise(resolve => {
      function finish(ok) {
        if (item.settled) return;
        item.settled = true;
        item.cancel = null;
        request.onload = request.onerror = null;
        if (ok) item.image = request;
        else if (cache.get(url) === item) cache.delete(url);
        resolve(item.image);
      }
      item.cancel = () => {
        finish(false);
        request.removeAttribute("src");
      };
      request.onload = () => {
        if (!request.decode) return finish(true);
        request.decode().then(() => finish(true), () => finish(request.naturalWidth > 0));
      };
      request.onerror = () => finish(false);
      request.fetchPriority = urgent ? "high" : "low";
      request.src = url;
    });
    return item.promise;
  }
  return { prepare, ready };
}
const shelf = createPhotoShelf();
export const warmPhoto = (url, size = "medium", urgent = false) => shelf.prepare(photoSize(url, size), urgent);

// 先に見えている同じ写真を残したまま、高解像度版の準備ができてから切り替える。
const pending = new WeakMap();
export function showWalkPhoto(el, url, size = "medium", fallback = url) {
  const target = photoSize(url, size);
  const token = {};
  pending.set(el, token);
  el.removeAttribute("srcset");
  if (!target) { el.removeAttribute("src"); return; }
  const previous = shelf.ready(target) || shelf.ready(photoSize(url, "medium"));
  const first = previous?.src || fallback || url;
  el.src = first;
  if (target === first) return;
  warmPhoto(url, size, true).then(img => {
    if (img && token === pending.get(el) && el.getAttribute("src") === first) el.src = img.src;
  });
}

// すでに描いた印の画像を一時的に重ねる。写真を続けて開いても前の一枚は残さない。
export function showDetailPhoto(el, url, preview, size = "medium", onState = () => {}) {
  el.parentElement.querySelector(".d-preview")?.remove();
  el.onload = el.onerror = null;
  el.removeAttribute("src");
  if (!url) { pending.delete(el); onState("empty"); return; }
  const matched = preview?.naturalWidth && preview.getAttribute("src") === canvasPhoto(url);
  if (matched) {
    preview.className = "d-preview";
    preview.alt = "";
    el.after(preview);
  }
  onState(matched ? "preview" : "loading");
  el.onload = () => {
    if (!el.naturalWidth) return;
    if (matched) preview.remove();
    onState("ready");
  };
  el.onerror = () => {
    if (el.getAttribute("src") === url) {
      if (!matched) onState("failed");
      return;
    }
    el.src = url;
  };
  showWalkPhoto(el, url, size, matched ? photoSize(url, "medium") : url);
}

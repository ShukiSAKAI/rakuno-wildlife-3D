// 写真だけを動かす。ページの倍率や散歩中のカメラには触れない。
import { showWalkPhoto, photoSize } from "../walk/walk-photos.js";
const dialog = document.querySelector("#photo-zoom");
const source = document.querySelector("#d-photo");
const stage = dialog.querySelector(".zoom-stage"), image = stage.querySelector("img");
const close = dialog.querySelector("[autofocus]");
const [minus, reset, plus] = dialog.querySelectorAll("footer button");
const fingers = new Map();
const info = dialog.querySelector(".zoom-info"), status = dialog.querySelector(".zoom-status");
const retry = status.querySelector("button");
let sourceOf = () => "";
// 元の写真と出典の対応だけを参照する。クイズなどで伏せた名前は呼び出し元のまま。
export function usePhotoSources(records, credit) {
  sourceOf = url => {
    const small = photoSize(url, "small");
    const record = records.find(o => o.photo && photoSize(o.photo, "small") === small);
    return record ? credit(record) : "";
  };
}
let scale = 1, x = 0, y = 0;
const clamp = (n, range) => Math.max(-range, Math.min(range, n));
function draw() {
  x = clamp(x, Math.max(0, (image.offsetWidth * scale - stage.clientWidth) / 2));
  y = clamp(y, Math.max(0, (image.offsetHeight * scale - stage.clientHeight) / 2));
  image.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  reset.textContent = Math.round(scale * 100) + "%";
  reset.setAttribute("aria-label", reset.textContent + "・全体を表示");
  minus.disabled = scale <= 1;
  plus.disabled = scale >= 8;
}
function fit() {
  if (!dialog.open || !image.naturalWidth) return;
  status.hidden = true;
  image.style.visibility = "";
  dialog.querySelector("footer").hidden = false;
  const ratio = Math.min(stage.clientWidth / image.naturalWidth, stage.clientHeight / image.naturalHeight);
  image.style.width = image.naturalWidth * ratio + "px";
  image.style.height = image.naturalHeight * ratio + "px";
  draw();
}
function zoom(factor, cx = 0, cy = 0) {
  const next = Math.min(8, Math.max(1, scale * factor));
  x = cx + (x - cx) * next / scale;
  y = cy + (y - cy) * next / scale;
  scale = next;
  draw();
}
export function openPhotoZoom(photo, name, captionOnly) {
  if (dialog.open || !photo?.getAttribute("src")) return;
  // スマホの記録では横長の写真がすでに画面幅いっぱいなので、一段拡大して開く。
  scale = photo.closest("body.touch #detail.walk-detail") ? 1.5 : 1;
  x = y = 0;
  image.alt = name || "写真";
  info.open = false;
  info.querySelector("summary span").textContent = info.querySelector("strong").textContent = image.alt;
  const fallback = photo.currentSrc || photo.src;
  // クイズの出題中も撮影者と利用条件を出す。記録名の分かるリンクは解答後に戻す。
  const credit=info.querySelector("p");
  if (captionOnly!=null) credit.textContent=captionOnly;
  else credit.innerHTML=sourceOf(fallback);
  function loading(failed = false) {
    image.style.visibility = "hidden";
    dialog.querySelector("footer").hidden = true;
    retry.hidden = !failed;
    status.hidden = false;
    status.querySelector("span").textContent = failed ? "写真を読み込めませんでした" : "写真を読み込み中";
  }
  function load() {
    loading();
    image.onload = fit;
    image.onerror = () => { if (dialog.open) loading(true); };
    showWalkPhoto(image, fallback, "large", fallback);
  }
  retry.onclick = load;
  dialog.showModal();
  load();
  if (image.complete && image.naturalWidth) fit();
}
source.onclick = () => openPhotoZoom(source, document.querySelector("#d-name").textContent);
source.onkeydown = e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); source.click(); }
};
new ResizeObserver(fit).observe(stage);
close.onclick = dialog.querySelector(".zoom-back").onclick = () => dialog.close();
dialog.addEventListener("keydown", e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  if (e.code === "Backspace" || e.code === "Escape") {
    e.preventDefault();
    if (e.repeat) return;
    if (info.open) { info.open = false; info.querySelector("summary").focus(); }
    else dialog.close();
    return;
  }
  if (!status.hidden || info.open) return;
  if (e.key === "+" || e.key === "=") zoom(1.5);
  else if (e.key === "-") zoom(1 / 1.5);
  else if (e.key === "0") zoom(1 / scale);
  else if (e.key === "ArrowUp") { y += 48; draw(); }
  else if (e.key === "ArrowDown") { y -= 48; draw(); }
  else if (e.key === "ArrowLeft") { x += 48; draw(); }
  else if (e.key === "ArrowRight") { x -= 48; draw(); }
  else return;
  e.preventDefault();
});
dialog.onclose = () => {
  if (dialog.open) return;
  fingers.clear();
  image.onload = image.onerror = retry.onclick = null;
  showWalkPhoto(image, "");
};
minus.onclick = () => zoom(1/1.5);
plus.onclick = () => zoom(1.5);
reset.onclick = () => zoom(1/scale);
for (const event of ["keydown","pointerdown","click","touchstart","mousedown","wheel"]) dialog.addEventListener(event, e => e.stopPropagation());
stage.onwheel = e => {
  e.preventDefault(); e.stopPropagation();
  if (!status.hidden) return;
  const r = stage.getBoundingClientRect();
  zoom(Math.exp(-e.deltaY*.002), e.clientX-r.x-r.width/2, e.clientY-r.y-r.height/2);
};
function grip() {
  const [a,b=a] = fingers.values();
  return [(a.clientX+b.clientX-stage.clientWidth)/2, (a.clientY+b.clientY-stage.clientHeight)/2,
    Math.max(1, Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
}
stage.onpointerdown = e => {
  if (!status.hidden || fingers.size >= 2) return;
  info.open = false;
  if (e.isTrusted) stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);
};
stage.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return;
  const [u,v,d] = grip();
  fingers.set(e.pointerId,e);
  const [a,b,r] = grip();
  x += a-u; y += b-v;
  zoom(r/d,a,b);
};
stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = e => fingers.delete(e.pointerId);

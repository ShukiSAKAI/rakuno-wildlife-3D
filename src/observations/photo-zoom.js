// 写真だけを動かす。ページの倍率や散歩中のカメラには触れない。
import { showWalkPhoto } from "../walk/walk-photos.js";
const dialog = document.querySelector("#photo-zoom");
const source = document.querySelector("#d-photo");
const stage = dialog.querySelector(".zoom-stage"), image = stage.querySelector("img");
const close = dialog.querySelector("[autofocus]");
const [minus, reset, plus] = dialog.querySelectorAll("footer button");
const fingers = new Map();
let scale = 1, x = 0, y = 0;
const clamp = (n, range) => Math.max(-range, Math.min(range, n));
function draw() {
  x = clamp(x, Math.max(0, (image.offsetWidth * scale - stage.clientWidth) / 2));
  y = clamp(y, Math.max(0, (image.offsetHeight * scale - stage.clientHeight) / 2));
  image.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  reset.textContent = Math.round(scale * 100) + "%";
}
function fit() {
  if (!dialog.open || !image.naturalWidth) return;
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
export function openPhotoZoom(photo, name) {
  if (dialog.open || !photo?.src) return;
  // スマホの記録では横長の写真がすでに画面幅いっぱいなので、一段拡大して開く。
  scale = photo.closest("body.touch #detail.walk-detail") ? 1.5 : 1;
  x = y = 0;
  image.alt = name;
  const fallback = photo.currentSrc || photo.src;
  image.onload = fit;
  showWalkPhoto(image, fallback, "large", fallback);
  dialog.showModal();
  fit();
}
source.onclick = () => openPhotoZoom(source, document.querySelector("#d-name").textContent);
source.onkeydown = e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); source.click(); }
};
new ResizeObserver(fit).observe(stage);
close.onclick = dialog.querySelector(".zoom-back").onclick = () => dialog.close();
dialog.addEventListener("keydown", e => {
  if (e.code !== "Backspace" && e.code !== "Escape") return;
  e.preventDefault();
  if (!e.repeat) dialog.close();
});
dialog.onclose = () => { fingers.clear(); image.onerror = null; image.removeAttribute("src"); };
minus.onclick = () => zoom(1/1.5);
plus.onclick = () => zoom(1.5);
reset.onclick = () => zoom(1/scale);
for (const event of ["keydown","pointerdown","click","touchstart","mousedown","wheel"]) dialog.addEventListener(event, e => e.stopPropagation());
stage.onwheel = e => {
  e.preventDefault(); e.stopPropagation();
  zoom(Math.exp(-e.deltaY*.002), e.clientX-stage.clientWidth/2, e.clientY-stage.clientHeight/2);
};
function grip() {
  const [a,b=a] = fingers.values();
  return [(a.clientX+b.clientX-stage.clientWidth)/2, (a.clientY+b.clientY-stage.clientHeight)/2,
    Math.max(1, Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
}
stage.onpointerdown = e => {
  if (fingers.size >= 2) return;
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

// ボタンなどのアイコン。
// ・操作のボタン: Streamline（https://www.streamlinehq.com/、CC BY 4.0）。Iconify（https://iconify.design/）から取り出した
// ・動物・生き物: ICOOON MONO（https://icooon-mono.com/、TopeconHeroes）。素材そのものの再配布は禁止なので、
//   このファイルには入れない。scripts/build-icooon.mjs で小さな画像にして混ぜたもの（assets/m.dat）を、表示するときだけ元に戻す
//名前 → [横, 縦, 中身, 出どころ]
// 使い方: icon("info") で <svg> の文字列を返す。HTML に data-icon="info" と書いた要素には、読み込んだときに自動で入れる。
export const ICONS = {
  info: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13M5.5 10h3\"/><path d=\"M7 10V6.5H6m1-2.25a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5\"/></g>", "streamline:information-circle"],
  jump: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 13.5V.5M10.5 4L7 .5L3.5 4\"/>", "streamline:arrow-up-1"],
  land: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4 6.5l3 3l3-3m-3-6v9m-3.5 4h7\"/>", "streamline:arrow-down-2"],
  view: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10.15 8.063l-.841.636l-.636-.841\"/><path d=\"M9.262 8.636a2.58 2.58 0 0 0-3.25-3.585M3.795 6.865l.84-.635l.636.84\"/><path d=\"M4.682 6.293a2.58 2.58 0 0 0 3.25 3.585\"/><path d=\"M13.5 4.5a1 1 0 0 0-1-1h-2L9 1.5H5l-1.5 2h-2a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1z\"/></g>", "streamline:video-swap-camera"],
  play: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.436 12.33a1.14 1.14 0 0 0 .63 1a1.24 1.24 0 0 0 1.22 0l8.65-5.35a1.11 1.11 0 0 0 0-2L3.286.67a1.24 1.24 0 0 0-1.22 0a1.14 1.14 0 0 0-.63 1z\"/>", "streamline:button-play"],
  walk: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M12.75 2.991a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 0 0-4.5 0m3.592 18.079l-3.1-6.2a3 3 0 0 1-.145-2.341l1.068-3.039a1.5 1.5 0 1 0-2.829-1l-4.5 12.75a1.5 1.5 0 0 0 2.829 1l1.617-4.582l2.376 4.754a1.5 1.5 0 1 0 2.684-1.342\"/>", "streamline-ultimate:walking-1"],
  run: [24, 24, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"><path d=\"M14.25 11.25V.75l4.5 3.75l-4.5 3\"/><path d=\"M11.25 3.75h-.75a9.75 9.75 0 0 0 0 19.5h12.75m0-19.5H21\"/><path d=\"M23.25 11.25H10.5a2.25 2.25 0 0 0 0 4.5h12.75M20.786 7.5H18.75m-10.106.3a6.1 6.1 0 0 0-2.436 1.512M4.68 12.066a5.85 5.85 0 0 0 0 2.868m1.528 2.754A6.1 6.1 0 0 0 8.644 19.2m3.158.3H14.7m3.188 0h2.898\"/></g>", "streamline-ultimate:athletics-running-1"],
  whistle: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.25 13.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5\"/><path d=\"M6.75 11V.5a5.5 5.5 0 0 1 5.5 5.5\"/></g>", "streamline:music-note-1"],
  call: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m7.182 3.747l3.857 6.681m-.202-.351l-9.51 2.209L.72 11.23l6.667-7.132\"/><path d=\"m3.396 11.805l.524.907a1.421 1.421 0 1 0 2.455-1.433l-.084-.145m1.153-9.297V.583m4.803 6.057H13.5m-12.111 0h1.253m.519-4.283l.886.887m6.793 0l.886-.887\"/></g>", "streamline:announcement-megaphone"],
  tour: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.25 2.75h1.61a.49.49 0 0 1 .48.38l.51 2l5-1a3.69 3.69 0 0 1 4.4 3.59a1 1 0 0 1-1 1h-4.4l-1 1.58a2 2 0 0 1-1.68.92h-1.1a.5.5 0 0 1-.44-.73l.88-1.74H1.75a1 1 0 0 1-1-1v-4.5a.5.5 0 0 1 .5-.5\"/>", "streamline:airplane"],
  gesture: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.044 3.938a2.86 2.86 0 0 0-.546-1.508m-9.081-.866A2.86 2.86 0 0 1 4.644.531m-1.476 11.48l-.345-.393A6 6 0 0 1 1.71 9.762l-.688-1.835A1.11 1.11 0 0 1 1.38 6.66v0a1.113 1.113 0 0 1 1.706.429l.58 1.325c.436.116 1.433.57 1.943 1.452\"/><path d=\"M3.666 8.416L5.123 2.98c.161-.6.778-.957 1.38-.796v0c.6.16.956.778.795 1.379l-.874 3.262l1.224-4.567c.16-.6.778-.957 1.379-.796v0c.6.16.957.778.796 1.378l-1.34 5.003l.757-2.828c.161-.6.778-.957 1.379-.796v0c.6.161.957.779.796 1.38l-1.709 6.376a2 2 0 0 1-.932 1.215l-.385.222\"/></g>", "streamline:waving-hand"],
  chat: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M4.145 12.84a6.5 6.5 0 1 0-2.556-2.238m2.556 2.239L.5 13.5l1.089-2.897m2.556 2.238l.005-.001m-2.561-2.237l.001-.003\"/>", "streamline:chat-bubble-oval"],
  talk: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7.002 7.25a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m-2.75.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m5.5.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 1 0 0-.5\"/><path d=\"M6.998.56a6.44 6.44 0 0 0-5.36 10.007L.558 13.44l3.617-.654A6.44 6.44 0 1 0 6.998.56\"/></g>", "streamline:chat-bubble-typing-oval"],
  paw: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.5 9.5c.552 0 1-.672 1-1.5s-.448-1.5-1-1.5s-1 .672-1 1.5s.448 1.5 1 1.5m3-4.5c.552 0 1-.672 1-1.5S5.052 2 4.5 2s-1 .672-1 1.5s.448 1.5 1 1.5m5 0c.552 0 1-.672 1-1.5S10.052 2 9.5 2s-1 .672-1 1.5s.448 1.5 1 1.5m3 4.5c.552 0 1-.672 1-1.5s-.448-1.5-1-1.5s-1 .672-1 1.5s.448 1.5 1 1.5M10 10c0 1.38-1.62 2-3 2s-3-.62-3-2s1-3.5 3-3.5s3 2.12 3 3.5\"/>", "streamline:pet-paw"],
  photo: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1.5 13.5h11a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1h-11a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1\"/><path d=\"m1.75 13.5l7.3-6.88a.5.5 0 0 1 .64 0l3.81 2.73M4.5 6a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3\"/></g>", "streamline:landscape-2"],
  menu: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M2.25.753h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5m0 9h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5m0 9h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5\"/>", "streamline-ultimate:navigation-menu-1"],
  fullscreen: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11.5.5h1a1 1 0 0 1 1 1v1m-13 0v-1a1 1 0 0 1 1-1h1m3 0h3m5 5v3m-13-3v3m11 5h1a1 1 0 0 0 1-1v-1m-13 0v1a1 1 0 0 0 1 1h1m3 0h3M9 4H5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1\"/>", "streamline:expand"],
  more: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M4 7.25a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m3 .5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m3 .5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 1 0 0-.5\"/></g>", "streamline:horizontal-menu-circle"],
  online: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M5 6.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5m-4.5 7h9v-.542A4.51 4.51 0 0 0 4.796 8.5A4.51 4.51 0 0 0 .5 12.958zm8.5-7a2.5 2.5 0 0 0 0-5m2.5 12h2v-.542A4.51 4.51 0 0 0 10 8.61\"/>", "streamline:user-multiple-group"],
  here: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11.5 5c0 3-4.5 6.5-4.5 6.5S2.5 8 2.5 5C2.5 2.549 4.549.5 7 .5s4.5 2.049 4.5 4.5\"/><path d=\"M7 6.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3m4.077 3.5H12l1.5 3.5H.5L2 10h.923\"/></g>", "streamline:location-pin-3"],
  clock: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M7 4.5V7l2.54 2.96\"/></g>", "streamline:circle-clock"],
  me: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 8a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5m-4.27 3.9a5 5 0 0 1 8.54 0\"/><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/></g>", "streamline:user-circle-single"],
  person: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.18 13.5a6.49 6.49 0 0 0-12.36 0z\"/><path d=\"M7 9A4.232 4.232 0 1 0 7 .536A4.232 4.232 0 0 0 7 9\"/><path d=\"M8.382 6.405s-.351.691-1.382.691s-1.382-.69-1.382-.69m5.537-2.444h-.028a4.12 4.12 0 0 1-3.09-1.392a4.12 4.12 0 0 1-3.091 1.392a4.1 4.1 0 0 1-1.973-.5a4.234 4.234 0 0 1 8.182.5\"/></g>", "streamline:user-single-neutral-male"],
  map: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4.83 12.5l-3.105.717A1 1 0 0 1 .5 12.243V2.295a1 1 0 0 1 .775-.974L4.83.5zm0 0l4.34 1v-12L4.83.5zm8.67-.795a1 1 0 0 1-.775.974L9.17 13.5v-12l3.105-.717a1 1 0 0 1 1.225.974z\"/>", "streamline:map-fold"],
  target: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 11.5a4.5 4.5 0 1 0 0-9a4.5 4.5 0 0 0 0 9\"/><path d=\"M7 7.5a.5.5 0 1 0 0-1a.5.5 0 0 0 0 1m0-5v-2m0 13v-2M11.5 7h2M.5 7h2\"/></g>", "streamline:location-target-1"],
  plus: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 .5v13M.5 6.96h13\"/>", "streamline:add-1"],
  minus: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M.5 7h13\"/>", "streamline:subtract-1"],
  quest: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 13.5a9.26 9.26 0 0 0-5.61-2.95a1 1 0 0 1-.89-1V1.5A1 1 0 0 1 1.64.51A9.3 9.3 0 0 1 7 3.43zm0 0a9.26 9.26 0 0 1 5.61-2.95a1 1 0 0 0 .89-1V1.5a1 1 0 0 0-1.14-.99A9.3 9.3 0 0 0 7 3.43z\"/>", "streamline:open-book"],
  check: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m.5 8.55l2.73 3.51a1 1 0 0 0 1.56.03L13.5 1.55\"/>", "streamline:check"],
  search: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6 11.5a5.5 5.5 0 1 0 0-11a5.5 5.5 0 0 0 0 11m7.5 2L10 10\"/>", "streamline:magnifying-glass"],
  medal: [24, 24, "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M16.706 17.25a2.4 2.4 0 0 0-2.353-4.075a2.4 2.4 0 0 0-4.7 0A2.4 2.4 0 0 0 7.3 17.25a2.4 2.4 0 0 0 2.353 4.075a2.4 2.4 0 0 0 4.705 0a2.4 2.4 0 0 0 2.353-4.075z\"/><path d=\"M12 17.625a.375.375 0 0 1 0-.75m0 .75a.375.375 0 0 0 0-.75\"/><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m12.84 11.4l3.782-2.7a1.5 1.5 0 0 0 .628-1.221V2.25a1.5 1.5 0 0 0-1.5-1.5h-7.5a1.5 1.5 0 0 0-1.5 1.5v5.228A1.5 1.5 0 0 0 7.378 8.7l3.785 2.7M12 .75v10.5\"/></g>", "streamline-ultimate:award-medal-4"],
  star: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M.827 6.533L5.011 5.01L6.533.827a.497.497 0 0 1 .934 0L8.99 5.011l4.184 1.522a.497.497 0 0 1 0 .934L8.989 8.99l-1.522 4.184a.497.497 0 0 1-.934 0L5.01 8.989L.827 7.467a.497.497 0 0 1 0-.934\"/>", "streamline:star-2"],
  pause: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 13.25c4 0 6.25-2.25 6.25-6.25S11 .75 7 .75S.75 3 .75 7S3 13.25 7 13.25M5.375 4.953v4.094m3.25-4.094v4.094\"/>", "streamline-flex:button-pause-circle"],
  book: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5.5 4.054a1.5 1.5 0 1 1 1.5 1.5v.5m0 2.062a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5\"/><path d=\"M12.5 13.5H3a1.5 1.5 0 1 1 0-3h8.5a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H3a1.5 1.5 0 0 0-1.5 1.46v10m10-1.46v3\"/></g>", "streamline:manual-book"],
};

// ICOOON MONO の絵（並び順は scripts/build-icooon.mjs の NAMES と同じ）
const MONO = ["cow", "horse", "bear", "deer", "eagle", "bug", "spider", "snake", "frog", "snail", "mushroom"];
const MONO_CELL = 64;

export function icon(name, cls = "") {
  const c = `ic${cls ? " " + cls : ""}`;
  // 形は、あとで CSS の型（マスク）で付ける。文字の色で塗られる
  if (MONO.includes(name)) return `<i class="${c} ic-m" data-m="${name}" aria-hidden="true"></i>`;
  const i = ICONS[name];
  if (!i) return "";
  return `<svg class="${c}" viewBox="0 0 ${i[0]} ${i[1]}" aria-hidden="true">${i[2]}</svg>`;
}

export function fillIcons(root = document) {
  for (const el of root.querySelectorAll("[data-icon]")) {
    if (el.querySelector(":scope > .ic")) continue;
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  }
}

// assets/m.dat を元に戻し、絵ごとに型（マスク）を作る。作った画像はこのページの中だけで使える一時的なもの（blob:）で、ファイルとしては置かない
async function loadMono() {
  const res = await fetch(new URL("./assets/m.dat", document.baseURI));
  const b = new Uint8Array(await res.arrayBuffer());
  let s = 0x9e3779b9;
  for (let i = 0; i < b.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    b[i] ^= s & 255;
  }
  const sheet = await createImageBitmap(new Blob([b], { type: "image/png" }));
  const cv = document.createElement("canvas");
  cv.width = cv.height = MONO_CELL;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const rules = [];
  for (let n = 0; n < MONO.length; n++) {
    ctx.clearRect(0, 0, MONO_CELL, MONO_CELL);
    ctx.drawImage(sheet, n * MONO_CELL, 0, MONO_CELL, MONO_CELL, 0, 0, MONO_CELL, MONO_CELL);
    // 白い背景に黒の絵 → 黒いところだけ残す（透明度にする）
    const img = ctx.getImageData(0, 0, MONO_CELL, MONO_CELL);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) { d[i + 3] = 255 - d[i]; d[i] = d[i + 1] = d[i + 2] = 0; }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((ok) => cv.toBlob(ok, "image/png"));
    const url = URL.createObjectURL(blob);
    rules.push(`.ic-m[data-m="${MONO[n]}"]{-webkit-mask-image:url(${url});mask-image:url(${url})}`);
  }
  sheet.close?.();
  const style = document.createElement("style");
  style.textContent = rules.join("");
  document.head.append(style);
}

if (typeof document !== "undefined") {
  fillIcons();
  loadMono().catch(() => { /* 読めなくても、ほかの操作はそのまま使える */ });
}

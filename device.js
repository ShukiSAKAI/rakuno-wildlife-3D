// 操作の方法を決める（タッチ操作か、キーボードとマウスか）。main.js と mobile-ui.js で同じ判定を使う。
// タッチ画面つきの PC は、マウスやタッチパッドも使えるので PC の操作にする（以前は画面が崩れていた）。
// 決め方: URL の ?touch=1 / ?pc=1 → スタート画面で選んだもの → 端末の性質（指でしか操作できない端末だけタッチ）
const q = new URLSearchParams(location.search);
let saved = null;
try { saved = localStorage.getItem("inputMode"); } catch { /* 読めなくてもよい */ }
const fingerOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
export const TOUCH = q.has("touch") ? true : q.has("pc") ? false : saved === "touch" ? true : saved === "pc" ? false : fingerOnly;
// スタート画面の「操作の方法」で選んだときに保存して、読み直す
export function setInputMode(mode) {
  try { localStorage.setItem("inputMode", mode); } catch { /* 保存できなくてもよい */ }
  const url = new URL(location.href);
  url.searchParams.delete(mode === "touch" ? "pc" : "touch");
  url.searchParams.set(mode, "1");
  location.replace(url);
}

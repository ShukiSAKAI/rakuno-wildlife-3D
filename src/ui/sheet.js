import { motionPreference } from "./motion.js";
// 下からせり上がる窓（シート）の共通の動き。見た目と出る動きは style.css の .sheet。
// 出る: 下から 20px ＋ フェード、0.25 秒、少しだけ弾む（CSS の @starting-style）。閉じる: 0.15 秒。
// 動かすのは transform と opacity だけ。動きを減らす設定のときは、すぐ消す。
const CLOSE_MS = 150;

// 依頼の下見など、開いてから増える子見出しは、外側の見出しの数に含めない。
function eachSection(panel, visit) {
  const paths = new Map(), counts = new Map();
  for (const el of panel?.querySelectorAll("details") || []) {
    const parent = paths.get(el.parentElement.closest("details")) || "";
    const group = parent + "/" + (el.id || el.className);
    const index = counts.get(group) || 0;
    counts.set(group, index + 1);
    const path = group + ":" + index;
    paths.set(el, path);
    visit(el, path);
  }
}

// 見出しや内容は新しい状態で組み直し、読みかけの位置だけ復元する。
// DOM 自体や押したボタンを保存しないので、報告・送信などを繰り返さない。
export function readingPlace(panel) {
  const top = panel?.scrollTop || 0;
  const folds = new Map();
  eachSection(panel, (el, path) => folds.set(path, el.open));
  return target => {
    if (!target) return;
    eachSection(target, (el, path) => {
      if (folds.has(path)) el.open = folds.get(path);
    });
    target.scrollTop = top;
  };
}

// 窓を閉じる。動きが終わってから hidden にする
export function closeSheet(el, after) {
  if (el.hidden || el.classList.contains("closing")) return false;
  const quick = motionPreference.matches;
  el.classList.add("closing");
  clearTimeout(el._sheetTimer);
  el._sheetTimer = setTimeout(() => {
    el._sheetTimer = 0;
    el.hidden = true;
    el.classList.remove("closing");
    el.style.transform = "";
    after?.();
  }, quick ? 0 : CLOSE_MS);
  return true;
}

// 開く直前に呼ぶ（閉じかけの途中で開き直したときの名残を消す）
export function resetSheet(el) {
  clearTimeout(el._sheetTimer);
  el._sheetTimer = 0;
  el.classList.remove("closing", "dragging");
  el.style.transform = "";
}

// つまみ（.sheet-grip）か見出し（headSel）をつかんで下へずらすと閉じる
export function swipeToClose(el, headSel, close) {
  let drag = null;
  el.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(`.sheet-grip, ${headSel}`) || e.target.closest("button, a, input, select")) return;
    drag = { y: e.clientY, id: e.pointerId, dy: 0 };
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("dragging");
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    el.style.transform = `translateY(${drag.dy}px)`;
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = drag.dy;
    drag = null;
    el.classList.remove("dragging");
    if (e.type === "pointerup" && dy > 60) close(); else el.style.transform = "";
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("lostpointercapture", end);
}

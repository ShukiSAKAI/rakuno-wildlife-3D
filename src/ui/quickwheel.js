// クイックコマンド（PC）: スペースキーを押したままマウスを動かすと、画面の中央に円形のメニューが出て、
// 動かした方向の項目が選ばれる。キーを放すと、選んだ項目を実行する。軽く押しただけならジャンプ（onTap）。
// 円形のメニューを開いている間は、マウスで見回さない（main.js が pointerSpeed を 0 にする）
const HOLD_MS = 220;   // これより長く押すとメニューを出す
const PICK_PX = 28;    // マウスをこれより動かすと、その方向の項目を選ぶ

// 上から時計回り。項目の数に合わせて、絵の位置とマウスの判定をそろえる。
export function wheelIndex(x, y, count) {
  if (!count || Math.hypot(x, y) < PICK_PX) return -1;
  const angle = Math.atan2(y, x) + Math.PI / 2;
  return (Math.round(angle * count / (Math.PI * 2)) + count) % count;
}
export function createQuickWheel({ items, onTap, onOpen, onClose }) {
  const el = document.createElement("div");
  el.id = "quickwheel";
  el.hidden = true;
  el.innerHTML = `<div class="qw-center" role="status" aria-atomic="true"><strong></strong>
    <small>放すと決定</small><small><kbd>Esc</kbd> 取消</small>
  </div>` + items.map((it, i) => {
    const angle = i * (Math.PI * 2) / items.length - Math.PI / 2;
    const x = 50 + 36 * Math.cos(angle), y = 50 + 36 * Math.sin(angle);
    return `<div class="qw-item" data-i="${i}" style="left:${x}%;top:${y}%">${it.icon}<span>${it.label}</span></div>`;
  }).join("");
  document.body.append(el);
  const itemEls = [...el.querySelectorAll(".qw-item")];
  const center = el.querySelector("strong");

  let pressed = false, opened = false, timer = 0, dx = 0, dy = 0, pick = -1;
  function setPick(i) {
    if (pick === i && center.textContent) return;
    if (pick >= 0) itemEls[pick].classList.remove("on");
    pick = i;
    if (i >= 0) itemEls[i].classList.add("on");
    center.textContent = i < 0 ? "マウスか矢印で選ぶ" : items[i].label;
  }
  function open() {
    opened = true; dx = dy = 0;
    el.hidden = false;
    setPick(-1);
    onOpen?.();
  }
  function finish(run) {
    clearTimeout(timer);
    const was = opened, i = pick;
    pressed = opened = false;
    el.hidden = true;
    if (was) { onClose?.(); if (run && i >= 0) items[i].run(); }
    return was;
  }
  return {
    get open() { return opened; },
    get pressed() { return pressed; },
    // スペースキーを押したとき
    press() {
      if (pressed) return;
      pressed = true;
      timer = setTimeout(() => { if (pressed) open(); }, HOLD_MS);
    },
    // スペースキーを放したとき。メニューを出していなければ、軽く押しただけなのでジャンプ
    release() {
      if (!pressed) return;
      if (!finish(true)) onTap?.();
    },
    cancel() { finish(false); },
    handle(event) {
      if (!pressed) return false;
      if (event.code === "Escape") {
        event.preventDefault();
        finish(false);
        return true;
      }
      if (!opened || !event.code.startsWith("Arrow")) return false;
      event.preventDefault();
      const step = event.code === "ArrowRight" || event.code === "ArrowDown" ? 1 : -1;
      dx = dy = 0;
      const from = pick < 0 && step < 0 ? 0 : pick;
      setPick((from + step + items.length) % items.length);
      return true;
    },
    // マウスの動き（メニューを出している間）
    move(mx, my) {
      if (!opened) return;
      dx += mx; dy += my;
      const len = Math.hypot(dx, dy);
      if (len > 200) { dx *= 200 / len; dy *= 200 / len; } // 戻しやすいように、遠くへ行きすぎない
      setPick(wheelIndex(dx, dy, items.length));
    },
  };
}

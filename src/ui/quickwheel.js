// クイックコマンド（PC）: スペースキーを押したままマウスを動かすと、画面の中央に円形のメニューが出て、
// 動かした方向の項目が選ばれる。キーを放すと、選んだ項目を実行する。軽く押しただけならジャンプ（onTap）。
// 円形のメニューを開いている間は、マウスで見回さない（main.js が pointerSpeed を 0 にする）
const HOLD_MS = 220;   // これより長く押すとメニューを出す
const PICK_PX = 28;    // マウスをこれより動かすと、その方向の項目を選ぶ

// items: 上から時計回りに8つ [{ label, icon(HTML), run() }]
export function createQuickWheel({ items, onTap, onOpen, onClose }) {
  const el = document.createElement("div");
  el.id = "quickwheel";
  el.hidden = true;
  el.setAttribute("aria-hidden", "true");
  const R = 120; // 中心から項目までの距離 (px)
  el.innerHTML = `<div class="qw-ring"></div><div class="qw-center">マウスで選ぶ<small>放すと決定</small></div>` + items.map((it, i) => {
    const a = (i / items.length) * Math.PI * 2 - Math.PI / 2;
    return `<div class="qw-item" data-i="${i}" style="transform:translate(calc(-50% + ${Math.round(Math.cos(a) * R)}px), calc(-50% + ${Math.round(Math.sin(a) * R)}px))">${it.icon}<span>${it.label}</span></div>`;
  }).join("");
  document.body.append(el);
  const itemEls = [...el.querySelectorAll(".qw-item")];

  let pressed = false, opened = false, timer = 0, dx = 0, dy = 0, pick = -1;
  function setPick(i) {
    pick = i;
    itemEls.forEach((e, k) => e.classList.toggle("on", k === i));
    el.querySelector(".qw-center").innerHTML = i >= 0 ? `${items[i].label}<small>放すと決定</small>` : "マウスで選ぶ<small>放すと決定</small>";
  }
  function open() {
    opened = true; dx = dy = 0; setPick(-1);
    el.hidden = false;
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
    // マウスの動き（メニューを出している間）
    move(mx, my) {
      if (!opened) return;
      dx += mx; dy += my;
      const len = Math.hypot(dx, dy);
      if (len > 200) { dx *= 200 / len; dy *= 200 / len; } // 戻しやすいように、遠くへ行きすぎない
      if (len < PICK_PX) return setPick(-1);
      const a = Math.atan2(dy, dx) + Math.PI / 2; // 上を 0 にする
      setPick(Math.round((((a / (Math.PI * 2)) * items.length) % items.length + items.length) % items.length));
    },
  };
}

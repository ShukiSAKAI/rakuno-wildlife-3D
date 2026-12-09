// 見つけた瞬間の演出（IDEAS 115・122・138・139）。
// 新しい種が野帳に入ると、記念カード（写真・名前・日付・場所・時間帯）がめくれて出て、
// 小さくなりながら野帳のボタンへ飛び込み、ボタンがはずんで数字が1つ増える。
// 窓（クエスト・野帳・説明など）が開いているあいだは待ち、閉じてから順に出す。
import { icon } from "./icons.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
// 開いていると演出を待つ窓
const BLOCKING = "[role=dialog]:not([hidden]), #fieldbook:not([hidden]), #detail:not([hidden]), #start:not(.hidden), #startup:not([hidden])";

export function createDiscovery({ photoOf, bookCount }) {
  const queue = [];
  let playing = false;

  // 野帳のボタン（スマホは右下の「野帳」、PC は左上の「野帳を開く」）と、その数字の札
  const bookButton = () => [document.getElementById("t-book"), document.getElementById("pc-book"), document.getElementById("book-btn")].find((b) => b && b.offsetParent);
  function syncCount(bump = false) {
    if (!bump && (playing || queue.length)) return; // 演出の途中は、カードが飛びこむまで数字を変えない
    for (const btn of [document.getElementById("t-book"), document.getElementById("pc-book")]) if (btn) countOn(btn, bump);
  }
  function countOn(btn, bump) {
    let c = btn.querySelector(".t-count");
    if (!c) { c = document.createElement("span"); c.className = "t-count"; btn.append(c); }
    const n = bookCount();
    c.hidden = !n;
    if (String(n) === c.textContent) return;
    c.textContent = String(n);
    if (bump && !reduceMotion.matches) { c.classList.remove("flip"); void c.offsetWidth; c.classList.add("flip"); }
  }

  function stampText(b) {
    const d = b.t ? new Date(b.t) : new Date();
    return [`${d.getMonth() + 1}月${d.getDate()}日`, b.st?.p, b.st?.tod].filter(Boolean).join("・");
  }

  function play({ name, b }) {
    playing = true;
    const o = photoOf(name);
    const card = document.createElement("div");
    card.className = "dc-card";
    card.setAttribute("role", "status");
    card.innerHTML = `<div class="dc-inner">
        ${o?.photo ? `<img src="${esc(o.photo.replace(/\/small\./i, "/medium."))}" alt="" />` : `<span class="dc-nophoto">${icon("photo")}</span>`}
        <p class="dc-label">${icon("book")} 野帳に書きこみました</p>
        <b class="dc-name">${esc(o?.label || name)}</b>
        <span class="dc-stamp">${esc(stampText(b))}</span>
      </div>`;
    document.body.append(card);
    const finish = () => { card.remove(); playing = false; syncCount(true); bounce(); next(); };
    if (reduceMotion.matches) { setTimeout(() => { card.classList.add("fade"); setTimeout(finish, 300); }, 1600); return; }
    requestAnimationFrame(() => card.classList.add("open")); // めくれて表になる
    setTimeout(() => {
      // 小さくなりながら野帳のボタンへ飛ぶ
      const target = bookButton();
      const r = card.getBoundingClientRect();
      if (target) {
        const t = target.getBoundingClientRect();
        const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
        card.style.setProperty("--dx", `${dx}px`); card.style.setProperty("--dy", `${dy}px`);
      }
      card.classList.add("fly");
      setTimeout(finish, 650);
    }, 2300);
  }
  function bounce() {
    const btn = bookButton();
    if (!btn || reduceMotion.matches) return;
    btn.classList.remove("dc-bounce"); void btn.offsetWidth; btn.classList.add("dc-bounce");
  }
  function next() {
    if (playing || !queue.length) return;
    if (document.querySelector(BLOCKING)) { setTimeout(next, 400); return; }
    play(queue.shift());
  }

  setTimeout(() => syncCount(false), 0);
  return {
    // 報告の窓は、知らせのすぐあとに開く。窓が開いてから待ち始めるよう、少し遅らせる
    celebrate(ev) { queue.push(ev); setTimeout(next, 120); },
    syncCount,
  };
}

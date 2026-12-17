import { motionPreference } from "../ui/motion.js";
// 見つけた瞬間の演出（IDEAS 115・122・138・139）。
// 新しい種が野帳に入ると、記念カード（写真・名前・日付・場所・時間帯）がめくれて出て、
// 小さくなりながら野帳のボタンへ飛び込み、ボタンがはずんで数字が1つ増える。
// 窓（クエスト・野帳・説明など）が開いているあいだは待ち、閉じてから順に出す。
import { showWalkPhoto } from "../walk/walk-photos.js";
import { icon } from "../ui/icons.js";
import { t } from "../locale/i18n.js";
import { XP, boostText } from "./growth.js";
import { rewardProgress } from "../walk/walk-rewards.js";
import { DRAFT_NOTE, markRead, triviaOf } from "./trivia.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduceMotion = motionPreference;
// 開いていると演出を待つ窓
// 生き物の詳細（#detail）は画面の端の小さな窓で、開いたまま歩くことも多いので、待たない
const BLOCKING = "#tag-hud:not([hidden]), [role=dialog]:not([hidden]), #fieldbook:not([hidden]), #start:not(.hidden), #startup:not([hidden])";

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

  // 演出は飛ばせない（ゲームの体験に欠かせないため）。出ているあいだは、画面を押してもキーを押しても、ほかのことが起きない
  const shield = Object.assign(document.createElement("div"), { className: "dc-shield", hidden: true });
  for (const ev of ["pointerdown", "pointerup", "click", "mousedown", "touchstart", "touchend", "wheel", "contextmenu"])
    shield.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  document.body.append(shield);
  window.addEventListener("keydown", (e) => { if (playing) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // キーを離した合図は止めない（押したまま始まると、歩き続けてしまうため）

  function reward(gain) {
    if (!gain) return "";
    const { trait, level, levelUp, special, value } = gain;
    const total = boostText(trait.id, value);
    return `<div class="dc-gain">
      <b>+${XP} XP</b>
      ${levelUp ? `<strong>${esc(t("レベルアップ"))} Lv.${level}</strong>` : ""}
      ${gain.skill ? `<strong>${esc(t("「{skill}」を覚えた！", { skill: t(gain.skill) }))}</strong>` : ""}
      <span>${icon(trait.icon)} ${esc(t(trait.label))} <b>${gain.unlocked ? total : esc(t("計{total}", { total }))}</b>${special ? icon("star") : ""}</span>
    </div>`;
  }
  function play({ name, b, gain }, others) {
    playing = true;
    shield.hidden = false;
    // 生き物の詳細が開いていたら閉じて、カードと重ならないようにする（詳細は目印を押せばまた開ける）
    const detail = document.getElementById("detail");
    if (detail && !detail.hidden) detail.hidden = true;
    const o = photoOf(name,b?.o);
    const batch = others.length ? [{name,b,gain}, ...others] : [];
    const tv = !batch.length && triviaOf(name);
    const count = bookCount();
    const progress = rewardProgress({count});
    const unlocked = progress.steps.filter(s => s.count <= count && s.count >= count - others.length);
    const card = document.createElement("div");
    card.className = "dc-card";
    card.setAttribute("role", "status");
    card.innerHTML = `<div class="dc-inner">
        ${batch.length ? '<div class="dc-pictures"></div>' : o?.photo ? `<img alt="" />` : `<span class="dc-nophoto">${icon("photo")}</span>`}
        <p class="dc-label">${icon("book")} 野帳に記録！　計${count}種</p>
        <b class="dc-name">${esc(o?.label || name)}</b>
        ${others.length ? `<div class="dc-batch">${others.map(x => `<span>${esc(x.name)}</span>`).join("")}</div>` : ""}
        <span class="dc-stamp">${esc(stampText(b))}</span>
        ${others.length ? "" : reward(gain)}
        <div class="dc-next">${unlocked.filter(s => s.count > 1).map(s => `<strong>${esc(s.label)} 解放！</strong>`).join("")}${esc(progress.text)}</div>
        ${tv ? `<p class="dc-trivia">${esc(tv.text)}</p>${tv.status !== "checked" ? `<small class="dc-draft">${esc(DRAFT_NOTE)}</small>` : ""}` : ""}
      </div>`;
    if (tv) markRead(name); // 見つけたときの一言（153）は、しおりにたまる（159）
    if (batch.length) {
      for (const item of batch.slice(0, 5)) {
        const record = photoOf(item.name,item.b?.o);
        if (!record?.photo) continue;
        const img = new Image();
        img.alt = record.label || item.name;
        card.querySelector(".dc-pictures").append(img);
        showWalkPhoto(img, record.photo);
      }
    } else if (o?.photo) showWalkPhoto(card.querySelector("img"),o.photo);
    document.body.append(card);
    const finish = () => { card.remove(); shield.hidden = true; playing = false; syncCount(true); bounce(); next(); };
    if (reduceMotion.matches) { setTimeout(() => { card.classList.add("fade"); setTimeout(finish, 300); }, tv ? 3600 : 1600); return; }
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
    }, tv ? 4200 : 2300); // 一言があるときは、読めるように長めに出す
  }
  function bounce() {
    const btn = bookButton();
    if (!btn || reduceMotion.matches) return;
    btn.classList.remove("dc-bounce"); void btn.offsetWidth; btn.classList.add("dc-bounce");
  }
  function next() {
    if (playing || !queue.length) return;
    if (document.querySelector(BLOCKING)) { setTimeout(next, 400); return; }
    play(queue.shift(), queue.splice(0));
  }

  setTimeout(() => syncCount(false), 0);
  return {
    // 報告の窓は、知らせのすぐあとに開く。窓が開いてから待ち始めるよう、少し遅らせる
    celebrate(ev) { queue.push(ev); setTimeout(next, 120); },
    get pending() { return playing || queue.length>0; },
    syncCount,
  };
}

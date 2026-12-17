// 掲示板の学びのタブ（189 見分けのこつ・190 外来種・195 くわしい人の一言）。文は data/board-learn.json。
// はじめは AI の下書き（status: "draft"）で、利用者が確かめて書き直す。下書きには注意書きを出す。
import { icon } from "../ui/icons.js";
import { speciesName } from "../locale/i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DRAFT = "この文は仮のものです。あとで確かめて直します";
let data = null;
export async function loadLearn() {
  if (data) return data;
  try { data = await (await fetch("data/board-learn.json")).json(); } catch { data = { pairs: [], aliens: [], experts: [] }; }
  return data;
}
// 写真のクレジット: 撮った人とライセンス（例: "(c) 名前, some rights reserved (CC BY-NC)"）と、iNaturalist の記録であること
export const creditText = (o) => `写真：${o.photoCredit || o.user || "不明"}（iNaturalist）`;
// 掲示板に出す写真は、遊ぶ人が選べる（端末に覚えておく）
const PICK_KEY = "boardPhotoPick";
let picks = {};
try { picks = JSON.parse(localStorage.getItem(PICK_KEY)) || {}; } catch { picks = {}; }
const photosOf = (obs, name) => obs.filter((o) => o.name === name && o.photo);
function sampleOf(obs, name) {
  const list = photosOf(obs, name);
  return list.find((o) => o.id === picks[name]) || list[0] || obs.find((o) => o.name === name);
}

// 写真を大きく見る窓。左右で同じ種のほかの写真に切り替え、「掲示板にこの写真を出す」を選べる
export function openPhotoViewer(root, obs, name, onPick) {
  const list = photosOf(obs, name);
  if (!list.length) return;
  let i = Math.max(0, list.indexOf(sampleOf(obs, name)));
  const box = document.createElement("div");
  box.className = "lb-viewer"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "写真を大きく見る");
  const draw = () => {
    const o = list[i], chosen = (picks[name] ?? list[0].id) === o.id;
    box.innerHTML = `<div class="lb-v-inner">
      <div class="lb-v-head"><b>${esc(speciesName(o, name))}</b><span>${i + 1} / ${list.length}</span><button type="button" class="lb-v-close" aria-label="閉じる">×</button></div>
      <img class="lb-v-img" src="${esc(o.photo.replace("/small.", "/large."))}" alt="${esc(speciesName(o, name))}" />
      <p class="lb-v-credit" translate="no">${esc(creditText(o))}${o.date ? `・${esc(o.date)} 観察` : ""}</p>
      <div class="lb-v-buttons">
        <button type="button" class="lb-v-prev" ${list.length > 1 ? "" : "disabled"} aria-label="前の写真">前へ</button>
        <button type="button" class="lb-v-pick" ${chosen ? "disabled" : ""}>${chosen ? `${icon("check")} 掲示板に出している写真` : "掲示板にこの写真を出す"}</button>
        <button type="button" class="lb-v-next" ${list.length > 1 ? "" : "disabled"} aria-label="次の写真">次へ</button>
      </div>
      <a class="lb-v-link" href="https://www.inaturalist.org/observations/${o.id}" target="_blank" rel="noopener">${icon("link")} iNaturalist でこの記録を見る</a></div>`;
    box.querySelector(".lb-v-close").onclick = (e) => { e.stopPropagation(); box.remove(); };
    box.querySelector(".lb-v-prev").onclick = (e) => { e.stopPropagation(); i = (i - 1 + list.length) % list.length; draw(); };
    box.querySelector(".lb-v-next").onclick = (e) => { e.stopPropagation(); i = (i + 1) % list.length; draw(); };
    box.querySelector(".lb-v-pick").onclick = (e) => {
      e.stopPropagation(); picks[name] = o.id;
      try { localStorage.setItem(PICK_KEY, JSON.stringify(picks)); } catch { /* 無視 */ }
      draw(); onPick?.();
      if (!box.isConnected) { root.append(box); box.focus(); }
    };
  };
  box.onclick = (e) => { if (e.target === box) box.remove(); };
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); box.remove(); }
    else if (e.key === "ArrowLeft") box.querySelector(".lb-v-prev").click();
    else if (e.key === "ArrowRight") box.querySelector(".lb-v-next").click();
  });
  draw();
  root.append(box);
  box.tabIndex = -1; box.focus();
}

export const LEARN_TABS = [["pairs", "search", "見分けのこつ"], ["aliens", "leaf", "外来種"], ["experts", "book", "くわしい人の一言"]];

export function learnHtml(kind, obs) {
  const d = data || { pairs: [], aliens: [], experts: [] };
  const pic = (name) => {
    const o = sampleOf(obs, name);
    return `<figure class="lb-pic">${o?.photo
      ? `<button type="button" class="lb-zoom" data-lb="${esc(name)}" aria-label="${esc(speciesName(o, name))}の写真を大きく見る"><img src="${esc(o.photo)}" alt="" loading="lazy" /></button>`
      : `<span class="lb-nophoto">${icon("photo")}</span>`}<figcaption>${esc(o ? speciesName(o, name) : name)}</figcaption>
      ${o?.photo ? `<small class="lb-credit" translate="no">${esc(creditText(o))}</small>` : ""}</figure>`;
  };
  const note = (e) => `${e.status === "draft" ? `<small class="lb-draft">${DRAFT}</small>` : ""}${e.source ? `<small class="lb-src">出典：${esc(e.source)}</small>` : ""}`;
  if (kind === "pairs") return `<p class="lb-lead">キャンパスで、よく取りちがえる生き物の組です。写真を見くらべて、どこがちがうか探してみましょう。</p>
    ${d.pairs.map((e) => `<section class="lb-card"><div class="lb-pics">${e.names.map(pic).join("")}</div><p>${esc(e.text)}</p>${note(e)}</section>`).join("")}`;
  if (kind === "aliens") return `<p class="lb-lead">ほかの国や地域から、人が持ちこんだ生き物（外来種）です。どこから来て、なぜ気にかけられているのかを知り、見つけたら記録してみましょう。記録は、広がり方を知る手がかりになります。</p>
    ${d.aliens.map((e) => `<section class="lb-card lb-row">${pic(e.name)}<div><p>${esc(e.text)}</p>${note(e)}</div></section>`).join("")}`;
  return `<p class="lb-lead">先生や、生き物にくわしい人に、その生き物を見るときにどこを見るかを一言ずつ書いてもらいます。</p>
    ${d.experts.length ? d.experts.map((e) => `<section class="lb-card lb-row">${pic(e.name)}<div><p>${esc(e.text)}</p><small class="lb-src">${esc(e.by || "")}${e.source ? `・出典：${esc(e.source)}` : ""}</small></div></section>`).join("")
      : `<p class="lb-empty">まだありません。書いてくれる人を探しています。</p>`}`;
}

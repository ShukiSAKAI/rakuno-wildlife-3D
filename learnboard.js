// 掲示板の学びのタブ（189 見分けのこつ・190 外来種・195 くわしい人の一言）。文は data/board-learn.json。
// はじめは AI の下書き（status: "draft"）で、利用者が確かめて書き直す。下書きには注意書きを出す。
import { icon } from "./icons.js";
import { speciesName } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DRAFT = "この文は仮のものです。あとで確かめて直します";
let data = null;
export async function loadLearn() {
  if (data) return data;
  try { data = await (await fetch("data/board-learn.json")).json(); } catch { data = { pairs: [], aliens: [], experts: [] }; }
  return data;
}
export const LEARN_TABS = [["pairs", "search", "見分けのこつ"], ["aliens", "leaf", "外来種"], ["experts", "book", "くわしい人の一言"]];

export function learnHtml(kind, obs) {
  const d = data || { pairs: [], aliens: [], experts: [] };
  const sample = (name) => obs.find((o) => o.name === name && o.photo) || obs.find((o) => o.name === name);
  const pic = (name) => {
    const o = sample(name);
    return `<figure class="lb-pic">${o?.photo ? `<img src="${esc(o.photo)}" alt="" loading="lazy" />` : `<span class="lb-nophoto">${icon("photo")}</span>`}<figcaption>${esc(o ? speciesName(o, name) : name)}</figcaption></figure>`;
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

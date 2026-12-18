import {writeProgress} from "../progress/write.js";
// 豆知識（IDEAS 153・159・160・164・165）。
// 文は data/trivia.json にある。はじめは AI の下書き（status: "draft"）で、利用者が確かめて直していく。
// 下書きの文を出すときは、かならず DRAFT_NOTE を添える。
// 読んだ豆知識は、この端末に「しおり」としてためる（クイズの「豆知識から」にも使う）。
import { icon } from "../ui/icons.js";

const READ_KEY = "triviaRead";
export const DRAFT_NOTE = "この文は仮のものです。あとで確かめて直します";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let data = {};
let read = (() => {
  try { const v = JSON.parse(localStorage.getItem(READ_KEY) || "[]"); return Array.isArray(v) ? v.filter((n) => typeof n === "string") : []; } catch { return []; }
})();

// 起動時に1回だけ読む。読めなくてもゲームは続ける（豆知識が出ないだけ）
export async function loadTrivia() {
  try {
    const r = await fetch("data/trivia.json");
    const j = await r.json();
    if (j && typeof j.species === "object") data = j.species;
  } catch { /* 読めなくても続ける */ }
}

// 236: 名前の由来（data/name-origins.json）。これも下書きから始める
let origins = {};
fetch("data/name-origins.json").then((r) => r.json()).then((j) => { if (j && typeof j.species === "object") origins = j.species; }).catch(() => {});
export function nameOriginHtml(name) {
  const o = origins[name];
  if (!o || typeof o.text !== "string") return "";
  return `<div class="tv-block tv-origin"><b class="tv-title">${icon("book")} 名前の由来</b><p class="tv-text">${esc(o.text)}</p>${o.status !== "checked" ? `<small class="tv-draft">${icon("info")} ${esc(DRAFT_NOTE)}</small>` : ""}</div>`;
}

export const triviaOf = (name) => {
  const t = data[name];
  return t && typeof t.text === "string" ? t : null;
};
export function markRead(name) {
  if (!triviaOf(name) || read.includes(name)) return;
  read.unshift(name);
  writeProgress({[READ_KEY]:JSON.stringify(read)});
}
export const readNames = () => read.filter((n) => triviaOf(n));

// 種のページ・しおりで使う、豆知識のかたまり（一言・現実で確かめる・記録に役立つ）
export function triviaBlockHtml(name, { title = true } = {}) {
  const t = triviaOf(name);
  if (!t) return "";
  return `<div class="tv-block">
    ${title ? `<b class="tv-title">${icon("book")} 豆知識</b>` : ""}
    <p class="tv-text">${esc(t.text)}</p>
    ${t.check ? `<p class="tv-sub">${icon("search")} <span>${esc(t.check)}</span></p>` : ""}
    ${t.record ? `<p class="tv-sub">${icon("camera")} <span>${esc(t.record)}</span></p>` : ""}
    ${t.status !== "checked" ? `<small class="tv-draft">${icon("info")} ${esc(DRAFT_NOTE)}</small>` : ""}
  </div>`;
}

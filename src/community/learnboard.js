import {writeProgress} from "../progress/write.js";
// 掲示板の学びのタブ（189 見分けのこつ・190 外来種・195 くわしい人の一言）。文は data/board-learn.json。
// はじめは AI の下書き（status: "draft"）で、利用者が確かめて書き直す。下書きには注意書きを出す。
import { icon } from "../ui/icons.js";
import { speciesName } from "../locale/i18n.js";
import { photoLicense } from "../exploration/records.js";
import {fieldNotes,sourceLink} from "../exploration/field-notes.js";
import { photoSource, credit } from "../exploration/elements.js";
import { showWalkPhoto } from "../walk/walk-photos.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DRAFT = "AIの下書き（未確認）";
let data = null;
export async function loadLearn() {
  if (data) return data;
  try {
    const response=await fetch("data/board-learn.json");
    if(!response.ok)return null;
    const entries=await response.json();
    if(["pairs","aliens","experts"].every(k=>Array.isArray(entries?.[k])))data=entries;
  } catch { return null; }
  return data;
}
// 掲示板に出す写真は、遊ぶ人が選べる（端末に覚えておく）
const PICK_KEY = "boardPhotoPick";
let picks = {};
try { picks = JSON.parse(localStorage.getItem(PICK_KEY)) || {}; } catch { picks = {}; }
const photosOf = (obs, name) => obs.filter(o => o.name === name && photoLicense(o));
function sampleOf(obs, name) {
  const list = photosOf(obs, name);
  return list.find((o) => o.id === picks[name]) || list[0];
}

// 写真を大きく見る窓。左右で同じ種のほかの写真に切り替え、「掲示板にこの写真を出す」を選べる
export function openPhotoViewer(root, obs, name, onPick, zoom) {
  const list = photosOf(obs, name);
  if (!list.length) return;
  let i = Math.max(0, list.indexOf(sampleOf(obs, name)));
  const box = document.createElement("div");
  box.className = "lb-viewer"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "写真を大きく見る");
  box.setAttribute("aria-modal","true");
  box.tabIndex=-1;
  function attach(){
    for(const panel of root.querySelectorAll(":scope > :is(.lb-body,.ex-head,.ex-boardtabs)"))panel.inert=true;
    root.append(box);
    box.focus({preventScroll:true});
  }
  const close = () => {
    box.remove();
    for(const panel of root.querySelectorAll(":scope > :is(.lb-body,.ex-head,.ex-boardtabs)"))panel.inert=false;
    root.querySelector(`[data-lb="${CSS.escape(name)}"]`)?.focus({preventScroll:true});
  };
  const draw = () => {
    const o = list[i], chosen = sampleOf(list,name) === o;
    box.innerHTML = `<div class="lb-v-inner">
      <div class="lb-v-head"><button type="button" class="paper-prev">${icon("back")} 戻る</button><b>${esc(speciesName(o,name))}</b>
        <span>${i + 1} / ${list.length}</span><button type="button" class="lb-v-close" aria-label="写真を閉じる">${icon("close")}</button></div>
      <div class="lb-v-page"><button type="button" class="lb-v-enlarge" aria-label="写真を拡大">
        <img class="lb-v-img" alt="${esc(speciesName(o,name))}" />
        <span>${icon("search")} 拡大</span>
      </button><p class="lb-v-credit">${o.date?`学内の観察　${esc(o.date)}<br>`:""}${credit(o)}</p></div>
      <div class="lb-v-buttons">
        <button type="button" class="lb-v-prev" ${list.length > 1 ? "" : "disabled"} aria-label="前の写真">前へ</button>
        <button type="button" class="lb-v-pick" ${chosen ? "disabled" : ""}>${chosen ? `${icon("check")} 自分の掲示板に表示中` : "自分の掲示板に表示"}</button>
        <button type="button" class="lb-v-next" ${list.length > 1 ? "" : "disabled"} aria-label="次の写真">次へ</button>
      </div></div>`;
    const photo=box.querySelector(".lb-v-img"), enlarge=photo.parentElement;
    const pick=box.querySelector(".lb-v-pick");
    const label=enlarge.querySelector("span");
    function loadPhoto(){
      pick.disabled=enlarge.disabled=true;
      enlarge.classList.remove("missing");
      enlarge.setAttribute("aria-busy","true");
      enlarge.setAttribute("aria-label","写真を読み込み中");
      label.textContent="写真を読み込み中";
      showWalkPhoto(photo,o.photo,"large");
    }
    photo.onerror=()=>{
      enlarge.removeAttribute("aria-busy");
      enlarge.classList.add("missing");
      enlarge.setAttribute("aria-label","写真を読み直す");
      label.textContent="写真を読み直す";
      enlarge.disabled=false;
      pick.disabled=true;
    };
    photo.onload=()=>{
      enlarge.disabled=false;
      pick.disabled=chosen;
      enlarge.removeAttribute("aria-busy");
      enlarge.classList.remove("missing");
      enlarge.setAttribute("aria-label","写真を拡大");
      label.innerHTML=icon("search")+" 拡大";
    };
    loadPhoto();
    enlarge.onclick=()=>photo.naturalWidth?zoom(photo,photo.alt):loadPhoto();
    for(const b of box.querySelectorAll(".paper-prev,.lb-v-close"))b.onclick=close;
    for(const [selector,step] of [[".lb-v-prev",-1],[".lb-v-next",1]]){
      box.querySelector(selector).onclick=e=>{
        e.stopPropagation();
        i=(i+step+list.length)%list.length;
        draw();
        box.querySelector(selector).focus({preventScroll:true});
      };
    }
    box.querySelector(".lb-v-pick").onclick = (e) => {
      e.stopPropagation(); picks[name] = o.id;
      writeProgress({[PICK_KEY]:JSON.stringify(picks)});
      draw(); onPick?.();
      if (!box.isConnected) attach();
    };
  };
  box.onclick = (e) => { if (e.target === box) close(); };
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
    else if (e.key === "ArrowLeft") box.querySelector(".lb-v-prev").click();
    else if (e.key === "ArrowRight") box.querySelector(".lb-v-next").click();
  });
  draw();
  attach();
}

export const LEARN_TABS = [["pairs", "search", "見分けのこつ"], ["aliens", "leaf", "外来種"], ["experts", "book", "くわしい人の一言"]];

export function learnHtml(kind, obs) {
  if(!data)return `<div class="lb-empty" role="status">読み物を開けませんでした。
    <button type="button" class="ex-retry">もう一度読み込む</button></div>`;
  const d=data;
  const pic = (name) => {
    const o = sampleOf(obs, name);
    return `<figure class="lb-pic">${o?.photo
      ? `<button type="button" class="lb-zoom" data-lb="${esc(name)}" aria-label="${esc(speciesName(o, name))}の写真を大きく見る"><img src="${esc(o.photo)}" alt="" loading="lazy" /></button>`
      : `<span class="lb-nophoto">${icon("photo")}</span>`}<figcaption>${esc(o ? speciesName(o, name) : name)}</figcaption>
      ${o?.photo ? `<small class="lb-credit">${photoSource(o)}</small>` : ""}</figure>`;
  };
  const explanation=e=>{
    const entry=e.names?.length===2 && fieldNotes.twins.names.every(n=>e.names.includes(n)) ? fieldNotes.twins :
      e.name===fieldNotes.origin.names[0] ? fieldNotes.origin : null;
    if(entry && e.status==="draft")return `<p>${esc(entry.text)}</p><small class="lb-src">${sourceLink(entry)}</small>`;
    return `<p>${esc(e.text)}</p>${note(e)}`;
  };
  const note = (e) => `${e.status === "draft" ? `<small class="lb-draft">${DRAFT}</small>` : ""}${e.source ? `<small class="lb-src">出典：${esc(e.source)}</small>` : ""}`;
  if (kind === "pairs") return `<p class="lb-lead">キャンパスで、よく取りちがえる生き物の組です。写真を見くらべて、どこがちがうか探してみましょう。</p>
    ${d.pairs.map((e) => `<section class="lb-card"><div class="lb-pics">${e.names.map(pic).join("")}</div>${explanation(e)}</section>`).join("")}`;
  if (kind === "aliens") return `<p class="lb-lead">ほかの国や地域から、人が持ちこんだ生き物（外来種）です。どこから来て、なぜ気にかけられているのかを知り、見つけたら記録してみましょう。記録は、広がり方を知る手がかりになります。</p>
    ${d.aliens.map((e) => `<section class="lb-card lb-row">${pic(e.name)}<div>${explanation(e)}</div></section>`).join("")}`;
  return `<p class="lb-lead">先生や、生き物にくわしい人に、その生き物を見るときにどこを見るかを一言ずつ書いてもらいます。</p>
    ${d.experts.length ? d.experts.map((e) => `<section class="lb-card lb-row">${pic(e.name)}<div><p>${esc(e.text)}</p><small class="lb-src">${esc(e.by || "")}${e.source ? `・出典：${esc(e.source)}` : ""}</small></div></section>`).join("")
      : `<p class="lb-empty">まだありません。書いてくれる人を探しています。</p>`}`;
}

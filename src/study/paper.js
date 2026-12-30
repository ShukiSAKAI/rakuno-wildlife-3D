import {speciesName,t} from "../locale/i18n.js";
import {dateInJapan} from "../exploration/records.js";
import {esc,credit,credits,dateLabel} from "../exploration/elements.js";
import {icon} from "../ui/icons.js";
import {cueGroups,mainChoices,SPECIAL_LIMIT} from "./records.js";
import {word} from "./words.js";

const count = n => `<span class="ws-count">${n}</span>`;
const btn = (action,content,value="",attributes="") =>
  `<button type="button" data-ws="${action}" data-ws-value="${esc(value)}" ${attributes}>${content}</button>`;
const hint = key => `<p class="ws-note">${word(key)}</p>`;
const missing = `<span class="ws-missing">${icon("photo")}</span>`;
const disabled = yes => yes ? " disabled" : "";
const chosen = yes => `aria-pressed="${yes}"`;
const holding = () => `<span class="ws-picked">${icon("check")}${word("special")}</span>`;
const day = date => `<time datetime="${esc(date)}">${esc(dateLabel(date))}</time>`;
const label = o => esc(speciesName(o));
const photo = (o,large,attrs) => `<img alt="" decoding="async"
  ${large ? 'data-ws-photo fetchpriority="high"' : 'loading="lazy" data-ws-thumb'}
  ${attrs ? attrs(o.photo,large?"(max-width: 650px) 90vw, 410px":"(max-width: 580px) 44vw, 200px",large?"large":"medium") : 'src="'+esc(o.photo)+'"'}>`;
const perPage = 12;

function tile(row,attrs,action="view",value=row.id) {
  const {o,cue,special,slot} = row;
  const note = cue ? `<span class="ws-cue">${word(cue)}</span>` : "";
  const date = o.date ? `<small>${day(o.date)}</small>` : "";
  return btn(action,`<span class="ws-frame">${missing}${photo(o,false,attrs)}</span>
    <b>${label(o)}</b>${note}${date}${slot >= 0 || special ? holding() : ""}`,value,'class="ws-tile"');
}
function banner(key,heading="",art="watch") {
  return `<section class="ws-intro"><img src="assets/illustrations/color-${art}.webp" class="gp-icon" alt=""><div>
    ${heading ? "<h3>"+word(heading)+"</h3>" : ""}<p>${word(key)}</p></div></section>`;
}
function grid(items,attrs) {
  return `<div class="ws-grid">${items.map(r=>tile(r,attrs)).join("")}</div>`;
}
const normalize = text => String(text || "").normalize("NFKC").toLowerCase().trim()
  .replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
function candidates(view,tab) {
  return tab==="special" ? view.pending.filter(r=>r.kind && r.slot < 0) : view[tab];
}
export function studyResults(view,state,opts) {
  const rows = candidates(view,state.tab), query = normalize(state.query);
  const items = query ? rows.filter(({o})=>[speciesName(o),o.name,o.sci].some(s=>normalize(s).includes(query))) : rows;
  const max = Math.max(0, Math.ceil(items.length/perPage)-1);
  const index = Math.min(max,Math.max(0,state.page || 0));
  const shown = items.slice(index*perPage,(index+1)*perPage);
  const pages = max ? Array.from({length:max+1},(_,i)=>
    `<option value="${i}" ${i===index?"selected":""}>${i+1} / ${max+1}</option>`).join("") : "";
  const pager = max ? `<nav class="ws-pager">${btn("page",word("before"),index-1,disabled(index===0))}
    <select aria-label="${t("ページを選ぶ")}" data-ws-page>${pages}</select>${btn("page",word("after"),index+1,disabled(index===max))}</nav>` : "";
  const refs = [...shown,...(state.tab==="special"?view.picks.filter(Boolean):[])].map(r=>r.o);
  const result = query ? `<p role="status" class="ws-note">${items.length} / ${rows.length}</p>` : "";
  return result+pager+grid(shown,opts.photoAttrs)+credits(refs);
}
function shelf(view,state,opts) {
  const {tab} = state, {photoAttrs} = opts;
  const {pending,reported,picks} = view;
  const tabs = [["pending",pending.length],["special",picks.length+"/"+SPECIAL_LIMIT],["reported",reported.length]];
  const nav = `<nav class="ws-tabs" aria-label="${word("title")}">${tabs.map(([key,n])=>
    btn("tab",`<b>${word(key)}</b>${count(n)}`,key,chosen(key===tab))).join("")}</nav>`;
  const special = tab === "special";
  const items = candidates(view,tab);
  const search = items.length>perPage || state.query ? `<div class="ws-search">
    <input type="search" data-ws-query aria-label="${t("名前で絞り込む")}" placeholder="${t("名前で絞り込む")}"
      value="${esc(state.query)}" maxlength="72" autocomplete="off">
    ${btn("clear",icon("close"),"",'aria-label="'+t("検索を消す")+'"')}</div>` : "";
  let body;
  if (special) {
    const held = picks.map((r,i)=>r ? tile(r,photoAttrs) :
      `<div class="ws-withheld">${missing}${word("hidden")}${btn("remove",word("remove"),i,disabled(!view.writable))}</div>`).join("");
    body = banner("invite","route","quest")+
      (held ? `<h3>${word("held")} ${count(picks.length+"/"+SPECIAL_LIMIT)}</h3><div class="ws-grid ws-hold">${held}</div>` : "")+
      (picks.length===SPECIAL_LIMIT ? hint("free") : "")+
      (items.length ? `<h3>${word("candidates")}</h3>` : "")+
      (!pending.length ? hint("start") : pending.some(r=>!r.kind) ? hint("speciesOnly") : "");
  } else if (tab === "reported") {
    body = banner(reported.length ? "next" : "none","","book");
  } else {
    body = pending.length ? hint("intro") :
      `<img src="assets/illustrations/panel-avenue.webp" class="ws-avenue" alt="">${banner("start")}`;
  }
  return nav+body+search+`<div class="ws-results">${studyResults(view,state,opts)}</div>`+
    (view.unavailable?hint("unavailable"):"");
}

export function cueButtons(item,writable) {
  const cue = item.cue;
  const group = Object.keys(cueGroups).find(k=>k===cue || cueGroups[k].includes(cue));
  const option = key => btn("cue",`${cue===key ? icon("check") : ""}${word(key)}`,key,
    chosen(cue===key)+(group===key ? " data-ws-group" : "")+' data-ws-needs-photo'+disabled(!writable));
  const more = group ? `<details class="ws-more" ${cue!==group?"open":""}>
    <summary>${word("refine")}</summary><div class="ws-options">${cueGroups[group].map(option).join("")}</div></details>` : "";
  return `<h3>${word("question")}</h3><div class="ws-options">${mainChoices(item).map(option).join("")}</div>
    ${more}<p class="ws-chosen" role="status">${word("clue")}　<b>${cue ? word(cue) : "—"}</b></p>
    ${btn("report",word("report"),"",'class="ws-go" data-ws-needs-photo'+disabled(!cue || !writable))}
    ${hint("local")}`;
}
function detail(view,state,item,opts) {
  const {o,slot,reported,seen} = item;
  const ready = !!reported;
  const ask = !ready && state.tab==="special" && slot<0;
  const inRequest = slot >= 0 || item.special;
  const sources = `<figcaption>${o.date ? word("date")+" "+day(o.date)+"<br>" : ""}
    ${word("gameDate")} ${day(dateInJapan(seen))}<br>${credit(o)}</figcaption>`;
  const zoom = btn("zoom",`${photo(o,true,opts.photoAttrs)}<span role="status">${word("loading")}</span>`,"",
    'class="ws-photo" disabled aria-busy="true"');
  let body;
  if (ready) {
    const step = opts.showFirst && opts.firstStep?.(o);
    const follow = step ? hint(step) + btn("shiori",word("showFirst"),"",'class="ws-go"') : hint("next");
    const status = state.complete ? `<p class="ws-receipt" role="status">${icon("check")} ${word("saved")}</p>` : "";
    body = `${status}<p>${word("reported")}　${day(dateInJapan(reported))}</p>
      <h3>${word("clue")}</h3><p class="ws-kept">${word(item.cue)}</p>${follow}
      ${btn("list",word("list"),"",step?'class="ws-again"':'class="ws-go"')}`;
  } else if (ask) {
    const duplicate = view.picks.findIndex(r=>r?.kind === item.kind);
    const swap = duplicate>=0 || view.picks.length>=SPECIAL_LIMIT;
    body = `<h3>${word("route")}</h3>${hint("invite")}
      ${btn(swap?"replace":"pick",word(swap?"replace":"choose"),duplicate,'class="ws-go" data-ws-needs-photo disabled')}
      ${swap ? hint("kept") : ""}`;
  } else {
    body = `<div class="ws-observe">${cueButtons(item,false)}</div>`+
      (slot >= 0 ? btn("remove",word("remove"),slot,disabled(!view.writable)) : "");
  }
  return `<div class="ws-heading">${btn("list",icon("back")+word("list"))}<h3>${label(o)}</h3></div>
    <div class="ws-spread"><figure>${zoom}${sources}</figure><div class="ws-task">
      ${inRequest?holding():""}${body}${opts.consult?.(o,{media:item.media}) || ""}
    </div></div>`;
}
function replace(view,state,item,opts) {
  const {picks} = view, {photoAttrs} = opts;
  const confirming = Number.isInteger(state.replace);
  const rows = confirming ? [picks[state.replace],item] : picks;
  const options = rows.map((r,i)=>{
    if (!r) return `<div class="ws-withheld">${missing}${word("hidden")}</div>`;
    if (confirming) return `<figure><div class="ws-frame">${photo(r.o,false,photoAttrs)}</div><figcaption>${label(r.o)}</figcaption></figure>`;
    return tile(r,photoAttrs,"swap",i);
  }).join("");
  return `<h3>${word(confirming?"replace":"which")}</h3>
    <div class="ws-grid ${confirming?"ws-pair":""}">${options}</div>${hint("kept")}
    <div class="ws-actions">${btn("cancel",word("cancel"))}
      ${confirming ? btn("confirm",word("confirm"),state.replace,'class="ws-go"'+disabled(!view.writable)) : ""}</div>
    ${credits(rows.filter(Boolean).map(r=>r.o))}`;
}

export const findItem = (view,id) => view.pending.find(r=>r.id===id) || view.reported.find(r=>r.id===id);
export function studyPaper(view,state,opts={}) {
  if (view.damaged) return hint("damaged");
  const item = findItem(view,state.id);
  const alert = view.temporary ? "temporary" : state.notice;
  const status = alert ? `<p role="alert" class="ws-alert">${word(alert)}</p>` : "";
  if (!item) return status+shelf(view,state,opts);
  if (state.swapping) return status+replace(view,state,item,opts);
  return status+detail(view,state,item,opts);
}

// わたしの小さな企画展（68）: 自分の野帳から1〜3種を選んでポスターにし、コルクの掲示板に貼って全員に見せる（一人3枚まで）。
// 掲示板は拡大・縮小・移動できる大きなキャンバス。ポスター1枚分のます目に分け、空いたますに貼る（重ならない）。
// 見た人は決まった言葉の反応を押せる（1枚に1回、押し直せる）。不適切な展示は報告できる（3件で、開発者が見るまで隠れる）。
// 展示は中継サーバーに保存する（GET/POST /exhibits）。本人の印は、ブラウザーごとの合い鍵。開発者は合言葉をサーバーで確かめる。
// 前に読みこんだ一覧は localStorage に、写真は sw-photos.js（観察写真だけを扱うサービスワーカー）に残し、つながらないときも見返せる。
// 言葉は番号で送る。番号の数は server/src/index.js の EX と同じにすること。
import { CW, CH, posterOverview, posterStep } from "./poster-layout.js";
import { icon, illustratedIcon } from "../ui/icons.js";
import { choiceKey, moveFocus } from "../ui/choice-focus.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { bingoPhoto, photoLicense } from "../exploration/records.js";
import { openPhotoZoom } from "../observations/photo-zoom.js";
import { credit, credits, dateLabel } from "../exploration/elements.js";
import { speciesName, t } from "../locale/i18n.js";
import { weekHero, weekPreview } from "./campus-week.js";
import { loadLearn, learnHtml, LEARN_TABS, openPhotoViewer } from "./learnboard.js";
import { scenePrint } from "../ui/trail-guide.js";

// ---- 言葉（このゲームはバーチャル。見ているのは、だれかが実際にキャンパスで撮った記録の写真） ----
export const REACTIONS = [
  ["heart", "いいね！"], ["star", "すごい！"], ["search", "知らなかった！"], ["camera", "写真がきれい！"],
  ["telescope", "実際に見てみたい！"], ["target", "探してみる！"], ["check", "実際に見た！"], ["book", "参考になる！"],
];
// タイトル: 0・1 は場所を入れる文
export const TITLES = ["{p}で見つけた", "{p}の生き物", "わたしのお気に入り", "今週の発見", "はじめて見つけた！", "この季節に出会えた",
  "小さな生き物たち", "空を見上げたら", "名前を覚えたい生き物たち", "見分けがむずかしい生き物"];
export const PLACES = ["白樺並木", "成池", "牧場のまわり", "牛舎のまわり", "中央館のまわり", "森の散策路", "畑", "キャンパスのあちこち"];
export const COMMENTS = ["写真がとてもきれい", "色や模様がすてき", "形がおもしろい", "こんな生き物がいるなんて", "名前がおもしろい", "見分け方を覚えたい",
  "似た生き物とくらべてみて", "記録した人に感謝", "実際に見てみたい", "実際に見たことがある！", "今度キャンパスで探してみる！", "見つけたら教えてね"];
// ポスターの見た目
const PAPERS = [["#f6f7f3", "白樺の紙"], ["#fbf3dc", "クリーム"], ["#e3eedb", "うす緑"], ["#dcebf3", "うす空色"], ["#f7e1e4", "さくら"], ["#f1e3b8", "わら色"]];
const FASTS = ["画びょう（赤）", "画びょう（黄）", "画びょう（緑）", "マスキングテープ", "クリップ"];
const LAYOUTS = ["並べる", "散らす", "ポラロイド風"];
// 掲示板のます目（1ますにポスター1枚）。ますの数はサーバーから届く cols・rows を使う
// 3枚の写真、出典、反応2段と左右8度の傾きに余裕を持たせる。

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEY = "exhibitKey", CACHE = "exhibitCache", SEEN = "exhibitSeen";
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 保存できなくても続ける */ } } };
function myKey() {
  let k = ls.get(KEY);
  if (!/^[0-9a-z]{32}$/.test(k || "")) {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    k = [...b].map((x) => "0123456789abcdefghijklmnopqrstuvwxyz"[x % 36]).join("");
    ls.set(KEY, k);
  }
  return k;
}
const titleText = (t) => (typeof t === "string" ? t : (TITLES[t?.t] || TITLES[2]).replace("{p}", PLACES[t?.p] || PLACES[7]));
const commentText = (c) => (typeof c === "string" ? c : COMMENTS[c] || "");
const medium = (url) => (url ? url.replace(/\/small\./i, "/medium.") : "");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// 写真の見え方 v = [倍率, 横のずれ%, 縦のずれ%]。ずらせるのは、拡大してはみ出した分まで（枠に隙間が出ないように）
const fixV = (v) => { const z = clamp(Number(v?.[0]) || 1, 1, 4), m = (z - 1) * 50; return [z, clamp(Number(v?.[1]) || 0, -m, m), clamp(Number(v?.[2]) || 0, -m, m)]; };
const imgStyle = (v) => { const [z, x, y] = fixV(v); return `transform:translate(${x.toFixed(1)}%,${y.toFixed(1)}%) scale(${z.toFixed(2)})`; };
const sumR = (e) => (e?.r || []).reduce((a, b) => a + b, 0);
// 作る画面で種を絞りこむ分類群（アイコンは ICOOON MONO）
const TAXA = [["Aves", "鳥類", "bird"], ["Plantae", "植物", "leaf"], ["Insecta", "昆虫", "bug"], ["Arachnida", "クモ類", "spider"], ["Mammalia", "哺乳類", "paw"],
  ["Amphibia", "両生類", "frog"], ["Reptilia", "爬虫類", "snake"], ["Mollusca", "軟体動物", "snail"], ["Fungi", "菌類", "mushroom"]];
// ひらがなをカタカナに直して比べる（「しじゅうから」でもシジュウカラが見つかるように）
const kata = (t) => String(t || "").toLowerCase().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const ERRORS = { limit: "ポスターは、もう貼れる枚数まで貼っています", taken: "その場所はふさがっています。ほかの場所を選んでね", "too many": "少し待ってから、もう一度試してね" };

// ctx: { relay: wss の URL, obs: 観察記録, showDetail(o), myName(), dev, showToast, panelOpened, panelClosed }
export function createExhibition(ctx) {
  const base = ctx.relay.replace(/^ws/, "http").replace(/\/ws$/, "/exhibits");
  const devPass = () => (ctx.dev ? ls.get("devMode") : null);
  const byName = new Map();
  for (const o of ctx.obs) if (photoLicense(o)) { if (!byName.has(o.name)) byName.set(o.name, []); byName.get(o.name).push(o); }
  for (const l of byName.values()) l.sort((a, b) => (a.grade === "research" ? 0 : 1) - (b.grade === "research" ? 0 : 1));
  // 展示に指定された写真が掲載できなくなったら、別の日の写真に差し替えない。
  const recOf = (name, oid) => {
    const group = byName.get(name);
    return oid == null ? group?.[0] : group?.find(o => o.id === oid);
  };
  const readNotes = key => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };

  // 企画展で実際に読み込んだ写真だけを保存する。設置先がサブフォルダーのときもゲーム内に限定。
  let worker;
  function enableBoardStorage() {
    if (worker || !("serviceWorker" in navigator) || location.protocol==="file:") return;
    const url=new URL("../../sw-photos.js",import.meta.url);
    worker=navigator.serviceWorker.register(url).catch(()=>{worker=null;});
  }
  let inFlight=null,loadedAt=-Infinity,edition=0;
  let data = null, offline = false, mode = "board", draft = null, editId = null;
  let place = null;   // 貼る場所を選んでいるとき: { kind: "new", ex } か { kind: "move", id }
  let view = null;    // 掲示板の見え方 { s: 倍率, x, y }
  let boardResize;
  let focusId = null; // 次に掲示板を出すとき、まん中に出すポスター
  let filt = { q: "", g: "" }; // 作る画面の種の絞りこみ（検索の文字と分類群）
  const panel = document.createElement("div");
  panel.id = "exhibit"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "生き物掲示板");
  document.body.append(panel);
  for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) panel.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  const mine = () => (Array.isArray(data?.mine) ? data.mine : data?.mine ? [data.mine] : []);
  // 貼れる枚数: 中継サーバーの上限（3）と、シオリさんのお願いでふえる枚数の小さいほう。開発者は上限まで
  const maxPosters = () => (data?.dev ? data?.max || 3 : Math.min(data?.max || 3, ctx.posterLimit?.() ?? 3));
  const cols = () => data?.cols || 16, rows = () => data?.rows || 12;

  function load(reuse=false) {
    if (inFlight) return inFlight;
    if (reuse && data && !offline && performance.now()-loadedAt<10000) return Promise.resolve(data);
    const start=edition;
    inFlight=readBoard(start).finally(()=>{inFlight=null;});
    return inFlight;
  }
  function updateData(list) {
    data=list;
    offline=false;
    loadedAt=performance.now();
    ls.set(CACHE,JSON.stringify(data));
  }
  async function readBoard(start) {
    try {
      const q = new URLSearchParams({ k: myKey() }); const d = devPass();
      const r = await fetch(`${base}?${q}`, { cache: "no-store", headers: d ? { "X-Dev": d } : {}, signal: AbortSignal.timeout?.(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const list=await r.json();
      // 反応数の古い返信で、その間に貼ったり動かしたポスターを巻き戻さない。
      if(start===edition)updateData(list);
    } catch {
      if (start!==edition) return data;
      offline=true;
      data=readNotes(CACHE);
      if(!Array.isArray(data?.list))data={list:[],mine:[],my:{},dev:false};
    }
    return data;
  }
  async function send(body) {
    if (offline) { ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2400); return false; }
    const d = devPass();
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k: myKey(), ...(d ? { dev: d } : {}), ...body }), signal: AbortSignal.timeout?.(10000) });
      const j = await r.json();
      if (!r.ok || j.error) { ctx.showToast(ERRORS[j.error] || "うまく送れませんでした", 2600); return false; }
      edition++;
      updateData(j);
      return true;
    } catch { ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2600); return false; }
  }
  const markSeen = () => ls.set(SEEN, String(data.list.filter((e) => mine().includes(e.id)).reduce((a, e) => a + sumR(e), 0)));

  // ---- ポスター（作る画面の見本と、掲示板で同じ形） ----
  function posterHtml(e, i, preview = false) {
    const look = e.dev ? { a: e.look?.a ?? -2, p: -1, f: 3, l: e.look?.l ?? 0 } : e.look || { a: 0, p: 0, f: 0, l: 0 };
    const own = !preview && mine().includes(e.id), myR = data?.my?.[e.id];
    const items = e.items.map((it, k) => {
      const o = recOf(it.n, it.o);
      return `<figure class="ex-ph" data-k="${k}" style="--r:${look.l === 1 ? (k % 2 ? 4 : -3) : 0}deg">
        <button type="button" ${preview ? "tabindex=\"-1\"" : `data-show="${i}:${k}"`} aria-label="${esc(speciesName(o, it.n))}の記録を見る"><span class="ex-frame">${o?.photo ? `<img ${preview ? "" : 'crossorigin="anonymous"'} src="${esc(medium(o.photo))}${preview?"":"?view=exhibit"}" alt="" loading="lazy" draggable="false" style="${imgStyle(it.v)}" />` : icon("photo")}</span></button>
        <figcaption><b>${esc(speciesName(o, it.n))}</b>${commentText(it.c) ? `<span>${esc(commentText(it.c))}</span>` : ""}</figcaption></figure>`;
    }).join("");
    // 反応: アイコンの1列。数はアイコンの横に。自分のポスターでは押せない（数だけ見える）
    const reacts = REACTIONS.map(([ic, label], r) => {
      const n = e.r?.[r] || 0, on = myR === r;
      if (preview || own) return n ? `<span class="ex-rc" title="${esc(label)}">${icon(ic)}<b>${n}</b></span>` : "";
      return `<button type="button" data-react="${i}:${r}" class="ex-rc${on ? " on" : ""}" title="${esc(label)}" aria-label="${esc(label)}${n ? ` ${n}` : ""}" aria-pressed="${on}">${icon(ic)}${n ? `<b>${n}</b>` : ""}</button>`;
    }).join("");
    const devTools = !preview && data?.dev ? `<div class="ex-devtools"><span class="ex-devtag">開発者</span>
        <button type="button" data-pick="${i}">${e.pick ? "おすすめを外す" : "おすすめにする"}</button>
        ${e.rep ? `<span>報告 ${e.rep}件</span><button type="button" data-ok="${i}">問題なし（出し直す）</button>` : ""}
        ${own ? "" : `<button type="button" data-devmove="${i}">動かす</button><button type="button" data-del="${i}">取り下げる</button>`}</div>` : "";
    return `<article class="ex-poster${e.dev ? " dev" : ""}${own ? " own" : ""} fast-${look.f} lay-${look.l}" style="--a:${look.a}deg;--paper:${look.p < 0 ? "#e9defa" : PAPERS[look.p]?.[0] || PAPERS[0][0]}" ${preview ? "" : "tabindex=\"0\""} data-id="${esc(e.id)}">
      ${e.pick ? `<span class="ex-pick" title="おすすめ">${icon("star")}</span>` : ""}
      ${e.dev ? `<span class="ex-devband">開発者</span>` : ""}
      <h3>${esc(titleText(e.title))}</h3>
      <div class="ex-items n-${e.items.length}">${items}</div>
      <div class="ex-by"><span>${esc(e.name || "ゲスト")}${own ? "（あなた）" : ""}${e.held ? `<span class="ex-held">確認中（報告があったため、今はほかの人に見えていません）</span>` : ""}</span>
        ${preview ? "" : `<button type="button" data-photo-info="${i}">写真の出典</button>`}</div>
      <div class="ex-reacts">${reacts}</div>
      ${myR != null && !own && !preview ? `<p class="ex-myr">あなたの反応: ${esc(REACTIONS[myR]?.[1] || "")}</p>` : ""}
      ${preview ? "" : own ? `<div class="ex-own"><button type="button" data-edit="${i}">差し替える</button><button type="button" data-move="${i}">場所を動かす</button><button type="button" data-drop="${i}">取り下げる</button></div>`
        : e.reported ? `<small class="ex-reported">報告しました</small>` : `<button type="button" class="ex-report" data-report="${i}">不適切な展示を報告</button>`}
      ${devTools}
    </article>`;
  }

  // ---- 掲示板（拡大・縮小・移動できるキャンバス） ----
  // 189・190・195: 掲示板の上のタブで、企画展と学びの掲示を切り替える
  let boardTab = "home", homeScroll = 0, previous = null;
  const tabHistory=[], editorHistory=[];
  let originalDraft="";
  const changed=entry=>entry.draft && JSON.stringify(entry.draft)!==entry.originalDraft;
  // 作成中のタブを閉じると、写真の位置や紙色も含めて編集が失われる。
  function leaveEditor(done,all=false){
    if(!changed({draft,originalDraft}) && !(all && editorHistory.some(changed)))return done();
    const editing=draft;
    askConfirm({title:"ポスターの編集をやめますか？",
      body:all && editorHistory.some(changed) ? "ほかのタブも含め、まだ掲示していない変更が消えます。" : "このポスターで、まだ掲示していない変更が消えます。",
      ok:"変更を破棄",cancel:"編集を続ける",danger:true
    }).then(ok=>{if(ok && editing===draft && !panel.hidden)done();});
  }
  const sharePoster=(poster,edit=false)=>askConfirm({
    title:edit?"ポスターを差し替えますか？":"ここにポスターを貼りますか？",
    body:`「${poster.name}」の名前で、${poster.items.length}枚の写真とコメントが掲示板を見る人に公開されます。${edit?"今の展示は置き換わります。":""}`,
    ok:edit?"差し替える":"掲示する",cancel:"やめる",
  });
  function editingPosition() {
    const grid=panel.querySelector(".ex-make-grid");
    const form=panel.querySelector(".ex-form");
    const tabs=panel.querySelector(".ex-tabs");
    const top=grid?.scrollTop||0, inner=form?.scrollTop||0, left=tabs?.scrollLeft||0;
    return () => {
      const page=panel.querySelector(".ex-make-grid"), inputs=panel.querySelector(".ex-form");
      const bar=panel.querySelector(".ex-tabs");
      if (page) page.scrollTop=top;
      if (inputs) inputs.scrollTop=inner;
      if (bar) bar.scrollLeft=left;
    };
  }
  const boardHead = (label="生き物掲示板")=>`<div class="ex-head">
    <button type="button" class="ex-prev">${icon("back")} 戻る</button><b>${label}</b>
    <button type="button" class="ex-close" aria-label="閉じる">${icon("close")}</button></div>`;
  const tile=(id,image,label,hint)=>`<button type="button" data-board="${id}" class="ex-tile">
    <img src="./assets/ui/guide-${image}.webp" alt="" loading="lazy"><span><b>${label}</b><small>${hint}</small></span></button>`;
  function boardHome() {
    const week=ctx.weeklyRecords();
    panel.innerHTML=boardHead()+`<div class="ex-home">
      ${weekHero(week,"button")}
      ${weekPreview(week)}
      <h3>${icon("leaf")} 掲示板をめくる</h3>
      <div class="ex-tiles">${tile("exhibit","bulletin","みんなの企画展","仲間が選んだ写真を見る")}
        ${tile("event","team","観察会","お題を決めてビンゴ")}</div>
      <div class="ex-lanes">${tile("clubs","campus","サークル・研究室","活動紹介と一枚展")}
        ${tile("quiz","kotoha","生き物クイズ","写真から名前を当てよう")}
        ${tile("pairs","forest","見分けのこつ","二枚の写真で比べよう")}
        ${tile("aliens","walk","外来種","キャンパスの身近な生き物")}
        ${tile("experts","avenue","くわしい人の一言","学内で観察するヒント")}</div></div>
      <div class="ex-foot"><button type="button" data-board="book">${icon("book")} 野帳を見る</button>
      <button type="button" data-board="new">${icon("photo")} 今週の記録</button></div>`;
    panel.querySelector(".ex-close").onclick=()=>close();
    for(const b of panel.querySelectorAll("[data-record]")) b.onclick=()=>{
      const o=week.photos.find(o=>o.id===Number(b.dataset.record));
      if(o) ctx.showDetail(o);
    };
    wireBoardTabs();
    panel.querySelector(".ex-home").scrollTop=homeScroll;
  }
  const boardTabsHtml = () => `<nav class="ex-boardtabs" role="tablist" aria-label="掲示板の種類">${[["exhibit", "photo", "企画展"], ...LEARN_TABS].map(([id, ic, label]) =>
    `<button type="button" role="tab" data-board="${id}" aria-selected="${boardTab === id}" class="ex-bt-${id}${boardTab === id ? " on" : ""}">${illustratedIcon(ic)}<span>${label}</span></button>`).join("")}</nav>`;
  // 掲示作品の読み込み中も、ほかの読み物をすぐに開ける。
  let opening = 0;
  function wireBoardTabs() {
    panel.querySelector(".ex-prev")?.addEventListener("click",back);
    panel.querySelectorAll("[data-board]").forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      const target=b.dataset.board;
      if(boardTab===target) return;
      const home=panel.querySelector(".ex-home");
      if(home) homeScroll=home.scrollTop;
      const next={clubs:ctx.openClubs,new:ctx.openRecent,event:ctx.openEvent,book:ctx.openBook,quiz:ctx.openQuiz}[target];
      if(next) {
        const origin=previous;
        close(true);
        const resume=()=>open(origin,true);
        if (target==="new") next(resume,b.dataset.period);
        else next(resume);
        return;
      }
      tabHistory.push({tab:boardTab,scroll:panel.querySelector(".lb-body")?.scrollTop || 0});
      showTab(target);
    });
  }
  async function showTab(id,y=0) {
    boardResize?.disconnect();
    const current=++opening;
    boardTab=id;
    if(id==="home") {boardHome();return;}
    panel.innerHTML=boardHead()+boardTabsHtml()+'<p class="ex-loading" role="status">読み込んでいます…</p>';
    panel.querySelector(".ex-close").onclick=()=>close();
    wireBoardTabs();
    if(id!=="exhibit") await loadLearn();
    else {
      enableBoardStorage();
      if (!data || offline) await load();
    }
    if(panel.hidden || current!==opening) return;
    render();
    const body=panel.querySelector(".lb-body");
    if(body)body.scrollTop=y;
  }
  // 画面の外へ Tab が漏れたり、Enter が散歩のチャットを開いたりしないようにする。
  function key(e) {
    if(e.isComposing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const typing=e.target.closest("textarea,input,select,[contenteditable]");
    if(e.key==="Escape" || (!typing && e.key==="Backspace")){
      e.preventDefault();
      if(!e.repeat) {
        if(typing)typing.blur();
        else back();
      }
      return;
    }
    const area=panel.querySelector(".lb-viewer")||panel;
    if(e.key==="Tab"||(!typing && !e.target.closest(".ex-world"))){
      choiceKey(area,e);
    }
  }
  function back() {
    if (panel.hidden) return;
    const picture=panel.querySelector(".lb-viewer .paper-prev");
    if(picture)return picture.click();
    if (place) {panel.querySelector(".ex-cancel")?.click(); return;}
    if (mode==="make") {
      return leaveEditor(()=>{
        const prev=editorHistory.pop();
        if (prev) {
          ({editId,draft,filt,originalDraft}=prev);
          renderMake();
          prev.restore();
        } else {
          mode="board"; draft=null; render();
        }
      });
    }
    const last=tabHistory.pop();
    if (last) {showTab(last.tab,last.scroll);return;}
    const again=previous;
    close(!!again);
    again?.();
  }
  function renderLearn() {
    panel.innerHTML = `${boardHead()}
      ${boardTabsHtml()}<div class="lb-body">${learnHtml(boardTab, ctx.obs || [])}</div>`;
    panel.querySelector(".ex-close").onclick = (e) => { e.stopPropagation(); close(); };
    wireBoardTabs();
    panel.querySelector(".ex-retry")?.addEventListener("click",()=>showTab(boardTab));
    panel.querySelectorAll("[data-lb]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      // 写真を選び直したら、読んでいた位置のまま描き直す
      openPhotoViewer(panel, ctx.obs, b.dataset.lb, () => {
        const y=panel.querySelector(".lb-body").scrollTop;
        renderLearn();
        panel.querySelector(".lb-body").scrollTop=y;
      },openPhotoZoom);
    }));
  }
  function render() {
    boardResize?.disconnect();
    if(boardTab==="home")return boardHome();
    if (mode === "make") return renderMake();
    if (boardTab !== "exhibit" && !place) return renderLearn();
    const list = data?.list || [];
    const used = new Set(list.map((e,i) => e.cell ?? i));
    const n = mine().length, max = maxPosters();
    const C = cols(), R = rows();
    const at = (c) => `left:${(c % C) * CW}px;top:${Math.floor(c / C) * CH}px`;
    const cells = place ? Array.from({ length: C * R }, (_, c) => c).filter((c) => !used.has(c))
      .map((c) => `<button type="button" class="ex-cell" tabindex="-1" data-cell="${c}" style="${at(c)}">${icon("plus")}<span>ここに貼る</span></button>`).join("") : "";
    panel.innerHTML = `${boardHead()}
      ${place ? "" : boardTabsHtml()}
      ${place ? `<div class="ex-placebar"><b>${place.kind === "new" ? "貼る場所を選んでください" : "動かす先を選んでください"}</b><span>点線のますを押します</span><button type="button" class="ex-cancel">やめる</button></div>`
        : `<div class="ex-bar">
        ${offline?`<button type="button" class="ex-retry">${illustratedIcon("photo")} 展示を読み直す</button>`:
        `<button type="button" class="ex-make" aria-label="ポスターを作る"${n >= max ? " disabled" : ""}>${icon("plus")} <span>ポスターを作る</span><b>作る</b><small>${n}/${max}</small></button>`}
        ${n ? `<span class="ex-minelinks"><span>自分のポスター</span><small>自分</small>${mine().map((id, k) => `<button type="button" aria-label="${esc(t("自分のポスター {n}",{n:k+1}))}" data-goto="${esc(id)}">${k + 1}</button>`).join("")}</span>` : ""}
        ${data?.dev ? `<span class="ex-devtag">開発者モード</span>` : ""}
      </div>
      <p class="ex-lead">野帳で見つけた生き物をポスターにして貼れます（一人${max}枚まで）。見た人は反応を押せます。${max < (data?.max || 3) ? "シオリさんのお願いをかなえると、貼れる枚数がふえます。" : ""}</p>
      ${offline && list.length ? `<p class="ex-offline">通信できないため、前に見た展示を表示しています。</p>` : ""}`}
      ${!list.length && !place ? `<div class="ex-view ex-vacant">
        <div class="ex-empty">${scenePrint("board")}<b>${offline ? "展示を読み込めませんでした" : "最初の一枚を飾ろう"}</b>
          <span>${offline ? "通信が戻ったら「展示を読み直す」を押してね。ほかの話題は今も読めるよ。" : "野帳からお気に入りの生き物を選んで、みんなに紹介してみよう。"}</span></div>
      </div>` : `<div class="ex-stage"><div class="ex-view" tabindex="0" aria-label="掲示板。ドラッグで移動、ピンチかホイールで拡大・縮小">
        <div class="ex-world" style="width:${C * CW}px;height:${R * CH}px;--slot-w:${CW}px;--slot-h:${CH}px">
          ${cells}
          ${list.map((e, i) => `<div class="ex-slot${place?.kind === "move" && place.id === e.id ? " moving" : ""}" style="${at(e.cell ?? i)}"></div>`).join("")}
        </div>
        </div><div class="ex-zoom"><button type="button" data-zoom="1.25" aria-label="拡大">${icon("plus")}</button><button type="button" data-zoom="0.8" aria-label="縮小">${icon("minus")}</button><button type="button" data-zoom="fit" aria-label="全体を見る">${icon("fullscreen")}</button>
          <button type="button" class="ex-turn" hidden>${icon("jump")}<span></span></button></div>
      </div>`}`;
    if (list.length || place) setupView(list);
    wire(list);
  }
  function setupView(list) {
    const vEl = panel.querySelector(".ex-view"), world = panel.querySelector(".ex-world");
    const W = cols() * CW, H = rows() * CH;
    const slots=[...world.querySelectorAll(".ex-slot")];
    const turn=panel.querySelector(".ex-turn");
    const colsNow=cols();
    const positions=list.map((e,i)=>{
      const cell=e.cell??i;
      return {x:(cell%colsNow)*CW,y:Math.floor(cell/colsNow)*CH};
    });
    // 全体図では紙片だけにする。拡大時も見ているあたりだけにボタンと写真を付ける。
    function fillSlot(i,full,thumb=false){
      const slot=slots[i], e=list[i];
      const mode=full?"details":thumb?"photo":"title";
      if(slot.dataset.size===mode)return;
      slot.dataset.size=mode;
      slot.inert=!!place;
      if(full){
        slot.innerHTML=posterHtml(e,i);
        if(!place)wirePoster(slot,list);
      }else{
        const b=document.createElement("button");
        b.type="button";b.className="ex-mini";
        b.setAttribute("aria-label",(e.name||"ゲスト")+"のポスターを拡大");
        b.style.setProperty("--sheet-color",PAPERS[e.look?.p]?.[0]||PAPERS[0][0]);
        b.textContent=titleText(e.title);
        if(thumb && e.items.length){
          const it=e.items[0], o=recOf(it.n,it.o);
          if(o?.photo){
            const img=document.createElement("img");
            img.alt=speciesName(o,it.n);img.draggable=false;
            img.crossOrigin="anonymous";img.loading="lazy";
            img.onerror=()=>img.replaceWith(document.createTextNode(img.alt));
            img.src=medium(o.photo)+"?view=exhibit";
            b.append(img);
          }
        }
        b.onclick=ev=>{
          ev.stopPropagation();
          focusPoster(e,baseS());adjustSize();
          if(ev.detail===0)slot.firstElementChild.focus({preventScroll:true});
        };
        slot.replaceChildren(b);
      }
    }
    let frame="";
    // 中央の紙だけを調べる。ドラッグで同じ方向に動き続けてもラベルは作り直さない。
    function pageStep(alignPhotos=false){
      if(place || !view || view.fit || !view.w || view.s<.92*baseS())return 0;
      const mid=(vEl.clientWidth/2-view.x)/view.s;
      const i=positions.findIndex(p=>Math.abs(p.x+CW/2-mid)<CW/2 &&
        (p.y+CH)*view.s+view.y>12 && p.y*view.s+view.y<view.h-12);
      if(i<0)return 0;
      const card=slots[i].firstElementChild;
      if(!card?.matches(".ex-poster"))return 0;
      const top=view.y+(positions[i].y+38)*view.s;
      const photos=[];
      if(alignPhotos){
        const frame=vEl.getBoundingClientRect();
        for(const btn of card.querySelectorAll("[data-show]")){
          const r=btn.getBoundingClientRect();
          if(r.bottom>frame.bottom && r.height<frame.height-10)photos.push((r.top-frame.top)*view.h/frame.height);
        }
      }
      return posterStep(top,top+card.offsetHeight*view.s,view.h,photos);
    }
    function showTurn(){
      const step=pageStep(),dir=step<0?"down":step>0?"up":"";
      if(turn.dataset.dir===dir)return;
      turn.dataset.dir=dir;
      turn.hidden=!dir;
      if(dir)turn.querySelector("span").textContent=dir==="down"?"続き":"上へ";
    }
    turn.onclick=e=>{
      e.stopPropagation();
      const step=pageStep(true);
      if(step){view.y+=step;apply();}
    };
    function apply() {
      world.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.s})`;
      const s=view.s;
      const x=Math.floor((-view.x-70)/s/CW),y=Math.floor((-view.y-80)/s/CH);
      const u=Math.floor(((view.w||0)-view.x+70)/s/CW),v=Math.floor(((view.h||0)-view.y+80)/s/CH);
      const mini=s<.92*baseS(), thumb=mini && s>=.26;
      const rect=`${x},${y},${u},${v},${mini},${thumb}`;
      if (frame===rect) return showTurn();
      frame=rect;
      for (let i=0;i<positions.length;i++){
        const c=positions[i].x/CW,r=positions[i].y/CH;
        const nearby=list.length<=8 || (c>=x && c<=u && r>=y && r<=v);
        fillSlot(i,nearby && !mini,nearby && thumb);
      }
      showTurn();
    }
    const minS = () => Math.max(0.006,Math.min(vEl.clientWidth/W,vEl.clientHeight/H)*.96);
    const centerOn = (fx, fy, s) => { view = { s, x: vEl.clientWidth / 2 - fx * s, y: vEl.clientHeight / 2 - fy * s }; };
    const cellCenter = (c) => [((c % cols()) + 0.5) * CW, (Math.floor(c / cols()) + 0.5) * CH];
    const baseS = () => clamp((vEl.clientWidth-12)/280,.57,1);
    const cellOf = (e) => e.cell ?? list.indexOf(e); // 前の版の一覧（ますの番号がない）でも位置を決められるように
    // 大きなポスターは先頭から、小さなものは中央に。横向きでも見出しを隠さない。
    function focusPoster(e,s) {
      const [cx,cy]=cellCenter(cellOf(e));
      const index=list.indexOf(e);
      fillSlot(index,true);
      const poster=slots[index].firstElementChild;
      const mid=38+(poster?.offsetHeight||420)/2;
      const top=38+(poster?.offsetHeight||420)>vEl.clientHeight/s?28:0;
      centerOn(cx,cy-CH/2+Math.min(mid,top+vEl.clientHeight/(2*s)),s);
    }
    function adjustSize(){
      const w=vEl.clientWidth,h=vEl.clientHeight;
      if(!view || !w || !h) return;
      // 画面倍率と紙の縮尺がかかっても、紙の中の操作は指先で押せる高さにする。
      const factor=baseS()*vEl.getBoundingClientRect().width/w;
      world.style.setProperty("--ex-hit",Math.max(44,Math.ceil(45/factor))+"px");
      // 低い画面でも写真が一度に見えるようにする。投稿時の4:3と切り取り位置は維持する。
      world.style.setProperty("--ex-photo",Math.max(132,Math.floor((h/baseS()-58)*4/3))+"px");
      if(view.fit){
        Object.assign(view,posterOverview(place?[]:positions,vEl.clientWidth,h,cols(),rows()));
      }else if (view.w) {
        view.x+=(w-view.w)/2;
        view.y+=(Math.max(0,h-560)-Math.max(0,view.h-560))/2;
      }
      view.w=w;view.h=h;
      apply();
    }
    const target = focusId && list.find((e) => e.id === focusId);
    if (place) {
      // 今の視野にいちばん近い空き枠を見せ、やめたときは縮尺ごと戻す。
      const c = view ? [(vEl.clientWidth/2-view.x)/view.s,(vEl.clientHeight/2-view.y)/view.s] : [W/2,H/2];
      let slot, nearest=Infinity;
      for (const el of world.querySelectorAll(".ex-cell")) {
        const [x,y]=cellCenter(+el.dataset.cell);
        const d=Math.hypot(x-c[0],y-c[1]);
        if (d<nearest) { nearest=d; slot=el; }
      }
      if (slot) {
        centerOn(...cellCenter(+slot.dataset.cell),baseS());
        slot.classList.add("suggested");
        slot.tabIndex=0;
      } else {
        panel.querySelector(".ex-placebar b").textContent="今は空きがありません";
        panel.querySelector(".ex-placebar span").hidden=true;
        centerOn(W/2,H/2,minS());
      }
    }
    else if (target) { focusPoster(target,Math.max(view?.s || 0, baseS())); focusId = null; }
    else if (!view) {
      // 離れた二枚の中間には何もない。最初は一枚を確実に見せる。
      focusPoster(list[0],baseS());
    }
    adjustSize();
    if (typeof ResizeObserver!=="undefined") {
      boardResize = new ResizeObserver(adjustSize);
      boardResize.observe(vEl);
    }
    const zoomAt = (f, cx, cy) => {
      view.fit=false;
      const s = clamp(view.s * f, minS(), 1.6);
      view.x = cx - (cx - view.x) * (s / view.s); view.y = cy - (cy - view.y) * (s / view.s); view.s = s; apply();
    };
    // ドラッグで移動、2本指でつまんで拡大・縮小、ホイールで拡大・縮小。少しでも動かしたら、そのあとのクリックは押したことにしない
    // 画面のボタン倍率が変わっても、指先から紙が離れないように座標を換算する。
    const localPoint=e=>{
      const r=vEl.getBoundingClientRect();
      return [(e.clientX-r.left)*vEl.clientWidth/r.width,(e.clientY-r.top)*vEl.clientHeight/r.height];
    };
    const pts = new Map(); let moved = false, start = null, pinch = null;
    vEl.addEventListener("pointerdown", (e) => {
      const point=localPoint(e);
      pts.set(e.pointerId, point);
      if (pts.size === 1) { moved = false; start = { x: point[0], y: point[1], vx: view.x, vy: view.y }; }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s: view.s }; moved = true; }
    });
    vEl.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      view.fit=false;
      const point=localPoint(e);
      pts.set(e.pointerId, point);
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()];
        zoomAt(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d / view.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      } else if (start) {
        const dx = point[0] - start.x, dy = point[1] - start.y;
        if (!moved && Math.hypot(dx, dy) > 6) moved = true;
        if (moved) { view.x = start.vx + dx; view.y = start.vy + dy; apply(); }
      }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; const p = [...pts.values()][0]; start = p ? { x: p[0], y: p[1], vx: view.x, vy: view.y } : null; };
    vEl.addEventListener("pointerup", up); vEl.addEventListener("pointercancel", up); vEl.addEventListener("pointerleave", up);
    vEl.addEventListener("click", (e) => { if (moved && e.detail) { e.stopPropagation(); e.preventDefault(); moved = false; return; }
      const cell=e.target.closest(".ex-cell");
      if(cell && view.s<.45){
        e.stopPropagation();e.preventDefault();
        centerOn(...cellCenter(+cell.dataset.cell),baseS());adjustSize();
      }
    }, true);
    vEl.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), ...localPoint(e)); }, { passive: false });
    // キーで別の紙や空き枠を選んだら、その項目が見える範囲まで掲示板を動かす。
    world.addEventListener("focusin",e=>{
      const el=e.target;
      if(!el.matches(":focus-visible"))return;
      const r=vEl.getBoundingClientRect(), t=el.getBoundingClientRect();
      const fit=(a,b,length)=>a<6||b-a>length-12 ? 6-a : Math.min(0,length-6-b);
      const dx=fit(t.left-r.left,t.right-r.left,r.width);
      const dy=fit(t.top-r.top,t.bottom-r.top,r.height);
      if(dx || dy){
        view.x+=dx*vEl.clientWidth/r.width;
        view.y+=dy*vEl.clientHeight/r.height;
        view.fit=false;
        apply();
      }
    });
    vEl.addEventListener("keydown", (e) => {
      if(e.target.hasAttribute("data-cell") && e.key.startsWith("Arrow")){
        e.preventDefault();
        moveFocus(world,e.key);
        if(e.target!==document.activeElement && document.activeElement.hasAttribute("data-cell")){
          e.target.tabIndex=-1;
          document.activeElement.tabIndex=0;
        }
        return;
      }
      if (e.target !== vEl) return;
      const step = 60, k = e.key;
      if (k === "ArrowLeft") view.x += step; else if (k === "ArrowRight") view.x -= step; else if (k === "ArrowUp") view.y += step; else if (k === "ArrowDown") view.y -= step;
      else if (k === "+" || k === "=") { zoomAt(1.25, vEl.clientWidth / 2, vEl.clientHeight / 2); return; } else if (k === "-") { zoomAt(0.8, vEl.clientWidth / 2, vEl.clientHeight / 2); return; } else return;
      e.preventDefault(); view.fit=false; apply();
    });
    panel.querySelectorAll("[data-zoom]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      if (b.dataset.zoom === "fit") { view.fit=true; adjustSize(); }
      else zoomAt(Number(b.dataset.zoom), vEl.clientWidth / 2, vEl.clientHeight / 2);
    }));
    panel.querySelectorAll("[data-goto]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); const ex = list.find((x) => x.id === b.dataset.goto);
      if (ex) { focusPoster(ex,Math.max(view.s, baseS())); adjustSize(); }
    }));
  }
  function posterSources(button,poster){
    const box=document.createElement("div");
    box.className="lb-viewer ex-source";
    box.setAttribute("role","dialog");
    box.setAttribute("aria-label","写真の出典");
    box.innerHTML=`<div class="lb-v-inner">
      <div class="lb-v-head"><button type="button" class="paper-prev">${icon("back")} 戻る</button><b>写真の出典と利用条件</b>
        <button type="button" class="lb-v-close" aria-label="出典を閉じる">${icon("close")}</button></div>
      <div class="lb-v-page">${poster.items.map(item=>{
        const o=recOf(item.n,item.o);
        return `<p class="lb-v-credit"><b>${esc(speciesName(o,item.n))}</b>${o?"　"+dateLabel(o.date)+" 観察":""}<br>
          ${o?credit(o,true):"現在、写真は表示できません。"}</p>`;
      }).join("")}</div></div>`;
    const exit=()=>{box.remove();button.focus({preventScroll:true});};
    box.onclick=e=>{if(e.target===box||e.target.closest("button")) exit();};
    panel.append(box);
    box.querySelector(".paper-prev").focus({preventScroll:true});
  }
  function wire(list) {
    panel.querySelector(".ex-close").onclick = (e) => { e.stopPropagation(); close(); };
    wireBoardTabs();
    panel.querySelector(".ex-retry")?.addEventListener("click", e=>{
      e.stopPropagation();
      showTab("exhibit");
    });
    panel.querySelector(".ex-make")?.addEventListener("click", (e) => { e.stopPropagation(); startMake(null); });
    panel.querySelector(".ex-cancel")?.addEventListener("click", e => {
      e.stopPropagation();
      const restore=place?.restore;
      view = place.prior;
      if (place?.kind === "new") mode = "make";
      place = null;
      render();
      restore?.();
    });
    panel.querySelectorAll("[data-cell]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation(); const cell = Number(b.dataset.cell), p = place;
      if (!p || panel.hidden) return;
      const confirmed=p.kind==="new" ? await sharePoster(p.ex) : await askConfirm({
        title:"ポスターをここに動かしますか？",body:"ほかの人の掲示板でも展示する位置が変わります。",ok:"動かす",
      });
      if(!confirmed || place!==p || panel.hidden)return;
      const ok = p.kind === "new" ? await send({ op: "put", ex: p.ex, cell }) : await send({ op: "move", id: p.id, cell });
      if (!ok) { await load(); return render(); } // ふさがっていたら、一覧を読み直して空いたますを出し直す
      place = null; draft = null;
      if (p.kind === "new") { markSeen(); focusId = data.list.find((x) => x.cell === cell)?.id; ctx.showToast("ポスターを掲示板に貼りました", 2200); }
      else { focusId = p.id; ctx.showToast("ポスターを動かしました", 1800); }
      render();
    }));
  }
  function wirePoster(slot,list) {
    const at=s=>{const [i,k]=s.split(":").map(Number);return [list[i],k];};
    for (const b of slot.querySelectorAll("[data-photo-info]"))b.onclick=()=>posterSources(b,list[+b.dataset.photoInfo]);
    slot.querySelectorAll("[data-show]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [ex, k] = at(b.dataset.show); const o = recOf(ex.items[k].n, ex.items[k].o); if (o) ctx.showDetail(o); }));
    slot.querySelectorAll("[data-react]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation();
      const [ex, r] = at(b.dataset.react);
      if (await send({ op: "react", id: ex.id, r: data.my?.[ex.id] === r ? -1 : r })) { render(); panel.querySelector(`[data-react="${b.dataset.react}"]`)?.classList.add("pop"); }
    }));
    slot.querySelectorAll("[data-report]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation();
      const [ex] = at(b.dataset.report);
      if (!await askConfirm(confirmCopy("reportPoster"))) return;
      if (await send({ op: "report", id: ex.id })) { ctx.showToast("報告しました。ありがとうございます", 2200); render(); }
    }));
    slot.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); startMake(list[Number(b.dataset.edit)].id); }));
    slot.querySelectorAll("[data-move], [data-devmove]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); if (offline) return ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2400);
      place = { kind: "move", prior:view, id: list[Number(b.dataset.move ?? b.dataset.devmove)].id }; render();
    }));
    slot.querySelectorAll("[data-drop]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation(); const ex = list[Number(b.dataset.drop)];
      if (!await askConfirm(confirmCopy("dropPoster"))) return;
      if (await send({ op: "del", id: ex.id })) { markSeen(); ctx.showToast("ポスターを取り下げました", 2000); render(); }
    }));
    for (const [attr, op] of [["pick", "pick"], ["ok", "ok"], ["del", "del"]]) slot.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation(); const ex = list[Number(b.dataset[attr])];
      if (op === "del" && !await askConfirm(confirmCopy("dropPoster"))) return;
      if (await send({ op, id: ex.id, on: !ex.pick })) { if (op === "del") markSeen(); render(); }
    }));
  }

  // ---- 作る画面（選ぶたびに見本が変わる） ----
  // 選べる種: 野帳の種。開発者はキャンパスの全部の種
  const choices = () => {
    // 野帳はまとめて読む。写真や紙色を選ぶたびに全種の候補を作り直さない。
    const book = readNotes("fieldbook1"), seen = readNotes("bingoSeen1"), leaves=ctx.leaves();
    const names = [];
    for (const [n, group] of byName) {
      const bingo = !data?.dev && !book[n];
      const o = bingo ? bingoPhoto(seen[n], recOf(n, seen[n]?.o)) : leaves.cover(n) || group[0];
      if (!o) continue;
      names.push({ n, id:o.id, label:speciesName(o,n), sci:o.sci || "", g:o.group || o.iconic || "",
        notMine:!book[n] && !seen[n], bingo });
    }
    return names.sort((x, y) => x.label.localeCompare(y.label, "ja"));
  };
  // 種の選ぶ欄の中身。絞りこみに合う種だけ出す（いま選んでいる種は、合わなくても残す）
  function matchesFilter(x,q){
    return (!filt.g || x.g === filt.g) && (!q || kata(x.label).includes(q) || kata(x.sci).includes(q) || kata(x.n).includes(q));
  }
  function matchCount(names){
    const q=kata(filt.q.trim());
    if(!q&&!filt.g)return "";
    const count=names.filter(x=>matchesFilter(x,q)).length;
    return count ? `候補 ${count}種。下の一覧から選べます。` : "合う種がありません。今の写真はそのまま残ります。";
  }
  function speciesOptions(names, cur) {
    const q = kata(filt.q.trim());
    const hit = names.filter((x) => x.n === cur || matchesFilter(x,q));
    return `${hit.map(({ n, label, notMine, bingo }) => `<option value="${esc(n)}"${n === cur ? " selected" : ""}>${esc(label)}${notMine ? "（開発者）" : ""}${bingo ? "（ビンゴ）" : ""}</option>`).join("")}
      ${hit.length <= 1 && (q || filt.g) ? `<option disabled>（ほかに合う種はありません）</option>` : ""}`;
  }
  function startMake(id) {
    const names = choices();
    if (!names.length) { ctx.showToast("野帳に生き物が入るか、ビンゴのマスを埋めると、企画展を作れます", 2600); return; }
    if (offline) { ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2400); return; }
    if (!id && mine().length >= maxPosters()) { ctx.showToast(ERRORS.limit, 2400); return; }
    const cur = id && data.list.find((e) => e.id === id);
    if (mode === "make") {
      if ((cur ? id : null) === editId) return;
      editorHistory.push({editId,draft,filt:{...filt},originalDraft,restore:editingPosition()});
      if (editorHistory.length > 50) editorHistory.shift();
    } else editorHistory.length=0;
    editId = cur ? id : null;
    draft = cur ? JSON.parse(JSON.stringify({ title: cur.title, items: cur.items, look: cur.look || { a: -3, p: 0, f: 0, l: 0 } }))
      : { title: { t: 2, p: 0 }, items: [{ n: names[0].n, o: names[0].id, c: 0, v: [1, 0, 0] }], look: { a: -3, p: 0, f: 0, l: 0 } };
    if (!data.dev) { // 開発者モードで書いた自由な文は、ふつうのモードでは選べる文に戻す（そのままだとサーバーが受け取らない）
      if (typeof draft.title === "string") draft.title = { t: 2, p: 0 };
      for (const it of draft.items) if (typeof it.c === "string") it.c = 0;
    }
    for (const it of draft.items) it.v = fixV(it.v);
    originalDraft=JSON.stringify(draft);
    mode = "make"; renderMake(names);
  }
  function renderMake(names = choices()) {
    boardResize?.disconnect();
    const dev = !!data?.dev;
    const sel = (list, v) => list.map((x, i) => `<option value="${i}"${v === i ? " selected" : ""}>${esc(Array.isArray(x) ? x[1] : x)}</option>`).join("");
    const free = typeof draft.title === "string";
    const preview = posterHtml({ id: "preview", name: ctx.myName() || "ゲスト", title: draft.title, items: draft.items, look: draft.look, dev, r: [] }, -1, true);
    const own = mine(), tabs = [...own.map((id, k) => ({ id, label: `${k + 1}枚目` })), ...(own.length < maxPosters() ? [{ id: null, label: "新しいポスター" }] : [])];
    panel.innerHTML = `${boardHead(editId ? "ポスターの編集" : "ポスターを作る")}
      <div class="ex-tabs" role="tablist" aria-label="作るポスター">${tabs.map((t) => `<button type="button" role="tab" data-tab="${esc(t.id ?? "")}" aria-selected="${t.id === editId}" class="${t.id === editId ? "on" : ""}">${t.id ? "" : icon("plus")} ${esc(t.label)}</button>`).join("")}</div>
      <div class="ex-make-grid">
        <div class="ex-preview"><h3>見本（この形で貼られます）</h3>${preview}</div>
        <div class="ex-form">
          <h3>展示する生き物（1〜3種）</h3>
          <div class="ex-filter">
            <label class="ex-search">${icon("search")}<input type="search" data-filter-q value="${esc(filt.q)}" placeholder="種の名前で探す" aria-label="種の名前で探す" /></label>
            <small class="ex-match" role="status">${matchCount(names)}</small>
            <div class="ex-taxa" role="group" aria-label="分類群で絞る">
              <button type="button" data-filter-g="" class="${filt.g ? "" : "on"}" aria-pressed="${!filt.g}">すべて</button>
              ${TAXA.filter(([g]) => names.some((x) => x.g === g)).map(([g, label, ic]) => `<button type="button" data-filter-g="${g}" class="${filt.g === g ? "on" : ""}" aria-pressed="${filt.g === g}" title="${esc(label)}">${icon(ic)}<span>${esc(label)}</span></button>`).join("")}
            </div>
          </div>
          ${draft.items.map((it, k) => {
            const chosen = names.find(x=>x.n===it.n), o = recOf(it.n, it.o);
            const ledger=ctx.leaves();
            // 選択・収集した一枚は、同種の公開記録が多くても先頭の候補に残す。
            const group=byName.get(it.n)||[];
            const recs = chosen && !chosen.bingo ?
              [...new Set([o,...group.filter(ledger.available),...group].filter(Boolean))].slice(0,24):[];
            return `<section class="ex-item">
            <div class="ex-row"><select data-f="n${k}" aria-label="生き物">${speciesOptions(names, it.n)}</select>
              ${draft.items.length > 1 ? `<button type="button" data-rm="${k}" aria-label="この生き物を外す">${icon("minus")} 外す</button>` : ""}</div>
            ${recs.length > 1 ? `<p class="ex-sub">写真を選ぶ（${recs.length}枚）</p><div class="ex-thumbs">${recs.map((r) => `<button type="button" data-ph="${k}:${r.id}" class="${r.id === o?.id ? "on" : ""}" aria-label="この写真を使う" aria-pressed="${r.id === o?.id}"><img src="${esc(r.photo)}" alt="" loading="lazy" /></button>`).join("")}</div>` : ""}
            <div class="wx ex-credits">
              <small>${o?`${ledger.available(o)?"野帳で集めた写真":chosen?.bingo?"ビンゴの写真":"ほかの公開写真"}　${dateLabel(o.date)} 観察`:"この記録は掲載できません。別の写真を選んでください。"}</small>
              ${credits(recs.length ? recs : [o])}</div>
            <p class="ex-sub">見せる部分（ドラッグで移動、ピンチ・ホイールで拡大）</p>
            <div class="ex-crop-wrap"><div class="ex-crop" data-crop="${k}">${o?.photo ? `<img src="${esc(medium(o.photo))}" alt="" draggable="false" style="${imgStyle(it.v)}" />` : icon("photo")}</div>
              <div class="ex-crop-tools"><button type="button" data-cz="${k}:1.25" aria-label="拡大">${icon("plus")}</button><button type="button" data-cz="${k}:0.8" aria-label="縮小">${icon("minus")}</button><button type="button" data-creset="${k}">元に戻す</button></div></div>
            ${dev ? `<input type="text" maxlength="40" data-f="cfree${k}" value="${typeof it.c === "string" ? esc(it.c) : ""}" placeholder="開発者: 自由なコメント" />` : ""}
            <label class="ex-row">コメント <select data-f="c${k}">${sel(COMMENTS, typeof it.c === "number" ? it.c : -1)}</select></label>
          </section>`;
          }).join("")}
          ${draft.items.length < 3 ? `<button type="button" class="ex-add">${icon("plus")} 生き物を足す</button>` : ""}
          <h3>タイトル</h3>
          ${dev ? `<label class="ex-devfield"><span class="ex-devtag">開発者</span> 自由な文 <input type="text" maxlength="30" data-f="tfree" value="${free ? esc(draft.title) : ""}" placeholder="空なら下の文から選ぶ" /></label>` : ""}
          <div class="ex-row"><select data-f="t" aria-label="タイトル">${sel(TITLES.map((x) => x.replace("{p}", "〈場所〉")), free ? -1 : draft.title.t)}</select>
            ${!free && draft.title.t <= 1 ? `<select data-f="p" aria-label="場所">${sel(PLACES, draft.title.p)}</select>` : ""}</div>
          <h3>ポスターの見た目</h3>
          ${dev ? `<p class="ex-devnote"><span class="ex-devtag">開発者</span> 開発者のポスターは、紫の紙とテープに決まっています</p>` : ""}
          <label class="ex-angle">貼る角度 <input type="range" min="-8" max="8" step="1" data-f="a" value="${draft.look.a}" /> <output>${draft.look.a}°</output><button type="button" class="ex-straight">まっすぐ</button></label>
          ${dev ? "" : `<div class="ex-swatches" role="radiogroup" aria-label="紙の色">${PAPERS.map(([c, n], i) => `<button type="button" data-paper="${i}" style="--c:${c}" class="${draft.look.p === i ? "on" : ""}" aria-label="${esc(n)}" aria-pressed="${draft.look.p === i}"></button>`).join("")}</div>
          <div class="ex-row"><label>留め方 <select data-f="f">${sel(FASTS, draft.look.f)}</select></label></div>`}
          <div class="ex-row"><label>写真の並べ方 <select data-f="l">${sel(LAYOUTS, draft.look.l)}</select></label></div>
          <p class="ex-note">ポスターは、このブラウザーからだけ差し替え・取り下げできます。最後に貼ってから60日たつと、自動で下ろされます。</p>
        </div>
      </div>
      <div class="ex-submit"><button type="button" class="ex-post">${icon("check")} ${editId ? "差し替える" : "貼る場所を選ぶ"}</button></div>`;
    const re = () => { const restore=editingPosition(); renderMake(names); restore(); };
    panel.querySelector(".ex-close").onclick = (e) => { e.stopPropagation(); close(); };
    panel.querySelector(".ex-prev").onclick = back;
    panel.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); startMake(b.dataset.tab || null); }));
    // 角度のつまみは、動かしている間は見本だけを変える（作り直すとつまみが消えて動かせなくなる）
    const range = panel.querySelector('[data-f="a"]');
    range.addEventListener("input", () => {
      draft.look.a = Number(range.value); range.nextElementSibling.textContent = `${draft.look.a}°`;
      panel.querySelector(".ex-preview .ex-poster")?.style.setProperty("--a", `${draft.look.a}deg`);
    });
    panel.querySelectorAll("[data-f]").forEach((el) => el.dataset.f !== "a" && el.addEventListener(el.type === "text" ? "change" : "input", () => {
      const f = el.dataset.f, v = el.value;
      if (f === "tfree") draft.title = v.trim() ? v.trim().slice(0, 30) : { t: 2, p: 0 };
      else if (f === "t") draft.title = { t: Number(v), p: typeof draft.title === "object" ? draft.title.p : 0 };
      else if (f === "p") draft.title.p = Number(v);
      else if (/^n\d$/.test(f)) {
        const k = Number(f[1]), chosen = names.find(x=>x.n===v);
        if (!chosen) return;
        draft.items[k] = { ...draft.items[k], n: v, o: chosen.id, v: [1, 0, 0] };
      }
      else if (/^cfree\d$/.test(f)) { const k = Number(f[5]); draft.items[k].c = v.trim() ? v.trim().slice(0, 40) : 0; }
      else if (/^c\d$/.test(f)) draft.items[Number(f[1])].c = Number(v);
      else draft.look[f] = Number(v);
      re();
    }));
    // 絞りこみ: 検索の文字は打つたびに選ぶ欄の中身だけを入れかえる（作り直すと文字の入力が切れるため）
    const refilter = () => {
      panel.querySelector(".ex-match").textContent=matchCount(names);
      draft.items.forEach((it,k)=>{
        const s=panel.querySelector(`[data-f="n${k}"]`);
        if(s)s.innerHTML=speciesOptions(names,it.n);
      });
    };
    panel.querySelector("[data-filter-q]").addEventListener("input", (e) => { filt.q = e.target.value; refilter(); });
    panel.querySelectorAll("[data-filter-g]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); filt.g = b.dataset.filterG;
      panel.querySelectorAll("[data-filter-g]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
      refilter();
    }));
    panel.querySelectorAll("[data-ph]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); const [k, id] = b.dataset.ph.split(":").map(Number);
      draft.items[k].o = id; draft.items[k].v = [1, 0, 0]; re();
    }));
    panel.querySelector(".ex-straight").onclick = (e) => { e.stopPropagation(); draft.look.a = 0; re(); };
    panel.querySelectorAll("[data-paper]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); draft.look.p = Number(b.dataset.paper); re(); }));
    panel.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); draft.items.splice(Number(b.dataset.rm), 1); re(); }));
    panel.querySelector(".ex-add")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const item = names.find(x=>!draft.items.some(it=>it.n===x.n)) || names[0];
      if (!item) return;
      draft.items.push({ n:item.n, o:item.id, c:0, v:[1,0,0] }); re();
    });
    setupCrops();
    panel.querySelector(".ex-post").onclick = async (e) => {
      e.stopPropagation();
      if(draft.items.some(it=>!recOf(it.n,it.o)))
        return ctx.showToast("現在、表示できない写真があります。選び直してください。",3000);
      const ex = { name: ctx.myName() || "ゲスト", title: draft.title, items: draft.items.map((it) => ({ ...it, v: fixV(it.v).map((x) => Math.round(x * 100) / 100) })), look: draft.look };
      if (editId) {
        const target=draft;
        if(!await sharePoster(ex,true) || panel.hidden || draft!==target)return;
        if (await send({ op: "put", id: editId, ex })) { markSeen(); focusId = editId; draft = null; mode = "board"; ctx.showToast("ポスターを差し替えました", 2200); render(); }
      } else {
        if ((data.list || []).length >= cols() * rows()) { ctx.showToast("掲示板がいっぱいです。空くまで待ってね", 2600); return; }
        place = { kind: "new", prior:view, ex, restore:editingPosition() }; mode = "board"; render();
      }
    };
  }
  // 写真の切り取り: 枠の中をドラッグで移動、ピンチ・ホイール・ボタンで拡大。見本の同じ写真も一緒に変える
  function setupCrops() {
    const show = (k) => {
      const st = imgStyle(draft.items[k].v);
      for (const img of panel.querySelectorAll(`.ex-crop[data-crop="${k}"] img, .ex-preview .ex-ph[data-k="${k}"] img`)) img.style.cssText = st;
    };
    panel.querySelectorAll(".ex-crop").forEach((el) => {
      const k = Number(el.dataset.crop), pts = new Map(); let start = null, pinch = null;
      const it = () => draft.items[k];
      el.addEventListener("pointerdown", (e) => {
        try { el.setPointerCapture(e.pointerId); } catch { /* 追えなくても動かせる */ } const point=localPoint(e);
      pts.set(e.pointerId, point);
        start = { x: e.clientX, y: e.clientY, v: [...fixV(it().v)] };
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: fixV(it().v)[0] }; }
      });
      el.addEventListener("pointermove", (e) => {
        if (!pts.has(e.pointerId)) return;
        const point=localPoint(e);
      pts.set(e.pointerId, point);
        const v = fixV(it().v);
        if (pts.size >= 2 && pinch) { const [a, b] = [...pts.values()]; v[0] = pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d; }
        else if (start) { v[1] = start.v[1] + (e.clientX - start.x) / el.clientWidth * 100; v[2] = start.v[2] + (e.clientY - start.y) / el.clientHeight * 100; }
        it().v = fixV(v); show(k);
      });
      const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; const p = [...pts.values()][0]; start = p ? { x: p[0], y: p[1], v: [...fixV(it().v)] } : null; };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      el.addEventListener("wheel", (e) => { e.preventDefault(); const v = fixV(it().v); v[0] *= Math.exp(-e.deltaY * 0.002); it().v = fixV(v); show(k); }, { passive: false });
    });
    panel.querySelectorAll("[data-cz]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); const [k, f] = b.dataset.cz.split(":").map(Number); const v = fixV(draft.items[k].v); v[0] *= f; draft.items[k].v = fixV(v); show(k);
    }));
    panel.querySelectorAll("[data-creset]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const k = Number(b.dataset.creset); draft.items[k].v = [1, 0, 0]; show(k); }));
  }

  function open(from=null,resume=false) {
    previous=typeof from==="function" ? from:null;
    if(!resume) homeScroll=0;
    tabHistory.length=0;
    editorHistory.length=0;
    mode="board";place=null;data=null;
    if (!resume) {view=null; focusId=null;}
    if(panel.hidden){panel.hidden=false;ctx.panelOpened?.();}
    showTab("home");
  }
  function close(keepFree = false) {
    if (panel.hidden) return;
    if (draft && (mode==="make" || place?.kind==="new")) return leaveEditor(()=>finishClose(keepFree),true);
    finishClose(keepFree);
  }
  function finishClose(keepFree) {
    boardResize?.disconnect(); boardResize=null;
    opening++;
    panel.hidden = true;
    editorHistory.length=0;
    if(place)view=place.prior;
    place = draft = null;
    if (keepFree !== true) ctx.panelClosed?.();
  }
  // 遊び始めたとき: 自分のポスターへの反応が増えていたら知らせる
  async function checkNews() {
    if(!ls.get(KEY))return;
    await load(true);
    if (offline || !mine().length) return;
    const total = data.list.filter((e) => mine().includes(e.id)).reduce((a, e) => a + sumR(e), 0), seen = Number(ls.get(SEEN) || 0);
    if (total > seen) (ctx.deferWalkNotice||ctx.showToast)(`あなたの企画展に、新しく反応が${total - seen}つ届きました（酪農学園本館の白樺並木側の掲示板）`, 4500);
    ls.set(SEEN, String(total));
  }
  // シオリさんの「掲示板の話題」: いちばん新しく貼られたポスター（隠れているものは除く）
  async function latest() {
    await load();
    const e = (data?.list || []).filter((x) => !x.held).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    return e ? { title: titleText(e.title), name: e.name || "ゲスト", at: e.at || 0, offline } : null;
  }
  // シオリさんのお願い「ポスターを1枚貼る」: 自分が貼っている枚数
  async function myCount() {
    if(!ls.get(KEY))return 0;
    await load(true);
    return mine().length;
  }
  return { open, close, back, key, checkNews, latest, myCount, get isOpen() { return !panel.hidden; } };
}

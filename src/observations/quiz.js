import {getLanguage,speciesName,t} from "../locale/i18n.js";
import {readProgress,writeProgress} from "../progress/write.js";
// 生き物クイズ: NPC（問野 コトハ）に話しかけて始める写真当て3択クイズ。
// 分類・問題数・出題範囲（大学すべて／野帳から復習）を選び、写真の拡大表示（クレジット付き）や、
// 回答後の解説・全問復習・間違えた問題だけの解き直し・地図と iNaturalist リンクに対応する。
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { choiceKey } from "../ui/choice-focus.js";
import { openPhotoZoom } from "./photo-zoom.js";
import { photoLicense, pictureCaption } from "../exploration/records.js";
import { photoSource } from "../exploration/elements.js";
import {bookName} from "../progress/field-index.js";
import {projectId as PROJECT_ID} from "../exploration/field-notes.js";
import {approvedExercise,evidencePool,evidenceAnswer} from "./photo-evidence.js";
import { DRAFT_NOTE, readNames, triviaOf } from "./trivia.js";

const STATS_KEY = "quizStats1";
const GROUPS = [["all", "すべて"], ["Aves", "鳥類"], ["Plantae", "植物"], ["Insecta", "昆虫"], ["Fungi", "きのこ"]];
const COUNTS = [3, 5, 10];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
// 248: 答えのあとに出す「見分けのこつ」。掲示板の「見分けのこつ」（似ている2種）を先に、なければ豆知識の「記録に役立つ」を使う
let pairs=[],lessons=[];
fetch("data/board-learn.json").then(r=>r.json()).then(j=>{
  if(Array.isArray(j.pairs))pairs=j.pairs;
  if(Array.isArray(j.photoExercises))lessons=j.photoExercises;
}).catch(()=>{});
function markTip(name, picked) {
  const p = pairs.find((x) => x.names?.includes(name) && x.names.includes(picked) && picked !== name) || pairs.find((x) => x.names?.includes(name));
  if (p?.text) return { text: p.text, draft: p.status !== "checked" };
  const tv = triviaOf(name);
  if (tv?.record) return { text: tv.record, draft: tv.status !== "checked" };
  return null;
}

// ctx: { records, collected, groups, whereIs, showOnMap, photoAttrs, showToast, panelOpened, panelClosed }
export function createQuiz(ctx) {
  const el = document.createElement("div");
  el.id = "tour-quiz";
  el.className = "sheet";
  swipeToClose(el, ".tq-head", close);
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "生き物クイズ");
  document.body.append(el);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  el.setAttribute("aria-modal","true");
  const zoomEl = document.getElementById("photo-zoom");

  // 開くたびに苦手な分類と、依頼で名前を伏せている種類を除く。
  // 野帳からの出題は、自分で集めた写真の中で代表の一枚を選び直す。
  const recsByName = new Map();
  let allPool=[], registered=[];
  function refreshPhotos() {
    const campus=new Map(), owned=new Map();
    function add(pool,o) {
      const prev=pool.get(o.name);
      if(!prev || (o.grade==="research" && prev.grade!=="research"))pool.set(o.name,o);
    }
    recsByName.clear();
    for(const o of ctx.records()) {
      if(!photoLicense(o)||!bookName(o.name))continue;
      if(!recsByName.has(o.name))recsByName.set(o.name,[]);
      recsByName.get(o.name).push(o);
      add(campus,o);
      if(ctx.collected(o))add(owned,o);
    }
    allPool=[...campus.values()];
    registered=[...owned.values()];
  }

  let scope = "all"; // "all" | "book" | "trivia"（読んだ豆知識から思い出す: 160）
  let group = "all"; // "all" | "Aves" | "Plantae" | "Insecta" | "Fungi"
  let count = 3;
  let npcTitle = "問野 コトハ";

  // プレイ中の状態
  let mode = "setup"; // "setup" | "play" | "result" | "evidence"
  let questions = []; // [{ obs, choices, month, place, picked }]
  let idx = 0;
  let score = 0;
  let isRetryWrong = false;

  function loadStats() {
    if (ctx.progressPreview?.()) {
      const bestTotal = Math.max(...COUNTS);
      return { played: 1, totalQ: bestTotal, totalCorrect: bestTotal, bestScore: bestTotal, bestTotal };
    }
    try {
      const s = JSON.parse(readProgress(STATS_KEY) || "null");
      if (s && typeof s === "object") return { played: s.played || 0, totalQ: s.totalQ || 0, totalCorrect: s.totalCorrect || 0, bestScore: s.bestScore || 0, bestTotal: s.bestTotal || 0 };
    } catch { /* 無視 */ }
    return { played: 0, totalQ: 0, totalCorrect: 0, bestScore: 0, bestTotal: 0 };
  }
  function saveStats(s) {
    if (ctx.progressPreview?.()) return;
    writeProgress({[STATS_KEY]:JSON.stringify(s)});
  }
  function recordResult(sc, tot, retry, held) {
    if(!tot)return;
    const s = loadStats();
    s.totalQ += tot;
    s.totalCorrect += sc;
    if (!retry) {
      s.played += 1;
      const curRate = tot ? sc / tot : 0;
      const bestRate = s.bestTotal ? s.bestScore / s.bestTotal : -1;
      if (!held&&(curRate > bestRate || (curRate === bestRate && tot > s.bestTotal))) {
        s.bestScore = sc;
        s.bestTotal = tot;
      }
    }
    saveStats(s);
  }

  // 正解を先に読める出典リンクは解答後だけ。写真の提供者とライセンスは常に表示する。
  // 採点と地図には元の記録名を使う。同じ訳名が並ぶ場合は和名も付ける。
  const nameFor=name=>getLanguage()==="ja"?name:speciesName(recsByName.get(name)?.[0],name);
  function scientific(obs){
    return obs.sci&&nameFor(obs.name)!==obs.sci?`<i class="sci">${esc(obs.sci)}</i>`:"";
  }
  function choiceName(q,name){
    const label=nameFor(name);
    return getLanguage()!=="ja"&&q.choices.some(n=>n!==name&&label===nameFor(n))?`${label} (${name})`:label;
  }
  const source = q => q.picked === null ? esc(t("写真")+" "+pictureCaption(q.obs)) : photoSource(q.obs);
  function openZoom(q,photo) {
    if(q.exercise&&!available(q))return withdraw();
    if (!photoLicense(q.obs)) return;
    const hide=q.exercise||q.picked===null;
    openPhotoZoom(photo,hide?t("クイズの写真"):nameFor(q.obs.name),hide?t("写真")+" "+pictureCaption(q.obs):null);
  }

  function linksHtml(obs) {
    const taxon = obs.taxonId;
    const taxonUrl = taxon ? `https://www.inaturalist.org/taxa/${taxon}` : `https://www.inaturalist.org/search?q=${encodeURIComponent(obs.sci || obs.name)}`;
    const campusUrl = `https://www.inaturalist.org/observations?project_id=${PROJECT_ID}&${taxon ? `taxon_id=${taxon}` : `taxon_name=${encodeURIComponent(obs.sci || obs.name)}`}`;
    return `<div class="tq-links">
      <button type="button" class="tq-map-btn" data-sp="${esc(obs.name)}">${icon("map")} 地図で記録の場所を見る</button>
      <details class="tq-more"><summary>${icon("link")} 関連する記録</summary>
      <div><a class="tq-ext" href="https://www.inaturalist.org/observations/${esc(obs.id)}" target="_blank" rel="noopener">${icon("link")} この記録</a>
      <a class="tq-ext" href="${esc(taxonUrl)}" target="_blank" rel="noopener">${icon("web")} 種のページ</a>
      <a class="tq-ext" href="${esc(campusUrl)}" target="_blank" rel="noopener">${icon("search")} 大学の記録</a></div></details>
    </div>`;
  }
  function wireLinks(root) {
    root.querySelectorAll(".tq-map-btn").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const sp = b.dataset.sp;
      const recs = recsByName.get(sp) || [];
      if (!recs.length) return;
      const scroll=el.scrollTop;
      el.hidden = true;
      ctx.showOnMap?.(sp, recs, ()=>{
        resumeFromMap();
        el.scrollTop=scroll;
        b.focus({preventScroll:true});
      });
    }));
    root.querySelectorAll("[data-zoom]").forEach(b=>{
      const q=questions[Number(b.dataset.zoom)],img=b.querySelector("img");
      const retry=b.querySelector(".tq-rev-reload");
      if(retry){
        const title=b.getAttribute("aria-label");
        const change=()=>{
          const ok=!!img.naturalWidth;
          img.hidden=!ok;retry.hidden=ok;
          b.setAttribute("aria-label",ok?title:"写真を読み直す");
        };
        img.onload=img.onerror=change;
        if(img.complete)queueMicrotask(change);
      }
      b.onclick=e=>{
        e.stopPropagation();
        if(retry&&!retry.hidden){
          retry.hidden=true;
          img.hidden=false;
          img.loading="eager";
          img.src=img.getAttribute("src");
        }else if(q?.obs&&img.naturalWidth)openZoom(q,img);
      };
    });
  }

  function triviaPool() {
    const names = new Set(readNames());
    return allPool.filter((o) => names.has(o.name));
  }
  function candidatePool(sc = scope, gr = group) {
    const base = sc === "book" ? registered : sc === "trivia" ? triviaPool() : allPool;
    return gr === "all" ? base : base.filter((o) => o.group === gr);
  }
  function buildChoices(obs) {
    const pool=scope==="book"?registered:allPool;
    const same = shuffle(pool.filter((p) => p.name !== obs.name && p.group === obs.group));
    const other = shuffle(pool.filter((p) => p.name !== obs.name && p.group !== obs.group));
    const distractors = [...same, ...other].slice(0, 2).map((d) => d.name);
    return shuffle([obs.name, ...distractors]);
  }
  function startRound(customQuestions = null, retryWrong = false) {
    if (customQuestions) {
      questions = customQuestions.map((q) => ({ ...q, choices: buildChoices(q.obs), picked: null }));
    } else {
      const pool = shuffle(candidatePool());
      if (pool.length < 1) {
        ctx.showToast?.("この条件に合う生き物の記録が見つかりませんでした", 2800);
        return;
      }
      const picks = pool.slice(0, Math.min(count, pool.length));
      questions = picks.map((obs) => ({
        obs,
        choices: buildChoices(obs),
        month: Number(obs.date?.slice(5, 7)) || 0,
        place: ctx.whereIs?.(obs.x, obs.z)?.near || "キャンパス内",
        tv: scope === "trivia" ? triviaOf(obs.name) : null,
        picked: null,
      }));
    }
    mode = "play";
    idx = 0;
    score = 0;
    isRetryWrong = retryWrong;
    render();
    el.scrollTop = 0;
    focusRound();
  }

  const failedPhotos=new Set();
  function exercises() {
    if(!lessons.length)return [];
    return evidencePool(lessons,new Map(ctx.records(true).map(o=>[o.id,o])),ctx.hiddenNames?.())
      .filter(q=>!failedPhotos.has(q.exercise.photo));
  }
  function available(q){
    const o=ctx.records(true).find(o=>o.id===q.obs.id);
    return !!o&&o.photo===q.obs.photo&&approvedExercise(q.exercise,o,ctx.hiddenNames?.());
  }
  function withdraw(){
    if(!el.hidden && zoomEl.open)zoomEl.close();questions=[];refreshPhotos();mode="setup";render();
    ctx.showToast?.("この問題は今は表示できません。別の写真を選んでください。",3000);
  }
  function header(title,art,host=false) {
    return `<div class="sheet-grip" aria-hidden="true"></div>
      <div class="tq-head">
        <button type="button" class="paper-prev" aria-label="前の画面に戻る">${icon("back")}<span>戻る</span></button>
        <b>${illustration(art)}<span>${host?`<small data-keep-original>${esc(npcTitle)}</small>`:""}${title}</span></b>
        <button type="button" class="tq-close" aria-label="閉じる">${icon("close")}</button>
      </div>`;
  }
  function renderSetup() {
    const stats = loadStats();
    const bookList = registered;
    const canBook = bookList.length >= 3;
    if (scope === "book" && !canBook) scope = "all";
    const tvList = triviaPool(), canTv = tvList.length >= 3;
    if (scope === "trivia" && !canTv) scope = "all";
    if(group!=="all"&&!candidatePool().length)group="all";
    const curCands = candidatePool();
    const acc = stats.totalQ ? Math.round((stats.totalCorrect / stats.totalQ) * 100) : 0;
    el.innerHTML = `${header("生き物クイズ","clue",true)}
      <p class="tq-intro">${scope === "trivia" ? "読んだ豆知識を手がかりに、生き物の名前を当てよう。" : "学内の写真から記録名を思い出そう。判断が難しいときは保留できます。"}</p>
      ${exercises().length?`<button type="button" class="tq-evidence">${illustration("lens")} <span>写真でどこまで分かる？<small>見分け方の練習　採点なし</small></span></button>`:""}
      ${stats.played?`<p class="tq-stats">${illustration("medal")}<span>通算 ${stats.totalCorrect}/${stats.totalQ}問せいかい（${acc}%）${stats.bestTotal?`<span>・最高 ${stats.bestScore}/${stats.bestTotal}問</span>`:""}</span></p>`:""}
      <div class="tq-setup">
        <div class="tq-opt-group">
          <span>出題元</span>
          <div class="tq-opt-row">
            <button type="button" data-scope="all" class="${scope === "all" ? "on" : ""}">${illustration("photo")}<span>学内の写真</span><small>${allPool.length}種類</small></button>
            <button type="button" data-scope="book" class="${scope === "book" ? "on" : ""}" ${canBook ? "" : "disabled"}>${illustration("book")}<span>野帳から</span><small>${bookList.length}種類</small></button>
            <button type="button" data-scope="trivia" class="${scope === "trivia" ? "on" : ""}" ${canTv ? "" : "disabled"}>${illustration("notes")}<span>豆知識</span><small>${tvList.length}件</small></button>
          </div>
          ${canTv ? "" : `<small class="tq-note">豆知識は3件読むと選べます。</small>`}
          ${canBook ? "" : `<small class="tq-note">野帳は写真付きで3種類集めると選べます。</small>`}
        </div>
        <div class="tq-opt-group tq-kind">
          <span>分類</span>
          <div class="tq-opt-row">
            ${GROUPS.map(([id, label]) => {
              const n = candidatePool(scope, id).length;
              return `<button type="button" data-group="${id}" class="${group === id ? "on" : ""}" ${n ? "" : "disabled"}>${illustration(id==="all"?"forest":id)}<span>${esc(label)}</span><small>${n}種類</small></button>`;
            }).join("")}
          </div>
        </div>
        <div class="tq-opt-group tq-number">
          <span>問題数</span>
          <div class="tq-opt-row">
            ${COUNTS.map((n) => `<button type="button" data-count="${n}" class="${count === n ? "on" : ""}">${n}問</button>`).join("")}
          </div>
        </div>
      </div>
      <div class="tq-buttons tq-start-row">
        <button type="button" class="tq-go" ${curCands.length ? "" : "disabled"}>${icon("play")} ${Math.min(count, curCands.length)}問ではじめる</button>
      </div>`;
    el.querySelector(".tq-evidence")?.addEventListener("click",()=>{
      questions=shuffle(exercises()).slice(0,count);
      if(!questions.length)return withdraw();
      mode="evidence";idx=0;render();el.scrollTop=0;focusRound();
    });
    el.querySelectorAll(".tq-opt-row button").forEach(b => b.setAttribute("aria-pressed", String(b.classList.contains("on"))));
    el.querySelectorAll("[data-scope]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      scope = b.dataset.scope;
      if (!candidatePool().length) group = "all";
      render();
      el.querySelector("[data-scope].on")?.focus({ preventScroll: true });
    }));
    el.querySelectorAll("[data-group]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      group = b.dataset.group;
      render();
      el.querySelector("[data-group].on")?.focus({ preventScroll: true });
    }));
    el.querySelectorAll("[data-count]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      count = Number(b.dataset.count);
      render();
      el.querySelector("[data-count].on")?.focus({ preventScroll: true });
    }));
    el.querySelector(".tq-go")?.addEventListener("click", (e) => {
      e.stopPropagation();
      startRound();
    });
  }

  function memoryText(tv) {
    return `<p data-keep-original>${esc(tv.text)}</p>${tv.status!=="checked"?`<small>${esc(DRAFT_NOTE)}</small>`:""}`;
  }
  function prompt(q) {
    if(q.tv&&q.picked===null)return `<p class="tq-hint" tabindex="-1">前に読んだ豆知識です。どの生き物のことだったかな？</p>
      <blockquote class="tq-trivia">${memoryText(q.tv)}</blockquote>`;
    const month=getLanguage()==="ja"?q.month+"月に観察":new Intl.DateTimeFormat(getLanguage(),{month:"long"}).format(new Date(2000,q.month-1,1));
    const place=`<span data-keep-original>${esc(q.place)}</span>${q.month?`<span translate="no">・${esc(month)}</span>`:""}`;
    const hint=q.exercise?"写真に写っている特徴だけで、どこまで分かる？":
      (q.picked===null?"<strong>学内での記録名はどれ？</strong>":"")+place;
    return `<p class="tq-hint" tabindex="-1">${hint}</p>
      <button type="button" class="tq-img-btn" disabled data-zoom="${idx}" aria-label="写真を拡大して見る">
        <img class="tq-img" ${ctx.photoAttrs(q.obs.photo, "(max-width: 520px) 100vw, 460px", "medium")} alt="クイズの写真" />
        <span class="tq-loading">読み込み中</span><span class="tq-zoom-tip">${icon("search")} 拡大</span>
      </button>
      <div class="tq-failed" hidden>${illustration("photo")}<span role="status">写真を読み込めませんでした</span>
        <button type="button" class="tq-reload">再試行</button></div>
      <small class="tq-credit" translate="no">${source(q)}</small>`;
  }
  function explanation(q){
    if(q.exercise)return evidenceAnswer(q.exercise,q.picked);
    const ok=q.picked===q.obs.name;
    const tip=markTip(q.obs.name,q.picked),groupLabel=ctx.groups?.[q.obs.group]?.[0],sci=scientific(q.obs);
    return `<div class="tq-answer ${q.held?"held":ok?"ok":"ng"}" tabindex="-1">
      <div class="tq-verdict">${illustration(q.held?"book":ok?"medal":"lens")}
        <div><small>${q.held?"保留・採点なし":ok?"せいかい！":"写真の記録名"}</small>
        <b translate="no">${esc(choiceName(q,q.obs.name))}</b>
        ${ok||q.held?"":`<small><span>あなたの答え</span> <span translate="no">${esc(choiceName(q,q.picked))}</span></small>`}</div>
      </div>
      ${q.held?"<p>写真だけで分からないときは、確かめられる範囲で大丈夫です。採点には含めません。</p>":""}
      <small>${sci}${groupLabel&&sci?"・":""}${esc(groupLabel||"")}</small>
      ${q.tv?`<details class="tq-tip"><summary>${icon("book")} 豆知識をもう一度</summary>${memoryText(q.tv)}</details>`:""}
      ${tip?`<details class="tq-tip"><summary>${icon("search")} 次に見分ける手がかり</summary>
        <p data-keep-original>${esc(tip.text)}</p>${tip.draft?`<small>${esc(DRAFT_NOTE)}</small>`:""}</details>`:""}
      ${linksHtml(q.obs)}</div>`;
  }
  function showAnswer(box){
    // 写真と答えを並べ、短い画面でも答えの最初と次の操作が見えるところへ。
    el.scrollTop=0;
    if(box){
      const top=el.querySelector(".tq-head").getBoundingClientRect().bottom+8;
      const bottom=el.getBoundingClientRect().bottom-12;
      const next=el.querySelector(".tq-next").getBoundingClientRect();
      const answer=box.querySelector(".tq-verdict")?.getBoundingClientRect();
      // 指で押せる「次へ」を残しつつ、写真と名前を一緒に見せる。
      const room=answer?answer.bottom-Math.min(bottom,next.top-14):next.bottom-bottom;
      const scale=el.getBoundingClientRect().height/el.offsetHeight||1;
      const picture=el.querySelector(".tq-img-btn:not([hidden]),.tq-failed:not([hidden])")?.getBoundingClientRect();
      // 縦長で答えが下にはみ出すときは写真の上端でそろえる。名前の長いものは名前を優先。
      const name=box.querySelector(".tq-verdict b")?.getBoundingClientRect();
      const distance=room>0&&picture?.width&&name&&picture.bottom<=name.top?
        Math.max(picture.top-top,name.bottom-next.top+18):room;
      el.scrollTop=Math.max(0,Math.min(box.getBoundingClientRect().top-top,distance)/scale);
    }
  }

  function renderPlay() {
    const q=questions[idx],lesson=q.exercise,done=q.picked!==null;

    const choices=lesson?.choices||q.choices.map(label=>({label,level:label}));
    const next=idx+1<questions.length?"次の問題へ":lesson?"練習を終える":"結果と復習を見る";
    const question=lesson?"写真で見分ける":"生き物クイズ";
    const top=header(`<span>${question}</span> <em>${idx+1} / ${questions.length}</em>`,lesson?"lens":"clue");
    const select=`<div class="tq-choices">${choices.map(({level,label},i)=>
      `<button type="button" class="tq-choice" data-choice="${esc(level)}" ${q.tv?"":"disabled"}>
        <span class="tq-choice-no" aria-hidden="true">${i+1}</span><span data-keep-original>${esc(lesson?label:choiceName(q,label))}</span></button>`).join("")}
      ${!lesson&&!q.tv?`<button type="button" class="tq-choice tq-hold" data-choice="">${icon("book")} 保留して記録名を見る</button>`:""}</div>`;
    const reply=done?`${explanation(q)}<div class="tq-buttons"><button type="button" class="tq-next">${next}</button></div>`:select;
    el.innerHTML=`${top}<div class="tq-round" data-shown="${done}">
      <div class="tq-prompt">${prompt(q)}</div>
      <div class="tq-response">${reply}</div>
    </div>`;
    wireLinks(el);
    const buttons=el.querySelectorAll(".tq-choice");
    const img=el.querySelector(".tq-img");
    if(img) {
      const enlarge=el.querySelector(".tq-img-btn"),failed=el.querySelector(".tq-failed");
      const loaded=()=>{
        if(!img.isConnected||questions[idx]!==q)return;
        const ready=!!img.naturalWidth;
        enlarge.hidden=!ready;
        enlarge.disabled=!ready;
        failed.hidden=ready;
        // 豆知識の解答後に写真が届かない場合も、再試行欄の高さで名前を押し出さない。
        const box=el.querySelector(".tq-answer");
        if(!ready && box && document.activeElement===box)showAnswer(box);
        if (lesson && !done) {
          if(!ready){failedPhotos.add(lesson.photo);return withdraw();}
          if(!available(q))return withdraw();
        }
        // 写真が見えないときに記録名を当てさせない。保留なら採点せず次へ進める。
        for(const b of buttons)if(b.dataset.choice!=="")b.disabled=!ready;
      };
      img.onload=img.onerror=loaded;
      if(img.complete)queueMicrotask(loaded);
      el.querySelector(".tq-reload").onclick=()=>{
        const url=img.getAttribute("src");
        failed.hidden=true;
        enlarge.hidden=false;
        enlarge.disabled=true;
        img.src=url;
      };
    }
    for(const b of buttons)b.onclick=()=>{
      if(q.picked!==null||!b.isConnected||b.disabled)return;
      if(lesson&&!available(q))return withdraw();
      q.picked=b.dataset.choice;
      q.held=!q.picked;
      if(!lesson&&q.picked===q.obs.name){
        score++;
        if(!q.tv)ctx.onRecognize?.(q.obs);
      }
      render();
      const box=el.querySelector(".tq-answer");
      box?.focus({preventScroll:true});
      showAnswer(box);
    };
    el.querySelector(".tq-next")?.addEventListener("click",e=>{
      if(!e.currentTarget.isConnected)return;
      idx++;
      if(idx>=questions.length){
        if(lesson){questions=[];mode="setup";}
        else{
          const graded=questions.filter(p=>!p.held).length;
          recordResult(score,graded,isRetryWrong,graded!==questions.length);
          mode="result";
        }
      }
      render();
      el.scrollTop=0;
      focusRound();
    });
  }

  function focusRound() {
    el.querySelector(".tq-hint,.tq-retry-wrong,.tq-retry,[data-scope].on")?.focus({preventScroll:true});
  }

  function renderResult() {
    const wrong=questions.filter(q=>!q.held&&q.picked!==q.obs.name);
    const held=questions.filter(q=>q.held).length;
    const reviewHtml = questions.map((q, i) => {
      const ok = q.picked === q.obs.name;
      return `<li class="tq-rev-item ${q.held ? "held" : ok ? "ok" : "ng"}">
        <button type="button" class="tq-rev-thumb" data-zoom="${i}" data-keep-original aria-label="${esc(t("写真を拡大して見る")+" "+choiceName(q,q.obs.name))}">
          <img ${ctx.photoAttrs(q.obs.photo, "96px", "medium")} alt="${esc(choiceName(q,q.obs.name))}" loading="lazy" />
          <span class="tq-rev-reload" hidden>${illustration("photo")}<span>再試行</span></span>
        </button>
        <div class="tq-rev-body">
          <div class="tq-rev-title">
              <span class="tq-rev-badge">${q.held?"保留":icon(ok?"check":"close")+(ok?" せいかい":" まちがい")}</span>
            <b translate="no">${esc(choiceName(q,q.obs.name))}</b>
            ${scientific(q.obs)}
          </div>
          ${ok||q.held ? "" : `<small class="tq-rev-yours"><span>あなたの答え</span> <span translate="no">${esc(choiceName(q,q.picked))}</span></small>`}
          <small class="tq-credit" translate="no">${source(q)}</small>
          ${linksHtml(q.obs)}
        </div>
      </li>`;
    }).join("");
    el.innerHTML = `${header("結果と復習","medal")}
      <div class="tq-done">
        <div class="tq-earned">${illustration(score?"medal":"book")}<strong>${held===questions.length?"すべて保留しました":`${questions.length-held}問中 ${score}問せいかい！`}</strong></div>
        ${held?`<p>保留 ${held}問　正答率と最高記録には含めません。</p>`:""}
        <div class="tq-buttons tq-done-btns">
          ${wrong.length ? `<button type="button" class="tq-retry-wrong">${icon("shuffle")} 間違えた問題だけとき直す（${wrong.length}問）</button>` : ""}
          <button type="button" class="tq-retry">${icon("quest")} 設定にもどる</button>
          <button type="button" class="tq-end">閉じる</button>
        </div>
      </div>
      <h3 class="tq-rev-heading">出題された生き物の復習</h3>
      <ul class="tq-review">${reviewHtml}</ul>`;
    const end=el.querySelector(".tq-end");
    if(end)end.onclick=close;
    el.querySelector(".tq-retry").onclick = (e) => { e.stopPropagation(); mode = "setup"; render(); el.scrollTop = 0; focusRound(); };
    el.querySelector(".tq-retry-wrong")?.addEventListener("click", (e) => {
      e.stopPropagation();
      startRound(wrong, true);
      el.scrollTop = 0;
    });
    wireLinks(el);
  }

  function render() {
    el.dataset.stage=mode;
    if (mode === "setup") renderSetup();
    else if (mode==="play"||mode==="evidence"){
      if(mode==="evidence"&&!available(questions[idx]))return withdraw();
      renderPlay();
    }
    else renderResult();
    const prev=el.querySelector(".paper-prev");
    if(prev)prev.onclick=back;
    el.querySelector(".tq-close").onclick=close;
  }

  let previous;
  function back() {
    if (zoomEl.open) { zoomEl.close();return; }
    if(mode!=="setup"){questions=[];mode="setup";render();el.scrollTop=0;focusRound();return;}
    if(!previous) return close();
    const again=previous;
    previous=null;
    closeSheet(el,again);
  }
  function open(name,from) {
    failedPhotos.clear();
    refreshPhotos();
    previous=typeof from==="function" ? from:null;
    if (name) npcTitle = name;
    mode = "setup";
    render();
    resetSheet(el);
    el.hidden = false;
    el.scrollTop = 0;
    ctx.panelOpened?.();
    focusRound();
  }
  function close() {
    if(!el.hidden && zoomEl.open)zoomEl.close();

    if (closeSheet(el)) ctx.panelClosed?.();
  }
  function resumeFromMap() {
    resetSheet(el);
    el.hidden = false;
    ctx.panelOpened?.();
  }
  function key(e) {
    if (zoomEl.open) return !el.hidden;
    if (!el.hidden) {
      if (e.code === "Escape") { if(!e.repeat)back(); e.preventDefault(); }
      else if(document.activeElement?.matches(".tq-answer,.tq-hint")&&el.contains(document.activeElement)){
        if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code.startsWith("Arrow")){
          const target=el.querySelector(".tq-next,.tq-choice:enabled:not(.tq-hold),.tq-failed:not([hidden]) .tq-reload");
          if(target?.getClientRects().length){e.preventDefault();target.focus();}
        }
      }else choiceKey(el,e);
      return true;
    }
    return false;
  }

  return {
    open,
    close,
    key,
    get isOpen() { return !el.hidden; },
  };
}

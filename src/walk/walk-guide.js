// シオリさんと歩く練習。目次と散歩中の札は同じ進み具合を読む。
import { icon } from "../ui/icons.js";
import { warmPhoto } from "./walk-photos.js";
import { playShiori } from "../audio/sounds.js";
import { closeSheet, resetSheet } from "../ui/sheet.js";
import { walkLessons, lessonLock, nextWalkLesson } from "./walk-lessons.js";
import { guideConfirm } from "./guide-confirm.js";

export function createWalkGuide(api) {
  const T = api.touch, chapters = walkLessons(T), $ = sel => document.querySelector(sel);
  const chapter = id => chapters.find(c => c.id === id);
  const headings = {basics:"散歩の基本", buddy:"相棒と出かける", places:"構内を歩いて探す",
    tag:"みんなで遊ぶ", field:"散歩をもっと楽しむ", jump:"野帳のごほうび"};
  const storeKey = "walkPractice1-" + (T ? "touch" : "pc");
  const ledger = { done:{}, at:{}, offered:{}, bookVersion:2 };
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if (chapter(saved?.resume) && Number.isInteger(saved.at?.[saved.resume])) ledger.resume=saved.resume;
    for (const k of ["done","at","offered"]) if (saved?.[k] && typeof saved[k] === "object") ledger[k] = saved[k];
    // 旧版の「見に行く」以降の続きは、増えた2項目の分だけ先へ送る。
    if (!saved?.bookVersion && Number.isInteger(ledger.at.book) && ledger.at.book>=4) ledger.at.book+=2;
  } catch {}
  function save() {
    if (!api.persist()) return;
    try { localStorage.setItem(storeKey, JSON.stringify(ledger)); } catch {}
  }
  const notes = document.createElement("aside");
  notes.id = "walk-coach";
  notes.hidden = true;
  notes.innerHTML = `<div class="wc-title"><span class="sg-portrait" aria-hidden="true"></span><b></b><small></small><button type="button" class="wc-fold" aria-expanded="true">たたむ</button></div>
    <p aria-live="polite"></p><div class="wc-actions"><button type="button" class="wc-index">目次</button><button type="button" class="wc-stop">あとで</button><button type="button" class="wc-next"></button></div>`;
  const inline = document.createElement("p");
  inline.className = "wc-inline";
  inline.setAttribute("role","status");
  const menu = document.createElement("dialog");
  menu.id = "walk-index";
  menu.className = "sheet";
  menu.hidden = true;
  menu.setAttribute("aria-labelledby","wi-title");
  document.body.append(notes,menu);
  const field = s => notes.querySelector(s);
  const confirm = guideConfirm(notes,T), indexConfirm = guideConfirm(menu,T);
  const options = document.createElement("button");
  options.type="button";
  options.className="wc-options";
  if (T) field(".wc-title").append(options);
  function showOptions(open) {
    options.setAttribute("aria-expanded",String(open));
    notes.classList.toggle("wc-more",open);
    options.textContent=open ? "戻る" : "ほか";
  }
  options.onclick=()=>showOptions(!notes.classList.contains("wc-more"));
  if (!T) field(".wc-index").textContent = "/　目次";
  const set = (el,text) => { if (el.textContent !== text) el.textContent = text; };
  const fold = on => {
    showOptions(false);
    notes.classList.toggle("wc-small", on);
    field(".wc-fold").setAttribute("aria-expanded", String(!on));
    set(field(".wc-fold"),on ? "ひらく":"たたむ");
  };
  let current, i, initial, highlight, target, suggestion, paused, job, startedWith;
  let poll = 0;
  const mark = node => {
    if (!node) node=null;
    if (node === highlight) return;
    highlight?.classList.remove("wc-focus");
    highlight = node;
    node?.classList.add("wc-focus");
  };
  function hide() {
    confirm.reset();
    notes.hidden = true;
    mark(null);
    inline.remove();
  }
  function stop() {
    clearInterval(poll);
    poll = 0;
    current = suggestion = target = job = null;
    if (ledger.resume) { delete ledger.resume; save(); }
    hide();
  }
  function offer(id,message) {
    stop();
    notes.classList.add('wc-offer');
    suggestion = {id,message};
    fold(false);
    renderOffer();
    poll = setInterval(renderOffer,220);
  }
  function renderOffer() {
    if (api.busy() || api.panel() || menu.open) return hide();
    const c = chapter(suggestion.id);
    set(field("b"), c ? c.title : "シオリさんとひと休み");
    set(field("small"),"");
    set(field("p"),suggestion.message);
    field(".wc-next").hidden = false;
    set(field(".wc-next"),(T?"":"Z　")+(c ? "やってみる":"目次へ"));
    field(".wc-index").hidden = !c;
    set(field(".wc-stop"),(T?"":"X　") + "あとで");
    notes.hidden=false;
  }
  function nextOffer(id) {
    const available = api.available();
    const next = nextWalkLesson(id,available,ledger.done);
    if (next) return start(next);
    const unlocked = ["buddy","tag","hunt","jump","web"].find(k=>!lessonLock(k,available) && ledger.offered[k]===false && !ledger.done[k]);
    if (unlocked) {
      ledger.offered[unlocked] = true;
      save();
      offer(unlocked,"新しい練習ができるようになったよ。試してみる？");
    } else offer(null,"ここまでできたね。次に練習したいことがあったら、目次から選んでね。");
  }
  function finish() {
    const id = current.id;
    if (!current.skipped) ledger.done[id] = true;
    delete ledger.at[id];
    save();
    stop();
    nextOffer(id);
  }
  function snapshot() {
    const s=api.read();
    if (current.id === "quest") {
      const q = api.job(job?.id);
      s.reportedJob = s.done > startedWith;
      if (!s.reportedJob && (i>0 && (!q?.accepted || (i===4 && !q.found)))) i=0;
      if (!s.reportedJob && q?.found && i<4) i=4;
      if (q?.photo && job?.photo !== q.photo) {
        warmPhoto(q.photo,"small");
        warmPhoto(q.photo,"medium");
      }
      s.job = job = q;
    }
    return s;
  }
  function enter(n) {
    i=n;
    if (i>=current.steps.length) return finish();
    const s=snapshot();
    initial=s;
    showOptions(false);
    ledger.resume=current.id;
    ledger.at[current.id]=i;
    save();
    paint(s);
  }
  function start(id, resume=true) {
    const c=chapter(id);
    if (!c || lessonLock(id,api.available())) return;
    stop();
    api.stopFirst();
    if (id==="basics") {
      const at=ledger.at.basics;
      return api.first(Number.isInteger(at) && at>=0 ? at : 0);
    }
    notes.classList.remove('wc-offer');
    current={...c};
    ledger.offered[id]=true;
    const s=api.read();
    startedWith=s.done;
    let n=resume && Number.isInteger(ledger.at[id]) ? ledger.at[id] : 0;
    if (n>=c.steps.length || n<0) n=0;
    // 保存した所へ戻る。押しっぱなしの操作や、閉じた窓だけはもう一度開いてもらう。
    if (id==="buddy" && s.onBuddy) n=2;
    if (id==="buddy" && !s.onBuddy && n===2) n=1;
    if (id==="flight" && s.flying) n=Math.max(n,2);
    if (id==="pace" && n===3 && !s.auto && !s.lock) n=1;
    if (id==="keys" && n===2 && !s.quick) n=1;
    if (id==="keys" && n===4 && !s.help) n=3;
    if (id==="portrait" && n%2) n--;
    if (id==="tour" && n<4 && !s.riding) n=0;
    if (id==="web" && n===1 && !s.hooked) n=0;
    fold(false);
    enter(n);
    poll=setInterval(check,110);
  }
  function advance(skip) {
    if (suggestion) return suggestion.id ? start(suggestion.id) : openIndex();
    if (!current) return;
    if (skip) current.skipped = true;
    else playShiori("step");
    enter(i+1);
  }
  function check() {
    if (!current || menu.open || api.busy()) { hide(); return; }
    if (confirm.open && !api.panel()) return;
    confirm.reset();
    const before=i,s=snapshot();
    if (i!==before) return enter(i);
    const step=current.steps[i];
    if (s.reportedJob) return finish();
    if (step.check(s,initial)) return advance(false);
    paint(s);
  }
  function inlineGuide(host,text,focus) {
    notes.hidden=true;
    if (!host) { inline.remove(); mark(null); return; }
    if (inline.parentElement !== host) host.prepend(inline);
    set(inline,text);
    mark(focus);
  }
  function paint(s) {
    const id=current.id, step=current.steps[i], goal=step.goal;
    let text=typeof step.text==="function"?step.text(s):step.text;
    let focus=step.focus;
    if (s.riding && ["quest","places","pace","tag","hunt","observe","buddy","flight"].includes(id) &&
        !(id==="buddy" && i===2 || id==="flight" && s.flying)) {
      text="まずは相棒から降りよう。"+(T?"右の降りるボタンを押してね。":"E を押してね。");
      focus="#t-ride";
    }
    target=goal ? api.target(goal,job):null;
    if (goal==="buddy" && s.coming && !s.closeBuddy) {
      text="こっちに向かってるよ。その場で待とう。";
      focus=null;
    }
    if (target && !s.riding) {
      const d=Math.round(Math.hypot(target.x-s.x,target.z-s.z));
      if (goal==="job" && d>4) text="矢印をたどって、"+job.call+"のところへ。あと約"+d+"m";
      else if (d>3) text+="　あと約"+d+"m";
    }
    if (api.busy() || menu.open) return hide();
    if (id==="map" && s.map) {
      return inlineGuide($("#bigmap .bm-wrap"),text,focus && $(focus));
    }
    if (id==="tour" && s.tourMenu) return inlineGuide($("#tour-menu"),text,focus && $("#tour-menu "+focus));
    if (id==="portrait" && s.portrait) {
      return inlineGuide($("#photo-panel"),text,null);
    }
    if (s.detail && !s.ask && !s.zoom && !api.panel() && (id==="observe" || id==="quest")) {
      if (id==="observe" && i===2) text="「シオリさんに聞く」を押そう。何月の記録が多いかな？";
      if (id==="observe" && i===3) text=T?"写真の右上にある × を押して散歩に戻ろう。":"Esc を押して写真を閉じよう。";
      if (id==="quest") text=s.job?.found ? "写真のどこが気になる？ 閉じたら気づいたことを一つ選ぼう。" : "依頼の写真と同じ名前かな？ 近くで写真を開くと発見になるよ。";
      if (T) return inlineGuide($("#detail .d-body"),text,focus && $("#detail "+focus));
    }
    if (s.desk) {
      const matching=s.desk===id;
      if (s.playing) return hide();
      if (!matching) return hide();
      if (s.result && i<3) text="次は、写真の札にもう少し近づいてみよう。練習は受付からもう一度遊べるよ。";
      else if (s.result) text=id==="hunt" ? "取った写真を見比べてね。完走すると、未登録の中から1種類を野帳に残せるよ。" : "逃げた時間と、集めた札の点を見比べよう。気になる写真も開いてみてね。";
      else if (s.controls) text="操作を見たら受付に戻ろう。「ひとりで練習」なら自分のペースで試せるよ。";
      else if (!$("#tag-panel [data-guide]")) return hide();
      else if (i===2 || i===3) text="「対戦相手」で強さを選べるよ。まずは「ひとりで練習」で、札を1枚取ってみよう。";
      return inlineGuide($("#tag-panel .tag-page"),text,focus && $("#tag-panel "+focus));
    }
    if (s.book && (id==="book" || id==="field")) {
      const book=$("#fieldbook");
      if (s.book==="cover" && !s.species) {
        text="表紙の写真か「表紙をめくる」を押してみて。";
        focus=".fb-open-cover";
      } else if (s.species && focus!==".fb-back") {
        text="「戻る」で一覧に戻ろう。";
        focus=".fb-back";
      } else if (id==="book" && (i===2 || i===3) && s.book!=="diary" && !s.species) {
        text="「散歩日記」に戻ってみよう。";
        focus=".fb-sec-diary";
      }
      if (focus?.startsWith(".fb-sec-")) {
        const menuButton=book.querySelector(".fb-menu");
        const tab=book.querySelector(focus);
        const title=tab?.querySelector(".fb-sec-name")?.textContent;
        if (book.classList.contains("toc-open") && tab) {
          const opened=highlight!==tab;
          inlineGuide(book.querySelector(".fb-sections"),"「"+title+"」を選んでね。",tab);
          if (opened) tab.scrollIntoView({block:"nearest"});
          return;
        }
        if (menuButton?.getClientRects().length) {
          text="左上の三本線から「"+title+"」を開こう。";
          focus=".fb-menu";
        } else text="左の目次から選んでね。"+text;
      }
      const host=book.querySelector(".fb-cover:not(.fb-cover-turning)") || book.querySelector(".fb-page");
      return inlineGuide(host,text,focus && book.querySelector(focus));
    }
    if (s.journal && id==="quest") return inlineGuide($("#journal .j-head")?.parentElement,"写真と名前を見比べてね。迷ったら地図のヒントを使えるよ。確認したら × で閉じよう。",$("#journal .j-close"));
    if (s.job?.found && $("#quest:not([hidden]) .q-recall-help")) return inlineGuide($("#quest .q-recall-help").parentElement,"どれが印象に残った？　正解はないよ。選んだら、頼んだ人のところへ戻ろう。",null);
    if (s.offering && id==="quest") return inlineGuide($("#quest .q-target")?.parentElement,"写真を覚えたら「引き受ける」を押そう。",$("#quest .q-buttons button"));
    if (api.panel()) return hide();
    inline.remove();
    if ((id==="book" || id==="field") && !s.book && i>0) { text=T?"もう一度「野帳」を開こう。":"K でもう一度野帳を開こう。";focus="#t-book"; }
    if (id==="tour" && i===1 && !s.tourMenu) {text=current.steps[0].text;focus=current.steps[0].focus;}
    if (id==="map" && i>=2 && i<5 && !s.map) {text=current.steps[1].text; focus="#minimap";}
    if (id==="map" && T && focus==="#filters-toggle" && !s.hudOpen) {text="天気の左にある三本線を押して、もう一度情報を開こう。"; focus="#hud-toggle";}
    if (id==="observe" && i>0 && i<3 && !s.detail) {text=current.steps[0].text; focus="";target=api.target("photo");}
    if (id==="flight" && i>=2 && i<=6 && !s.riding) {
      text=T?"「相棒」でワシを選び、近くに来たら乗ってね。":"5 → Q → E の順でワシに乗ろう。";
      focus=s.eagle?"#t-ride":"#pick-toggle";
    }
    if (id==="pace" && !T && i===2 && !s.lock) text="Shift を2回押して固定してから、W だけで走ってみよう。";
    if (id==="pace" && T && i===2 && !s.auto) text="三角を1回で歩き、もう1回で走るよ。";
    if ((id==="hunt" || id==="tag") && i>0) {
      text="もう一度受付で話しかけて、「ひとりで練習」を選ぼう。";
      target=api.target(id);
    }
    set(field("b"),step.title);
    set(field("small"),(i+1)+" / "+current.steps.length);
    set(field("p"),text);
    field(".wc-next").hidden = false;
    set(field(".wc-next"),(T?"":"Z　")+(id==="quest" && !s.job?.accepted ? "依頼をとばす" : "とばす"));
    set(field(".wc-stop"),(T?"":"X　")+"あとで");
    field(".wc-index").hidden=false;
    notes.hidden=false;
    const button=focus && focus.split(",").map(sel=>$(sel)).reverse().find(el=>el?.getClientRects().length&&!el.closest("[hidden]"));
    mark(T ? button : null);
  }
  function openIndex() {
    if (menu.open) return;
    paused = api.paused();
    if (!paused) api.openPanel();
    hide();
    resetSheet(menu);
    const status = api.available();
    const intro = status.reported || status.legacy ? "試したい項目を選んでね。「あとで」を押すと、ここから続きを練習できるよ。" :
      "まずは並木で写真を一枚見つけて、わたしに見せてね。次は野帳の開き方から一緒に練習しよう。";
    menu.innerHTML = `<header><span class="sg-portrait" aria-hidden="true"></span><h2 id="wi-title">シオリさんと練習</h2>
      <button type="button" class="wi-close" aria-label="閉じる">${icon("close")}</button></header>
      <div class="wi-body"><p>${intro}</p>
      ${chapters.map(c=>{
        const lock = lessonLock(c.id,status);
        const index=ledger.at[c.id];
        const note = lock || (Number.isInteger(index) ? (c.id==="basics" ? "続きから" : "続き "+(index+1)+"/"+c.steps.length) : ledger.done[c.id] || (c.id==="basics" && status.reported) ? "もう一度" : "始める");
        const heading = headings[c.id] ? `<h3>${headings[c.id]}</h3>` : "";
        return `${heading}<button type="button" data-lesson="${c.id}" ${lock?"disabled":""}>${icon(c.icon)}<b>${c.title}</b><small>${note}</small></button>`;
      }).join("")}</div>`;
    menu.querySelector(".wi-close").onclick=askCloseIndex;
    for (const b of menu.querySelectorAll("[data-lesson]")) b.onclick=()=>closeIndex(b.dataset.lesson);
    menu.hidden=false;
    menu.showModal();
    const active=current?.id || suggestion?.id;
    if (active) menu.querySelector('[data-lesson="'+active+'"]')?.focus();
  }
  function closeIndex(id) {
    if (!menu.open || menu.classList.contains("closing")) return;
    // ポインターの固定は、ボタンを押した操作の中で戻す。
    indexConfirm.reset();
    closeSheet(menu,()=>menu.close());
    if (id) start(id);
    if (!paused) api.closePanel();
    else if (id) api.play();
    paused=false;
  }
  function askCloseIndex() { indexConfirm.ask(()=>closeIndex(),"index"); }
  menu.oncancel=e=>{e.preventDefault();askCloseIndex();};
  menu.addEventListener("keydown",e=>e.stopPropagation());
  notes.addEventListener("click", e=>e.stopPropagation());
  field(".wc-index").onclick=openIndex;
  field(".wc-stop").onclick=()=>suggestion ? stop() : confirm.ask(stop);
  field(".wc-next").onclick=()=>{
    if (suggestion) return advance(false);
    // 受注前は次の操作も依頼が必要。1項目だけ飛ばすと、未受注の判定で先頭へ戻ってしまう。
    if (current?.id==="quest" && !job?.accepted) {
      return confirm.ask(()=>{ current.skipped=true; finish(); },"quest");
    }
    confirm.ask(()=>advance(true),"skip");
  };
  field(".wc-fold").onclick=()=>fold(!notes.classList.contains("wc-small"));
  addEventListener("keydown",e=>{
    if (notes.hidden || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("input, select, textarea, dialog") || api.busy() || api.panel()) return;
    if (e.code==="KeyX") field(".wc-stop").click();
    else if (e.code==="KeyZ" && !field(".wc-next").hidden) field(".wc-next").click();
    else if (e.code==="Slash") openIndex();
  });
  let previous=api.available();
  function syncAccess() {
    if (!api.persist()) return;
    const s=api.available();
    for (const id of ["buddy","tag","hunt","jump","web"]) {
      if (lessonLock(id,previous) && !lessonLock(id,s) && !ledger.done[id]) ledger.offered[id]=false;
    }
    previous=s;
    if (menu.open || current || suggestion || api.busy() || api.panel()) return;
    if (ledger.resume && !lessonLock(ledger.resume,s)) return start(ledger.resume);
    const id=["buddy","tag","hunt","jump","web"].find(k=>ledger.offered[k]===false && !lessonLock(k,s));
    if (id) { ledger.offered[id]=true; save(); offer(id,"新しくできることが増えたよ。いっしょに試してみようか？"); }
  }
  const finishFirst=()=>{
    delete ledger.at.basics;
    ledger.done.basics=true;
    save();
  };
  const firstReport=()=>{
    finishFirst();
    if (ledger.done.book || ledger.at.book!=null || api.available().event) return;
    start("book");
  };
  setInterval(syncAccess,1000);
  return {openIndex, start, stop, firstReport, finishFirst,
    rememberFirst(i) { ledger.at.basics=i; save(); },
    get active() { return !!current || !!suggestion; },
    get goal() { return target; },
    get obstacle() { return notes.hidden ? null : notes; },
    get mounting() { return current?.steps[i]?.goal==="buddy" || (current?.id==="flight" && i>=2 && i<=6); },
    training: mode => current?.id===mode
  };
}

import {writeProgress} from "../progress/write.js";
// シオリさんと歩く練習。目次と散歩中の札は同じ進み具合を読む。
import { icon } from "../ui/icons.js";
import { warmPhoto } from "./walk-photos.js";
import { playShiori } from "../audio/sounds.js";
import { closeSheet, resetSheet } from "../ui/sheet.js";
import { walkLessons, lessonLock, nextWalkLesson } from "./walk-lessons.js";
import { guideConfirm } from "./guide-confirm.js";
import { heldPracticeInput, lessonPosition, practiceClock, resumePosition, safeForMoment } from "./practice-rhythm.js";
import { createPracticeMoment, stepReply } from "./practice-feedback.js";
import { scenePrint } from "../ui/trail-guide.js";
import { t } from "../locale/i18n.js";

export function createWalkGuide(api) {
  const T = api.touch, chapters = walkLessons(T), $ = sel => document.querySelector(sel);
  const chapter = id => chapters.find(c => c.id === id);
  const moment = createPracticeMoment(api), clock = practiceClock();
  const headings = {basics:"最初の一枚から次の依頼まで", pace:"歩き方と相棒", places:"構内を歩いて探す",
    tag:"みんなで遊ぶ", field:"散歩をもっと楽しむ", jump:"野帳のごほうび"};
  const scenes = {basics:"walk", pace:"buddy", places:"board", tag:"team", field:"forest", jump:"book"};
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
    writeProgress({[storeKey]:JSON.stringify(ledger)});
  }
  const notes = document.createElement("aside");
  notes.id = "walk-coach";
  notes.hidden = true;
  notes.innerHTML = `<div class="wc-title"><span class="sg-portrait" aria-hidden="true"></span><b></b><small></small><button type="button" class="wc-fold" aria-expanded="true">たたむ</button></div>
    <p aria-live="polite"></p><div class="wc-actions"><button type="button" class="wc-index">目次</button><button type="button" class="wc-stop">あとで</button><button type="button" class="wc-next"></button></div>`;
  const inline = document.createElement("p");
  inline.className = "wc-inline";
  inline.innerHTML = '<span class="sg-portrait" aria-hidden="true"></span><span></span>';
  inline.setAttribute("role","status");
  const menu = document.createElement("dialog");
  menu.id = "walk-index";
  menu.className = "sheet";
  menu.hidden = true;
  menu.setAttribute("aria-labelledby","wi-title");
  document.body.append(notes,menu);
  if (T) {
    // オンラインの人数、気分札、通信状況で左上の高さが変わる。案内の上端にその分を空ける。
    const hud = $("#hud"), guide = $("#tutorial");
    const followHud = new ResizeObserver(() => {
      const edge = Math.ceil(hud.getBoundingClientRect().bottom) + 8;
      for (const target of [guide, notes]) {
        if (!target || target.hidden) continue;
        const scale = target.getBoundingClientRect().width / target.offsetWidth || 1;
        target.style.setProperty("--guide-clearance", Math.ceil(edge / scale) + "px");
      }
    });
    followHud.observe(hud);
    if (guide) followHud.observe(guide);
    followHud.observe(notes);
  }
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
  let pending, reply, waitRelease, firstNote;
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
    moment.end();
    pending = reply = firstNote = null;
    notes.classList.remove("wc-praise");
    inline.classList.remove("wc-praise");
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
    const {id, skipped} = current;
    if (!skipped) ledger.done[id] = true;
    delete ledger.at[id];
    delete ledger.resume;
    save();
    if (skipped) { stop(); return nextOffer(id); }
    // 読み終えたり着地したりするまでは、達成だけ記録して演出を待つ。
    pending={chapter:current, next:nextWalkLesson(id,api.available(),ledger.done)};
    target=null;
    hide();
  }
  function snapshot() {
    const s=api.read();
    if (current.id === "quest") {
      const q = api.job(job?.id);
      s.reportedJob = s.done > startedWith;
      // 報告を先に済ませても、依頼の一覧を開くところは一緒に練習する。
      if (s.reportedJob && i===0) i=1;
      if (!s.reportedJob && (i>0 && (!q?.accepted || (i===4 && !q.found)))) i=0;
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
    reply=null;
    notes.classList.remove("wc-praise");
    inline.classList.remove("wc-praise");
    if (i>=current.steps.length) return finish();
    const s=snapshot();
    i=lessonPosition(current.id,i,s);
    initial=s;
    waitRelease=heldPracticeInput(current.id,i,s);
    clock.reset();
    showOptions(false);
    ledger.resume=current.id;
    ledger.at[current.id]=i;
    save();
    if (!api.busy() && !menu.open) paint(s);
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
    fold(false);
    if(c.page&&n>0&&s.book!==c.page)n=1;
    enter(resumePosition(id,n,s,T));
    poll=setInterval(check,110);
  }
  function advance(skip) {
    if (suggestion) return suggestion.id ? start(suggestion.id) : openIndex();
    if (!current) return;
    if (skip) current.skipped = true;
    enter(i+1);
  }
  function celebrate(s) {
    // 最後の操作は章の印だけ。小さな合図と和音を重ねない。
    if (i===current.steps.length-1) return finish();
    reply=stepReply(current.id,i,T);
    if (current.id==="book" && i===0 && s.book==="diary") reply="ここが散歩日記だよ。";
    showOptions(false);
    notes.classList.add("wc-praise");
    inline.classList.add("wc-praise");
    clock.reset();
    if (!s.playing && !s.desk) playShiori("step");
    paint(s);
  }
  function milestone() {
    if (moment.active) return;
    if (pending.started) {
      const {report,chapter} = pending;
      pending=null;
      if (report) {
        if (api.guidance()==="auto" && api.openFirstLeaf()) {
          // 最初の一枚を読んだだけでは、任意の野帳の練習は始めたことにしない。
          delete ledger.at.book;
          return stop();
        }
        return enter(0);
      }
      stop();
      return nextOffer(chapter.id);
    }
    const s=api.read();
    if (api.panel() || !safeForMoment(s)) return;
    pending.started=true;
    moment.start(pending);
  }
  function check() {
    if (!current || menu.open || api.busy()) { clock.tick(true); hide(); return; }
    if (pending) return milestone();
    if (confirm.open && !api.panel()) { clock.tick(true); return; }
    confirm.reset();
    const elapsed=clock.tick();
    if (reply) {
      if (elapsed>=760) return advance(false);
      return paint(api.read());
    }
    const before=i,s=snapshot();
    if (i!==before) return enter(i);
    // 設定やシオリさんの「相談」から記録のページに直接来ても、そのまま読める。
    if (current.id==="field" && s.recordGuide && i<2) return enter(2);
    const step=current.steps[i];
    if (s.reportedJob && i>=3) return finish();
    if (waitRelease) {
      waitRelease=heldPracticeInput(current.id,i,s);
      initial=s;
    } else if (step.check(s,initial)) {
      return celebrate(s);
    }
    paint(s);
  }
  function inlineGuide(host,text,focus) {
    notes.hidden=true;
    if (!host) { inline.remove(); mark(null); return; }
    if (inline.parentElement !== host) host.prepend(inline);
    set(inline.lastElementChild,reply || text);
    mark(reply ? null : focus);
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
    target=!reply && goal ? api.target(goal,job):null;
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
    if (s.recordGuide && id==="field") {
      return inlineGuide($("#fieldbook .fb-page-join"),current.steps.at(-1).text,$("#fieldbook .fb-close"));
    }
    if (s.book && (id==="book" || id==="field" || current.page)) {
      const book=$("#fieldbook");
      if (current.page&&i===3) {
        focus=".fb-close";
      } else if (s.book==="cover" && !s.species) {
        text="表紙の写真か「表紙をめくる」を押してみて。";
        focus=".fb-open-cover";
      } else if (s.species && focus!==".fb-back") {
        text="「戻る」で一覧に戻ろう。";
        focus=".fb-back";
      } else if (current.page&&i===2) {
        if (s.book!==current.page){
          focus=".fb-sec-"+current.page;
        } else if (!book.querySelector(focus)){
          // 既存のビンゴや研究を途中で開いた人を、折り返せる場所へ案内する。
          const setup=book.querySelector('[data-wx="mode"][data-v="setup"],[data-v="bingo/setup"]');
          if (id==="together"&&setup){
            return inlineGuide(book.querySelector(".fb-page"),"「遊び方を選ぶ」で班の説明を探そう。今の盤は残るよ。",setup);
          }
          if(id==="remember"&&!book.querySelector("[data-drill]")){
            text="練習に使える一枚がないよ。写真を登録してから、もう一度やってみよう。";
            focus=".fb-close";
          } else {
            text="「戻る」で前のページへ。";
            focus=".fb-back";
          }
        }
      } else if (id==="field" && i===2 && s.book!=="go") {
        text="「見に行く」を開こう。";
        focus=".fb-sec-go";
      } else if (id==="book" && (i===2 || i===3) && s.book!=="diary" && !s.species) {
        text="「散歩日記」に戻ってみよう。";
        focus=".fb-sec-diary";
      }
      if (focus===".fb-sec-bingo"&&!book.querySelector(focus)){
        const viaRank=book.querySelector(".fb-open-bingo");
        if (viaRank){
          text="「ビンゴを開く」を押そう。";
          focus=".fb-open-bingo";
        } else {
          text="ランクのページからビンゴを選べるよ。";
          focus=".fb-sec-rank";
        }
      }
      if (focus?.startsWith(".fb-sec-")) {
        const menuButton=book.querySelector(".fb-menu");
        const tab=book.querySelector(focus);
        const title=tab?.querySelector(".fb-sec-name")?.textContent;
        if (book.classList.contains("toc-open") && tab) {
          const opened=highlight!==tab;
          inlineGuide(book.querySelector(".fb-sections"),t("「{name}」を選んでね。",{name:title}),tab);
          if (opened) tab.scrollIntoView({block:"nearest"});
          return;
        }
        if (menuButton?.getClientRects().length) {
          text=title ? t("左上の目次から「{name}」を開こう。",{name:title}) : t("左上の目次を開こう。");
          focus=".fb-menu";
        } else text="左の目次から選んでね。"+text;
      }
      const host=book.querySelector(".fb-cover:not(.fb-cover-turning)") || book.querySelector(".fb-page");
      const button=focus&&book.querySelector(focus);
      const reveal=current.page&&i===2&&!reply&&button&&button!==highlight&&host?.contains(button);
      inlineGuide(host,text,button);
      if(reveal)button.scrollIntoView({block:"nearest"});
      return;
    }
    if (s.journal && id==="quest") return inlineGuide($("#journal .j-head")?.parentElement,
      s.reportedJob ? "次に引き受けた依頼もここで見返せるよ。確認したら × で閉じよう。" : "写真と名前を見比べてね。迷ったら地図のヒントを使えるよ。確認したら × で閉じよう。",$("#journal .j-close"));
    if (s.job?.found && $("#quest:not([hidden]) .q-recall-help")) return inlineGuide($("#quest .q-recall-help").parentElement,"どれが印象に残った？　正解はないよ。選んだら、頼んだ人のところへ戻ろう。",null);
    if (s.offering && id==="quest") {
      const subject=$("#quest .pp-subject")||$("#quest .q-target");
      const button=$("#quest .q-buttons button");
      const action=button?.textContent.replace("Enter","").trim();
      const clue=subject?.querySelector("img")?"写真を覚えたら":"手がかりを読んだら";
      return inlineGuide(subject?.parentElement,action?`${clue}「${action}」を押そう。`:"お願いを聞いてみよう。",button);
    }
    if (api.panel()) return hide();
    inline.remove();
    if ((id==="book" || id==="field" || current.page) && !s.book && i>0) { text=T?"もう一度「野帳」を開こう。":"K でもう一度野帳を開こう。";focus="#t-book"; }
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
    if (id==="quest" && s.reportedJob && i===1) {
      text="もう届けてくれたんだね！　"+(T?"左上の依頼欄を押して":"J を押して")+"依頼の一覧も見ておこう。";
    }
    if (waitRelease==="resetRun") {
      text=T ? "もう走ってるね。四角いボタンでいったん止まろう。" : "走る速さになってるね。Shift を2回押して、いったん歩く速さに戻そう。";
      focus="#t-stop";
    } else if (waitRelease) {
      text=T ? "いったん指を離してから、試してみてね。" : "いったんキーやマウスのボタンを離してね。";
    }
    if (firstNote && id==="book" && i===0) {
      text=(T?"右下の野帳で":"左の野帳を K で開いて、")+"「"+firstNote.name+"」を見返そう。";
    }
    const title=i===0 && firstNote ? firstNote.note || "野帳を開こう" : step.title;
    set(field("b"),reply ? "シオリさん" : title);
    set(field("small"),(i+1)+" / "+current.steps.length);
    set(field("p"),reply || text);
    field(".wc-next").hidden = false;
    set(field(".wc-next"),(T?"":"Z　")+(id==="quest" && !s.job?.accepted ? "依頼をとばす" : "とばす"));
    set(field(".wc-stop"),(T?"":"X　")+"あとで");
    field(".wc-index").hidden=false;
    notes.hidden=false;
    if (T && focus==="#minimap" && !$("#minimap").getClientRects().length) focus=s.hudOpen?"#t-open-map":"#hud-toggle";
    const button=focus && focus.split(",").map(sel=>$(sel)).reverse().find(el=>el?.getClientRects().length&&!el.closest("[hidden]"));
    const pcButton = focus==="#t-book" ? $("#pc-book") : null;
    mark(reply ? null : T ? button : pcButton);
  }
  let fromDesk;
  function openIndex(desk) {
    if (menu.open) return;
    fromDesk=desk?.returnTo ? desk : null;
    paused = api.paused();
    if (!paused) api.openPanel();
    hide();
    resetSheet(menu);
    const status = api.available();
    const achieved = id => ledger.done[id] || (id==="basics" && status.reported);
    const count = chapters.filter(c=>achieved(c.id)).length;
    const lessonRow=c=>{
      const lock=lessonLock(c.id,status), index=ledger.at[c.id];
      const note=lock || (Number.isInteger(index) ? (c.id==="basics" ? "続きから" : "続き "+(index+1)+"/"+c.steps.length) : achieved(c.id) ? icon("check")+" もう一度" : "始める");
      const heading=headings[c.id] ? `<h3>${scenePrint(scenes[c.id])}${headings[c.id]}</h3>` : "";
      return `${heading}<button type="button" data-lesson="${c.id}" ${lock?"disabled":""}>${icon(c.icon)}<b>${c.title}</b><small>${note}</small></button>`;
    };
    const extras=chapters.filter(c=>c.page);
    const open=extras.some(c=>Number.isInteger(ledger.at[c.id]));
    const pages=`<details class="wi-pages" ${open?"open":""}><summary>野帳で試す練習　${extras.filter(c=>achieved(c.id)).length} / ${extras.length}
      <small>収集・識別・ごほうび・研究・班</small></summary>${extras.map(lessonRow).join("")}</details>`;
    const intro = status.reported || status.legacy ? "気になる練習だけ、好きな順でどうぞ。「あとで」で中断しても、ここから続けられるよ。" :
      "まずは並木で写真を一枚見つけて、わたしに見せてね。次は野帳の開き方から一緒に練習しよう。";
    menu.innerHTML = `<header><button type="button" class="wi-back">${icon("back")}戻る</button><span class="sg-portrait" aria-hidden="true"></span><h2 id="wi-title">シオリさんと練習</h2>
      <button type="button" class="wi-close" aria-label="閉じる">${icon("close")}</button></header>
      <div class="wi-body"><p class="wi-stamp">${icon("leaf")} 練習の達成　${count} / ${chapters.length}
        <progress aria-hidden="true" value="${count}" max="${chapters.length}"></progress></p><p>${intro}</p>
        ${chapters.filter(c=>!c.page).map(c=>lessonRow(c)+(c.id==="quest"?pages:"")).join("")}</div>`;
    menu.querySelector(".wi-back").onclick=askCloseIndex;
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
    const parent=fromDesk;
    fromDesk=null;
    closeSheet(menu,()=>{menu.close();if(!id)parent?.returnTo();});
    if (id) {parent?.leave();start(id);}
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
    if (reply || pending) return;
    if (suggestion) return advance(false);
    // 受注前は次の操作も依頼が必要。1項目だけ飛ばすと、未受注の判定で先頭へ戻ってしまう。
    if (current?.id==="quest" && !job?.accepted) {
      return confirm.ask(()=>{ current.skipped=true; finish(); },"quest");
    }
    confirm.ask(()=>advance(true),"skip");
  };
  field(".wc-fold").onclick=()=>fold(!notes.classList.contains("wc-small"));
  addEventListener("keydown",e=>{
    if (notes.hidden || reply || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("input, select, textarea, dialog") || api.busy() || api.panel()) return;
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
    if (api.guidance()==="free") return;
    if (ledger.resume && api.guidance()!=="known" && !lessonLock(ledger.resume,s)) return start(ledger.resume);
    const id=["buddy","tag","hunt","jump","web"].find(k=>ledger.offered[k]===false && !lessonLock(k,s));
    if (id) { ledger.offered[id]=true; save(); offer(id,"新しくできることが増えたよ。いっしょに試してみようか？"); }
  }
  const finishFirst=(replay=false)=>{
    delete ledger.at.basics;
    ledger.done.basics=true;
    save();
    if (replay) {
      stop();
      current=chapter("basics");
      finish();
      poll=setInterval(check,110);
    }
  };
  const firstReport=report=>{
    finishFirst();
    if (ledger.done.book || ledger.at.book!=null || api.available().event || ["free","known"].includes(api.guidance())) return false;
    start("book");
    if (current?.id!=="book") return false;
    firstNote=report;
    pending={chapter:chapter("basics"),next:"book",report};
    hide();
    return true;
  };
  setInterval(syncAccess,1000);
  return {openIndex, start, stop, firstReport, finishFirst,
    continuation(){
      const state=api.available();
      const id=[current?.id,ledger.resume,...Object.keys(ledger.at).reverse()].find(id=>
        chapter(id) && Number.isInteger(ledger.at[id]) && !lessonLock(id,state));
      return id ? {id,title:chapter(id).title} : null;
    },
    drawMoment() {
      if (!moment.active) return false;
      if (api.panel() || api.busy() && !document.hidden) {
        // 一時停止やほかの窓が開いても、まだ読んでいる章を飛ばさない。
        pending.started = moment.confirmed;
        moment.end();
        return false;
      }
      return moment.draw();
    },
    rememberFirst(i) { ledger.at.basics=i; save(); },
    get active() { return !!current || !!suggestion; },
    get goal() { return target; },
    get obstacle() { return notes.hidden ? null : notes; },
    get mounting() { return !pending && (current?.steps[i]?.goal==="buddy" || (current?.id==="flight" && i>=2 && i<=6)); },
    training: mode => current?.id===mode
  };
}

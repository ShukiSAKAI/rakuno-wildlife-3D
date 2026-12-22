import {writeProgress} from "../progress/write.js";
// 案内役のシオリさん。白樺並木の前に立ち、話しかけると、その日の一言と、役割を選ぶ窓が出る。
// 役割: 今日のおすすめ・新着の知らせ・掲示板の話題・次の一歩・聞き直し・散歩のふりかえり（カレンダー）・
//       思い出す一問（1日1問）・iNaturalist の窓口・お願い（shiori-requests.js）とお礼の一覧
import { icon, illustratedIcon } from "../ui/icons.js";
import {clueSource} from "../exploration/elements.js";
import { getLanguage, speciesName, t } from "../locale/i18n.js";
import { playShiori } from "../audio/sounds.js";
import { homePage } from "./shiori-home.js";
import { catalog, displayRack } from "./catalog.js";
import { wirePager } from "../observations/book-reader.js";
import { scenePrint, notebookPath } from "../ui/trail-guide.js";
import { createShioriNotes } from "./shiori-notes.js";
import { birchLabel, openBirchStory } from "./birch-story.js";
import { closeSheet, resetSheet, swipeToClose, readingPlace } from "../ui/sheet.js";
import { requestPages } from "./request-pages.js";
import { celebrationPages } from "./celebration-pages.js";

const SAVE_KEY = "shiori";
const OLD_TALKS_KEY = "shioriTalks";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// api: { touch, hour(), startTutorial(full), panelOpened(), panelClosed(), openBook(sec), openBoard(),
//        todayPick() → { name, rec, event } | null, newSince(day) → 件数, boardLatest() → Promise<{ title, name, at } | null>,
//        nextStep() → 行き先とひとこと, bookCount(), calendarHtml(shift), recall() → { name, answer, choices } | null,
//        veteran() → この版より前から遊んでいる人か（お礼を全部わたす）, tutorialDone(), reqCtx() → お願いの判定に使う値, onReward() }
export function createShiori(api) {
  let save = {};
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { save = {}; }
  if (!save || typeof save !== "object" || Array.isArray(save)) save = {}; // 保存データの形が崩れていても、始められるようにする
  if (save.talks === undefined) { try { save.talks = Number(localStorage.getItem(OLD_TALKS_KEY)) || 0; } catch { save.talks = 0; } }
  // この版より前から遊んでいる人には、お願いのお礼を全部わたしておく（最初の1回だけ決める）
  if (save.veteran === undefined) save.veteran = !!api.veteran?.();
  if (!Array.isArray(save.seen)) save.seen = [];
  if (typeof save.reqN !== "number") save.reqN = 0;
  const walk = api.walk;
  const persist = () => { if (!walk.event && api.local()) writeProgress({[SAVE_KEY]:JSON.stringify(save)}); };

  const el = document.createElement("div");
  el.id = "shiori";
  el.className = "sheet";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "シオリさん");
  document.body.append(el);
  api.fieldGuide?.bind(el);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  // 前に会ったときの様子（話しかけた時点で今日の分に更新する。ふりかえりと新着は、前の分と比べる）
  let prev = null, first = false;
  let markAt = -1e9, markVal = null;
  let calShift = 0;
  const basket={section:"outfit",filter:"all",index:0};

  const previousButton = `<button type="button" class="paper-prev sh-prev" aria-label="前の画面に戻る">${icon("back")} 戻る</button>`;
  const head = `<div class="sheet-grip" aria-hidden="true"></div><div class="sh-head">${previousButton}<span class="sg-portrait" aria-hidden="true"></span><div><small>生き物好きの先輩</small><b>シオリさん</b></div>
    <button type="button" class="sh-close" aria-label="閉じる">${icon("close")}</button></div>`;
  // 下から出るシート（sheet.js）: つまみと見出しは動かさず、中身（.sh-body）だけを縦にスクロールする
  let endSky;
  function leaveSky() {
    if (!endSky) return;
    endSky();
    endSky = null;
    document.body.classList.remove("birch-looking");
  }
  function lookUp() {
    leaveHome();
    document.body.classList.add("birch-looking");
    endSky = api.lookUp();
  }
  let inSession = false, atHome = false, version = 0, reply = 0;
  function leaveHome() {
    if (inSession) api.endHome();
    inSession = false;
    document.body.classList.remove("sh-home-open");
  }
  // 戻るときは表示だけを復元し、話しかけた回数やお願いの報告は数え直さない。
  let entrance = null, redraw = null;
  const visits = [];
  function here() {
    const current = redraw, calendar = calShift;
    const place=readingPlace(el.querySelector(".sh-body"));
    return () => {
      calShift = calendar;
      const after = current?.();
      const restore = () => place(el.querySelector(".sh-body"));
      if (after?.then) after.then(restore);
      else restore();
    };
  }
  function follow(next) {
    if (redraw) visits.push(here());
    if (visits.length > 32) visits.shift();
    next();
  }
  function elsewhere(action) {
    const hereAgain = here(), path = visits.slice(), back = entrance, home = inSession;
    close(true);
    action(() => {
      resetSheet(el);
      entrance=back;
      visits.splice(0,visits.length,...path);
      if (home) enterHome();
      el.hidden=false;
      hereAgain();
      api.panelOpened?.();
    });
  }
  function enterHome() {
    if (inSession) return;
    api.startHome();
    inSession = true;
    document.body.classList.add("sh-home-open");
  }
  function paint(inner) {
    leaveSky();
    version++;
    atHome = false;
    el.classList.remove("sh-home");
    el.innerHTML = `${head}<div class="sh-body">${inner}</div>`;
    if (!el.hidden) el.querySelector(".sh-close").focus({ preventScroll: true });
  }
  const back = `<div class="sh-buttons"><button type="button" class="sh-back">ほかの話を聞く</button><button type="button" class="sh-bye">またね</button></div>`;
  const P = (t) => `<p class="sh-line">${t}</p>`;
  const notes = createShioriNotes({ api, paint, esc, wire, back, close, follow, elsewhere, report: firstPage => {
    const written = [];
    walk.report(o => {
      const result = api.record(o,firstPage);
      if (result) written.push({ photo:o, gain:result.gain });
      return !!result;
    });
    // 新しい散歩では、最初に一緒に見た写真で従来の「一つ見る」も満たす。
    if (!walk.legacy && walk.reported && trail.firstPage()) api.onReward?.();
    markAt = -1e9;
    return written;
  } });

  const ROLES = [
    ["request", "quest", "シオリさんのお願い"],
    ["today", "leaf", "今日のおすすめ"],
    ["news", "clock", "新しく届いた記録"],
    ["board", "photo", "掲示板の話題"],
    ["next", "target", "次にすること"],
    ["recall", "search", "思い出す一問"],
    ["review", "chart", "散歩のふりかえり"],
    ["help", "book", "操作や言葉を聞き直す"],
    ["inat", "online", "記録のしかた（iNaturalist）"],
    ["reward", "gift", "もらったお礼"],
  ];

  function greeting(pending,cheer) {
    if (pending) return "おかえり！　写真、見せてくれる？";
    if (cheer==="final") return "とうとう全種！　最後にひとつ、お願いしてもいい？";
    if (cheer) return `野帳に${cheer}種！　お祝いさせてね。`;
    if ((api.bookCount?.() || 0) > save.count) return "野帳がにぎやかになったね！";
    if (first && !walk.reported) return "こんにちは、シオリです。一緒に歩こう！";
    const h = api.hour?.() ?? 12;
    return h < 5 || h >= 19 ? "こんばんは。夜の散歩だね。" :
      h < 11 ? "おはよう。今日はどこを歩く？" : "次の講義まで、一緒に歩こうか。";
  }

  function chat() {
    const remarks = [notes.recall(), "並木の先まで、歩いてみる？",
      "ちょっと立ち止まって、枝の先も見てみて。",
      walk.pending().length ? "どんな子に会えたか、教えてね。" : "今度はどんな子に会えるかな？"].filter(Boolean);
    el.querySelector(".sh-voice").textContent = remarks[reply++ % remarks.length];
    api.reactHome();
    playShiori("reply");
  }

  function renderMenu() {
    leaveSky();
    version++;
    atHome = true;
    enterHome();
    const pending = walk.pending().length, story = api.birchStory();
    const mark = reqMark(),cheer=salute.fresh();
    el.classList.add("sh-home");
    el.innerHTML = homePage({ pending, reportReady: !pending && mark === "?", reported: walk.reported,
      story: story && birchLabel(story), desks: walk.access("tag") !== "locked", pick: api.todayPick(), mark: pending ? null : mark,
      greeting: greeting(pending,cheer), cheer, api, esc });

    el.querySelector(".sh-top").insertAdjacentHTML("afterbegin",previousButton);
    wire(null,renderMenu);
    if (!el.hidden) el.querySelector(".sh-primary").focus({ preventScroll:true });
  }

  function roleName(id, label) {
    return id === "inat" && getLanguage() !== "ja" ? t("記録のしかた") : label;
  }
  function more() {
    const topic = key => {
      const [id,ic,label] = ROLES.find(([id])=>id===key);
      return `<button type="button" class="sh-row" data-role="${id}"><i class="sh-print">${illustratedIcon(ic)}</i><span class="sh-row-name">${roleName(id, label)}</span></button>`;
    };
    const count = api.bookCount();
    paint(`<div class="trail-greeting">${scenePrint("shiori")}<h3>今日は何を知りたい？</h3></div>
      <div class="sh-rows sh-counsel">
        ${salute.available()?`<button type="button" class="sh-row" data-cheers><i class="sh-print">${illustratedIcon("medal")}</i><span class="sh-row-name">野帳のお祝い<small>${salute.fresh()?"新しいお祝いがあるよ":"先輩と思い出を振り返る"}</small></span></button>`:""}
        ${topic("next")}
        <button type="button" class="sh-row" data-study="study/week"><i class="sh-print">${illustratedIcon("compass")}</i><span class="sh-row-name">今週の分野<small>探したい仲間を選ぶ</small></span></button>
        ${api.seasonLetter?.() ? `<button type="button" class="sh-row sh-open-letter"><i class="sh-print">${illustratedIcon("leaf")}</i><span class="sh-row-name">季節のお願い<small>${esc(api.seasonLetter())}</small></span></button>` : ""}
        <h4>見つけたら</h4>
        ${topic("inat")}${topic("news")}${topic("review")}${topic("recall")}
        <button type="button" class="sh-row" data-study="study/ten"><i class="sh-print">${illustratedIcon("grad")}</i><span class="sh-row-name">十種でめぐる学内案内<small>${count >= 150 ? "自分で選んだ十種で案内を作る" : "野帳に150種類で作れます"}</small></span></button>
        <h4>もう一度聞く</h4>
        ${topic("help")}
        <button type="button" class="sh-row" data-replay><i class="sh-print">${illustratedIcon("play")}</i>並木での出会いをもう一度</button>
      </div>${back}`);
    wire(null,more);
  }
  async function renderRole(id) {
    let body = "";
    if (id === "today") {
      const p = api.todayPick?.();
      const name = p && (getLanguage() === "ja" ? p.name : speciesName(p.rec, p.name));
      body = p ? P((p.event ? t("季節のお題だよ。") : "") +
          t("今日は{species}を探してみない？", { species:`<b translate="no">${esc(name)}</b>` }))
        + (p.rec?.photo ? notes.card(p.rec) : "")
        + (p.event ? P("この生き物は、この大学では今の季節にしか記録されていないんだ。") : "")
        + P("名札を見つけたら、近くで写真を開いて「見た」にしてね。")
        : P("今の季節の生き物は、もう野帳にそろっているみたい。すごいね。");
    } else if (id === "news") {
      const since = prev?.day;
      const n = since ? api.newSince?.(since) || 0 : 0;
      body = !since ? P("次に来たとき、そのあいだに新しく届いた記録を教えるね。")
        : n ? P(`前に会った日（${esc(since)}）から、新しく ${n}件の記録が届いているよ。`)
        : P(`前に会った日（${esc(since)}）から、新しい記録はまだ届いていないみたい。`);
      body += P("学内の新しい記録は、掲示板で見られるよ。")
        + `<div class="sh-links"><button type="button" class="sh-open" data-book="new">${icon("clock")} 今週の記録を見る</button></div>`;
    } else if (id === "board") {
      paint(P("掲示板を見てくるね…"));
      wire(id);
      const request = version;
      const e = await api.boardLatest?.().catch(() => null);
      if (request !== version || el.hidden) return;
      body = e ? P(`酪農学園本館の白樺並木側の掲示板に、${esc(e.name)}さんの「${esc(e.title)}」が貼られているよ。`) + P("見に行って、気に入ったら反応を送ってみよう。")
        : P("掲示板のポスターを読みこめなかったよ。つながるときに、また聞いてね。");
      body += `<div class="sh-links"><button type="button" class="sh-board">${icon("photo")} 掲示板を開く</button></div>`;
    } else if (id === "next") {
      const a = api.nextStep();
      body = P(esc(a.text))+`<div class="sh-links">
        ${a.leaf?`<button type="button" data-first-leaf>${icon("book")} 一枚目を野帳で見る</button>`:""}
        ${a.resume?`<button type="button" data-continue-lesson>${icon("play")} 練習を再開する</button>`:""}
        ${a.notes?`<button type="button" data-notes>${icon("photo")} 写真を見せる</button>`:""}
        ${a.person?`<button type="button" data-lead="${esc(a.person.id)}">${icon("here")} ${esc(a.person.call)}への矢印を出す</button>`:""}
        ${a.journal?`<button type="button" data-jobs>${icon("quest")} クエストを見る</button>`:""}
        ${a.book?`<button type="button" class="sh-open" data-book="zukan">${icon("book")} 写真図鑑へ</button>`:""}</div>`;
    } else if (id === "recall") {
      body = recallHtml();
    } else if (id === "review") {
      const count = api.bookCount?.() || 0;
      const diff = prev ? count - (prev.count || 0) : 0;
      body = P(`野帳には今、${count}種類の生き物が書いてあるよ。`)
        + (prev && diff > 0 ? P(`前に会ったときから、${diff}種類ふえたね。`) : "")
        + (api.calendarHtml?.(calShift) || "");
    } else if (id === "help") {
      const T = api.touch;
      const guide = (art,title,hint) => `<details>
        <summary>${illustratedIcon(art)}<span>${title}</span></summary><p>${hint}</p>
      </details>`;
      body = notebookPath()+`<div class="sh-help">
        ${guide("quest","お願いを受ける",`頭に「！」が出ている人に話しかけてみて。頼まれた生き物を見つけたら、その人に報告しよう。${T ? "左上の「クエスト」" : "J キー"}で、引き受けたお願いを見返せるよ。`)}
        ${guide("book","野帳を開く",`報告した生き物が写真図鑑に残るよ。${T ? "右下の「野帳」" : "K キー"}で開けるよ。`)}
        ${guide("tour","遊覧飛行",`${T ? "右下の「道具」にある「遊覧飛行」" : "T キー"}で行き先を選ぶと、ワシに乗って空から見て回れるよ。`)}
        ${guide("tree","並木に戻る",`迷ったら、${T ? "右下の「道具」にある「並木に戻る」" : "L キー"}で、この白樺並木の前に戻れるよ。`)}
        ${guide("photo","掲示板を見る",`本館の白樺並木側にある掲示板では、みんなのポスターを見たり、自分のポスターを貼ったりできるよ。`)}
      </div><div class="sh-links"><button type="button" class="sh-tutorial">操作の練習をもう一度</button></div>`;
    } else if (id === "inat") {
      body = P("このゲームの生き物の記録は、iNaturalist（みんなで生き物の写真を記録して、名前を確かめあうサイト）から来ているよ。")
        + P("キャンパスで見つけた生き物を撮って iNaturalist に出すと、いつかこのキャンパスにも名札が立つかもしれないね。")
        + `<div class="sh-links"><button type="button" class="sh-open" data-book="join">${icon("leaf")} 記録のしかたを見る</button></div>`;
    } else if (id === "request") {
      return requests.page();
    } else if (id === "reward") {
      paint(catalog(api.honours(),api.clothingArt,basket,trail.gifts(),save.veteran)+back);
      wire(id);
      return;
    }
    const label = ROLES.find((r) => r[0] === id)?.[2] || "";
    paint(`<h3 class="sh-title">${roleName(id, label)}</h3>${body}${back}`);
    wire(id);
  }

  // ---- お願い ----
  const ready = () => api.local() && !walk.event && (walk.classMode || walk.reported || api.tutorialDone?.() !== false);
  const requests=requestPages({
    el,api,s:save,enabled:ready,save:persist,paint,wire,esc,follow,elsewhere,back,
    changed(reported){
      markAt=-1e9;
      if(reported)api.onReward?.();
      playShiori("reply");
    },
  });
  const {trail}=requests;
  const salute=celebrationPages({el,api,s:save,paint,wire,save:persist,enabled:ready,close,dismiss,elsewhere,follow,back});
  trail.restore();
  function reqMark() {
    if (walk.active && (walk.pending().length || (walk.seen && !walk.reported))) return "?";
    if (!walk.freeStart && !walk.reported) return "!";
    return trail.mark();
  }

  // 思い出す一問: 自分が見た生き物を1つ取り上げ、記録された場所を3つから選ぶ。1日1問
  let quiz = null;
  function recallHtml() {
    const today = dayKey();
    if (save.recallDay === today) return P(save.recallOk ? "今日の一問は、もう正解したね。また明日ね。" : "今日の一問はもう答えたね。また明日、別の生き物で聞くね。");
    quiz = api.recall?.(today);
    if (!quiz) return P("野帳に生き物が書きこまれたら、思い出す一問を出すね。まずは名札を探してみよう。");
    return P(`きみの野帳の<b>${esc(quiz.name)}</b>。この一枚は、どのあたりで記録されたかな？`)
      + `<figure class="sh-question">
          <img ${api.photoAttrs(esc(quiz.record.photo),"280px","medium")} alt="${esc(quiz.name)}">
          <div class="sh-loading" role="status">
            <span>写真を読み込み中</span>
            <button type="button" data-reload hidden>再読み込み</button>
            <button type="button" data-no-photo>名前で答える</button>
          </div>
          <figcaption>${clueSource(quiz.record)}</figcaption>
        </figure>
        <div class="sh-choices" hidden>${quiz.choices.map(c=>`<button type="button" data-ans="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  }
  function wireQuestion() {
    const frame = el.querySelector(".sh-question");
    if (!frame || !quiz) return;
    const img = frame.querySelector("img"), status = frame.querySelector(".sh-loading");
    const retry = frame.querySelector("[data-reload]"), skip = frame.querySelector("[data-no-photo]");
    const choices = el.querySelector(".sh-choices");
    const original = img.src;
    const small = quiz.record.photo;
    img.hidden = true;
    const show = () => {
      const move = status.contains(document.activeElement);
      status.hidden = true;
      choices.hidden = false;
      if (move) choices.querySelector("button").focus();
    };
    img.onload = () => { img.hidden = false; show(); };
    img.onerror = () => {
      if (img.getAttribute("src")!==small && img.currentSrc!==small) {
        img.removeAttribute("srcset");
        img.src = small;
        return;
      }
      status.querySelector("span").textContent = "写真を読み込めませんでした";
      retry.hidden = false;
    };
    retry.onclick = () => {
      retry.hidden = true;
      status.querySelector("span").textContent = "写真を読み込み中";
      img.removeAttribute("srcset");
      img.src = original;
    };
    // 写真を待たずに答えるときも、選択肢を押すまでは今日の一問を消費しない。
    skip.onclick = () => { img.onload = img.onerror = null; show(); };
    if (img.complete) img.naturalWidth ? img.onload() : img.onerror();
  }
  function answer(choice) {
    const ok = choice === quiz.answer;
    save.recallDay = dayKey(); save.recallOk = ok; persist();
    const label = ROLES.find((r) => r[0] === "recall")[2];
    paint(`<h3 class="sh-title">${label}</h3>
      ${P(ok ? "正解！よく覚えていたね。" : `おしい。${esc(quiz.name)}は「${esc(quiz.answer)}」で記録されているよ。`)}
      ${notes.card(quiz.record)}${P("次にそこを通ったら、また探してみてね。")}${back}`);
    quiz = null;
    wire("recall");
  }

  function wire(role, revisit) {
    redraw = revisit || (role ? () => renderRole(role) : null);
    const on = (sel, fn) => el.querySelectorAll(sel).forEach((b) => { b.onclick = (e) => { e.stopPropagation(); fn(b); }; });
    on(".sh-prev", dismiss);
    on(".sh-close", () => close()); on(".sh-bye, [data-leave]", () => close());
    on(".sh-chat", chat);
    if (role === "recall") wireQuestion();
    // 小さい画像だけが届かなければ同じ写真の別サイズを試す。
    for (const img of el.querySelectorAll(".sn-card img, .sh-pick img")) {
      img.onerror = () => {
        if (img.srcset && img.currentSrc !== img.src) {
          img.removeAttribute("srcset");
          return;
        }
        img.onerror = null;
        if (img.closest(".sh-pick")) return img.remove();
        const missing = document.createElement("small");
        missing.className = "sn-missing";
        missing.innerHTML = icon("leaf") + "<span>写真を読み込めませんでした</span>";
        img.replaceWith(missing);
      };
    }
    on("[data-more]", () => follow(more));
    on("[data-cheers]",()=>follow(salute.index));
    on("[data-cheer]",b=>follow(()=>salute.show(b.dataset.cheer)));
    on("[data-people]",()=>elsewhere(api.openPeople));
    if(role==="reward"){
      const shelf=el.querySelector(".sc-rack");
      const browse=key=>elsewhere(back=>api.tryLook(key,back));
      on("[data-goal-open]",b=>browse(b.dataset.goalOpen));
      on("[data-goal-clear]",()=>{
        if(api.local()&&api.honours().setGoal(""))renderRole("reward");
      });
      function change(next){
        Object.assign(basket,{index:0},next);
        shelf.innerHTML=displayRack(api.honours(),api.clothingArt,basket);
        wireShelf();
        const page=el.querySelector(".sh-body");
        if(shelf.getBoundingClientRect().top<page.getBoundingClientRect().top)
          page.scrollTop+=shelf.getBoundingClientRect().top-page.getBoundingClientRect().top;
      }
      function wireShelf(){
        on("[data-rack]",b=>change({section:b.dataset.rack,filter:"all"}));
        on("[data-stock-view]",b=>change({filter:b.dataset.stockView}));
        on("[data-design]",b=>browse(b.dataset.design));
        wirePager(shelf,index=>change({index}));
      }
      on("[data-binding]",()=>browse("paper"));
      on("[data-fitting]",()=>browse(""));
      wireShelf();
    }
    on("[data-diary]", () => elsewhere(back => api.openBook("diary",back)));
    on("[data-notes]", () => follow(() => notes.page(walk.reported ? "list" : "first")));
    on("[data-birch]", () => {
      const story = api.birchStory();
      if (story) follow(() => openBirchStory({ api, el, paint, esc, wire, dayKey, story, lookUp }));
    });
    on("[data-desks]", () => follow(() => notes.page("desks")));
    on("[data-replay]", () => { close(true); api.replay(); });
    on(".sh-back", () => { visits.length=0; calShift = 0; renderMenu(); });
    on("[data-role]", b => follow(() => renderRole(b.dataset.role)));
    on(".sh-tutorial, [data-practice]", () => elsewhere(api.startTutorial));
    on(".sh-open", b => elsewhere(back => api.openBook(b.dataset.book,back)));
    on(".sh-open-letter, [data-season]", () => elsewhere(api.openLetter));
    on("[data-study]", b => elsewhere(back => api.openStudy(b.dataset.study,back)));
    on(".sh-board", () => elsewhere(api.openBoard));
    on("[data-jobs]",()=>elsewhere(api.openJournal));
    on("[data-first-leaf]",()=>elsewhere(api.firstLeaf));
    on("[data-continue-lesson]",()=>{close();api.continueLesson();});
    on("[data-lead]",b=>{
      const target=api.nextStep(b.dataset.lead).person;
      if(target?.id!==b.dataset.lead)return renderRole("next");
      close();
      api.guide(target,null);
    });
    on("[data-ans]", (b) => answer(b.dataset.ans));
    if (role === "review") {
      on(".cal-prev", () => { calShift--; renderRole("review"); });
      on(".cal-next", () => { calShift = Math.min(0, calShift + 1); renderRole("review"); });
    }
  }

  function open(from = null,topic="") {
    entrance=typeof from === "function" ? from : null;
    visits.length=0;
    // 前に会ったときの様子を覚えておき、今日の様子で上書きする（同じ日に何度話しても、比べる相手は前の日）
    const today = dayKey();
    if (save.day !== today) { save.prev = save.day ? { day: save.day, count: save.count } : null; save.day = today; }
    save.count = api.bookCount?.() || 0;
    prev = save.prev || null;
    first = !save.talks;
    if (first) prev = null;
    save.talks = (save.talks || 0) + 1;
    persist();
    calShift = 0; reply = 0;
    if (walk.event || (!walk.freeStart && !walk.reported && !api.birchStory())) notes.page("first");
    else if(topic==="request"&&ready())requests.page();
    else if(topic==="reward"&&ready())renderRole("reward");
    else if(topic?.thanks&&ready()&&trail.done(topic.thanks))requests.page(0,topic.thanks);
    else renderMenu();
    resetSheet(el);
    el.hidden = false; // 出る動きは CSS の @starting-style
    api.panelOpened?.();
  }
  function dismiss() {
    if (el.classList.contains("closing")) return;
    const prior=visits.pop();
    if (prior) return prior();
    const from=entrance;
    close(!!from);
    from?.();
  }
  function close(keepFree = false) {
    visits.length=0;
    entrance=redraw=null;
    version++;
    leaveHome();
    leaveSky();
    if (closeSheet(el) && keepFree !== true) api.panelClosed?.();
  }
  swipeToClose(el, ".sh-head", close);

  return {
    open, close,
    noteSeen(entry) { trail.noteSeen(entry); },
    // 3D の頭の上の印（毎フレーム呼ばれるので、判定は1秒に1回）
    guideMark() {
      const now = performance.now();
      if (now - markAt > 1000) { markAt = now; markVal = reqMark() || (salute.fresh()?"!":null); }
      return markVal;
    },
    rewards:trail.rewards,
    received:trail.received,
    get reqN() { return trail.total(); },
    get ending() { return this.isOpen && !!el.querySelector(".scn-finale"); },
    get isOpen() { return !el.hidden && !el.classList.contains("closing"); },
    get talks() { return save.talks || 0; },
    key(e) {
      if (el.hidden || el.classList.contains("closing")) return false;
      if (e.code === "Escape") { if (!e.repeat) dismiss(); e.preventDefault(); }
      return true;
    },
  };
}

import {readProgress,writeProgress} from "../progress/write.js";
// はじめて遊ぶ人向けの操作の練習（チュートリアル）。
// 最初の一枚を報告したら walk-guide に引き継ぐ。中断した手順は目次に残す。
import { playShiori } from "../audio/sounds.js";
import { guideConfirm } from "./guide-confirm.js";
import { practiceClock } from "./practice-rhythm.js";
import { lessonPicture } from "../ui/trail-guide.js";
import { t } from "../locale/i18n.js";
const DONE_KEY = "tutorialDone";

// api: { touch, pos() → [x, z], yaw(), sneaking(), detailOpen(), ctrlPicks()（Ctrl+クリックで詳細を開いた回数）, running(),
//        calls()（相棒を呼んだ回数）, riding(), autoMove(), shioriTalks()（シオリさんに話しかけた回数）, nearest() }
export function createTutorial(api) {
  const T = api.touch;
  const dragLook = () => document.documentElement.dataset.cameraInput === "drag";
  const clock = practiceClock();
  const steps = [
    {
      core: true,
      title: "シオリさんより",
      text: "ようこそ。案内役のシオリです。まずは歩き方と見回し方を練習しよう。最後に、白樺並木の前にいるわたしに話しかけてね。",
      intro: true,
    },
    {
      core: true,
      title: "歩いてみよう",
      text: T ? "左下のスティックを倒すと歩きます。いちばん端まで倒すと走ります。" : "W A S D（または矢印キー）で歩きます。",
      target: "#stick",
      start: () => { const [x, z] = api.pos(); return { x, z }; },
      done: (s) => { const [x, z] = api.pos(); return Math.hypot(x - s.x, z - s.z) > 5; },
    },
    {
      core: true,
      title: "見回してみよう",
      get text() { return T ? "画面を指でなぞると、まわりを見回せます。" :
        dragLook() ? "右ボタンを押したままマウスを動かすと、まわりを見回せます。" : "マウスを動かすと、まわりを見回せます。"; },
      start: () => ({ y: api.yaw(), turned: 0, last: api.yaw() }),
      done: (s) => {
        const y = api.yaw();
        let d = y - s.last; d = Math.atan2(Math.sin(d), Math.cos(d));
        s.turned += Math.abs(d); s.last = y;
        return s.turned > 1.2;
      },
    },
    {
      buddy: true, title: "相棒を呼ぼう",
      text: T ? "左下の相棒のボタンを、すばやく2回押す（ダブルタップ）と、相棒の動物が走ってきます。一覧を開いて、ほかの動物を押すと、その動物を相棒にして呼べます。"
        : "Q キーで、相棒の動物を呼べます。画面下の動物の一覧をクリックすると、その動物を相棒にして呼べます（1〜6 キーで選ぶこともできます）。",
      target: "#pick-toggle",
      start: () => ({ n: api.calls() }),
      done: (s) => api.calls() > s.n,
    },
    {
      buddy: true, title: "相棒に乗ろう",
      text: T ? "相棒が来たら、動物をタップするか、右の「乗る」をタップすると乗れます。" : "相棒のそばで E キーを押すか、Ctrl を押しながら動物をクリックすると乗れます。",
      target: "#hint, #t-ride",
      done: () => api.riding(),
    },
    {
      buddy: true, title: "降りよう",
      text: T ? "乗っている間は、右下のボタンで降ります。ワシに乗ると空を飛べます。" : "もう一度 E キーを押すと降ります。ワシに乗ると空を飛べます（Space で上昇、C で下降）。",
      target: T ? "#t-ride" : "#hint, #t-ride",
      done: () => !api.riding(),
    },
    {
      title: "忍び足",
      text: T ? "画面を長押ししている間、忍び足でゆっくり進みます。生き物に近づくときに。" : "マウスを動かさずに右ボタンを長押しすると、忍び足で進みます。生き物にそっと近づいてみよう。",
      done: () => api.sneaking(),
    },
    {
      core: true,
      photo: true, title: "生き物を見てみよう",
      // 166: いちばん近い生き物の名前と距離を出して、最初の1種へ迷わず行けるようにする
      text: T ? "生き物の写真や色の付いた目印をタップしてみよう。写真と名前が出たら「見た」になります。"
        : "生き物の印から8m以内でクリックしてみよう。写真を閉じるときは、もう一度クリックしてね。",
      textMore: () => { const n = api.nearest?.(); return n ? `いちばん近いのは「${n.name}」（約${n.d} m）です。` : "近くに名札がなければ、少し歩いてみましょう。"; },
      done: () => api.detailOpen(),
    },
    // PC だけ: Ctrl でマウスのカーソルを出し、目印をクリックして選ぶ
    {
      pcOnly: true,
      title: "マウスで目印を選ぶ",
      text: "Ctrl を押したまま、気になる印をクリックしてみよう。マウスを固定しているときは白い輪を動かして選んでね。",
      start: () => ({ n: api.ctrlPicks() }),
      done: (s) => api.ctrlPicks() > s.n,
    },
    ...(T ? [
      {
        title: "自動で歩く",
        text: "右下の「道具」で「自動歩行」を押すと、向いている方へ歩き続けます。画面をなぞると曲がれます。",
        target: "#t-more,#tool-auto",
        done: () => api.autoMove() === 1,
      },
      {
        title: "自動で走る",
        text: "歩いている間に、左の「走る」を押すと、走り続けます。",
        target: "#t-pace",
        done: () => api.autoMove() === 2,
      },
      {
        title: "止まる",
        text: "止まるときは、光っているボタン（四角）を押します。スティックを動かしても止まります。",
        target: "#t-stop:not([hidden])",
        done: () => api.autoMove() === 0,
      },
    ] : [{
      title: "走る",
      text: "Shift を押している間は走ります。2回すばやく押すと、走りっぱなしになります。",
      done: () => api.running(),
    }]),
    {
      core: true,
      id: "shiori",
      title: "シオリさんに話しかけよう",
      text: T ? "白樺並木の前（はじめの場所）に、緑のケープのシオリさんが立っています。足もとの矢印の方へ歩き、シオリさんをタップするか、右の「話す」をタップして話しかけましょう。"
        : "白樺並木の前（はじめの場所）に、緑のケープのシオリさんが立っています。足もとの矢印の方へ歩き、そばで E キーを押して話しかけましょう。",
      target: T ? "#t-ride" : "#hint",
      start: () => ({ n: api.shioriTalks() }),
      done: (s) => api.shioriTalks() > s.n,
      last: true,
    },
  ].filter((s) => !(T && s.pcOnly));
  // 179: はじめての人には、生き物を見るまでの短い練習だけを出す。全部はスタート画面から
  let list = steps;

  const el = document.createElement("div");
  el.id = "tutorial";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "操作の練習");
  el.innerHTML = `<div class="tu-head"><span class="sg-portrait" aria-label="シオリ" role="img" hidden></span><span class="tu-count"></span><b class="tu-title"></b><button type="button" class="tu-fold" aria-label="たたむ・ひらく"></button></div>
    <p class="tu-text" aria-live="polite"></p>
    <p class="tu-tip" id="tu-extra" hidden></p>
    <div class="tu-buttons"><button type="button" class="tu-help" aria-controls="tu-extra" hidden>もう少し教えて</button><button type="button" class="tu-skip">とばす</button><button type="button" class="tu-next">次へ</button></div>
    <p class="tu-keys">${T ? "" : "<kbd>X</kbd> とばす　<kbd>Z</kbd> 次へ"}</p>`;
  document.body.append(el);
  const $ = (c) => el.querySelector(c);
  const confirm = guideConfirm(el,T);
  const options = document.createElement("button");
  options.type = "button";
  options.className = "tu-options";
  options.setAttribute("aria-controls","tu-extra");
  if (T) $(".tu-head").append(options);
  function showOptions(open) {
    el.classList.toggle("tu-more",open);
    options.textContent = open ? "戻る" : cleared ? "ほか" : "ヒント";
    options.setAttribute("aria-expanded",String(open));
    if (T && paired) hint(open && !!list[i].help && !cleared && !list[i].photo);
  }
  options.onclick = e => { e.stopPropagation(); showOptions(!el.classList.contains("tu-more")); };

  let i = -1, state = null, timer = 0, cleared = false, paired = false;
  const regularKeys = $(".tu-keys").innerHTML;
  function updateKeys() {
    if (!paired || T) { $(".tu-keys").innerHTML = regularKeys; return; }
    $(".tu-keys").innerHTML = ($(".tu-help").hidden ? "" : "<kbd>/</kbd> 説明　") +
      ($(".tu-skip").hidden ? "" : "<kbd>X</kbd> あとで　") +
      "<kbd>Z</kbd> " + $(".tu-next").textContent;
  }
  function hint(open) {
    $(".tu-tip").hidden = !open;
    $(".tu-help").textContent = open ? "説明を閉じる" : "もう少し教えて";
    $(".tu-help").setAttribute("aria-expanded", String(open));
  }
  $(".tu-help").onclick = () => hint($(".tu-tip").hidden);

  function instruction(s) {
    if (paired && s.id === "look" && api.sawPhoto()) {
      return T ? "写真を見つけたね。景色を指でなぞって、まわりも見てみよう。" :
        dragLook() ? "写真を見つけたね。右ドラッグで、まわりも見てみよう。" :
        "写真を見つけたね。マウスを動かして、まわりも見てみよう。";
    }
    if (paired && (s.photo || s.id === "seek")) {
      if (s.photo && $(".tu-tip").hidden) {
        const label = t(api.hasGuide() ? "開き方を聞く" : "先輩のところへ");
        if ($(".tu-next").textContent !== label) $(".tu-next").textContent = label;
      }
      return api.photoHint(s.id === "seek");
    }
    if (paired && s.last) return api.returnHint();
    return [s.text && t(s.text), s.textMore?.()].filter(Boolean).join(" ");
  }

  function show(n) {
    clock.reset();
    i = n; cleared = false;
    if (paired) api.firstStep?.(n);
    const s = list[i];
    hint(false);
    showOptions(false);
    el.classList.toggle("tu-read",paired && !s.done);
    const tip = $(".tu-tip");
    tip.textContent = s.help || "";
    if (paired && s.help) tip.insertAdjacentHTML("afterbegin", lessonPicture(s.id, T));
    $(".tu-help").hidden = !s.help || (paired && s.photo);
    state = s.start ? s.start() : {};
    $(".tu-count").textContent = `${i + 1} / ${list.length}`;
    $(".tu-title").textContent = s.title;
    $(".tu-next").textContent = s.intro ? "はじめる" : s.last ? "あとで話す" : "とばして次へ";
    $(".tu-skip").textContent = paired ? "あとで" : "とばす";
    $(".tu-skip").hidden = !!s.last;
    if (paired) $(".tu-next").textContent = s.last ? "あとで話す" : "とばす";
    $(".tu-text").textContent = instruction(s);
    if (s.last && !paired && api.canRide?.() !== false) $(".tu-text").textContent += " 乗る・飛ぶなどの操作は、設定の「シオリさんと練習」で練習できます。";
    updateKeys();
    el.classList.remove("cleared");
    glow();
  }
  // 押すボタンを光らせる（できたら消す）。ボタンは作り直されることがあるので、毎回付け直す
  function glow() {
    for (const b of document.querySelectorAll(".tu-glow")) b.classList.remove("tu-glow");
    const s = list[i];
    if (i < 0 || !T) return;
    if (cleared) return;
    if (!s?.target) return;
    for (const sel of s.target.split(",")) {
      const b = document.querySelector(sel.trim());
      if (b && b.getClientRects().length > 0 && !b.closest("[hidden]")) { b.classList.add("tu-glow"); if (s.target.includes("#t-more") && sel.includes("#t-more")) continue; break; }
    }
    // 「道具」が開いていれば中のボタン、閉じていれば「道具」を光らせる
    if (s.target.includes("#t-more")) {
      const menuOpen = !document.getElementById("t-more-menu")?.hidden;
      document.getElementById("t-more")?.classList.toggle("tu-glow", !menuOpen);
      const inner = document.querySelector(s.target.split(",")[1].trim());
      inner?.classList.toggle("tu-glow", menuOpen);
    }
  }
  function finish() {
    confirm.reset();
    clearInterval(timer); timer = 0;
    for (const b of document.querySelectorAll(".tu-glow")) b.classList.remove("tu-glow");
    el.hidden = true; i = -1;
    api.endPractice?.();
    if (api.savePractice?.() !== false && !api.progressPreview?.()) writeProgress({[DONE_KEY]:"1"});
  }
  function next() {
    if (i < 0) return;
    if (paired && list[i].photo) {
      if (!api.sawPhoto()) {
        if (!api.hasGuide()) return show(list.findIndex(step => step.id === "return"));
        const open = $(".tu-tip").hidden;
        hint(open);
        $(".tu-next").textContent = open ? "説明を閉じる" : "開き方を聞く";
        updateKeys();
        return;
      }
    }
    if (paired && list[i+1]?.id==="seek" && api.sawPhoto()) {
      return show(list.findIndex(step=>step.id==="notice"));
    }
    if (i + 1 >= list.length) finish(); else show(i + 1);
  }
  // やってみたらチェックの印を付けて、少し置いてから次へ
  function check() {
    const s = list[i];
    if (!s) return;
    if (confirm.open || api.paused?.() || document.hidden || (!s.photo && api.detailOpen()) ||
        (s.id==="notice" && !$(".tu-tip").hidden)) {
      clock.tick(true);
      return;
    }
    const elapsed=clock.tick();
    if (cleared) {
      if (s.photo ? !api.detailOpen() : elapsed>=1250) next();
      return;
    }
    // 先に写真を見ても歩行と見回しの課題は残す。印を探し直す必要はない。
    if (paired && s.id==="seek" && api.sawPhoto()) return show(list.findIndex(step=>step.id==="notice"));
    if (paired && s.id==="notice" && elapsed>=4200) return next();
    glow();
    placeFold();
    if (s.textMore || (paired && (s.photo || s.id === "seek" || s.id === "look"))) {
      const tx = instruction(s);
      if ($(".tu-text").textContent !== tx) { $(".tu-text").textContent = tx; updateKeys(); }
    }
    if (!s.done || !s.done(state)) return;
    if (s.last) { finish(); return; } // シオリさんの窓が開いているので、練習の窓はすぐ閉じる
    if (s.autoNext || s.photo && !api.detailOpen()) { next(); return; }
    cleared = true;
    clock.reset();
    showOptions(false);
    el.classList.add("cleared");
    hint(false);
    $(".tu-help").hidden = true;
    $(".tu-title").textContent = "シオリさん";
    $(".tu-text").textContent = s.answer?.() || (s.photo ? "ゆっくり見て、読み終えたら写真を閉じてね。" : "うん、できたね！");
    playShiori(s.photo ? "found" : "step");
    setFold(false); // たたんでいても、できたことが見えるように開く
    glow();
  }

  // 窓をたたむ（タイトルだけの細い帯にする）。たたんでいても、やってみれば次へ進む
  function placeFold() {
    if (!el.classList.contains("folded")) { el.style.top = el.style.right = el.style.left = ""; return; }
    const anchor = [document.getElementById("t-pause"), document.getElementById("minimap")].find((a) => a && a.getClientRects().length > 0);
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    el.style.top = `calc(${r.bottom + 8}px / var(--ui-zoom,1))`;
    el.style.right = `calc(${innerWidth - r.right}px / var(--ui-zoom,1))`;
    el.style.left = "auto";
  }
  const setFold = (on) => {
    el.classList.toggle("folded", on);
    $(".tu-fold").textContent = on ? "ひらく" : "たたむ";
    $(".tu-fold").setAttribute("aria-expanded",String(!on));
    placeFold();
  };
  setFold(false);
  $(".tu-head").onclick = (e) => { e.stopPropagation(); setFold(!el.classList.contains("folded")); };
  $(".tu-next").onclick = () => {
    if (cleared || i<0) return;
    const step=list[i];
    if (step?.last) confirm.ask(finish);
    else if (step?.id==="notice" || step?.done && !(paired && step.photo)) confirm.ask(next,"skip");
    else next();
  };
  $(".tu-skip").onclick = () => confirm.ask(finish);
  // PC: マウスが固定されているとボタンを押せないので、キーでも進められるようにする
  addEventListener("keydown", (e) => {
    if (i < 0 || cleared || e.repeat || e.target.closest?.("input, textarea, select, dialog") || api.paused?.()) return;
    if (e.code === "KeyX") $(".tu-skip").click();
    else if (e.code === "KeyZ") $(".tu-next").click();
    else if (e.code === "Slash" && !$(".tu-help").hidden) $(".tu-help").click();
  });

  function firstLesson() {
    const [move, look, , back] = steps.filter(s => s.core && !s.intro);
    return [
      { ...move, id: "walk", title: "白い木まで歩こう", help: move.text + (T ? " 指を離すと止まるよ。" : " キーを離すと止まるよ。"),
        text: T ? "左下の丸を上にすべらせてね。" : "W か上矢印を押して、白い木のほうに少し歩いてみてね。",
        answer: () => "うん、いい調子！　そのまま一度立ち止まってみよう。" },
      { ...look, id: "look", title: "枝を見上げてみよう",
        get text() { return T ? "景色を指でなぞって、幹から枝をたどってみて。" :
          dragLook() ? "右ボタンを押したままマウスを動かしてみて。白い幹から枝をたどれるかな？" : "マウスを動かしてみて。白い幹から枝をたどれるかな？"; },
        get help() { return T ? "左下の丸から指を離して、景色の上で指を左右や上下に滑らせてね。" :
          dragLook() ? "歩くキーから手を離して、マウスの右ボタンを押しながら上下に動かしてね。" : "歩くキーから手を離して、マウスを左右や上下に動かしてね。"; },
        start: () => ({ yaw: api.yaw(), pitch: api.pitch() }),
        done: s => Math.abs(api.pitch() - s.pitch) > .23 || 1 - Math.cos(api.yaw() - s.yaw) > .065,
        answer: () => api.sawPhoto() ? "見回せたね。さっきの一枚、覚えてる？" : "見回せたね。今度は、気になる写真を一枚見てみよう。" },
      { id: "seek", title: "印を探そう", done: () => api.nearPhoto(),
        help: "矢印の横の数字は写真までの距離だよ。数字が小さくなっていれば、そのままで大丈夫。ほかの写真に寄り道してもいいよ。",
        answer: () => "いったん止まろう。印には、ここで見つかった生き物の写真がついているよ。" },
      { id: "photo", photo: true, title: "写真を開こう", done: () => api.sawPhoto(),
        help: T ? "8m以内なら景色をタップしても開けるよ。写真をもう一度タップすると大きくなるよ。" :
          "8m以内なら景色をクリックしても開けるよ。ほかの印は Ctrl を押しながら選んでね。",
        answer: () => t(T ? "「{name}」だね！　写真をタップして、模様や周りの景色も見てみて。" :
          "「{name}」だね！　Ctrl を押しながら写真をクリックすると、大きく見られるよ。", {name:api.photoName()}) },
      { id:"notice", title:"写真の手がかり", textMore:api.photoStory,
        help:"同じ場所に行っても、また会えるとは限らないの。もしあの枝に鳥がいたら、少し離れて見てね。餌はあげずに、鳥が自分で何を探すか見てみよう。" },
      { id:"return", title:"並木の入口へ", text: T ? "わたしのところまで戻ってみよう。「道具」から「並木に戻る」を選ぶと近道だよ。" :
          "わたしのところまで戻ってみよう。L キーを押すと並木の入口までひとっ飛びだよ。",
        target:"#t-more,#tool-home", textMore:api.distanceHome, done:api.atHome, autoNext:true,
        help:"歩いて戻るなら、黄色い矢印をたどってね。白樺並木の入口にいる、緑のケープがわたしだよ。" },
      { ...back, title: "一緒に振り返ろう",
        help: T ? "緑のケープが目印だよ。近くまで来たら、話しかけるボタンからでも大丈夫。" : "緑のケープが目印だよ。迷ったら L キーで入口に戻れるよ。" },
    ];
  }

  return {
    get seen() { return !!api.progressPreview?.() || readProgress(DONE_KEY) === "1"; },
    get running() { return i >= 0; },
    stop() { if (i >= 0) finish(); },
    get step() { return i >= 0 ? list[i]?.id || "" : ""; },
    start(full = false, afterIntro = false, resume = 0) {
      paired = afterIntro;
      el.classList.toggle("tu-paired", paired);
      $(".sg-portrait").hidden = !paired;
      list = paired ? firstLesson() : steps.filter(s => (full || s.core) && (!s.buddy || api.canRide?.() !== false));
      // 先輩に見せる写真をまだ持っていない場合は、印を探す所からやり直せる。
      const start = !afterIntro ? 0 : api.sawPhoto() ? (resume<2 ? resume : list.length-1) : Math.min(resume,list.findIndex(s=>s.id==="seek"));
      el.hidden = false;
      setFold(false);
      show(start);
      clearInterval(timer);
      timer = setInterval(check, 200);
    },
  };
}

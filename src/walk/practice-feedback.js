import { motionPreference } from "../ui/motion.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { playShiori } from "../audio/sounds.js";
import { practiceClock } from "./practice-rhythm.js";
import { rewardPage } from "./walk-rewards.js";
import { boostText } from "../observations/growth.js";
import { monthName, t } from "../locale/i18n.js";

// 個々の操作への返事。章の追加時にも、専用の言葉がなくても同じ演出を使える。
const replies = {
  book: ["開けたね。","ここが散歩日記だよ。","この一枚、覚えてる？","日記に戻れたね。","名前から探せるね。","季節ごとに顔ぶれが違うね。","次の散歩が楽しみだね。","ここで成長がわかるよ。"],
  pace: ["いい走りだね！","走る速さに固定できたね。","走り続けられるね。","止まれたね。","足音が小さくなったね。"],
  quest: ["引き受けてくれたね。","この写真が手がかりだよ。","さあ、探しに行こう。","見つけたね！"],
  buddy: ["こっちに来たね！","乗れたね！","地面に降りられたね。"],
  flight: ["空の相棒だね。","飛べたね！","並木が小さく見えるね。","上手に曲がれたね。","風を感じるね。","地面が近づいたね。","おかえり！"],
  tour: ["好きな行き先を選んでね。","遊覧に出発！","自分で飛べるね。","おかえり！"],
  places: ["みんなの発見が集まる場所だよ。","次に歩くのが楽しみだね。"],
  map: ["目線が変わったね。","構内って広いよね。","ここにいるよ。","場所の違いが見えるね。","一年分に戻ったね。","散歩に戻れたね。"],
  observe: ["見つけたね！","細かいところまで見えるね。","ほかの写真にも聞きに来てね。"],
  field: ["野帳を開けたね。","ここに気になる子を残せるよ。","外でも野帳の出番だね。"],
  portrait: ["どんなポーズにする？","今度は写真に残そう。","景色も一緒に写してね。"],
  keys: ["跳べたね！","これが操作の輪だよ。","離すと閉じるよ。","キーを忘れたらここだね。"],
  web: ["糸が掛かったね！"]
};
export function stepReply(id, index, touch) {
  if (id==="pace" && index===3 && !touch) return "歩く速さに戻ったね。";
  if (id==="pace" && index===1 && touch) return "手を離しても歩けるね。";
  return replies[id]?.[index] || "うん、できたね！";
}

const endings = {
  collect:"テーマを決めると、次に探す一枚が見えてくるね。",
  remember:"次は通学路で同じ姿を探してみよう。",
  points:"報告のあとに、たまった点を見てみようね。",
  research:"同じ仲間の写真でも、比べると違いが見えてくるね。",
  together:"友達と一緒のときは、どちらの係をやってみたい？",
  basics:"一枚見つけて、戻ってこられたね。",
  book:"写真で見た生き物、今度は本物も探してみようね。", pace:"忍び足も上手だったよ。", quest:"写真を届けられたね！",
  buddy:"新しい相棒が決まったね。", flight:"空からも並木を見つけられたね。", tour:"空の散歩、おかえり！",
  places:"三つの案内を見つけたね。", map:"印の探し方、もうばっちりだね。", observe:"写真の細かいところも見えたね。",
  field:"次は本物に会えるといいね。", wildlife:"そっと見送れたね。", portrait:"今度はどこで撮ろうか？",
  keys:"困ったら、いつでも見返せるね。", jump:"空中でもう一度跳べたね！", web:"糸を使いこなせたね！",
  tag:"初めての札、何の写真だった？", hunt:"気になった一枚はあったかな？"
};
const invitations = {
  book:"一緒に野帳を開こう。", pace:"次は並木を走ってみない？", quest:"「！」の人からクエストを受けて、野帳を増やそう。",
  buddy:"相棒を呼んでみようか。", flight:"今度は空から見てみよう。", places:"並木の掲示板に寄ってみよう。",
  map:"地図で今の場所を探そう。", observe:"写真を大きくしてみよう。", field:"現地に行く支度をしよう。"
};

export function createPracticeMoment(api) {
  const clock = practiceClock();
  const stage = document.createElement("aside");
  stage.id = "practice-moment";
  stage.hidden = true;
  stage.setAttribute("role","dialog");
  stage.setAttribute("aria-modal","true");
  stage.setAttribute("aria-label","シオリさんと練習");
  stage.innerHTML = `<div class="pm-speech"><b>シオリさん</b><span></span><strong></strong></div>
    <div class="pm-award"><div class="pm-pair"><div class="pm-print"><img alt=""><b></b></div>
      <div class="pm-blank" hidden>${icon("leaf")}<b></b><small>次の一枚</small></div></div>
    <div class="pm-stamp">${icon("leaf")}<div><span></span><small translate="no" class="pm-author"></small></div></div></div>
    <section class="pm-road" hidden><h2>${illustration("medal")}野帳のごほうび</h2>
      <div class="pm-scroll" tabindex="0" aria-label="野帳のごほうび一覧"></div></section>
    <div class="pm-foot"><small>あとで「散歩日記」から見返せるよ。</small>
      <button type="button" class="pm-ok">${api.touch ? "" : "<kbd>Enter</kbd> "}OK</button></div>`;
  document.body.append(stage);
  // 写真を見せたときの長押しや、直前の「OK」の連打を持ち越さない。
  const duringCloseup = e => {
    if (stage.hidden) return;
    if (e.type === "keydown") {
      if (e.metaKey || e.altKey || e.ctrlKey) return;
      const summary = scroll.querySelector("summary");
      if (e.code === "Tab") {
        e.preventDefault();
        const targets = road.hidden ? [ok] : [scroll,summary,ok].filter(Boolean);
        const at = targets.indexOf(document.activeElement);
        targets[(at + targets.length + (e.shiftKey?-1:1)) % targets.length].focus();
      } else if (["Enter","NumpadEnter","Space"].includes(e.code) && e.target !== summary) {
        e.preventDefault();
        if (!e.repeat) confirm();
      } else if (e.code === "Escape" && summary?.parentElement.open) {
        e.preventDefault();
        summary.parentElement.open = false;
        summary.focus();
      }
    } else if (stage.contains(e.target) && !leaving) {
      if (e.type === "click" && ok.contains(e.target)) confirm();
      // タッチで紙面をスクロールできるよう、既定の動作は取り消さない。
    } else if (e.type === "mousedown" && e.button === 0 && document.pointerLockElement && !leaving) {
      api.clickMoment?.();
    }
    e.stopImmediatePropagation();
  };
  const inputs = ["keydown","pointerdown","mousedown","click","touchstart"];
  const get = sel => stage.querySelector(sel);
  const print = get(".pm-print"), img = get("img");
  const reduced = motionPreference;
  const ok = get(".pm-ok"), road = get(".pm-road"), scroll = get(".pm-scroll");
  let active = false, first, flight, leaving, pending;
  function showRoad() {
    pending.readingRewards = true;
    scroll.innerHTML = rewardPage(api.available(),true);
    road.append(get(".pm-foot"));
    const intro = scroll.querySelector(".wr-intro");
    const { name, gain, space } = pending.report;
    if (space) {
      const tip=document.createElement("p");
      tip.className="pm-another";
      tip.textContent=t("次は{month}の姿を探そう。同じ生き物の別の名札で写真を開くと、その一枚も野帳に残るよ。", {month:monthName(space.missing)});
      intro.after(tip);
    }
    if (!img.hidden) {
      const copy = img.cloneNode();
      copy.alt = name;
      copy.onerror = () => { copy.hidden = true; };
      intro.prepend(copy);
      if (pending.report.source) intro.querySelector("div").append(get(".pm-author").cloneNode(true));
    }
    if (gain?.trait) {
      const earned = document.createElement("small");
      earned.textContent = t("{name}を登録　{trait} 計{value}", {name, trait:t(gain.trait.label), value:boostText(gain.trait.id,gain.value)});
      intro.querySelector("div").append(earned);
    }
    road.hidden = false;
    scroll.scrollTop = 0;
    stage.classList.add("pm-reading");
    const next = api.guidance()==="auto" ? "野帳で見る" : "野帳の練習へ";
    ok.lastChild.textContent=next;
    ok.setAttribute("aria-label",next);
    api.aimMoment?.();
    scroll.focus({preventScroll:true});
    clock.reset();
  }
  function confirm() {
    if (leaving || document.hidden || clock.tick() < 380) return;
    if (first && road.hidden && !pending.report.diaryOnly) return showRoad();
    leaving = true;
    if (road.contains(ok)) stage.append(get(".pm-foot"));
    road.hidden = true;
    stage.classList.remove("pm-reading");
    clock.reset();
  }
  function start(data) {
    pending = data;
    const {chapter, next, report} = data;
    leaving = false;
    first = !!report;
    get(".pm-speech span").textContent = report?.reply || endings[chapter.id] || "できたね！";
    const space=report?.space;
    get(".pm-speech strong").textContent = space ? t("{month}のシラカンバはどんな姿かな？", {month:monthName(space.missing)})
      : report?.diaryOnly ? "名前は分かるところまでで大丈夫。散歩日記で見返そう。"
      : first ? "野帳を埋めるほど、遊び方も増えるよ。"
      : invitations[next] || (next ? "次の練習に進もう。" : "また一緒に歩こうね。");
    get(".pm-stamp span").textContent = report?.stamp || chapter.title + "　達成";
    get(".pm-author").textContent = report?.source || "";
    print.hidden = !first;
    get(".pm-pair").hidden = !first;
    get(".pm-blank").hidden = !space;
    if (first) {
      get(".pm-print b").textContent = space?`${report.name}・${monthName(space.month)}`:report.name;
      if (space) get(".pm-blank b").textContent=monthName(space.missing);
      img.alt=report.name;
      img.hidden = !report.src;
      img.onerror = () => { img.hidden = true; };
      if (report.src) img.src = report.src;
    }
    stage.hidden = false;
    for (const type of inputs) window.addEventListener(type,duringCloseup,true);
    document.body.classList.add("practice-closeup");
    api.show();
    ok.removeAttribute("aria-label");
    ok.lastChild.textContent=report?.diaryOnly?(api.guidance()==="auto"?"散歩日記で見る":"野帳の練習へ"):first?"ごほうびを見る":"OK";
    ok.focus({preventScroll:true});
    if (pending.readingRewards) showRoad();
    playShiori(first ? "gift" : "found");
    clock.reset();
    active = true;
  }
  function end() {
    if (!active) return;
    stage.hidden = true;
    if (!stage.classList.contains("pm-leaving")) api.end();
    active = false;
    for (const type of inputs) window.removeEventListener(type,duringCloseup,true);
    document.body.classList.remove("practice-closeup");
    flight?.cancel();
    flight = null;
    pending = null;
    if (road.contains(ok)) stage.append(get(".pm-foot"));
    road.hidden = true;
    scroll.replaceChildren();
    stage.classList.remove("pm-leaving","pm-reading");
    img.removeAttribute("src");
  }
  function draw() {
    if (!active) return false;
    const ms = clock.tick(document.hidden);
    if (!leaving) {
      api.draw();
      return true;
    }
    if (ms >= (first ? 520 : 250)) { end(); return false; }
    if (!stage.classList.contains("pm-leaving")) {
      stage.classList.add("pm-leaving");
      document.body.classList.remove("practice-closeup");
      api.end();
      if (first && !reduced.matches) {
        const button = document.querySelector(api.touch ? "#t-book" : "#pc-book");
        const dest = button?.getBoundingClientRect(), src = print.getBoundingClientRect();
        if (dest?.width && dest.height) {
          const x = dest.left + (dest.width-src.width)/2 - src.left;
          const y = dest.top + (dest.height-src.height)/2 - src.top;
          flight = print.animate([
            {transform:"rotate(-3deg)",opacity:1}, {transform:"translateY(-14px) scale(1.04)",opacity:1,offset:.18},
            {transform:`translate(${x}px,${y}px) scale(.22) rotate(5deg)`,opacity:0}
          ],{duration:490,easing:"cubic-bezier(.5,0,.25,1)",fill:"forwards"});
        }
      }
    }
    return false;
  }
  return { start, end, draw, get active(){ return active; }, get confirmed(){ return leaving; } };
}

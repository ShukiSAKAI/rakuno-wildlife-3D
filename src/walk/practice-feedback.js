import { icon } from "../ui/icons.js";
import { playShiori } from "../audio/sounds.js";
import { practiceClock } from "./practice-rhythm.js";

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
  field: ["野帳を開けたね。","現地でも役に立つよ。"],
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
  basics:"一枚見つけて、戻ってこられたね。",
  book:"野帳をめくれたね。", pace:"忍び足も上手だったよ。", quest:"写真を届けられたね！",
  buddy:"新しい相棒が決まったね。", flight:"空からも並木を見つけられたね。", tour:"空の散歩、おかえり！",
  places:"三つの案内を見つけたね。", map:"印の探し方、もうばっちりだね。", observe:"写真の細かいところも見えたね。",
  field:"次は本物に会えるといいね。", wildlife:"そっと見送れたね。", portrait:"今度はどこで撮ろうか？",
  keys:"困ったら、いつでも見返せるね。", jump:"空中でもう一度跳べたね！", web:"糸を使いこなせたね！",
  tag:"初めての札、何の写真だった？", hunt:"気になった一枚はあったかな？"
};
const invitations = {
  book:"一緒に野帳を開こう。", pace:"次は並木を走ってみない？", quest:"誰かの頼みを聞いてみよう。",
  buddy:"相棒を呼んでみようか。", flight:"今度は空から見てみよう。", places:"並木の掲示板に寄ってみよう。",
  map:"地図で今の場所を探そう。", observe:"写真を大きくしてみよう。", field:"現地に行く支度をしよう。"
};

export function createPracticeMoment(api) {
  const clock = practiceClock();
  const stage = document.createElement("aside");
  stage.id = "practice-moment";
  stage.hidden = true;
  stage.setAttribute("role","status");
  stage.innerHTML = `<div class="pm-speech"><b>シオリさん</b><span></span><strong></strong></div>
    <div class="pm-award"><div class="pm-print"><img alt=""><b></b></div>
    <div class="pm-stamp">${icon("leaf")}<span></span></div></div>`;
  document.body.append(stage);
  // 固定したマウスで連打しても、舞台の後ろの人や印を選ばない。
  const duringCloseup = e => {
    if (stage.hidden || stage.classList.contains("pm-leaving")) return;
    if (e.type==="keydown" && (e.code==="Escape" || e.code==="KeyK" || e.metaKey || e.altKey || e.ctrlKey)) return;
    e.stopImmediatePropagation();
  };
  const inputs = ["keydown","pointerdown","mousedown","click","touchstart"];
  const get = sel => stage.querySelector(sel);
  const print = get(".pm-print"), img = get("img");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, first, flight;
  function start({chapter, next, report}) {
    first = !!report;
    get(".pm-speech span").textContent = report?.reply || endings[chapter.id] || "できたね！";
    get(".pm-speech strong").textContent = invitations[next] || (next ? "次の練習に進もう。" : "また一緒に歩こうね。");
    get(".pm-stamp span").textContent = report?.stamp || chapter.title + "　達成";
    print.hidden = !first;
    if (first) {
      get(".pm-print b").textContent = report.name;
      img.hidden = !report.src;
      img.onerror = () => { img.hidden = true; };
      if (report.src) img.src = report.src;
    }
    stage.hidden = false;
    for (const type of inputs) window.addEventListener(type,duringCloseup,true);
    document.body.classList.add("practice-closeup");
    api.show();
    playShiori(first ? "gift" : "found");
    clock.reset();
    active = true;
  }
  function end() {
    if (!active) return;
    if (!stage.classList.contains("pm-leaving")) api.end();
    active = false;
    for (const type of inputs) window.removeEventListener(type,duringCloseup,true);
    document.body.classList.remove("practice-closeup");
    flight?.cancel();
    flight = null;
    stage.hidden = true;
    stage.classList.remove("pm-leaving");
    img.removeAttribute("src");
  }
  function draw() {
    if (!active) return false;
    const ms = clock.tick(document.hidden);
    const duration = first ? 2950 : 2380;
    if (ms >= duration) { end(); return false; }
    if (ms < duration - (first ? 520 : 150)) {
      api.draw();
      return true;
    }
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
  return { start, end, draw, get active(){ return active; } };
}

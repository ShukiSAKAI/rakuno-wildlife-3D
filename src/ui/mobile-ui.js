import { installWalkTools } from "./walk-tools.js";
// スマホ・タブレット（タッチ操作）の画面を整理する。
// 画面の部品が重なって見にくいので、ふだんは表示を減らし、ボタンで開け閉めする。
// ボタンは main.js が付けた働きをそのまま使い、置き場所を移して折りたたむだけにする。
// あわせて、全画面表示（Android）と、ホーム画面に追加して開く案内（iPhone）を用意する。
import { TOUCH } from "./device.js";
import { icon } from "./icons.js";
import { illustration } from "./field-art.js";
import { getLanguage, t } from "../locale/i18n.js";
const $ = (id) => document.getElementById(id);
const pocketLabels = {
  ja:["相棒","野帳"], en:["Buddy","Book"], "zh-Hans":["伙伴","图鉴"], "zh-Hant":["夥伴","圖鑑"],
  ms:["Rakan","Buku"], ko:["친구","수첩"], es:["Socio","Diario"],
};
const pocketLabel = i => (pocketLabels[getLanguage()] || pocketLabels.ja)[i];

// ホーム画面から開いているか（このときはブラウザの上下のバーが出ない）
const STANDALONE = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
// iPhone・iPad か（iPad は Mac のふりをすることがあるので、タッチできる Mac も含める）
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const CAN_FULLSCREEN = !!document.documentElement.requestFullscreen && !IOS;

function button(id, label, aria) {
  const b = document.createElement("button");
  b.type = "button"; b.id = id; b.innerHTML = label;
  if (aria) b.setAttribute("aria-label", aria);
  return b;
}

// 読み物ではブラウザの拡大を使える。散歩の視点、地図、写真の切り取りは専用の操作を守る。
const zoomed=()=>window.visualViewport?.scale>1.01;
function readingZoom(target){
  return zoomed()||!!target?.closest?.(".sheet,dialog,#fieldbook,#journal,#startup,#start,#feature-menu,#keyhelp,#t-more-menu")&&
    !target.closest("#bigmap,#photo-zoom,.zoom-stage,.ex-view,.ex-crop,.fb-cover-photo,.fb-framing-preview,.lab-field");
}
const guard = { capture:true, passive:false };
for (const type of ["gesturestart","gesturechange"]) {
  window.addEventListener(type,e=>{if(!readingZoom(e.target))e.preventDefault();},guard);
}
window.addEventListener("touchmove",e=>{
  if(e.touches.length>1&&e.cancelable&&!readingZoom(e.target))e.preventDefault();
},guard);
window.addEventListener("wheel",e=>{
  // Ctrl は散歩のゲーム内カーソルに割り当て済み。キーボードの倍率操作は妨げない。
  if(e.ctrlKey||e.metaKey)e.preventDefault();
},guard);
if (TOUCH) {
  document.body.classList.add("hud-min");
  // 拡大したまま案内を閉じても、景色の上で二本指をつまんで元に戻せる。
  const updateZoom=()=>document.documentElement.classList.toggle("reading-zoom",zoomed());
  window.visualViewport?.addEventListener("resize",updateZoom);
  updateZoom();
  // 2本目の指でのタップ: スティックで歩きながら（または見回しながら）でもボタンを押せるようにする。
  // 2本目の指で click を補うのは、景色を見たまま使う操作だけ。野帳の写真や窓の中で
  // 指を広げたときに、タブを切り替えたり次のページを開いたりしない。
  const simultaneous = [
    "#t-buttons button","#walk-shortcuts button","#t-more-menu button","#flight-manual","#pick-toggle","#walk-scope button","#drone-hud button",
    "#tag-hud [data-skill]","#tag-hud .tag-top",".cast-buttons button",".cast-replay button",
    '[data-ol="hall:next"]','[data-ol="hall:prev"]',
  ].join(",");
  document.addEventListener("pointerdown", (e) => {
    if (e.isPrimary || e.pointerType !== "touch") return;
    const b = e.target.closest?.("button");
    if (!b || b.disabled || !b.matches(simultaneous)) return;
    e.preventDefault();
    b.click();
  }, true);
  // 長押しで出る拡大鏡（文字を選ぶための虫めがね）と、すばやい2回タップでの拡大を止める。
  // 指の動きは pointer の知らせで受け取っているので、touch の知らせを止めても操作はそのまま
  document.addEventListener("touchstart", (e) => {
    if (!zoomed()&&e.target.closest?.("canvas#scene, #stick")) e.preventDefault();
  }, { passive: false });

  // ---- 左上の情報: 小さな位置の印ボタンと、季節・月・時刻・天気の1行の札を横に並べる ----
  // 札は情報を閉じていてもいつも出す。くわしい情報（場所・分類・クエスト）は位置の印で開く
  const hud = $("hud");
  const clockEl = $("clock");
  const hudBar = document.createElement("div");
  hudBar.id = "hud-bar";
  const hudBtn = button("hud-toggle", icon("here"), "場所と分類を開く");
  const seasonPill = document.createElement("span");
  seasonPill.id = "hud-season";
  seasonPill.hidden = true;
  const status = document.createElement("span");
  status.id = "hud-now";
  hudBar.append(hudBtn, seasonPill, status);
  let lastShort = "";
  const syncHudBtn = () => {
    const min = document.body.classList.contains("hud-min");
    hudBtn.innerHTML = min ? icon("here") : icon("close");
    hudBtn.setAttribute("aria-label", min ? "場所と分類を開く" : "場所と分類を閉じる");
    hudBtn.setAttribute("aria-expanded", String(!min));
    const s = clockEl?.dataset?.season || "";
    seasonPill.textContent = s;
    seasonPill.dataset.season = clockEl?.dataset?.seasonKey || "";
    seasonPill.hidden = !s;
    const short = clockEl?.dataset?.short || "";
    if (short !== lastShort) {
      lastShort = short;
      const [month, time, w, wName] = short.split("|");
      status.innerHTML = short ? `<span>${month}</span><span>${time}</span><span>${icon(w)}<span class="hud-weather">${wName}</span></span>` : "";
    }
  };
  hud.prepend(hudBar);
  // 時刻の行数、GPS、依頼などで高さが変わる。通知と散歩中のボタンを重ねない。
  const notices=[$("toast"), $("legend-banner")].filter(Boolean);
  if(notices.length&&typeof ResizeObserver!=="undefined"){
    const flight=$("flight-height");
    const position=()=>{
      const bottom=Math.ceil(Math.max(hud.getBoundingClientRect().bottom,flight?.getBoundingClientRect().bottom||0));
      for (const notice of notices) notice.style.setProperty("--status-floor",`${bottom+9}px`);
    };
    const followHud=new ResizeObserver(position);
    followHud.observe(hud);
    if(flight)followHud.observe(flight);
    position();
  }
  hudBtn.onclick = () => {
    document.body.classList.toggle("hud-min");
    syncHudBtn();
  };
  if (clockEl) new MutationObserver(syncHudBtn).observe(clockEl, { attributes: true, attributeFilter: ["data-season", "data-season-key", "data-short"] });
  syncHudBtn();

  // ---- 相棒にする動物: スティックの上で選ぶ ----
  const picker = $("picker");
  const pickBtn = button("pick-toggle", icon("paw"), "相棒にする動物を選ぶ");
  pickBtn.setAttribute("aria-controls", "walk-desk");
  pickBtn.setAttribute("aria-haspopup", "dialog");
  pickBtn.setAttribute("aria-expanded", "false");
  const showBuddy = () => {
    const on = picker.querySelector("button.on");
    const art = on?.querySelector(".buddy-face");
    const name = on?.querySelector("small")?.textContent;
    pickBtn.setAttribute("aria-label", name ? t("相棒を選ぶ（今の相棒は{name}）",{name}) : "相棒を選ぶ");
    pickBtn.innerHTML = (art?.outerHTML || icon("paw")) + `<small translate="no">${pocketLabel(0)}</small>`;
  };
  // 2回目の指が触れたときに一覧の予約を止める。描画が重くても指の下で窓を開かない。
  const tapDelay = 320;
  let firstTap = null, nextTap = null, pickTimer;
  function cancelPick() {
    clearTimeout(pickTimer);
    firstTap = nextTap = null;
  }
  document.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    const twice = firstTap !== null && e.timeStamp - firstTap < tapDelay && pickBtn.contains(e.target);
    cancelPick();
    if (twice) nextTap = e.pointerId;
  }, true);
  pickBtn.addEventListener("pointerup", e => {
    if (nextTap !== e.pointerId) return;
    // 指を外に滑らせるなど、クリックが発生しなかった場合の後始末。
    pickTimer = setTimeout(cancelPick, tapDelay);
  });
  pickBtn.addEventListener("pointercancel", cancelPick);
  window.addEventListener("blur", cancelPick);
  pickBtn.onclick = e => {
    const twice = nextTap !== null || (firstTap !== null && e.timeStamp - firstTap < tapDelay);
    cancelPick();
    if (twice) {
      dispatchEvent(new CustomEvent("call-buddy"));
      return;
    }
    firstTap = e.timeStamp;
    pickTimer = setTimeout(() => {
      cancelPick();
      dispatchEvent(new CustomEvent("prepare-buddy"));
    }, tapDelay);
  };
  new MutationObserver(showBuddy).observe(picker, { subtree: true, attributeFilter: ["aria-pressed"], childList: true });
  showBuddy();

  // ---- 左上の「情報」: 場所と時刻を1行に、全画面と閉じるを1行に、クエストと野帳は縦に並べる（画面を埋めないように） ----
  {
    const hud = $("hud"), here = $("here"), clock = $("clock");
    if (hud && here && clock) { const row = document.createElement("div"); row.id = "hud-status"; here.before(row); row.append(here, clock); }
    // 全画面のボタンは、このあとで作られるので、作られてからまとめる
    setTimeout(() => {
      // 位置の印は左上の札（#hud-bar）に置いたままにし、全画面ボタンだけを札の下の行へ移す
      const fs2 = $("fs-hud"), bar = $("hud-bar");
      if (fs2 && bar && !$("hud-top")) { const row = document.createElement("div"); row.id = "hud-top"; bar.after(row); row.append(fs2); }
    }, 0);
  }
  // ---- 散歩中のボタン: 固定グリッド（看板・動物に近づいても他のボタン位置が絶対にズレない） ----
  const bookBtn = button("t-book", `${illustration("book")}<small translate="no">${pocketLabel(1)}</small>`, "野帳を開く");
  document.addEventListener("languagechange", () => {
    showBuddy();
    bookBtn.querySelector("small").textContent = pocketLabel(1);
  });
  bookBtn.onclick = () => $("book-btn")?.click();
  installWalkTools({button,bookBtn,pickBtn});
}

// ---- 全画面表示（Android など）・ホーム画面に追加する案内（iPhone） ----
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
}
const card = document.querySelector("#start .card");
const play = $("play");
if (TOUCH && !STANDALONE && card && play) {
  if (CAN_FULLSCREEN) {
    const fs = button("fs-start", `${icon("fullscreen")} 全画面で遊ぶ`, "全画面で遊ぶ");
    fs.className = "fs-start";
    fs.disabled = play.disabled;
    fs.onclick = () => { toggleFullscreen(); play.click(); };
    play.after(fs);
  } else if (IOS) {
    const tip = document.createElement("p");
    tip.className = "a2hs-tip";
    tip.innerHTML = "<b>全画面で遊ぶには</b>：Safari で開き、共有ボタン（□に↑）→「ホーム画面に追加」を選びます。ホーム画面のアイコンから開くと、上と下のバーが出ません。";
    play.after(tip);
  }
}
if (TOUCH && CAN_FULLSCREEN) {
  // 遊んでいる最中も、情報を開いたときの一番上に全画面ボタンを出す
  const fsHud = button("fs-hud", `${icon("fullscreen")} 全画面`, "全画面の切り替え");
  fsHud.onclick = toggleFullscreen;
  $("hud").prepend(fsHud);
  document.addEventListener("fullscreenchange", () => { fsHud.innerHTML = `${icon("fullscreen")} ${document.fullscreenElement ? "元に戻す" : "全画面"}`; });
}

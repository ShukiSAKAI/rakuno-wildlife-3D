// スマホ・タブレット（タッチ操作）の画面を整理する。
// 画面の部品が重なって見にくいので、ふだんは表示を減らし、ボタンで開け閉めする。
// ボタンは main.js が付けた働きをそのまま使い、置き場所を移して折りたたむだけにする。
// あわせて、全画面表示（Android）と、ホーム画面に追加して開く案内（iPhone）を用意する。
import { TOUCH } from "./device.js";
import { icon } from "./icons.js";
import { getLanguage } from "../locale/i18n.js";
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

// 分類の数が多いので、PCでも必要なときだけ開く。
const filterToggle = $("filters-toggle");
function setFiltersOpen(open) {
  document.body.classList.toggle("filters-open", open);
  filterToggle.setAttribute("aria-expanded", String(open));
  filterToggle.querySelector("span").textContent = open ? "分類の絞りこみを閉じる" : "分類で絞りこむ";
  if (open) {
    const list = $("filters");
    list.scrollTop = 0;
    list.scrollIntoView({block: "nearest"});
  }
}
filterToggle.onclick = (e) => {
  e.stopPropagation();
  setFiltersOpen(!document.body.classList.contains("filters-open"));
};

// 写真や地図は各画面の処理で拡大する。ページの倍率は変えない。
const guard = { capture:true, passive:false };
for (const type of ["gesturestart","gesturechange"]) {
  window.addEventListener(type,e=>e.preventDefault(),guard);
}
window.addEventListener("touchmove",e=>{
  if (e.touches.length>1 && e.cancelable) e.preventDefault();
},guard);
window.addEventListener("wheel",e=>{
  if (e.ctrlKey || e.metaKey) e.preventDefault();
},guard);
window.addEventListener("keydown",e=>{
  if ((e.ctrlKey || e.metaKey) && ["+","=","-","0"].includes(e.key)) e.preventDefault();
},true);
if (TOUCH) {
  document.body.classList.add("hud-min");
  // 2本目の指でのタップ: スティックで歩きながら（または見回しながら）でもボタンを押せるようにする。
  // ブラウザは2本目の指では「クリック」を出さないので、指が触れたときにボタンを押したことにする
  document.addEventListener("pointerdown", (e) => {
    if (e.isPrimary || e.pointerType !== "touch") return;
    if (e.target.closest?.("#hint")) return; // 緑の案内は、押した瞬間に main.js が反応する
    const b = e.target.closest?.("button, .fb-card, [role=tab]");
    if (!b || b.disabled || b.closest("#stick")) return;
    e.preventDefault();
    b.click();
  }, true);
  // 長押しで出る拡大鏡（文字を選ぶための虫めがね）と、すばやい2回タップでの拡大を止める。
  // 指の動きは pointer の知らせで受け取っているので、touch の知らせを止めても操作はそのまま
  document.addEventListener("touchstart", (e) => {
    if (e.target.closest?.("canvas#scene, #stick")) e.preventDefault();
  }, { passive: false });

  // ---- 左上の情報: 小さな「≡」ボタンと、季節・月・時刻・天気の1行の札を横に並べる ----
  // 札は情報を閉じていてもいつも出す。くわしい情報（場所・分類・クエスト）は「≡」で開く
  const hud = $("hud");
  const clockEl = $("clock");
  const hudBar = document.createElement("div");
  hudBar.id = "hud-bar";
  const hudBtn = button("hud-toggle", icon("menu"), "情報を開く");
  const seasonPill = document.createElement("span");
  seasonPill.id = "hud-season";
  seasonPill.hidden = true;
  const status = document.createElement("span");
  status.id = "hud-now";
  hudBar.append(hudBtn, seasonPill, status);
  let lastShort = "";
  const syncHudBtn = () => {
    const min = document.body.classList.contains("hud-min");
    hudBtn.innerHTML = min ? icon("menu") : "×";
    hudBtn.setAttribute("aria-label", min ? "情報を開く" : "情報を閉じる");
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
  hudBtn.onclick = () => {
    if (document.body.classList.toggle("hud-min")) setFiltersOpen(false);
    syncHudBtn();
  };
  if (clockEl) new MutationObserver(syncHudBtn).observe(clockEl, { attributes: true, attributeFilter: ["data-season", "data-season-key", "data-short"] });
  syncHudBtn();

  // ---- 相棒にする動物: スティックの上で選ぶ ----
  const picker = $("picker");
  const pickBtn = button("pick-toggle", icon("paw"), "相棒にする動物を選ぶ");
  pickBtn.setAttribute("aria-controls", picker.id);
  const showPicker = open => {
    document.body.classList.toggle("pick-open", open);
    pickBtn.setAttribute("aria-expanded", String(open));
  };
  showPicker(false);
  const showBuddy = () => {
    const on = picker.querySelector("button.on");
    const art = on?.querySelector(".buddy-face");
    pickBtn.innerHTML = (art?.outerHTML || icon("paw")) + `<small translate="no">${pocketLabel(0)}</small>`;
  };
  // 相棒のボタン: 1回押すと一覧を開け閉め。すばやく2回（ダブルタップ）で、今の相棒を呼ぶ
  let pickTapAt = 0, pickTimer = 0;
  pickBtn.onclick = () => {
    const now = performance.now();
    if (now - pickTapAt < 400) {
      clearTimeout(pickTimer); pickTapAt = 0;
      showPicker(false);
      dispatchEvent(new CustomEvent("call-buddy"));
      return;
    }
    pickTapAt = now;
    clearTimeout(closeTimer);
    pickTimer = setTimeout(() => showPicker(!document.body.classList.contains("pick-open")), 260);
  };
  // 動物を選んだら、選んだことが見えるように少し待ってから閉じる。選ぶ・呼ぶ処理は main.js のボタンが行う。
  // main.js のボタンは「押された」知らせを外へ伝えないので、ボタンに届く前（capture）に受け取る
  let closeTimer = 0;
  picker.addEventListener("click", e => {
    if (!e.target.closest("button")) return;
    clearTimeout(closeTimer);
    setTimeout(showBuddy, 0);
    closeTimer = setTimeout(() => showPicker(false), 300);
  }, true);
  new MutationObserver(showBuddy).observe(picker, { subtree: true, attributeFilter: ["aria-pressed"], childList: true });
  showBuddy();

  // ---- 左上の「情報」: 場所と時刻を1行に、全画面と閉じるを1行に、クエストと野帳は縦に並べる（画面を埋めないように） ----
  {
    const hud = $("hud"), here = $("here"), clock = $("clock");
    if (hud && here && clock) { const row = document.createElement("div"); row.id = "hud-status"; here.before(row); row.append(here, clock); }
    // 全画面のボタンは、このあとで作られるので、作られてからまとめる
    setTimeout(() => {
      // 「≡」は左上の札（#hud-bar）に置いたままにし、全画面ボタンだけを札の下の行へ移す
      const fs2 = $("fs-hud"), bar = $("hud-bar");
      if (fs2 && bar && !$("hud-top")) { const row = document.createElement("div"); row.id = "hud-top"; bar.after(row); row.append(fs2); }
    }, 0);
  }
  // ---- 散歩中のボタン: 固定グリッド（看板・動物に近づいても他のボタン位置が絶対にズレない） ----
  const tb = $("t-buttons");
  if ($("t-run")) $("t-run").hidden = true;
  const questBtn = button("t-quest", `${icon("quest")}<small class="t-lab" aria-hidden="true">クエスト</small><span class="t-badge">0/5</span>`, "クエストを開く");
  questBtn.onclick = () => $("journal-btn")?.click();
  const bookBtn = button("t-book", `${icon("book")}<small translate="no">${pocketLabel(1)}</small>`, "野帳を開く");
  document.addEventListener("languagechange", () => {
    showBuddy();
    bookBtn.querySelector("small").textContent = pocketLabel(1);
  });
  bookBtn.onclick = () => $("book-btn")?.click();
  const syncQuestBadge = () => {
    const m = $("journal-btn")?.textContent?.match(/\d+\s*\/\s*\d+/);
    const b = questBtn.querySelector(".t-badge");
    if (b && m) b.textContent = m[0].replace(/\s+/g, "");
  };
  new MutationObserver(syncQuestBadge).observe(hud, { childList: true, subtree: true, characterData: true });
  syncQuestBadge();
  const more = button("t-more", icon("more")+'<small class="t-lab" aria-hidden="true">ほか</small>', "そのほかの操作");
  for (const el of [$("t-ride"), $("t-stop"), $("t-jump"), $("t-view"), $("t-chat"), questBtn, bookBtn, $("t-auto"), more]) {
    if (el) tb.append(el);
  }
  const menu = document.createElement("div");
  menu.id = "t-more-menu";
  menu.hidden = true;
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", "そのほかの操作");
  more.setAttribute("aria-controls", menu.id);
  more.setAttribute("aria-expanded", "false");
  const items = [["t-home", "戻る"], ["t-call", "呼び寄せる"], ["t-tour", "遊覧"], ["t-gesture", "しぐさ"], ["t-bgm", "BGM"], ["t-photo", "写真"]];
  for (const [id, label] of items) {
    const b = $(id);
    if (!b) continue;
    const cell = document.createElement("label");
    cell.append(b, Object.assign(document.createElement("small"), { textContent: label }));
    menu.append(cell);
  }
  // 相棒のボタンは、メニューに入れず、左下のスティックのすぐ上にいつも出す（すぐ選べて、2回押しで呼べる）
  document.body.append(menu, pickBtn);
  const toggleMore = (open) => {
    menu.hidden = !open;
    if (open && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [...menu.children].forEach((row,i)=>row.animate(
        [{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"translateY(0)"}],
        {duration:165,delay:20*Math.floor(i/2),fill:"backwards",easing:"ease-out"}));
    }
    more.classList.toggle("on", open);
    more.setAttribute("aria-expanded", String(open));
  };
  more.onclick = () => toggleMore(menu.hidden);
  // メニューの中のボタンを押したら、メニューを閉じる（ボタンの働きは main.js がそのまま行う）
  menu.addEventListener("click", (e) => {
    if (e.target.closest("button")) toggleMore(false);
  }, true);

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

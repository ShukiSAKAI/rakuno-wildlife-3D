// スマホ・タブレット（タッチ操作）の画面を整理する。
// 画面の部品が重なって見にくいので、ふだんは表示を減らし、ボタンで開け閉めする。
// ボタンは main.js が付けた働きをそのまま使い、置き場所を移して折りたたむだけにする。
// あわせて、全画面表示（Android）と、ホーム画面に追加して開く案内（iPhone）を用意する。
import { TOUCH } from "./device.js";
import { icon } from "./icons.js";
const $ = (id) => document.getElementById(id);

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
  // iPhone で2本指を広げると、ページ全体が拡大されてしまう。ピンチはカメラの距離に使うので、ページの拡大は止める
  for (const t of ["gesturestart", "gesturechange"]) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  // 長押しで出る拡大鏡（文字を選ぶための虫めがね）と、すばやい2回タップでの拡大を止める。
  // 指の動きは pointer の知らせで受け取っているので、touch の知らせを止めても操作はそのまま
  document.addEventListener("touchstart", (e) => {
    if (e.target.closest?.("canvas#scene, #stick")) e.preventDefault();
  }, { passive: false });

  // ---- 左上の情報: 「≡」で開け閉めする。閉じているときは「〇〇付近」とクエストだけ ----
  const hud = $("hud");
  const hudBtn = button("hud-toggle", `${icon("menu")} 情報`, "情報の表示を切り替える");
  hud.prepend(hudBtn);
  hudBtn.onclick = () => {
    const min = document.body.classList.toggle("hud-min");
    hudBtn.innerHTML = min ? `${icon("menu")} 情報` : "× 閉じる";
  };

  // ---- 相棒にする動物: 「相棒」ボタンで選ぶ画面を開く ----
  const picker = $("picker");
  const pickBtn = button("pick-toggle", icon("paw"), "相棒にする動物を選ぶ");
  document.body.append(pickBtn);
  const showBuddy = () => {
    const on = picker.querySelector("button.on");
    const art = on?.firstChild;
    pickBtn.innerHTML = `${art ? (art.nodeType === 1 ? art.outerHTML : art.textContent) : icon("paw")}<small>相棒</small>`;
  };
  // 相棒のボタン: 1回押すと一覧を開け閉め。すばやく2回（ダブルタップ）で、今の相棒を呼ぶ
  let pickTapAt = 0, pickTimer = 0;
  pickBtn.onclick = () => {
    const now = performance.now();
    if (now - pickTapAt < 400) {
      clearTimeout(pickTimer); pickTapAt = 0;
      document.body.classList.remove("pick-open");
      dispatchEvent(new CustomEvent("call-buddy"));
      return;
    }
    pickTapAt = now;
    pickTimer = setTimeout(() => document.body.classList.toggle("pick-open"), 260);
  };
  // 動物を選んだら、少し待ってから閉じる（続けてもう1回押す＝ダブルタップで呼べるように）。選ぶ・呼ぶ処理は main.js のボタンが行う。
  // main.js のボタンは「押された」知らせを外へ伝えないので、ボタンに届く前（capture）に受け取る
  let closeTimer = 0;
  picker.addEventListener("click", () => {
    clearTimeout(closeTimer);
    setTimeout(showBuddy, 0);
    closeTimer = setTimeout(() => document.body.classList.remove("pick-open"), 450);
  }, true);
  new MutationObserver(showBuddy).observe(picker, { subtree: true, attributes: true, childList: true });
  showBuddy();

  // ---- 左上の「情報」: 場所と時刻を1行に、全画面と閉じるを1行に、クエストと野帳は縦に並べる（画面を埋めないように） ----
  {
    const hud = $("hud"), here = $("here"), clock = $("clock");
    if (hud && here && clock) { const row = document.createElement("div"); row.id = "hud-status"; here.before(row); row.append(here, clock); }
    // 全画面のボタンは、このあとで作られるので、作られてからまとめる
    setTimeout(() => {
      const fs2 = $("fs-hud"), tg = $("hud-toggle");
      if (fs2 && tg && !$("hud-top")) { const row = document.createElement("div"); row.id = "hud-top"; fs2.before(row); row.append(fs2, tg); }
    }, 0);
  }
  // ---- 分類の絞りこみ: ふだんは1行にたたみ、押すと開く ----
  {
    const filters = $("filters");
    if (filters) {
      const b = document.createElement("button");
      b.type = "button"; b.id = "filters-toggle";
      const label = () => { b.textContent = document.body.classList.contains("filters-open") ? "分類の絞りこみを閉じる" : "分類で絞りこむ"; };
      b.onclick = (e) => { e.stopPropagation(); document.body.classList.toggle("filters-open"); label(); };
      label(); filters.before(b);
    }
  }
  // ---- 右下のボタン: よく使うもの（ⓘ・乗る・相棒を呼ぶ・視点・自動で進む）だけ残し、ほかは「…」の中へ ----
  const tb = $("t-buttons");
  const more = button("t-more", icon("more"), "そのほかの操作");
  tb.append(more);
  const menu = document.createElement("div");
  menu.id = "t-more-menu";
  menu.hidden = true;
  const items = [["t-home", "戻る"], ["t-call", "呼び寄せる"], ["t-run", "走る"], ["t-tour", "遊覧"], ["t-gesture", "しぐさ"], ["t-bgm", "BGM"], ["t-inat", "記録する"], ["t-photo", "写真"]];
  for (const [id, label] of items) {
    const b = $(id);
    if (!b) continue;
    const cell = document.createElement("label");
    cell.append(b, Object.assign(document.createElement("small"), { textContent: label }));
    menu.append(cell);
  }
  document.body.append(menu);
  more.onclick = () => { menu.hidden = !menu.hidden; more.classList.toggle("on", !menu.hidden); };
  // メニューの中のボタンを押したら、メニューを閉じる（ボタンの働きは main.js がそのまま行う）
  menu.addEventListener("click", (e) => {
    if (e.target.closest("button")) setTimeout(() => { menu.hidden = true; more.classList.remove("on"); }, 0);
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

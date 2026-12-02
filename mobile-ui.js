// スマホ・タブレット（タッチ操作）の画面を整理する。
// 画面の部品が重なって見にくいので、ふだんは表示を減らし、ボタンで開け閉めする。
// ボタンは main.js が付けた働きをそのまま使い、置き場所を移して折りたたむだけにする。
// あわせて、全画面表示（Android）と、ホーム画面に追加して開く案内（iPhone）を用意する。
const TOUCH = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
const $ = (id) => document.getElementById(id);

// ホーム画面から開いているか（このときはブラウザの上下のバーが出ない）
const STANDALONE = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
// iPhone・iPad か（iPad は Mac のふりをすることがあるので、タッチできる Mac も含める）
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const CAN_FULLSCREEN = !!document.documentElement.requestFullscreen && !IOS;

function button(id, label, aria) {
  const b = document.createElement("button");
  b.type = "button"; b.id = id; b.textContent = label;
  if (aria) b.setAttribute("aria-label", aria);
  return b;
}

if (TOUCH) {
  document.body.classList.add("hud-min");
  // iPhone で2本指を広げると、ページ全体が拡大されてしまう。ピンチはカメラの距離に使うので、ページの拡大は止める
  for (const t of ["gesturestart", "gesturechange"]) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  // 長押しで出る拡大鏡（文字を選ぶための虫めがね）と、すばやい2回タップでの拡大を止める。
  // 指の動きは pointer の知らせで受け取っているので、touch の知らせを止めても操作はそのまま
  document.addEventListener("touchstart", (e) => {
    if (e.target.closest?.("canvas#scene, #stick")) e.preventDefault();
  }, { passive: false });

  // ---- 左上の情報: 「≡」で開け閉めする。閉じているときは「〇〇付近」とクエストだけ ----
  const hud = $("hud");
  const hudBtn = button("hud-toggle", "≡ 情報", "情報の表示を切り替える");
  hud.prepend(hudBtn);
  hudBtn.onclick = () => {
    const min = document.body.classList.toggle("hud-min");
    hudBtn.textContent = min ? "≡ 情報" : "× 閉じる";
  };

  // ---- 相棒にする動物: 「🐾」ボタンで選ぶ画面を開く ----
  const picker = $("picker");
  const pickBtn = button("pick-toggle", "🐾", "相棒にする動物を選ぶ");
  document.body.append(pickBtn);
  const showBuddy = () => {
    const on = picker.querySelector("button.on");
    pickBtn.innerHTML = `${on ? on.firstChild.textContent : "🐾"}<small>相棒</small>`;
  };
  pickBtn.onclick = () => document.body.classList.toggle("pick-open");
  // 動物を選んだら閉じる（選ぶ処理は main.js のボタンが行う）。main.js のボタンは「押された」知らせを外へ伝えないので、
  // ボタンに届く前（capture）に受け取る
  picker.addEventListener("click", () => setTimeout(() => { document.body.classList.remove("pick-open"); showBuddy(); }, 0), true);
  new MutationObserver(showBuddy).observe(picker, { subtree: true, attributes: true, childList: true });
  showBuddy();

  // ---- 右下のボタン: よく使う4つ（ⓘ・乗る・ジャンプ・視点）だけ残し、ほかは「…」の中へ ----
  const tb = $("t-buttons");
  const more = button("t-more", "…", "そのほかの操作");
  tb.append(more);
  const menu = document.createElement("div");
  menu.id = "t-more-menu";
  menu.hidden = true;
  const items = [["t-whistle", "口笛"], ["t-call", "呼ぶ"], ["t-run", "走る"], ["t-tour", "遊覧"], ["t-gesture", "しぐさ"], ["t-chat", "チャット"]];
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

  // ---- 下の出典: ふだんは短く1行。押すと全文 ----
  const credits = $("credits");
  if (credits) {
    // 元の全文を1つの入れ物にまとめる（文字だけの部分もあるため）
    const full = document.createElement("span");
    full.className = "credits-full";
    full.append(...credits.childNodes);
    credits.append(full);
    const short = document.createElement("span");
    short.className = "credits-short";
    short.textContent = "© OpenStreetMap contributors／iNaturalist／国土地理院（タップで詳しく）";
    credits.prepend(short);
    credits.classList.add("compact");
    credits.addEventListener("click", (e) => { if (!e.target.closest("a")) credits.classList.toggle("compact"); });
  }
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
    const fs = button("fs-start", "⛶ 全画面で遊ぶ", "全画面で遊ぶ");
    fs.className = "fs-start";
    fs.onclick = () => { toggleFullscreen(); play.click(); };
    play.after(fs);
  } else if (IOS) {
    const tip = document.createElement("p");
    tip.className = "a2hs-tip";
    tip.innerHTML = "📱 <b>全画面で遊ぶには</b>：Safari で開き、共有ボタン（□に↑）→「ホーム画面に追加」を選びます。ホーム画面のアイコンから開くと、上と下のバーが出ません。";
    play.after(tip);
  }
}
if (TOUCH && CAN_FULLSCREEN) {
  // 遊んでいる最中も、情報を開いたときの一番上に全画面ボタンを出す
  const fsHud = button("fs-hud", "⛶ 全画面", "全画面の切り替え");
  fsHud.onclick = toggleFullscreen;
  $("hud").prepend(fsHud);
  document.addEventListener("fullscreenchange", () => { fsHud.textContent = document.fullscreenElement ? "⛶ 元に戻す" : "⛶ 全画面"; });
}

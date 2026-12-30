// PC の操作説明（スタート画面の「操作の一覧」と、H キーで出す早見表に同じものを出す）。main.js から分けたもの
import { movementGuide, buddyGuide, notebookPath, signposts, lookControl } from "./trail-guide.js";
import { TOUCH, setInputMode } from "./device.js";
const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join("");
const KEY_HELP = () => [
  ["歩く・見る", [
    [`${K("W", "A", "S", "D")} / ${K("↑", "↓", "←", "→")}`, "歩く"],
    [K(lookControl()), "見回す"],
    [K("Shift"), "移動中に走る。2回で速さを固定、もう2回で解除"],
    [K("右クリック"), "マウスを動かさずに長押しすると、忍び足で進む"],
    [K("Space"), "軽く押すとジャンプ。野帳に30・75・150種類登録すると二段・三段・四段に。長押しでクイックコマンド"],
    [K("F"), "野帳に100種類登録したら、木や校舎に向かって長押し。離すと糸が外れる"],
    [K("V"), "視点を切り替え（1人称→3人称→引き→上空）"],
    [K("ホイール"), "1人称 ⇄ 3人称、カメラの距離"],
    [K("M"), "上空から見る／戻る"],
    [K("N"), "全体図（ミニマップのクリックでも）"],
    [K("L"), "白樺並木の前（はじめの場所）に戻る"],
  ]],
  ["生き物を見る", [
    [K("クリック"), "選んだ印か、8m以内で一番近い印の写真を開く。もう一度押すと閉じる"],
    [K("Ctrl"), "押しながら印を選ぶ。マウス固定中は白い輪を動かして選ぶ"],
    [K("0"), "景色だけを見る／散歩に戻る"],
    [K("P"), "目印を写真で表示／玉に戻す"],
    [K("B"), "15種で双眼鏡。ホイールで2〜10倍に調節し、Bでしまう"],
    [K("R"), "40種で双眼鏡から近くの未収集の写真を探す"],
  ]],
  ["野帳で覚える技", [
    [K("Space"), "600種で一段目から四段目まですべて大ジャンプ"],
    [K("F"), "175種から90m先まで。250種から押したまま次の木に向けば続けてもう一度"],
  ]],
  ["動物と遊ぶ", [
    [K("E"), "そばの動物に乗る／降りる"],
    [`${K("1")}〜${K("7")}`, "相棒の動物を選ぶ"],
    [K("Q"), "相棒を呼ぶ（口笛）"],
    [K("R"), "「るーるるるる」で動物を呼ぶ"],
    [K("T"), "遊覧飛行（行き先を選ぶ。ワシに乗っていなくてもよい）"],
  ]],
  ["ワシで飛んでいるとき", [
    [K("W"), "加速"], [K("A", "D"), "旋回"],
    [`${K("Space")} / ${K("C")}`, "上昇／下降"], [K("E"), "着陸"],
  ]],
  ["みんなと交流", [
    [K("E"), "そばの人（！や？の印）に話しかける"],
    [K("J"), "クエストの確認"],
    [K("K"), "野帳（クエストで見つけた生き物）"],
    [K("O"), "左上のオンライン一覧を開く・閉じる（英字の O）"],
    [K("Enter"), "班の会話を開く・文章を送る。全員へのあいさつは数字で選ぶ"],
    [`${K("G")} → ${K("1")}〜${K("8")}`, "ジェスチャー"],
    [K("Y"), "写真を撮る（グループでは集合写真）"],
    [K("U"), "アバターの見た目を切り替え"],
  ]],
  ["そのほか", [
    [K("Tab"), "散歩メニューを開く／閉じる。マウスや矢印キーで選べます"],
    [K("I"), "散歩中にインフォメーションを開く／閉じる。次の行動や遊び方を選べます"],
    [K("H"), "この操作説明を出す／しまう"],
    [K("Backspace"), "マウスを固定したまま、野帳や写真を閉じる"],
    [K("Esc"), "ひとつ前の画面に戻る。散歩中は一時停止して設定を開く"],
  ]],
];
document.querySelector("#start .signposts").innerHTML = signposts();
document.getElementById("play-map-steps").innerHTML = notebookPath();
document.getElementById("finger-guide").innerHTML = movementGuide(true)+
  `<p>次に何をするか迷ったら右上の「i」をタップ。しまったときは「道具」の下にあります。</p>
  <details class="aw-keys"><summary>野帳で覚える技</summary>
    <p>15種で「道具」に双眼鏡。40種から「未収集を探す」で写真の方角を調べられます。</p>
    <p>「跳ぶ」を押すたびにジャンプ。30種で二段、75種で三段、150種で四段、600種からは毎回大ジャンプになります。</p>
    <p>100種で「糸」を押すと木や校舎に掛かります。もう一度押すと離れます。250種から次の木を向くと続けてもう一度掛かります。</p>
  </details>`;
document.getElementById("buddy-guide").innerHTML = buddyGuide(true);
const keyHelpHtml = () => KEY_HELP().map(([title, rows]) => {
  const figures = title === "歩く・見る" ? movementGuide(false) : title === "動物と遊ぶ" ? buddyGuide(false) : "";
  return `<section class="kh-group"><h3>${title}</h3>${figures}${rows.map(([k, d]) => `<div><span class="k">${k}</span><span class="d">${d}</span></div>`).join("")}</section>`;
}).join("");
let lastLookControl;
function showKeys() {
  const current = lookControl();
  if (current === lastLookControl) return;
  lastLookControl = current;
  document.getElementById("pc-keys").innerHTML = keyHelpHtml();
}
document.addEventListener("reading-settings", showKeys);
showKeys();

// 操作の一覧は見比べるだけで散歩が途切れないようにする。
// 切り替えを確定したときだけ、設定を保存してページを読み直す。
const current = TOUCH ? "touch" : "pc";
const examples = document.getElementById("input-mode");
const apply = document.getElementById("apply-input");
function showExample(mode) {
  for (const b of examples.querySelectorAll("button")) {
    const selected = mode === b.dataset.mode;
    b.setAttribute("aria-pressed", String(selected));
    document.getElementById(b.getAttribute("aria-controls")).hidden = !selected;
  }
  document.getElementById("input-choice").hidden = mode === current;
  apply.textContent = mode === "touch" ? "タッチ操作に変更" : "キーボードとマウスに変更";
  apply.onclick = () => { if (mode !== current) setInputMode(mode); };
}
examples.addEventListener("click", e => {
  const b = e.target.closest("button[data-mode]");
  if (b) showExample(b.dataset.mode);
});
examples.closest("details").addEventListener("toggle", e => {
  if (!e.currentTarget.open) showExample(current);
});
showExample(current);

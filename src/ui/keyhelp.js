// PC の操作説明（スタート画面の「操作の一覧」と、H キーで出す早見表に同じものを出す）。main.js から分けたもの
import { movementGuide, buddyGuide, notebookPath, signposts } from "./trail-guide.js";
import { TOUCH, setInputMode } from "./device.js";
const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join("");
const KEY_HELP = [
  ["歩く・見る", [
    [`${K("W", "A", "S", "D")} / ${K("↑", "↓", "←", "→")}`, "歩く"],
    [K("マウス"), "見回す"],
    [K("Shift"), "移動中に走る。2回で速さを固定、もう2回で解除"],
    [K("右クリック"), "押している間、忍び足でゆっくり進む"],
    [K("Space"), "軽く押すとジャンプ。野帳に30・75・150種類登録すると二段・三段・四段に。長押しでクイックコマンド"],
    [K("F"), "野帳に100種類登録したら、木や校舎に向かって長押し。離すと糸が外れる"],
    [K("V"), "視点を切り替え（1人称→3人称→引き→上空）"],
    [K("ホイール"), "1人称 ⇄ 3人称、カメラの距離"],
    [K("M"), "上空から見る／戻る"],
    [K("N"), "全体図（ミニマップのクリックでも）"],
    [K("L"), "白樺並木の前（はじめの場所）に戻る"],
  ]],
  ["生き物を見る", [
    [K("クリック"), "正面の印か、8m以内で一番近い印の写真を開く。もう一度押すと閉じる"],
    [K("Ctrl"), "押しながら印を選ぶ。全画面では白い輪を動かし、放すと見回せる"],
    [K("P"), "目印を写真で表示／玉に戻す"],
    [K("B"), "15種で双眼鏡。ホイールで2〜10倍に調節し、Bでしまう"],
    [K("R"), "40種で双眼鏡から近くの未収集の写真を探す"],
  ]],
  ["散歩の空の技", [
    [K("C"), "60種で急降下。糸からも降りられる"],
    [K("Z"), "90種で滑空。もう一度押すと解除。400種で前進中に加速"],
    [K("X"), "125種で空中ダッシュ。200種から着地までに2回使える"],
    [K("F"), "175種から90m先まで。250種から押したまま次の木に向けば続けてもう一度"],
    [K("I"), "300種で上昇気流。600種から地上で大ジャンプ"],
    [K("0"), "500種で空中に静止。もう一度押すか4秒たつと解除"],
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
    [K("H"), "この操作説明を出す／しまう"],
    [K("Backspace"), "マウスを固定したまま、野帳や写真を閉じる"],
    [K("Esc"), "ひとつ前の画面に戻る。散歩中は一時停止して設定を開く"],
  ]],
];
document.querySelector("#start .signposts").innerHTML = signposts();
document.getElementById("play-map-steps").innerHTML = notebookPath();
document.getElementById("finger-guide").innerHTML = movementGuide(true)+
  `<details class="aw-keys"><summary>野帳で覚える技</summary>
    <p>15種で双眼鏡。40種から「未収集を探す」で写真の方角を調べられます。</p>
    <p>60種から左の「空の技」でボタンを切り替えられます。「跳ぶ」の後に急降下。90種で滑空、125種で空中ダッシュも使えます。</p>
    <p>100種で「糸」を押すと木や校舎に掛かります。もう一度押すと離れます。250種から次の木を向くと続けてもう一度掛かります。</p>
    <p>300種で上昇、400種で滑空中にスティックを前に倒すと加速。500種で空中で静止。600種から地面で大跳びができます。</p>
  </details>`;
document.getElementById("buddy-guide").innerHTML = buddyGuide(true);
const keyHelpHtml = KEY_HELP.map(([title, rows]) => {
  const figures = title === "歩く・見る" ? movementGuide(false) : title === "動物と遊ぶ" ? buddyGuide(false) : "";
  return `<section class="kh-group"><h3>${title}</h3>${figures}${rows.map(([k, d]) => `<div><span class="k">${k}</span><span class="d">${d}</span></div>`).join("")}</section>`;
}).join("");
document.getElementById("pc-keys").innerHTML = keyHelpHtml;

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

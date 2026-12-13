// PC の操作説明（スタート画面の「操作の一覧」と、H キーで出す早見表に同じものを出す）。main.js から分けたもの
const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join("");
const KEY_HELP = [
  ["歩く・見る", [
    [`${K("W", "A", "S", "D")} / ${K("↑", "↓", "←", "→")}`, "歩く"],
    [K("マウス"), "見回す"],
    [K("Shift"), "走る（2回すばやく押すと走りっぱなし）"],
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
    [K("クリック"), "画面の中央に合わせた目印の写真を開く"],
    [`${K("Ctrl")}+クリック`, "目印を選んで詳細を見る"],
    [K("P"), "目印を写真で表示／玉に戻す"],
  ]],
  ["動物と遊ぶ", [
    [K("E"), "そばの動物に乗る／降りる"],
    [`${K("1")}〜${K("6")}`, "相棒の動物を選ぶ"],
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
    [K("O"), "オンラインの人の一覧と居場所"],
    [K("Enter"), "チャット（定型文）→ 数字で送る"],
    [`${K("G")} → ${K("1")}〜${K("8")}`, "ジェスチャー"],
    [K("Y"), "写真を撮る（グループでは集合写真）"],
    [K("B"), "アバターの見た目を切り替え"],
  ]],
  ["そのほか", [
    [K("H"), "この操作説明を出す／しまう"],
    [K("Esc"), "写真を閉じる。散歩中は一時停止して設定を開く"],
  ]],
];
const keyHelpHtml = KEY_HELP.map(([title, rows]) => `<section class="kh-group"><h3>${title}</h3>${rows.map(([k, d]) => `<div><span class="k">${k}</span><span class="d">${d}</span></div>`).join("")}</section>`).join("");
document.getElementById("pc-keys").innerHTML = keyHelpHtml;
const keyHelpEl = document.getElementById("keyhelp");
keyHelpEl.innerHTML = `<header><b>操作の一覧</b><button type="button" aria-label="閉じる">×</button></header><div class="keys">${keyHelpHtml}</div>`;
export const toggleKeyHelp = () => {
  keyHelpEl.hidden = !keyHelpEl.hidden;
  if (!keyHelpEl.hidden) keyHelpEl.scrollTop = 0;
  return !keyHelpEl.hidden;
};

// PC の操作説明（スタート画面の「操作の一覧」と、H キーで出す早見表に同じものを出す）。main.js から分けたもの
const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join("");
const KEY_HELP = [
  ["歩く・見る", [
    [`${K("W", "A", "S", "D")} / ${K("↑", "↓", "←", "→")}`, "歩く"],
    [K("マウス"), "見回す"],
    [K("Shift"), "走る（2回すばやく押すと走りっぱなし）"],
    [K("右クリック"), "押している間、忍び足でゆっくり進む"],
    [K("Space"), "ジャンプ"],
    [K("V"), "視点を切り替え（1人称→3人称→引き→上空）"],
    [K("ホイール"), "カメラの距離"],
    [K("M"), "上空から見る／戻る"],
    [K("N"), "全体図（ミニマップのクリックでも）"],
  ]],
  ["生き物を見る", [
    [K("F"), "いちばん近い生き物の詳細"],
    [`${K("Ctrl")}+クリック`, "目印を選んで詳細を見る"],
    [K("P"), "目印を写真で表示／玉に戻す"],
  ]],
  ["動物と遊ぶ", [
    [K("E"), "そばの動物に乗る／降りる"],
    [`${K("1")}〜${K("6")}`, "相棒の動物を選ぶ"],
    [K("Q"), "口笛で相棒を呼ぶ"],
    [K("R"), "「るーるるるる」で動物を呼ぶ"],
    [K("T"), "ワシで自動遊覧飛行"],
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
    [K("B"), "アバターの見た目を切り替え"],
  ]],
  ["そのほか", [
    [K("H"), "この操作説明を出す／しまう"],
    [K("Esc"), "一時停止（設定の変更）"],
  ]],
];
const keyHelpHtml = KEY_HELP.map(([title, rows]) => `<section class="kh-group"><h3>${title}</h3>${rows.map(([k, d]) => `<div><span class="k">${k}</span><span class="d">${d}</span></div>`).join("")}</section>`).join("");
document.getElementById("pc-keys").innerHTML = keyHelpHtml;
const keyHelpEl = document.getElementById("keyhelp");
keyHelpEl.innerHTML = `<div class="keys">${keyHelpHtml}</div>`;
export const toggleKeyHelp = () => { keyHelpEl.hidden = !keyHelpEl.hidden; };

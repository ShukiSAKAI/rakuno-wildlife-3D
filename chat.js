// 定型文だけのチャット。自由に文章を書けないようにして、荒れないようにする。
// 通信では定型文の番号（id）だけを送る。id は一度決めたら変えない（並べ替えや追加はしてよい）
import * as THREE from "three";

export const CHAT_CATEGORIES = [
  { name: "あいさつ", icon: "gesture", phrases: [
    [0, "こんにちは！"], [1, "はじめまして！"], [2, "よろしくね！"],
    [3, "ありがとう！"], [4, "またね！"], [5, "おつかれさま！"],
  ] },
  { name: "生き物", icon: "search", phrases: [
    [6, "生き物を見つけたよ！"], [7, "ここに何かいるよ！"], [8, "鳥の声が聞こえる！"], [9, "きれいな花が咲いてるね"],
    [10, "この生き物、なんだろう？"], [11, "写真を撮りたいな"], [12, "静かに…逃げちゃうよ"], [13, "めずらしい！"],
  ] },
  { name: "さそう", icon: "walk", phrases: [
    [14, "一緒に行こう！"], [15, "こっちに来て！"], [16, "ついていくね"], [17, "ちょっと待って！"],
    [18, "白樺並木に行こう"], [19, "牛を見に行こう"],
  ] },
  { name: "きもち", icon: "smile", phrases: [
    [20, "すごい！"], [21, "たのしいね！"], [22, "きれいだね"],
    [23, "かわいい！"], [24, "おもしろいね"], [25, "びっくりした！"],
  ] },
  { name: "こたえる", icon: "chat", phrases: [
    [26, "いいね！"], [27, "うん！"], [28, "わかった！"],
    [29, "ナイス発見！"], [30, "どういたしまして"], [31, "ごめんね、今は行けない"],
  ] },
];
const TEXT = new Map(CHAT_CATEGORIES.flatMap((c) => c.phrases));
export const phraseText = (id) => TEXT.get(id);

// 頭の上の吹き出し。同じ人が続けて話したら差し替える
const BUBBLE_MS = 5000;
function bubbleSprite(text) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const font = "bold 34px system-ui, sans-serif";
  g.font = font;
  const w = Math.min(900, Math.ceil(g.measureText(text).width) + 44), h = 88;
  c.width = w; c.height = h;
  g.font = font;
  g.fillStyle = "#fff"; g.strokeStyle = "#2f6fa8"; g.lineWidth = 4;
  g.beginPath(); g.roundRect(4, 4, w - 8, 58, 20); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(w / 2 - 14, 60); g.lineTo(w / 2, 84); g.lineTo(w / 2 + 14, 60); g.fill(); g.stroke();
  g.fillRect(w / 2 - 12, 55, 24, 8); // しっぽの付け根の線を消す
  g.fillStyle = "#1d2a22"; g.textBaseline = "middle"; g.textAlign = "center";
  g.fillText(text, w / 2, 34, w - 30);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(w / 120, h / 120, 1);
  s.position.y = 2.95;
  s.renderOrder = 5;
  return s;
}
export function showBubble(person, text) {
  const old = person.userData.chatBubble;
  if (old) { person.remove(old.sprite); old.sprite.material.map.dispose(); old.sprite.material.dispose(); clearTimeout(old.timer); }
  const sprite = bubbleSprite(text);
  person.add(sprite);
  const timer = setTimeout(() => {
    person.remove(sprite); sprite.material.map.dispose(); sprite.material.dispose();
    if (person.userData.chatBubble?.sprite === sprite) person.userData.chatBubble = null;
  }, BUBBLE_MS);
  person.userData.chatBubble = { sprite, timer };
}

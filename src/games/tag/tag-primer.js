// 試合に入る前に、実際の札と同じ並び・地図と同じ印で見せる。
import { icon } from "../../ui/icons.js";
import { scenePrint, pictureSteps } from "../../ui/trail-guide.js";

const huntSet = () => `<span class="tag-sketch hunt-sketch">
  <span>${icon("bird")}鳥</span>${icon("plus")}
  <span>${icon("bug")}昆虫</span>${icon("plus")}
  <span>${icon("leaf")}植物</span>
  <b>1組</b>
</span>`;

function chase(grow) {
  // 同じ人はタッチの前後で左右を変えず、役割と印だけを変える。
  const person = (oni, symbol) =>
    `<span class="sketch-runner${oni?" is-it":""}">${icon(symbol)}${oni?"鬼":"逃げる"}</span>`;
  return `<span class="tag-sketch chase-sketch" aria-hidden="true">
    <span>${person(true, "walk")}${person(false,"run")}</span>
    <b>タッチ</b>
    <span>${person(grow,"walk")}${person(true,"run")}</span>
  </span>`;
}

export function gameGoal(hunt, save) {
  if (hunt) return `<div class="tag-hunt-intro">
    ${huntSet()}
    <p>学内の観察地点で、写真札を1枚ずつそろえよう。</p>
    <small>${save ? "完走すると、集めた中から1種類を野帳に残せます。" : "試合後は写真を見返せます。普段の野帳には記録しません。"}</small></div>`;
  return `<div class="tag-intro" aria-live="polite">
    <div data-about="normal">${chase(false)}<p>タッチで<b>鬼を交代</b>。逃げた時間とタッチ、集めた札の合計点で勝負！</p></div>
    <div data-about="grow">${chase(true)}<p>捕まった人も<b>鬼の仲間</b>に。札と逃走、タッチにボーナスを加えた総得点で勝負！</p></div>
  </div>`;
}

export function firstPlay(hunt, touch, invited = false, roomNumber = false) {
  const run = touch ? '<i class="trail-swipe">'+icon("point")+'</i>' : '<i class="trail-keys">W<br>A S D</i>';
  return pictureSteps([
    [scenePrint(hunt?"hunt":"tag"), invited?"友達の部屋に参加":"ひとりで練習", invited?(roomNumber?"部屋番号を入力":"合言葉を入力"):"受付で選ぶ"],
    [scenePrint("walk",run), touch?"なぞって曲がる":"走る",touch?"自動で前進":"W A S D"],
    [scenePrint("field",'<i class="trail-marker">'+icon("leaf")+'</i>'), "札に近づく", "自動で集める"],
  ],"trail-move tag-lesson");
}

export function mapKey(hunt) {
  const entries = hunt ? [["other","相手"],["target","鳥・虫・植"],["bonus","加点札"]]
    : [["oni","鬼"],["other","逃げる人"],["card","札"]];
  return `<div class="tag-map-key">
    <span><i class="mk-self"></i>自分</span>
    ${entries.map(([key,name])=>`<span><i class="mk-${key}"></i>${name}</span>`).join("")}
  </div>`;
}

import {canShowPhoto} from "./tag-review.js";
import {canvasPhoto} from "../../walk/walk-photos.js";
import { icon } from "../../ui/icons.js";

export function durationLabel(seconds) {
  return Math.floor(seconds / 60) + "分" + (seconds % 60 ? seconds % 60 + "秒" : "");
}

const reasons = {
  time: "時間になりました",
  caught: "全員が鬼になりました",
  alone: "対戦相手が退出しました",
  disband: "参加者が減ったため試合を終えます",
};

// 秒読みは練習と対戦の時計に従う。演出の長さや端末の描画速度で出発時刻をずらさない。
export function createScenes(hud) {
  const scene = document.createElement("div");
  scene.className = "tag-scene";
  scene.hidden = true;
  scene.translate = false;
  scene.setAttribute("role", "status");
  scene.innerHTML = `<div class="tag-cover">
    <div class="tag-ribbon">${icon("leaf")}<span></span></div>
    <strong></strong><div class="tag-cue"></div><div class="tag-goal-preview"></div><small></small>
  </div>`;
  hud.after(scene);
  const label = scene.querySelector("span"), title = scene.querySelector("strong");
  const cue = scene.querySelector(".tag-cue"), tip = scene.querySelector("small");
  const brief=scene.querySelector(".tag-goal-preview");
  let timer;
  function clear() {
    clearTimeout(timer);
    scene.hidden = true;
    hud.classList.remove("tag-waiting");
  }
  function setCue(text) {
    const stamp = document.createElement("b");
    stamp.textContent = text;
    cue.replaceChildren(stamp);
  }
  function show(state) {
    clearTimeout(timer);
    if(state!=="prep")brief.replaceChildren();
    scene.dataset.scene = state;
    scene.hidden = false;
    hud.classList.toggle("tag-waiting", state !== "go");
  }
  function begin({rule, area, duration, prep, targets=[]}) {
    brief.replaceChildren();
    for(const card of targets){
      const item=document.createElement("span");
      item.dataset.index=card.target;
      item.textContent=card.masked ? "目標"+card.target : card.record.name;
      if(canShowPhoto(card)){
        const img=new Image();
        img.crossOrigin="anonymous";img.alt="";img.onerror=()=>{img.remove();item.classList.add("no-photo");};
        img.src=canvasPhoto(card.record.photo);
        item.prepend(img);
      }else item.classList.add("no-photo");
      brief.append(item);
    }
    label.textContent = area.label + "　" + durationLabel(duration);
    title.textContent = rule === "hunt" ? "生き物争奪戦" : "生き物収集鬼ごっこ";
    tip.textContent = rule === "hunt" ? "鳥・昆虫・植物でひと組" :
      (rule === "grow" ? "増え鬼" : "通常戦") + "　目標の3種を集めよう";
    setCue(Math.ceil(prep/1000));
    show("prep");
  }
  function tick(n) {
    if (cue.textContent !== String(n)) setCue(n);
  }
  function go() {
    setCue("開始！");
    show("go");
    timer = setTimeout(clear, 750);
  }
  function end(reason) {
    tip.textContent = reasons[reason] || "成績を見てみよう";
    setCue(reason === "alone" || reason === "disband" ? "終了" : "終了！");
    show("end");
  }
  return { begin, tick, go, end, clear };
}

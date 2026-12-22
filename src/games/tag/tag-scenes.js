import {AREAS} from "./tag-areas.js";
import {drawAreaPreview} from "./tag-map.js";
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
export function createScenes(hud, touch) {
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
  const reminder=hud.querySelector(".tag-targets");
  const reveal=document.createElement("div");
  reveal.className="tag-reveal";
  scene.append(reveal);
  let timer,opening;
  function showOpening(n){
    if(!opening)return;
    const {area,rule,players,onis,self,terrain,draw,ban}=opening;
    const phase=n>8?"draw":n>5?"map":n>3?"role":"";
    if(scene.dataset.opening===phase)return;
    scene.dataset.opening=phase;
    reveal.replaceChildren();
    if(!phase)return;
    const title=document.createElement("b"),note=document.createElement("span");
    const image=new Image();
    const places=Object.keys(AREAS);
    image.alt="";
    image.src="assets/ui/venue-"+places.indexOf(area.id)+".webp";
    if(phase==="draw"){
      title.textContent="会場抽選";
      note.textContent=ban&&places.includes(ban)?AREAS[ban].label+"を投票で除外":"今回の会場は…";
      const cards=document.createElement("div");
      cards.className="tag-draw-cards";
      for(const id of opening.candidates){
        const photo=new Image();
        photo.src="assets/ui/venue-"+places.indexOf(id)+".webp";
        photo.alt=AREAS[id].label;
        photo.className=id===area.id?"chosen":id===ban?"excluded":"";
        const tile=document.createElement("div"),caption=document.createElement("small");
        caption.textContent=id==="central"?"中央館":id==="southwest"?"南西":id==="north"?"北の圃場":"全域";
        tile.append(photo,caption);
        cards.append(tile);
      }
      reveal.append(title,cards,note);
    }else if(phase==="map"){
      title.textContent=area.label;
      note.textContent=(draw?"抽選で決定　":"")+players.length+"人　"+durationLabel(opening.duration);
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=280;
      drawAreaPreview(canvas,terrain,area);
      const view=document.createElement("div");
      view.className="tag-panorama";
      view.append(image,canvas);
      reveal.append(title,view,note);
    }else{
      const hunt=rule==="hunt",it=onis.includes(self);
      title.textContent=hunt?"生き物争奪戦":it?"あなたは鬼":"あなたは逃走者";
      const names=players.filter(p=>onis.includes(p.id)&&p.id!==self).map(p=>p.name);
      note.textContent=hunt?"鳥・昆虫・植物を集めて、ひと組にしよう":names.length?
        (it?"仲間の鬼　":"最初の鬼　")+names.slice(0,3).join("、")+(names.length>3?" ほか"+(names.length-3)+"人":""):"札を集めてから追いかけよう";
      const mark=document.createElement("div");
      mark.innerHTML=(hunt?["bird","bug","leaf"]:it?["paw"]:["run"]).map(k=>icon(k)).join("");
      reveal.append(title,mark,note);
    }
  }
  function clear() {
    clearTimeout(timer);
    opening=null;delete scene.dataset.opening;reveal.replaceChildren();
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
  function begin(options) {
    const {rule,area,duration,prep,targets=[],course}=options;
    opening=!course&&prep>=8000?options:null;
    brief.replaceChildren();
    reminder.replaceChildren();
    for(const card of targets){
      const item=document.createElement("span");
      item.dataset.index=card.target;
      const name=card.masked ? "目標"+card.target : card.record.name;
      item.textContent=name;
      item.setAttribute("aria-label",card.target+"　"+name);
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
    if(course){title.textContent=course.title;tip.textContent=course.goal;}
    else tip.append(document.createElement("br"), touch ? "自動で前進。景色をなぞって曲がろう" : "Wで前進。マウスで向きを変えよう");
    setCue(Math.ceil(prep/1000));
    show("prep");
    showOpening(Math.ceil(prep/1000));
  }
  function tick(n) {
    showOpening(n);
    if(n>3 && opening)return;
    if (cue.textContent !== String(n)) setCue(n);
  }
  function go() {
    showOpening(0);
    setCue("開始！");
    // 秒読みの写真と番号を再利用し、途中で得点を開いたときも同じ3種を見せる。
    reminder.replaceChildren(...brief.children);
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

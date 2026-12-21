import { illustration } from "../ui/field-art.js";
import { icon } from "../ui/icons.js";
import { scenePrint } from "../ui/trail-guide.js";
import { choiceKey } from "../ui/choice-focus.js";
import { lessonLock } from "./walk-lessons.js";

// 練習自体の順番、到達判定、解放条件は walkLessons と同じものを使う。
const sections={
  basics:["はじめの一枚と依頼","walk"],
  collect:["野帳を使いこなす","book"],
  pace:["歩き方と相棒","buddy"],
  places:["構内を歩いて探す","board"],
  tag:["みんなで遊ぶ","team"],
  field:["観察・しぐさ・撮影","forest"],
  jump:["野帳のごほうび","campus"],
};
const art={
  basics:"leaf",book:"book",quest:"quest",collect:"album",remember:"photo",points:"gift",research:"compare",together:"friends",
  pace:"boot",buddy:"buddy",flight:"fly",tour:"compass",places:"sign",map:"map",observe:"lens",tag:"glove",hunt:"card",
  field:"notes",wildlife:"songbird",portrait:"camera",keys:"monitor",jump:"boot",web:"tree",
};

export function lessonIndex(chapters,ledger,status,active){
  const achieved=id=>ledger.done[id]||id==="basics"&&status.reported;
  const done=list=>list.filter(c=>achieved(c.id)).length;
  const started=id=>Number.isInteger(ledger.at[id])&&!lessonLock(id,status);
  const groups=[];
  for(const lesson of chapters){
    if(sections[lesson.id])groups.push({id:lesson.id,list:[]});
    groups.at(-1).list.push(lesson);
  }
  const row=c=>{
    const lock=lessonLock(c.id,status);
    const note=lock?icon("lock")+lock:
      started(c.id)?(c.id==="basics"?"続きから":`続き ${ledger.at[c.id]+1}/${c.steps.length}`):
      achieved(c.id)?icon("check")+" もう一度":"";
    return `<button type="button" data-lesson="${c.id}" ${lock?"disabled":started(c.id)?"data-resume":""}>
      ${illustration(art[c.id])}<b>${c.title}</b>${note?`<small>${note}</small>`:'<i aria-hidden="true"></i>'}</button>`;
  };
  const group=({id,list})=>{
    const [label,photo]=sections[id];
    const open=list.some(c=>started(c.id)||c.id===active)||id==="basics"&&!active;
    return `<details data-practice="${id}" ${id==="collect"?'class="wi-pages"':""} ${open?"open":""}>
      <summary>${scenePrint(photo)}<b>${label}</b><small>${done(list)} / ${list.length}</small></summary>
      ${list.map(row).join("")}</details>`;
  };
  const count=done(chapters);
  const intro=status.reported||status.legacy?"好きな練習を選んでね。「あとで」で中断しても、続きから始められるよ。":
    "並木で写真を一枚見つけて、わたしに見せてね。次は野帳を開こう。";
  return `<header><button type="button" class="wi-back">${icon("back")}戻る</button>
      <span class="sg-portrait" aria-hidden="true"></span><h2 id="wi-title">シオリさんと練習</h2>
      <button type="button" class="wi-close" aria-label="閉じる">${icon("close")}</button></header>
    <div class="wi-tools"><span class="wi-stamp">${icon("leaf")}達成 ${count} / ${chapters.length}</span>
      <progress aria-hidden="true" value="${count}" max="${chapters.length}"></progress>
      <button type="button" class="wi-all">すべて開く</button></div>
    <div class="wi-body"><p>${intro}</p>${groups.map(group).join("")}</div>`;
}

export function bindLessonIndex(menu,active){
  const sections=Array.from(menu.querySelectorAll("details"));
  const toggle=menu.querySelector(".wi-all");
  const update=()=>{
    toggle.textContent=sections.every(el=>el.open)?"たたむ":"すべて開く";
  };
  for(const el of sections)el.ontoggle=update;
  toggle.onclick=()=>{
    const open=sections.some(el=>!el.open);
    for(const el of sections)el.open=open;
    if(!open)menu.querySelector(".wi-body").scrollTop=0;
    update();
  };
  update();
  menu.onkeydown=e=>{
    e.stopPropagation();
    if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
    const section=e.target.closest("details");
    if(section&&(e.code==="ArrowLeft"||e.code==="ArrowRight")){
      e.preventDefault();
      const summary=section.querySelector("summary");
      if(e.code==="ArrowLeft"){summary.focus();section.open=false;}
      else if(!section.open)section.open=true;
      else if(e.target===summary)section.querySelector("button:enabled")?.focus();
      return;
    }
    if(e.code==="ArrowUp"||e.code==="ArrowDown"){
      e.preventDefault();
      const links=Array.from(menu.querySelectorAll("summary,button:enabled")).filter(b=>b.getClientRects().length);
      links[links.indexOf(e.target)+(e.code==="ArrowDown"?1:-1)]?.focus();
      return;
    }
    choiceKey(menu,e);
  };
  const target=active&&menu.querySelector('[data-lesson="'+active+'"]:enabled');
  if(target)target.focus();
  else menu.querySelector(".wi-body").scrollTop=0;
}

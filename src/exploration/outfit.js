import {fieldOf,FIELD_NAMES,TITLES} from "./records.js";
import {row,button,actions,back,choose,heading,help,esc,figure,empty} from "./elements.js";
import {obtained} from "./collections.js";

import {spines as SPINES,clasps as CLASPS} from "../progress/paper-stock.js";
export function unlocked(c) {
  return c.gathered>=3 || c.compared>0 || c.recognized>=2;
}
export function fieldStyle(k) {
  return ({Aves:"bird",Insecta:"bug",Plantae:"leaf",Fungi:"mushroom",Mammalia:"paw",
    Arachnida:"spider",Amphibia:"frog",Reptilia:"snake",Mollusca:"snail",Actinopterygii:"drop",Other:"book"})[k] || "leaf";
}
export function createOutfit(ctx) {
  const {state,archive,study,read,save,refresh,notice}=ctx;
  const reportChoices=()=>Object.values(state.reports).map(v=>archive.item(v?.id)).filter(o=>o && obtained(ctx.book(),o.name));
  const option=()=>state.thread.startsWith("s.") ? archive.item(state.reports[state.thread.slice(2)]?.id) : null;
  function thread() {
    if(state.thread.startsWith("c."))return ctx.completionMark?.(state.thread.slice(2))||null;
    const o=option();
    if (o) return {key:o.taxonId,word:o.name,glyph:fieldStyle(fieldOf(o))};
    const k=state.thread;
    if (Object.hasOwn(TITLES,k)) return {key:k,word:FIELD_NAMES[k],glyph:fieldStyle(k)};
    return null;
  }
  function title(){
    return Object.hasOwn(TITLES,state.title)?TITLES[state.title]:"";
  }
  function attrs({pattern,spine,clasp}=state.binding){
    return (Object.hasOwn(TITLES,pattern)?` data-pattern="${pattern}"`:"")+
      (Object.hasOwn(SPINES,spine)?` data-spine="${spine}"`:"")+
      (Object.hasOwn(CLASPS,clasp)?` data-clasp="${clasp}"`:"");
  }
  function sew(name){
    if(!ctx.completionMark?.(name)||ctx.preview()||ctx.ui.walk?.event)return false;
    const key="c."+name;
    state.thread=state.thread===key?"":key;
    save();apply();
    ctx.ui.showToast(state.thread?name+"のワッペンをかばんに付けました":"ワッペンを外しました",2100);
    return true;
  }
  function design(binding){
    if(ctx.preview()||ctx.ui.walk?.event)return false;
    state.binding={...binding};
    save();
    ctx.stampAction?.("binding");
    return true;
  }
  function preview(el){
    const swatch=el.querySelector(".wx-swatch");
    if(!swatch)return;
    for(const key of ["pattern","spine","clasp"]){
      const v=read(key);
      if (v)swatch.dataset[key]=v; else delete swatch.dataset[key];
    }
  }
  function page(){
    const all=study.scores();
    const learned=Object.keys(TITLES).filter(k=>all[k].example && unlocked(all[k]));
    const pictures=Object.keys(TITLES).filter(k=>all[k].example);
    const chosen=archive.item(state.growth[state.title]) || archive.item(all[state.title]?.example);
    const straps=reportChoices(), example=option(), b=state.binding;
    const completed=ctx.completedPages?.().map(name=>["c."+name,name+"のワッペン"])||[];
    const available=pictures.length>0;
    const base=[["","なし"]];
    return `${back("rank","ランクへ")}${heading("野帳と旅の装い","outfit")}
      ${help("ひとつの分野で、三種を登録、一組を比較、写真クイズで二種を正解。このうちどれかで肩書きと刺繍が使えます。")}
      ${heading("調査員の肩書き","person")}
      ${learned.length || state.title?`${choose("名札","title",[...base,...learned.map(k=>[k,TITLES[k]])],state.title)}
        ${help("オンラインの名札と野帳の表紙に添えます。試合の強さは変わりません。")}
        ${actions(button("wear-title","","名札を替える","primary"))}
        ${title() && chosen?`<details><summary>「${esc(title())}」のきっかけ</summary>${figure(chosen)}</details>`:""}`:
        row("go","study/growth","成長帳を見る","今の分野ごとの記録","chart")}
      ${heading("かばんと鞍の刺繍","paw")}
      ${help("相棒をそばに呼んで報告すると、その生き物の名前を縫い込めるよ。リュックがないときは小さなポーチに付きます。")}
      ${completed.length||straps.length||learned.length||state.thread?`${choose("縫い取り","thread",[...base,...completed,...straps.map(o=>["s."+o.name,o.name]),...learned.map(k=>[k,FIELD_NAMES[k]+"のしるし"])],state.thread)}
        ${actions(button("wear-thread","","刺繍を替える","primary"))}
        ${example?`<details><summary>相棒と報告した一枚</summary>${figure(example)}</details>`:""}`:empty("まず一緒に一種報告してみよう。")}
      ${heading("野帳の装丁","book")}
      ${available?`<div class="wx-swatch"${attrs()} aria-hidden="true"><span class="wx-cover-texture"><i></i></span>いきもの散歩</div>
        ${choose("地模様","pattern",[...base,...pictures.map(k=>[k,FIELD_NAMES[k]+"の柄"])],b.pattern)}
        ${choose("背の色","spine",[...base,...Object.entries(SPINES)],b.spine)}
        ${choose("留め具","clasp",[...base,...Object.entries(CLASPS)],b.clasp)}
        ${actions(button("wear-binding","","装丁を保存して表紙へ","primary"))}`:empty("図鑑に一種残すと装丁を選べます。")}`;
  }
  function report(o) {
    if(!o || !archive.item(o.id) || !ctx.ui.withBuddy?.() || ctx.preview() || ctx.ui.walk?.event)return;
    if(!state.reports[o.name]) {
      state.reports[o.name]={id:o.id,at:Date.now()};
      save();
      ctx.ui.showToast("相棒と報告した "+o.name+" の刺繍が使えるよ。野帳の「ランク」へ",3000);
    }
  }
  function milestone(o) {
    const k=fieldOf(o);
    if (!o || state.growth[k] || ctx.preview())return;
    const c=study.scores()[k];
    if (unlocked(c) && c.example) {state.growth[k]=archive.item(o.id)?.id||c.example;save();}
  }
  function action(cmd) {
    if (cmd==="wear-binding") {
      if(design({...state.binding,pattern:read("pattern"),spine:read("spine"),clasp:read("clasp")}))return ctx.open("cover");
      return;
    }
    if (cmd==="wear-title") {
      const k=read("title");
      if(k && (!Object.hasOwn(TITLES,k)||!unlocked(study.scores()[k])))return;
      state.title=k;
    }
    if (cmd==="wear-thread")state.thread=read("thread");
    save();apply();refresh();notice(cmd==="wear-title"?"肩書きを替えました。":"刺繍を替えました。");
  }
  function apply(){
    ctx.ui.setStitch?.(thread(),ctx.preview()?"":state.title,ctx.preview());
  }
  return {page,attrs,preview,report,apply,action,thread,title,milestone,sew,design,
    get binding(){return {...state.binding};},
    patterns(){
      const scores=study.scores();
      return Object.keys(TITLES).filter(k=>scores[k]?.example).map(k=>[k,FIELD_NAMES[k]+"の柄",fieldStyle(k)]);
    }};
}

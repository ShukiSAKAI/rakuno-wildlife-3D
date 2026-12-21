import {heading,help,actions,button,back,photo,figure,choose,options,empty,attr,credit,esc,dateLabel} from "./elements.js";
import {nameMatches,obtained} from "./collections.js";
import {fieldOf,monthOf} from "./records.js";
import { scenePrint, pictureSteps } from "../ui/trail-guide.js";
import { t } from "../locale/i18n.js";
import { illustration } from "../ui/field-art.js";

const pickIndex=ctx=>Number.isInteger(ctx.replace) && ctx.replace>=0 && ctx.replace<ctx.state.pages.length ? ctx.replace : ctx.state.pages.length;
const next=ctx=>ctx.state.pages.map(ctx.archive.item);
const ready=ctx=>Object.keys(ctx.book()).filter(n=>obtained(ctx.book(),n)).length;
const guideBack=()=>back("go","十種の編集へ","study/ten");
const provenance=(o,ctx)=>ctx.place(o)+(monthOf(o)?" ・ "+monthOf(o)+"月":"");

function thumbnail(ctx,o) {
  if(!o)return empty("該当する種がありません。名前を短くするか、分野を変えてみよう。");
  return `<div class="wx-specimen">
    <button type="button" ${attr("zoom",o.id)}>${photo(o)}</button>
    <span><b>${esc(o.name)}</b><small>${esc(provenance(o,ctx))}</small>${credit(o)}</span>
  </div>`;
}
function album(ctx) {
  const index=Number(ctx.value);
  const o=next(ctx)[index];
  return guideBack()+heading((index+1)+" / 10　"+(o?o.name:"空きページ"),"grad")+
    (o?figure(o,provenance(o,ctx))+actions(button("map",o.id,"地図で見る"),button("species",o.id,"この種のページ")):empty("今は表示できない写真です。"))+
    actions(index>0?button("readPage",index-1,"前の一枚"):"",index<9?button("readPage",index+1,"次の一枚","primary"):button("go","study/ten","読み終える","primary"));
}
function recordPicker(ctx,o) {
  if(!o)return "";
  const records=ctx.archive.of(o.name);
  if(records.length<=1)return "";
  return choose("写真の観察日","pageRecord",records.map((r,i)=>[r.id,(i+1)+"　"+dateLabel(r.date)]),o.id);
}

export function createGuide(ctx,candidates,fields){
  const {read,state,archive,save,notice,go,refresh}=ctx;
  let list=[];
  function editPage(){
    const left=150-ready(ctx);
    if (left>0) return `<div class="wx-milestone">${scenePrint("book")}<div><strong>${t("{n}種",{n:(150-left)+" / 150"})}</strong>
        <progress aria-hidden="true" max="150" value="${150-left}"></progress>${t("あと{n}種で編集できます",{n:left})}</div></div>`+
      help("自分の野帳に150種を登録したら、初めて来た人に見せたい生き物で学内案内を作ろう。")+
      pictureSteps([
        [scenePrint("forest"),"十種を選ぶ","見せたい順に"],
        [scenePrint("campus"),"場所と月を確かめる","学内の記録から"],
        [scenePrint("book"),"一冊にまとめる","一枚ずつ読む"],
      ]);
    const pages=next(ctx),pick=pickIndex(ctx),chosen=pages[pick];
    const count=pages.filter(Boolean).length;
    list=pick===10?[]:candidates(ctx).filter(o=>!pages.some((x,i)=>i!==pick && x?.name===o.name)).sort((a,b)=>a.name.localeCompare(b.name,"ja"));
    const first=chosen||list[0];
    const editing=pick<pages.length;
    const tourHead=`<div class="wx-tour-head">${illustration(editing?"pencil":count===10?"book":"map")}
      <div><b>${editing?(pick+1)+"ページ目を入れ替える":count===10?"一冊、完成！":count+" / 10 種"}</b>
      <div aria-hidden="true">${Array.from({length:10},(_,i)=>`<i class="${i===pick?"here":pages[i]?"done":""}"></i>`).join("")}</div>
      </div></div>`;
    return tourHead+(editing?"":count===10?actions(button("readPage",0,"一枚ずつ読む","primary"),button("go","study/projects/thesis","卒業研究へ"))
        :help("あと"+(10-count)+"種。後輩に見せたい順に並べよう。"+(count<pages.length?"表示できない写真は入れ替えられます。":"")))+
      (pick<10?`<div class="wx-page-edit">
        <label class="wx-select">和名で探す<input type="search" data-wx-input="pageQuery" maxlength="40" placeholder="ひらがなでも"></label>
        ${choose("分野","pageField",[["all","すべて"],...fields(ctx)],"all")}
        ${choose((pick+1)+"ページ目","pageSpecies",list.map(o=>[o.id,o.name]),first?.id)}
        <div data-wx-record>${recordPicker(ctx,first)}</div>
        <div data-wx-preview aria-live="polite">${thumbnail(ctx,first)}</div>
        ${actions(button("addPage","",pick<pages.length?"このページを入れ替える":"一枚加える","primary",first?"":"disabled"),pick<pages.length?button("cancelPage","","やめる"):"")}
      </div>`:"")+
      pages.map((o,i)=>`<article class="wx-article"><small>${i+1} / 10</small>
        ${o?thumbnail(ctx,o):empty("今は表示できない写真です。")}
        ${actions(button("editPage",i,"入れ替える"),i?button("upPage",i,"前に移す"):"",o?button("map",o.id,"地図へ"):"")}</article>`).join("");
  }
  function input(el){
    const form=el.closest(".wx-page-edit");
    if(!form)return;
    const select=form.querySelector('[data-wx-input="pageSpecies"]'),field=read("pageField"),key=el.dataset.wxInput;
    if(key==="pageQuery"||key==="pageField"){
      const q=read("pageQuery"),prev=select.value;
      select.innerHTML=options(list.filter(o=>(field==="all"||fieldOf(o)===field)&&nameMatches(o.name,q)).map(o=>[o.id,o.name]),prev);
      select.disabled=!select.options.length;
    }
    const o=archive.item(Number(key==="pageRecord"?el.value:select.value));
    if(key!=="pageRecord")form.querySelector("[data-wx-record]").innerHTML=recordPicker(ctx,o);
    form.querySelector("[data-wx-preview]").innerHTML=thumbnail(ctx,o);
    form.querySelector('[data-wx="addPage"]').disabled=!o;
  }
  function action(cmd,v){
    if(cmd==="readPage" && state.pages.length===10 && Number(v)>=0 && Number(v)<10)return go("study/album",Number(v));
    if(cmd==="editPage" || cmd==="cancelPage"){ctx.replace=cmd==="editPage"?Number(v):null;return go("study/ten");}
    if(cmd==="upPage"){
      const i=Number(v);
      if(i<=0 || i>=state.pages.length)return;
      [state.pages[i-1],state.pages[i]]=[state.pages[i],state.pages[i-1]];
      if (ctx.replace===i)ctx.replace--;
      else if(ctx.replace===i-1)ctx.replace++;
      save();return refresh();
    }
    if(cmd==="addPage"){
      const o=archive.item(Number(read("pageRecord")||read("pageSpecies")));
      if (!o || !obtained(ctx.book(),o.name) || ready(ctx)<150)return;
      const i=pickIndex(ctx);
      if (i>9 || state.pages.some((id,j)=>i!==j && archive.item(id)?.name===o.name)) return notice("ほかの種を選んでください。");
      state.pages[i]=o.id;ctx.replace=null;save();go("study/ten");
      if(state.pages.length<10)notice((i+1)+"ページ目に"+o.name+"を入れました。");
    }
  }
  return {editPage,input,action,album:()=>album(ctx)};
}

import {icon} from "../ui/icons.js";
import {illustration} from "../ui/field-art.js";
import {photoSize} from "../walk/walk-photos.js";
import {askConfirm} from "../ui/confirm.js";
import {esc,credit,photo,dateLabel,photoSource} from "../exploration/elements.js";
import {dateInJapan,monthOf} from "../exploration/records.js";
import {albumLimit,pageLimit,leaflets} from "../progress/leaflets.js";
import {volumes,volumeOf} from "../progress/field-index.js";
import {districtAt} from "../map/districts.js";
import {lineage} from "./field-shelf.js";
import {pageOf,wirePager} from "./book-reader.js";

const action=(name,label,extra="")=>`<button type="button" data-lf="${name}" ${extra}>${label}</button>`;
const muted=message=>`<p class="lf-note">${esc(message)}</p>`;
const thumb=o=>`<span class="lf-thumb fb-frame">${icon("photo")}${o?photo(o):""}</span>`;
const source=o=>o?`<small translate="no" class="lf-source">${photoSource(o)}</small>`:"";
const info=o=>!o?"いまは写真を表示できません。":dateLabel(o.date)+"　"+place(o);
const place=o=>!o.moved&&!o.obscured&&districtAt(o.x,o.z)?.short||"学内";
const caption=a=>a&&a.length?`<span class="lf-sum">${new Set(a.map(o=>o.name)).size}種・${a.length}枚</span>`:"";

function table(books,canGuide){
  const choices=books.find(),keys=books.list();
  const covers=keys.map(key=>{
    const content=books.rows(key),images=content.map(r=>r.o).filter(Boolean);
    return `<article>${action("edit",thumb(images[0])+`<span><b>${esc(books.title(key))}</b><small>${content.length}枚　見せる写真 ${books.rows(key,true).length}枚</small></span>`+illustration("book"),`data-key="${key}"`)}
      ${source(images[0])}</article>`;
  });
  return `<div class="lf-top"><h3>${illustration("album")}旅のアルバム</h3>${caption(choices)}</div>
    ${keys.length?`<div class="lf-again"><h4>自分の冊子　${keys.length}冊</h4>
      ${choices.length&&keys.length<albumLimit?action("pick",icon("plus")+" 新しい冊子",'class="primary"'):""}</div>
      <div class="lf-books">${covers.join("")}</div>`:""}
    <div class="lf-intro">
    ${choices.length&&!keys.length?`<div class="lf-samples">${choices.slice(0,3).map(o=>`<div>${thumb(o)}<b>${esc(o.name)}</b>${source(o)}</div>`).join("")}</div>`:""}
    ${!choices.length?muted("写真を見つけて報告すると、ここでアルバムを作れます。"):
      !keys.length?muted("同じ木の春と冬、似た鳥の横顔。好きな順に写真を並べよう。"):""}
    ${choices.length?keys.length<albumLimit?(keys.length?"":action("pick",icon("plus")+" 写真を選んで一冊作る",'class="primary"')):
      muted("作れるのは"+albumLimit+"冊までです。今ある冊子に写真を足せます。"):action("book","写真図鑑へ")}
    ${muted(canGuide?"集めた写真を小さな図鑑としても読めます。":"野帳に150種登録すると、小さな図鑑も作れます。")}
    </div>`;
}
const nameInput=text=>`<label class="lf-name">題名<textarea rows="1" maxlength="24" autocomplete="off" data-lf-name placeholder="わたしのアルバム">${esc(text)}</textarea></label>`;
function picker(state,books){
  const current=books.get(state.key);
  return `<div class="lf-top"><h3>${illustration("photo")}${current?esc(books.title(state.key)):"写真を選ぶ"}</h3></div>
    ${current?"":nameInput(state.title)}
    <div class="lf-search"><input type="search" data-lf-query value="${esc(state.query)}" aria-label="和名や学名で絞る" placeholder="和名や学名で絞る">
      ${action("star",icon("heart")+" お気に入り",`aria-pressed="${state.star}"`)}</div>
    <div class="lf-choose"></div><div class="lf-collect" aria-live="polite"></div>`;
}

function editor(key,books,canGuide){
  const volume=books.get(key),rows=books.rows(key),shown=books.rows(key,true).length;
  const count=rows.filter(r=>r.o).length;
  return `<div class="lf-top"><h3>${illustration("book")}${esc(books.title(key))}</h3><span class="lf-sum">${rows.length} / ${pageLimit}枚</span></div>
    <details class="lf-retitle"><summary>題名を変える</summary><div>${nameInput(decodeURIComponent(volume.title))}${action("retitle","決定")}</div></details>
    <div class="lf-read">
      ${action("read",icon("book")+" 冊子を読む",`class="primary" ${count?"":"disabled"}`)}
      ${canGuide?action("guide",icon("leaf")+" 小さな図鑑",count?"":"disabled"):""}
      ${action("pick",icon("plus")+" 写真を足す",rows.length<pageLimit?"":"disabled")}
    </div>
    ${muted("見せたいページに印を付けると、この端末でその写真だけを開けます。題名、メモ、登録日は自分だけに見えます。")}
    ${action("showcase",illustration("friends")+"人に見せる　"+shown+"枚",`class="lf-showcase" ${shown?"":"disabled"}`)}
    <div class="lf-sort">${rows.map(({o,i,show})=>`<article>
      <div class="lf-entry">${action("zoom",thumb(o),`data-at="${i}" aria-label="${i+1}枚目を拡大" ${o?"":"disabled"}`)}
        <div><b>${i+1}　${esc(o?.name||"お休み中の一枚")}</b><small>${esc(info(o))}</small>${source(o)}</div>
      </div>
      <div class="lf-tools">${action("show",icon(show&&o?"check":"plus")+" 見せる",`data-at="${i}" aria-pressed="${!!o&&show}" ${!o?"disabled":""}`)}
      ${action("before","前へ",`data-at="${i}" ${i?"":"disabled"}`)}
      ${action("after","後へ",`data-at="${i}" ${i<rows.length-1?"":"disabled"}`)}
      ${action("remove","外す",`data-at="${i}"`)}</div></article>`).join("")}</div>
    ${action("erase","この冊子を削除する",'class="lf-erase"')}`;
}
function prompt(o,next){
  if(next?.name===o.name&&monthOf(next)!==monthOf(o))return "次は別の月の一枚。変わったところと、変わらないところは？";
  if(next&&next.name!==o.name&&place(next)===place(o)&&place(o)!=="学内")return "次も同じあたりの一枚。背景に共通するものはあるかな？";
  return monthOf(o)?monthOf(o)+"月に撮られた一枚。今度はどこから探し始めようか？":"この写真の、どこに最初に目が留まった？";
}
function reader(state,books,leaves,canGuide){
  const items=books.rows(state.key,state.share).filter(r=>r.o);
  if(!items.length)return muted("読める写真がありません。戻って写真を選び直してください。");
  const guide=canGuide&&state.guide;
  const i=state.at=Math.max(0,Math.min(state.at,items.length-1));
  const {o,i:slot}=items[i];
  const label=guide?"小さな図鑑":"散歩の振り返り";
  const personal=leaves.data.photos[o.id],time=dateInJapan(personal.t);
  const sourceDates=[...new Set(leaves.rows(o.name).map(monthOf).filter(Boolean))].sort((a,b)=>a-b);
  const lineageNames=lineage(o);
  const summary=guide?`<div class="lf-class"><b>${esc(volumes[volumeOf(o)])}</b>
    ${lineageNames.length?`<span>${esc(lineageNames.join(" › "))}</span>`:""}
    ${sourceDates.length?`<span>学内の記録　${sourceDates.map(m=>m+"月").join("・")}</span>`:""}</div>`:
    `<p class="lf-question">${esc(prompt(o,items[i+1]?.o))}</p>`;
  const own=state.share?"":(time?`<small>ゲームへの登録　${esc(dateLabel(time))}</small>`:"")+
    (leaves.read(o.name)?`<details><summary>自分のメモ</summary><p>${esc(leaves.read(o.name))}</p></details>`:"");
  const switcher=state.share&&canGuide?action("switch",guide?"振り返りへ":"小さな図鑑へ"):"";
  return `<div class="lf-top"><h3>${illustration(guide?"leaf":"book")}${esc(state.share?label:books.title(state.key))}</h3>${switcher}</div>
    <article class="lf-print">
      <div class="lf-window">${action("zoom",photo(o,{large:true}),`data-at="${slot}" aria-label="${esc(o.name)}の写真を拡大"`)}${credit(o)}</div>
      <div class="lf-text"><b>${esc(o.name)}</b>
        ${o.sci?`<i translate="no">${esc(o.sci)}</i>`:""}
        <div>観察　${esc(info(o))}</div>${summary}${own}</div>
    </article>
    <div class="lf-collect">
      ${action("page","前の一枚",`data-at="${i-1}" ${i?"":"disabled"}`)}
      <b>${i+1} / ${items.length}</b>
      ${action("page","次の一枚",`data-at="${i+1}" ${i+1<items.length?"":"disabled"}`)}
    </div>`;
}

export function choosePages(key="",query="",ids=[]){
  return {view:"choose",key,query,title:"",ids,star:false,page:0};
}
export function albumPages(root,state,ctx){
  const {leaves,visible,save,canGuide,move,edit:enabled}=ctx;
  const books=leaflets(leaves,visible,save);
  const {key}=state;
  if(key&&!books.get(key)){state.view="list";state.share=false;}
  const first=s=>root.querySelector(s);
  const changed=()=>first(".lf-top")&&!root.closest("[hidden]");
  if(!enabled){
    root.innerHTML=muted("アルバムは、ふだんの散歩で野帳を開いたときに作れます。");
    return;
  }
  root.innerHTML=state.view==="choose"?picker(state,books):
    state.view==="edit"?editor(key,books,canGuide):state.view==="read"?reader(state,books,leaves,canGuide):table(books,canGuide);
  const footer=first(".lf-collect");
  if(footer){
    const pane=document.createElement("div");
    pane.className="lf-leaves";
    while(root.firstChild!==footer)pane.append(root.firstChild);
    root.prepend(pane);
    root.classList.add("lf-with-controls");
  }
  root.addEventListener("error",e=>{
    const img=e.target;
    if(!img.matches?.("img.wx-pic"))return;
    if(!img.dataset.retry){
      const next=photoSize(img.src,img.src.includes("/small.")?"medium":"small");
      if(next!==img.src){img.dataset.retry="1";img.src=next;return;}
    }
    img.hidden=true;
    const b=img.closest("button");
    const frame=img.closest(".lf-thumb");
    if(frame){
      frame.setAttribute("role","img");
      frame.setAttribute("aria-label","写真を読み込めませんでした");
    }
    if(b?.dataset.lf==="zoom"){
      b.dataset.lf="retry";
      b.setAttribute("aria-label","写真を読み直す");
      b.innerHTML=icon("photo")+" 読み直す";
    }
  },true);

  const available=pageLimit-(books.get(key)?.pages.length||0);
  function basket(){
    for(const b of root.querySelectorAll('[data-lf="choose"]')){
      const n=state.ids.indexOf(+b.dataset.id);
      b.querySelector("em").textContent=n<0?"":n+1;
      b.setAttribute("aria-pressed",String(n>=0));
      b.disabled=n===-1&&state.ids.length>=available;
    }
    first(".lf-collect").innerHTML=`<b>${state.ids.length} / ${available}枚</b>${action("finish",key?"この順に足す":"この順で作る",
      `class="primary" ${state.ids.length?"":"disabled"}`)}`;
  }
  function results(reset=false){
    const all=books.find(state),dest=first(".lf-choose");
    const taken=new Set(books.get(key)?.pages.map(p=>p.id));
    const {rows,pager,page}=pageOf(all.filter(o=>!taken.has(o.id)),state.page,12);
    state.page=page;
    dest.innerHTML=rows.length?pager+`<div class="lf-grid">${rows.map(o=>`<article>
      ${action("choose",thumb(o)+`<em></em><b>${esc(o.name)}</b><small>${esc(dateLabel(o.date))}</small>`,`data-id="${o.id}"`)}
      ${source(o)}</article>`).join("")}</div>`+pager:
      muted("ここで足せる写真がありません。名前やお気に入りの絞り込みを変えてみてね。");
    wirePager(dest,next=>{state.page=next;results(true);});
    basket();
    if(reset)first(".lf-leaves").scrollTop=0;
  }
  if(state.view==="choose"){
    const q=first("[data-lf-query]");
    q.oninput=()=>{state.query=q.value;state.page=0;results();};
    const title=first("[data-lf-name]");
    if(title)title.oninput=()=>{state.title=title.value;};
    results();
  }
  root.addEventListener("click",async e=>{
    const b=e.target.closest("[data-lf]");
    if(!b||b.disabled||!root.contains(b)||!root.isConnected||root.closest("[hidden]"))return;
    e.stopPropagation();
    const {lf,at,id}=b.dataset;
    const pos=+at;
    if(lf==="book")return ctx.book();
    if(lf==="pick")return move(choosePages(key));
    if(lf==="edit")return move({view:"edit",key:b.dataset.key});
    if(lf==="read"||lf==="showcase"||lf==="guide"){
      return move({view:"read",key,guide:lf==="guide",share:lf==="showcase",at:0});
    }
    if(lf==="page")return move({...state,at:pos},true);
    if(lf==="switch")return move({...state,guide:!state.guide},true);
    if(lf==="retry")return move(state,true,(first(".lf-leaves")||root).scrollTop);
    if(lf==="zoom"){
      const o=books.rows(key,!!state.share).find(r=>r.i===pos)?.o;
      const pic=b.querySelector("img");
      if(pic&&o)return ctx.zoom(pic,o.name);
      return;
    }
    if(lf==="star"){
      state.star=!state.star;
      state.page=0;b.setAttribute("aria-pressed",String(state.star));return results();
    }
    if(lf==="choose"){
      const slot=state.ids.indexOf(+id);
      if(slot>=0)state.ids.splice(slot,1);
      else if(state.ids.length<available)state.ids.push(+id);
      return basket();
    }
    if(lf==="finish"){
      const saved=books.create(state.title,state.ids,key);
      if(!saved)return ctx.toast("追加できなかったので、写真を選び直してみてね。");
      if(key)return ctx.previous();
      return move({view:"edit",key:saved},true);
    }
    if(lf==="remove"||lf==="erase"){
      const remove=lf==="remove";
      const agreed=await askConfirm({title:remove?"この写真を冊子から外す？":"この冊子を削除する？",
        body:"野帳に登録した写真とメモは残ります。",ok:remove?"外す":"削除する",danger:true});
      if(!agreed||!root.isConnected||!changed())return;
    }
    const title=lf==="retitle"?first("[data-lf-name]").value:null;
    if(!books.edit(key,title==null?lf:"name",pos,title))return;
    if(lf==="erase")return ctx.previous();
    const step=lf==="after"?1:lf==="before"?-1:0;
    move({view:state.view,key},true,root.scrollTop,step?pos+step:null);
  });
}

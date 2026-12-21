// 野帳の表紙と先輩のカタログで同じ装丁を試す。交換と、表紙に使う決定は分ける。
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { askConfirm, confirming } from "../ui/confirm.js";
import { closeSheet } from "../ui/sheet.js";
import { photoLicense } from "../exploration/records.js";
import { esc, photoSource } from "../exploration/elements.js";
import { giftNote, owns, exchange, exchangeCopy } from "../progress/keepsakes.js";
import {goalButton} from "../ui/keepsake-goal.js";
import { bindingOf, neatTitle, chosenPaper, findPaper, paperSections, labels, paperShelves } from "../progress/paper-stock.js";
import { showWalkPhoto } from "../walk/walk-photos.js";

export function bookTrims(spec) {
  const ribbon=findPaper("ribbon",spec.ribbon);
  const tabs=["stamp","patch","sticker"].map(slot=>{
    const o=findPaper(slot,spec[slot]);
    return o?`<i class="bd-${slot}" style="--swatch:${o.tone}" title="${o.name}">${icon(o.glyph)}</i>`:"";
  }).join("");
  return (ribbon?`<i class="bd-ribbon" style="--swatch:${ribbon.tone}" aria-hidden="true"></i>`:"")+
    (tabs?`<div class="bd-trims">${tabs}</div>`:"");
}
export const bookAttrs=spec=>["fabric","frame","date"].map(slot=>
  findPaper(slot,spec[slot])?` data-${slot}="${spec[slot]}"`:"").join("");
const classes=(item,slot)=>slot==="fabric"?` data-fabric="${item.id}"`:"";
const note=(item,a)=>!item.gift&&!item.price?"":item.gift?
  (owns(a,item)?"記念品":giftNote(a,item.gift)):owns(a,item)?"持っている":item.price+"点";
const previous={fabric:"いつもの表紙",stock:"いつもの紙",frame:"白ふち",page:"挟まない"};
function choice(slot,item,a){
  const id=item.id;
  return `<button type="button" data-pick="${id}">
    <i style="--swatch:${item.tone||"#657667"}"${classes(item,slot)}>${icon(item.glyph||"close")}</i>
    <span>${esc(item.name)}<small>${esc(note(item,a))}</small></span>${icon("check")}</button>`;
}
const sectionArt={fabric:"book",ribbon:"notes",stock:"album",stamp:"stamp",title:"pencil"};
function windowHTML(record,zoom,x,y){
  const photo=!!photoLicense(record);
  return `<header class="bd-head">
    <button type="button" data-stop>${icon("back")}戻る</button>
    <b>野帳の装丁</b><strong></strong><button type="button" data-stop aria-label="閉じる">${icon("close")}</button>
    </header>
    <div class="bd-work">
      <section class="bd-left" aria-label="装丁の見本">
        <div class="bd-desk">
          <div class="fb-cover bd-mini">
            <span class="wx-cover-texture" aria-hidden="true"><i></i></span>
            <b class="bd-title" translate="no"></b>
            <div class="bd-photo">${icon("leaf")}${photo?`<img style="object-position:${x}% ${y}%;transform:scale(${zoom})" alt="${esc(record.name)}">`:""}</div>
            <span class="bd-sample"></span>
          </div>
          <div class="bd-leaf">
            ${icon("book")}
            <span>${esc(record?.name||"いきもの散歩")}</span>
            <time>${esc(record?.date||"観察日")}</time>
            <span class="bd-page"></span>
          </div>
        </div>
        ${photo?`<small translate="no">${photoSource(record)}（部分）</small>`:""}
      </section>
      <div class="bd-tools">
        <nav aria-label="装丁の種類">${paperSections.map(([name,[first]],i)=>`<button type="button" data-tab="${i}">${illustration(sectionArt[first])}${name}</button>`).join("")}</nav>
        <div class="bd-slots"></div>
        <div class="bd-options"></div>
      </div>
    </div>
    <footer class="bd-bottom">
      <span role="status"></span><button type="button" class="bd-undo">元に戻す</button>
      <button type="button" class="bd-ok"></button>
    </footer>`;
}

export function bindBook({outfit,a,title,cover,record,x,y,zoom,canVisit,names,ok,returnTo,key}) {
  if(document.querySelector("#bindery[open]"))return;
  const dlg=document.createElement("dialog");
  for(const ev of ["pointerdown","mousedown","touchstart","wheel"])dlg.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  dlg.id="bindery";
  dlg.setAttribute("aria-label","野帳の装丁");
  dlg.innerHTML=windowHTML(record,zoom,x,y);
  document.body.append(dlg);
  const $=s=>dlg.querySelector(s);
  const area=$(".bd-options"),submit=$(".bd-ok"),status=$("[role=status]");
  const ready=item=>owns(a,item);
  const start=bindingOf(outfit.binding,{canWear:ready});
  const draft={...start};
  const patterns=outfit.patterns().map(([id,name,glyph])=>({id,name,glyph}));
  const paid=()=>chosenPaper(draft).filter(o=>!ready(o));
  let slot="fabric",tab=0,busy=false;
  function pickSlot(next){
    slot=next;
    tab=paperSections.findIndex(([,slots])=>slots.includes(slot));
    for(const b of dlg.querySelectorAll("[data-tab]"))b.setAttribute("aria-pressed",+b.dataset.tab===tab);
    const slots=paperSections[tab][1];
    $(".bd-slots").innerHTML=slots.length>1?slots.map(id=>
      `<button type="button" data-slot="${id}" aria-pressed="${slot===id}">${labels[id]}</button>`).join(""):"";
    area.dataset.slot=slot;
    area.scrollTop=0;
    if(slot==="title"){
      area.innerHTML=`<label>野帳の名前<input type="text" maxlength="18" autocomplete="off" placeholder="${esc(title)}" value="${esc(draft.title)}"></label>
        <p>この端末の野帳だけに入ります。空欄にすると、元の名前に戻ります。</p>`;
      $("input").oninput=e=>{draft.title=neatTitle(e.target.value);refresh();};
    }else if(slot==="page"){
      area.innerHTML=`<label>表紙からすぐ開ける一種<input type="search" autocomplete="off" placeholder="登録した名前で探す"></label>
        <div class="bd-pages"></div>`;
      const list=names();
      const paint=()=>{
        const search=$("input").value.trim().normalize("NFKC").replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
        const options=list.filter(({name})=>name.normalize("NFKC").includes(search));
        $(".bd-pages").innerHTML=`<button type="button" data-page="">しおりを外す</button>`+
          options.slice(0,40).map(({name,loved})=>`<button type="button" data-page="${esc(name)}">${icon(loved?"heart":"book")}${esc(name)}${icon("check")}</button>`).join("")+
          (options.length>40?"<p>名前を入れると、続きを絞り込めます。</p>":!options.length?`<p>${list.length?"当てはまる名前がありません。":"生き物を登録すると選べます。"}</p>`:"");
        refresh();
      };
      $("input").oninput=paint;
      paint();
    }else {
      const items=slot==="pattern"?patterns:paperShelves[slot];
      area.innerHTML=choice(slot,{id:"",name:previous[slot]||"なし"},a)+items.map(item=>choice(slot,item,a)).join("")+
        (!items.length?"<p>最初の一種を登録すると地模様を選べます。</p>":"");
    }
    refresh();
  }
  function preview(){
    const mini=$(".bd-mini");
    mini.className="fb-cover bd-mini fb-cover-"+(draft.fabric?"custom":cover);
    for(const key of ["fabric","spine","clasp","pattern","frame","date","stock"]){
      const node=key==="date"||key==="stock"?$(".bd-leaf"):mini;
      if(draft[key])node.dataset[key]=draft[key];else delete node.dataset[key];
    }
    $(".bd-title").textContent=draft.title||title;
    $(".bd-sample").innerHTML=bookTrims(draft);
    $(".bd-page").textContent=draft.page&&canVisit(draft.page)?"しおり　"+draft.page:"";
  }
  function refresh(message){
    preview();
    $(".bd-head strong").textContent="調査 "+a.points+"点";
    const value=draft[slot]||"";
    for(const b of area.querySelectorAll("[data-pick],[data-page]"))b.setAttribute("aria-pressed",(b.dataset.pick??b.dataset.page)===value);
    const missing=paid();
    const item=missing.find(o=>o.slot===slot)||missing[0];
    const enough=item&&item.price&&item.price<=a.points;
    const hint=!ok()?"見本と体験会では保存できません":!item?"装丁はいつでも替えられます":item.gift?giftNote(a,item.gift):enough?"交換してから表紙に使えます":"あと"+(item.price-a.points)+"点で交換できます";
    status.textContent=message||(item?item.name+"　":"")+hint;
    submit.textContent=!item?"この装丁にする":item.slot!==slot?"未入手の品へ":item.gift?"記念品":item.price+"点で交換";
    submit.disabled=!ok()||!!item&&item.slot===slot&&!enough;
    submit.classList.toggle("bd-buy",!!item);
    $(".bd-bottom .wish-pick")?.remove();
    const goal=goalButton(a,item,ok,()=>{
      refresh();
      $(".bd-bottom .wish-pick")?.focus({preventScroll:true});
    });
    if(goal)status.after(goal);
    $(".bd-undo").disabled=(start[slot]||"")===value;
  }
  function leave(saved){
    if(busy||confirming()||!dlg.open)return;
    closeSheet(dlg,()=>{
      dlg.close();
      dlg.remove();
      returnTo(saved);
    });
  }
  dlg.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="Escape"){e.preventDefault();if(!e.repeat)leave(false);}
    if(e.key==="Enter"&&e.target.tagName==="INPUT"&&!e.isComposing){e.preventDefault();e.target.blur();}
  });
  dlg.oncancel=e=>{e.preventDefault();leave(false);};
  dlg.onclick=e=>{
    e.stopPropagation();
    const b=e.target.closest("button");
    if(!b||busy||dlg.classList.contains("closing"))return;
    const d=b.dataset;
    if("stop" in d)return leave(false);
    if("tab" in d)return pickSlot(paperSections[+d.tab][1][0]);
    if(d.slot)return pickSlot(d.slot);
    if("pick" in d||"page" in d){
      draft[slot]=d.pick??d.page;
      refresh();
    }
  };
  $(".bd-undo").onclick=()=>{draft[slot]=start[slot]||"";pickSlot(slot);};
  submit.onclick=async()=>{
    if(!ok()||busy||dlg.classList.contains("closing"))return;
    const missing=paid(),item=missing.find(o=>o.slot===slot)||missing[0];
    if(!item){
      const next=bindingOf(draft,{canWear:ready});
      if(!next.page||next.page===start.page||canVisit(next.page))leave(outfit.design(next));
      return;
    }
    if(item.slot!==slot)return pickSlot(item.slot);
    if(!item.price||item.price>a.points)return;
    busy=true;
    try{
      if(await askConfirm(exchangeCopy(a,item))&&dlg.open&&ok()&&exchange(a,item.key)){
        const y=area.scrollTop;
        pickSlot(slot);
        area.scrollTop=y;
        refresh(item.name+"と交換しました。");
      }
    }finally{busy=false;}
  };
  const first=key&&Object.values(paperShelves).flat().find(o=>o.key===key);
  if(first)draft[first.slot]=first.id;
  pickSlot(first?.slot||slot);
  dlg.showModal();
  if(first)area.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest"});
  const img=$(".bd-photo img");
  if(img){
    const frame=img.closest(".bd-photo");
    img.onload=()=>{
      img.hidden=false;
      img.classList.add("ready");
      frame.querySelector(".bd-missing")?.remove();
    };
    img.onerror=()=>{
      img.hidden=true;
      if(!frame.querySelector(".bd-missing")) frame.insertAdjacentHTML("beforeend",'<span class="bd-missing">写真を表示できません</span>');
    };
    showWalkPhoto(img,record.photo,"medium");
  }
}

// 試着は自分だけに見える。散歩の見た目や他の人への通知は「着替える」の一回だけ。
import { icon } from "../ui/icons.js";
import { outfitPrint } from "../ui/trail-guide.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { getLanguage, optionName, t } from "../locale/i18n.js";
import { fittingNotes, outfitsBySeason } from "../progress/wardrobe-record.js";
import { exchange, exchangeCopy, giftNote, owns } from "../progress/keepsakes.js";
import {goalButton} from "../ui/keepsake-goal.js";
import { decodeLook, encodeLook, LOOK_PARTS, AVATAR_STYLES } from "./models.js";
import { makeStills } from "./stills.js";
import { allPatterns, openTrunk } from "./studio.js";
import { fittingRoom, filters, swatches, savedRows } from "./fitting-page.js";
import { sections, slotTitle, heading, ident, fit, fabrics, recolor, outfitGroup } from "./fitting.js";

export function createAvatarEditor(api) {
  const el=document.createElement("dialog");
  el.id="wardrobe";
  el.setAttribute("aria-labelledby","wd-title");
  document.body.append(el);
  const $=s=>el.querySelector(s);
  for(const ev of ["click","pointerdown","mousedown","touchstart","wheel"])
    el.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  let base,look,openedStyle,notes,a,levels,stills,busy,focus;
  let tab,slot,group,filter,mode,before,angle,returnTo,shop;
  const code=()=>encodeLook(base,look);
  const owned=item=>item.unlock ? (levels[item.unlock.track]||0)>=item.unlock.level : owns(a,item);
  const wearable=item=>api.dev || owned(item);
  const clothing=LOOK_PARTS.outfit.filter(item=>!item.legacy);
  const combined=()=>[...new Set(Object.entries(look).map(([k,i])=>LOOK_PARTS[k][i]))];
  const missing=()=>combined().filter(o=>!wearable(o));
  const condition=o=>o.price?o.price+"点で交換":o.gift?giftNote(a,o.gift):o.unlock?
    getLanguage()==="ja"?api.badgeName(o.unlock.track,o.unlock.level)+"で着られる":t("バッジの条件を満たすと着られます"):"";
  function display(){
    const scene=$(".wd-preview");
    const canvas=$(".wd-photo canvas"),ctx=canvas.getContext("2d");
    const photo=stills.take(before?openedStyle:code(),angle);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(photo,0,0);
    scene.classList.toggle("comparing",before);
    $(".wd-before").setAttribute("aria-pressed",String(before));
    $(".wd-before").textContent=before?"試着に戻す":"変更前を見る";
    $(".wd-before").disabled=!before&&code()===openedStyle;
    $(".wd-reset").disabled=code()===openedStyle;
    scene.querySelectorAll("[data-angle]").forEach(b=>b.setAttribute("aria-pressed",String(angle===+b.dataset.angle)));
    const item=LOOK_PARTS[slot][look[slot]];
    const id=ident(slot,look[slot]);
    const title=slotTitle[slot];
    const name=optionName(item.name,title,look[slot]+1);
    $(".wd-picked strong").textContent=before?"いまの服":name;
    $(".wd-star").setAttribute("aria-pressed",String(notes.stars.has(id)));
    $(".wd-star").disabled=before;
    $(".wd-legend").textContent=before?"変更前を表示中":item===LOOK_PARTS.outfit[look.outfit]?
      [outfitGroup(item),AVATAR_STYLES[base].name].join("　"):title+"　"+LOOK_PARTS.outfit[look.outfit].name;
    const n=clothing.filter(owned).length;
    const count=`衣装 ${n}/${clothing.length}着`;
    $(".wd-count").textContent=shop&&a ? `調査ポイント ${a.points}点\n${count}` : `${count}　${Math.floor(n*100/clothing.length)}%`;
    const unavailable=missing();
    const target=before?null:!owned(item)?item:unavailable[0];
    const ok=$(".wd-ok"),note=$(".wd-trying");
    ok.disabled=!before&&!!unavailable.length;
    ok.textContent=before?"試着に戻す":unavailable.length?"試着中":"着替える";
    note.hidden=!target;
    note.replaceChildren();
    if(!target)return;
    const canBuy=target.price && api.canBuy();
    const shortage=target.price-a.points;
    const label=document.createElement("span");
    label.textContent=(api.dev?"開発用　":"")+(target!==item?target.name+"　":"")+
      (target.price&&!canBuy?"通常の散歩で交換できます":canBuy?"所持 "+a.points+"点"+(shortage>0?"　あと"+shortage+"点":""):condition(target));
    note.append(label);
    const goal=goalButton(a,target,()=>!busy&&api.canBuy()&&api.honours()===a,()=>{
      display();
      note.querySelector(".wish-pick")?.focus({preventScroll:true});
    });
    if(goal)note.append(goal);
    if(canBuy){
      const button=document.createElement("button");
      button.className="wd-buy";
      button.textContent=target.price+"点で交換";
      button.disabled=shortage>0;
      button.onclick=async()=>{
        if(busy||!api.canBuy())return;
        busy=true;
        try {
          if(await askConfirm(exchangeCopy(a,target)) && el.open && api.canBuy() && api.honours()===a && exchange(a,target.key)){
            api.showToast(target.name+"と交換しました",1600);
            paint(false);
          }
        } finally {busy=false;}
      };
      note.append(button);
    }
  }
  function paint(reset=true,follow=false) {
    el.querySelectorAll(".wd-tabs button").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.tab===tab)));
    if(reset)$(".wd-filters").innerHTML=filters({tab,slot,group,filter,mode});
    const panel=$(".wd-options"),top=panel.scrollTop;
    panel.innerHTML=swatches({slot,group,filter,look,notes,owned,condition});
    panel.scrollTop=reset?0:top;
    const selected=panel.querySelector(".on");
    if(follow&&selected) {
      const box=panel.getBoundingClientRect(),rect=selected.getBoundingClientRect();
      if(rect.top<box.top ||rect.bottom>box.bottom)panel.scrollTop+=rect.top-box.top-6;
    }
    display();
  }
  function pick(i) {
    fit(look,slot,i,mode,wearable);
    if(slot==="stitch")angle=1;
    else if(slot==="back"||slot==="hat"&&LOOK_PARTS[slot][i].id.startsWith("ribbon-"))angle=2;
    else if(slot==="pin"||slot==="glasses"||slot==="face")angle=0;
    before=false;
    // 不要な一覧の作り直しを避け、スクロール位置とキー操作の焦点を保つ。
    for(const b of el.querySelectorAll(".wd-grid button[data-i]")){
      const on=+b.dataset.i===i;
      b.classList.toggle("on",on);
      b.setAttribute("aria-pressed",String(on));
    }
    display();
  }
  function focusSlot(key,selectedFilter="all") {
    slot=key;
    tab=heading(slot);
    group="";
    filter=selectedFilter;
    before=false;
  }
  function load(style){
    ({base,look}=decodeLook(style));
    angle=0;
    focusSlot("outfit");
    paint(true,true);
  }
  function resetView(){
    const zoom=el.classList.toggle("wd-expanded");
    $(".wd-photo").setAttribute("aria-label",zoom?"一覧に戻る":"試着を大きく見る");
    $(".wd-zoom").innerHTML=icon(zoom?"minus":"plus");
  }
  function openPresets(){
    const dlg=$(".wd-preset-dialog"), form=$(".wd-preset-form"),status=$(".wd-preset-status");
    const seasonal=$(".wd-seasons"),list=$(".wd-preset-list");
    const draw=()=>savedRows(notes,s=>decodeLook(s).look,seasonal,list);
    const keys=Object.keys(outfitsBySeason);
    function changed(ok,word){
      draw();
      status.textContent=ok?word:"保存できませんでした。空き容量を確かめてください。";
    }
    function choose(style){dlg.close();load(style);}
    $(".wd-base").value=base;
    $("[data-apply]").onclick=()=>choose($(".wd-base").value);
    form.reset();
    status.textContent="";
    form.onsubmit=e=>{
      e.preventDefault();
      const name=form.elements.namedItem("title").value.trim();
      if(!name)return;
      if(notes.presets.some(e=>e.title===name)){
        status.textContent="同じ名前があります。別の名前を付けてください。";
        return;
      }
      changed(notes.add(name,code()),"コーデを保存しました。");
      form.reset();
    };
    const select=async e=>{
      const b=e.target.closest("button");
      if(!b||busy)return;
      const index=[...e.currentTarget.children].indexOf(b.closest("li"));
      const k=e.currentTarget===list?null:keys[index],entry=notes.presets[index];
      const style=k?notes.seasons[k]:entry.style;
      if(b.hasAttribute("data-saved"))return choose(style);
      busy=true;
      try{
        if(k){
          const name=outfitsBySeason[k]+"の一着";
          if(style&&!await askConfirm({title:name+"を入れ替えますか？",body:"前の組み合わせは今の試着で上書きされます。",ok:"入れ替える"}))return;
          changed(notes.season(k,code()),name+"を保存しました。");
        }else if(await askConfirm(confirmCopy("deleteOutfit",{name:entry.title})))changed(notes.remove(entry),"コーデを削除しました。");
      }finally{busy=false;}
    };
    list.onclick=seasonal.onclick=select;
    draw();
    dlg.showModal();
    dlg.scrollTop=0;
  }
  function bind(){
    $(".wd-back").onclick=$(".wd-close").onclick=requestClose;
    $(".wd-ok").onclick=()=>{if(before){before=false;display();}else save();};
    $(".wd-save").onclick=save;
    $(".wd-discard").onclick=close;
    $(".wd-presets").onclick=openPresets;
    $(".wd-photo").onclick=resetView;
    $(".wd-before").onclick=()=>{before=!before;display();};
    $(".wd-reset").onclick=()=>load(openedStyle);
    $(".wd-random").onclick=()=>{
      const choices=clothing.filter(wearable);
      const item=choices[Math.floor(Math.random()*choices.length)];
      fit(look,"outfit",LOOK_PARTS.outfit.indexOf(item),"set",wearable);
      focusSlot("outfit");
      angle=0;
      paint(true,true);
    };
    $(".wd-star").onclick=()=>{
      notes.toggle(ident(slot,look[slot]));
      paint(false);
    };
    for(const b of el.querySelectorAll("[data-close]"))b.onclick=()=>b.closest("dialog").close();
    for(const b of el.querySelectorAll("[data-angle]"))b.onclick=()=>{angle=+b.dataset.angle;display();};
    for(const b of el.querySelectorAll("[data-tab]"))b.onclick=()=>{
      const parts=Object.keys(sections[+b.dataset.tab][1]);
      const reserve=filter==="shop"?parts.find(s=>LOOK_PARTS[s].some(o=>o.price)):null;
      const key=reserve||parts[0];
      if(+b.dataset.tab===tab&&slot===key&&!group)return;
      focusSlot(key,reserve?"shop":"all");
      angle=0;
      paint();
    };
    $(".wd-filters").onchange=({target})=>{
      if(target.matches(".wd-filter"))filter=target.value;
      else if(target.matches(".wd-mode")){mode=target.value;return;}
      else{
        if(target.value.startsWith("@")){slot=target.value.slice(1);group="";}
        else{slot="outfit";group=target.value;}
        if(filter==="shop"&&!LOOK_PARTS[slot].some(o=>o.price))filter="all";
      }
      before=false;
      paint();
    };
    $(".wd-options").onclick=e=>{
      const b=e.target.closest("button");
      if(!b)return;
      if(b.hasAttribute("data-clear")){filter="all";paint();}
      else if(b.hasAttribute("data-preset")){
        recolor(look,fabrics(look.outfit)[+b.dataset.preset],wearable);
        before=false;
        paint(false);
      } else if(b.dataset.key===slot)pick(+b.dataset.i);
    };
  }
  function open(preview){
    if(el.open)return;
    a=api.honours();
    levels=api.badgeLevels();
    notes=fittingNotes();
    returnTo=preview?.returnTo;
    focus=document.activeElement;
    shop=!!preview?.shop;
    const initial=decodeLook(api.getStyle());
    openedStyle=encodeLook(initial.base,initial.look);
    ({base,look}=typeof preview==="string"&&Object.hasOwn(AVATAR_STYLES,preview)?decodeLook(preview):initial);
    mode="set";
    angle=0;
    busy=false;
    focusSlot("outfit",shop?"shop":"all");
    if(preview?.key){
      const s=preview.key.split(".")[0];
      const i=Object.hasOwn(LOOK_PARTS,s)?LOOK_PARTS[s].findIndex(o=>o.key===preview.key):-1;
      if(i>=0){
        focusSlot(s);
        fit(look,s,i,"set",wearable);
        if(s==="stitch"||s==="back")angle=s==="stitch"?1:2;
      }
    }
    el.classList.remove("wd-expanded");
    const visit=stills=makeStills(api.renderer);
    el.innerHTML=fittingRoom(shop);
    const body=$(".wd-body"),footer=$(".wd-foot");
    function finishOpen(){
      if(stills!==visit)return;
      // 窓ごと描き直すと、読み込みを待つ間に乗った照準も一緒に消える。
      $(".wd-unpack")?.remove();
      body.hidden=footer.hidden=false;
      bind();
      if(!el.open)el.showModal();
      else $(".wd-back").focus({preventScroll:true});
      paint(true,!shop||!!preview?.key);
    }
    if(allPatterns())return finishOpen();
    body.hidden=footer.hidden=true;
    body.insertAdjacentHTML("beforebegin",`<div class="wd-unpack"><span role="status"></span>
      <button type="button" hidden>もう一度読み込む</button></div>`);
    const retry=$(".wd-unpack button"), hint=$(".wd-unpack span");
    const unpack=async()=>{
      hint.textContent="服を用意しています…";
      retry.hidden=true;
      const ok=await openTrunk(true);
      if(stills!==visit)return;
      if(ok)return finishOpen();
      hint.textContent="服を読み込めませんでした。通信を確認してください。";
      retry.hidden=false;
    };
    retry.onclick=unpack;
    $(".wd-close").onclick=$(".wd-back").onclick=close;
    el.showModal();
    unpack();
  }
  function close(){
    if(!el.open)return;
    $(".wd-confirm[open]")?.close();
    el.close();
    stills.release();
    stills=null;
    el.replaceChildren();
    if(focus?.isConnected&&focus.matches("button,[tabindex]"))focus.focus({preventScroll:true});
    returnTo?.();
    returnTo=focus=notes=a=null;
  }
  function requestClose(){
    if(busy)return;
    if($(".wd-unpack"))return close();
    if($(".wd-confirm[open]"))return $(".wd-confirm[open]").close();
    if(el.classList.contains("wd-expanded"))return resetView();
    if(code()===openedStyle)return close();
    const locked=!!missing().length;
    $(".wd-save").disabled=locked;
    $(".wd-locked").hidden=!locked;
    $(".wd-confirm[role=alertdialog]").showModal();
  }
  function save(){
    if(busy||missing().length)return;
    const changed=code()!==openedStyle;
    if(changed)api.setStyle(code());
    close();
    if(changed)api.showToast("着替えました",1600);
  }
  el.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key!=="Escape")return;
    e.preventDefault();
    if(!e.repeat)requestClose();
  });
  el.addEventListener("cancel",e=>{
    if(e.target!==el)return;
    e.preventDefault();requestClose();
  });
  function showExamples(windowEl, motionButton) {
    if (windowEl.childElementCount) return;
    // 設定と同じ見本を使う。小さな一覧のために別の描画画面を開かない。
    const strip = document.createElement("div");
    strip.className = "startup-outfit-strip";
    const cards = document.createElement("div");
    cards.className = "startup-outfit-cards";
    for (const [id, style] of Object.entries(AVATAR_STYLES)) {
      const card = document.createElement("figure");
      const picture = new Image(152, 220);
      picture.src = outfitPrint(id);
      picture.alt = t(style.outfit);
      const caption = document.createElement("figcaption");
      caption.textContent = t(style.name);
      card.append(picture, caption);
      cards.append(card);
    }
    const repeated = cards.cloneNode(true);
    repeated.setAttribute("aria-hidden", "true");
    strip.append(cards, repeated);
    windowEl.append(strip);
    motionButton.hidden = false;
    motionButton.onclick = () => {
      const paused = windowEl.classList.toggle("paused");
      motionButton.textContent = paused ? "動きを再開" : "動きを止める";
    };
  }
  return { open, close, showExamples, get isOpen() { return el.open; } };
}

// バッジの段階 level（track）で、新しく着られるようになるものの名前
export function unlocksAt(track, level) {
  return Object.values(LOOK_PARTS).flat().filter((item, i, all) => item.unlock && item.unlock.track === track && item.unlock.level === level && all.indexOf(item) === i)
    .map((item) => (item.c ? `${item.name}の色` : item.name));
}

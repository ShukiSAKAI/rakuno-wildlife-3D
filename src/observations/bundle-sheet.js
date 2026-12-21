import {icon,illustratedIcon} from "../ui/icons.js";
import {closeSheet,resetSheet,swipeToClose} from "../ui/sheet.js";
import {esc,credits,dateLabel} from "../exploration/elements.js";
import {pictureRights} from "../exploration/records.js";
import {fanSlots} from "./marker-plan.js";

// 指でめくる段階と、写真を開いて観察する段階を分ける。名前を伏せるときは読み上げでも漏らさない。
export function createBundleSheet({opened,closed,inspect,state,label,visible,touch,near}) {
  const panel=document.createElement("section");
  panel.className="sheet";
  panel.id="pin-stack";panel.hidden=true;
  panel.setAttribute("role","dialog");panel.setAttribute("aria-label","近くの写真を選ぶ");
  panel.innerHTML=`<header><button type="button" class="paper-prev">${icon("back")} 戻る</button>
    <b>この場所の写真</b><output></output>
    <button type="button" class="stack-close" aria-label="閉じる">${icon("close")}</button></header>
    <div class="stack-pages">
    <div class="stack-desk">
      <button type="button" class="stack-left" aria-label="前の写真"><i aria-hidden="true"></i></button>
      <div class="stack-fan"></div>
      <button type="button" class="stack-right" aria-label="次の写真"><i aria-hidden="true"></i></button>
    </div>
    <div class="stack-name" aria-live="polite"></div>
    <p>${touch?"左右になぞって選べます":"ホイールか左右キーで選べます"}</p>
    <div class="stack-source"></div>
    </div>
    <button type="button" class="stack-look">${illustratedIcon("photo")} この写真を開く${touch?"":"<kbd>Enter</kbd>"}</button>`;
  document.body.append(panel);
  const find=s=>panel.querySelector(s);
  const fan=find(".stack-fan");
  let cards=[],index=0,start,gestureEnd=0,last=0,lastInput=0,delta=0,direction=0;
  const active=()=>!panel.hidden&&!panel.classList.contains("closing");
  function close(){
    if(closeSheet(panel,()=>{cards=[];fan.replaceChildren();}))closed();
  }
  function choose(){
    if(!active())return;
    const item=cards[index], list=cards, scroll=find(".stack-pages").scrollTop;
    const sources=!!find(".stack-source details[open]");
    close();
    if(visible(item))inspect(item,()=>{
      // 選んだ順を保つ。記録の絞り込みが変わった後の写真は出さない。
      const remaining=list.filter(visible);
      if(!remaining.includes(item)||!open(remaining,item))return false;
      if(sources)find(".stack-source details")?.setAttribute("open","");
      find(".stack-pages").scrollTop=scroll;
      return true;
    });
  }
  function render(){
    find("output").textContent=(index+1)+" / "+cards.length;
    const shown=fanSlots(cards.length,index);
    const here=cards[index];
    fan.innerHTML=shown.map(i=>{
      const item=cards[i],s=state(item),name=label(item);
      const photo=pictureRights(item) ? `<img src="${esc(item.photo)}" alt="" draggable="false" decoding="async">` : "";
      const side=i===index?0:cards.length===2?1-2*index:shown.indexOf(i)-1;
      return `<button type="button" class="stack-card${s?.active?" requested":""}" data-slot="${i}" data-side="${side}"
          aria-label="${esc(name)}" aria-pressed="${i===index}">
        <span class="stack-image">${icon("photo")}${photo}</span>
        <span class="stack-stamp">${s?.active?icon("quest")+" 依頼":s?.stamp?icon("check")+" "+s.stamp:
          s?.eligible?"未収集":"参考記録"}</span></button>`;
    }).join("");
    for (const img of fan.querySelectorAll("img")){
      const fallback=()=>{
        img.parentElement?.classList.add("unavailable");
        img.remove();
      };
      img.addEventListener("error",fallback,{once:true});
      if(img.complete&&!img.naturalWidth)fallback();
    }
    for(const b of fan.querySelectorAll("button"))b.onclick=e=>{
      e.stopPropagation();
      if(performance.now()<gestureEnd)return;
      if(+b.dataset.slot===index)choose();
      else {index=+b.dataset.slot;render();}
    };
    find(".stack-name").innerHTML=`<b>${esc(label(here))}</b><small>${dateLabel(here.date)} の記録${near(here)?"":" ・ 下見"}</small>`;
    find(".stack-source").innerHTML=credits(shown.map(i=>cards[i]),pictureRights);
  }
  function turn(step){
    if(!active() || cards.length===0)return;
    const focus=fan.contains(document.activeElement);
    index=(index+step+cards.length)%cards.length;
    render();
    if(focus)fan.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  find(".stack-close").onclick=find(".paper-prev").onclick=close;
  find(".stack-look").onclick=choose;
  find(".stack-left").onclick=()=>turn(-1);
  find(".stack-right").onclick=()=>turn(1);
  fan.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="mouse")start={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  fan.addEventListener("pointercancel",()=>{start=null;});
  fan.addEventListener("pointerup",e=>{
    if(e.pointerId!==start?.id)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    start=null;
    if(Math.abs(dx)<26 || Math.abs(dx)<Math.abs(dy)*1.3)return;
    gestureEnd=performance.now()+350;
    turn(dx<0?1:-1);
  });
  // 写真の出典を開いたときだけ、ホイール本来の縦スクロールを優先。
  function wheel(e) {
    if(!active() || find("details[open]"))return false;
    if(e.cancelable)e.preventDefault();
    const amount=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    const now=performance.now();
    if(now-lastInput>240||Math.sign(amount)!==direction)delta=0;
    lastInput=now;
    direction=Math.sign(amount);
    delta+=amount*(e.deltaMode===0?1:40);
    if(Math.abs(delta)>=42&&now-last>130){
      delta=0;last=now;turn(direction);
    }
    return true;
  }
  function handle(e) {
    if(!active())return false;
    if(e.altKey||e.ctrlKey||e.metaKey||e.code==="Tab")return true;
    if((e.code==="Enter"||e.code==="Space")&&panel.contains(e.target)&&e.target.closest("button,summary,a"))return true;
    if(e.code==="Escape"||e.code==="Backspace")close();
    else if(e.code==="ArrowLeft"||e.code==="ArrowRight")turn(e.code==="ArrowLeft"?-1:1);
    else if(e.code==="Enter"&&!e.repeat)choose();
    e.preventDefault();
    return true;
  }
  function open(list,selected){
    if(!list||list.length<2)return false;
    cards=list.slice();index=Math.max(0,cards.indexOf(selected));start=null;last=lastInput=delta=direction=gestureEnd=0;
    resetSheet(panel);panel.hidden=false;
    find(".stack-pages").scrollTop=0;
    render();
    opened();
    if(!touch)find(".stack-look").focus({preventScroll:true});
    return true;
  }
  for(const name of ["pointerdown","mousedown","click","touchstart"]) panel.addEventListener(name,e=>e.stopPropagation(),{passive:true});
  swipeToClose(panel,"header",close);
  return {open,close,handle,wheel,get active(){return active();},el:panel};
}

import { icon } from "./icons.js";
import { illustration } from "./field-art.js";
import { choiceKey } from "./choice-focus.js";
import { closeSheet, resetSheet, swipeToClose } from "./sheet.js";

// タイトルと散歩から同じ資料を開く。閉じたら直前に選んだ入口へ戻す。
export function referenceDialog(el,kind,title,mark,content){
  const label=kind+"-title";
  el.classList.add("sheet","reference");
  el.setAttribute("aria-labelledby",label);
  el.innerHTML=`<header class="${kind}-head">
    <button type="button" class="paper-prev">${icon("back")}戻る</button>
    <h2 id="${label}">${illustration(mark)}${title}</h2>
    <button type="button" class="${kind}-close" aria-label="閉じる">${icon("close")}</button>
  </header>${content}`;
  let origin;
  function close(){
    if(!el.open)return;
    closeSheet(el,()=>{
      el.close();
      if(origin?.isConnected)origin.focus({preventScroll:true});
    });
  }
  el.oncancel=e=>{e.preventDefault();close();};
  el.onkeydown=e=>{e.stopPropagation();choiceKey(el,e);};
  el.querySelectorAll("header button").forEach(button=>button.onclick=close);
  el.addEventListener("click",e=>{
    if(e.target!==el)return;
    const r=el.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  for(const type of ["click","pointerdown","mousedown","touchstart","wheel"]){
    el.addEventListener(type,e=>e.stopPropagation(),{passive:true});
  }
  swipeToClose(el,"header",close);
  return button=>{
    if(el.open)return;
    origin=button;
    resetSheet(el);
    el.hidden=false;
    el.showModal();
    el.querySelector(".reference-body").scrollTop=0;
  };
}

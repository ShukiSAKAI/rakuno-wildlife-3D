import {skyNames} from "./air-tricks.js";
import {icon} from "../ui/icons.js";

// 左手の補助ボタンだけを切り替える。跳ぶ・糸・移動スティックはいつでも同じ位置。
export function createAirPad(root,action) {
  const symbols={dive:"land",glide:"bird",dash:"run",lift:"jump",hold:"pause",tools:"bird"};
  const controls={},body=document.body;
  let open=false,last="";
  for(const [id,symbol] of Object.entries(symbols)) {
    const b=document.createElement("button");
    b.id="t-sky-"+id;b.type="button";b.className="sky-key";b.hidden=true;
    b.innerHTML=icon(symbol)+'<small class="t-lab"></small>';
    root.append(b);
    b.onclick=e=>{
      e.stopPropagation();
      if(id==="tools"){
        open=!open;last="";
        update();
      }else action(id);
      b.blur();
    };
    controls[id]=b;
  }
  let input=null;
  function update(state=input) {
    input=state;
    const {enabled,power,grounded,mode}=state;
    const show=enabled&&!!power.dive;
    if(!show)open=false;
    const key=[open,show,power.dash,power.glide,power.lift,power.hold,power.leap,grounded,mode].join("-");
    if(last===key)return;
    last=key;
    body.classList.toggle("sky-open",open);
    for(const [id,b] of Object.entries(controls)){
      const trigger=id==="tools",current=id==="lift"&&grounded&&power.leap?"leap":id;
      b.hidden=trigger?!show:!open||!power[id];
      const name=trigger?open?"戻す":"空の技":skyNames[current];
      b.querySelector("small").textContent=name;
      b.setAttribute("aria-label",trigger?open?"散歩のボタンに戻す":"空の技を開く":name);
      if(trigger)b.setAttribute("aria-expanded",String(open));
      else {
        b.classList.toggle("on",mode===id);
        if(id!=="lift"&&id!=="dash")b.setAttribute("aria-pressed",String(mode===id));
        b.classList.toggle("sky-wait",grounded&&current!=="leap");
      }
    }
  }
  return {update};
}

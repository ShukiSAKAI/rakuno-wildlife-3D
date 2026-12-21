import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";

export const LENS_UNLOCK=15;
export const lensPower=n=>Number.isFinite(n)?Math.max(2,Math.min(10,n)):2;
const headings=["北","北東","東","南東","南","南西","西","北西"];
export const compassName=yaw=>headings[(Math.round(-yaw*4/Math.PI)%8+8)%8];

// 光学倍率は散歩中のカメラの引き具合と分ける。視野角だけを変え、記録や当たり判定に触れない。
export function binoculars({camera,head,controls,touch,prepare,restore,toast,search}) {
  const panel=document.createElement("section");
  panel.id="walk-scope";
  panel.hidden=true;
  panel.setAttribute("aria-label","双眼鏡で下見");
  panel.innerHTML=`<div class="lens-field" aria-hidden="true"><i></i></div>
    <div class="lens-caption">${illustration('watch')} 双眼鏡 <span>下見</span></div>
    <div class="lens-bearing">${icon('compass')} <b></b></div>
    <span class="lens-sighting"></span>
    <div class="lens-foot"><div class="lens-steps">
      <button type="button" aria-label="倍率を下げる">${icon('minus')}</button>
      <output aria-label="倍率" aria-live="off">2倍</output>
      <button type="button" aria-label="倍率を上げる">${icon('plus')}</button>
      <button type="button" aria-label="双眼鏡をしまう">${icon('back')} しまう</button>
    </div><small>${touch?"なぞって見回す　指を広げて拡大":"ホイールで倍率を調整　Bでしまう"}</small></div>`;
  document.body.append(panel);
  const trigger=document.getElementById('t-lens');
  const key=document.getElementById('walk-lens-key');
  const [minus,plus,back]=panel.querySelectorAll("button");
  const value=panel.querySelector("output");
  const heading=panel.querySelector(".lens-bearing b");
  const sighting=panel.querySelector(".lens-sighting");
  function aim(yaw,distance) {
    const dir=compassName(yaw);
    if(heading.textContent!==dir)heading.textContent=dir;
    const hint=distance==null?"":distance>30?"目印まで 約"+Math.round(distance)+"m":"しまって写真を開こう";
    if(sighting.textContent!==hint)sighting.textContent=hint;
  }
  const scan=document.createElement("button");
  scan.type="button";scan.className="lens-scan";scan.hidden=true;
  panel.append(scan);
  let saved=null, power=2, unlocked=false,scanOn=false;
  function displaySearch(reset=false){
    if(!scanOn)return;
    const found=reset?null:search?.();
    const hint=reset?"未収集を探す":!found?"近くの未収集なし":compassName(found.yaw)+(found.close?"・すぐ近く":"の方角");
    scan.replaceChildren();
    if(!touch)scan.append(Object.assign(document.createElement("kbd"),{textContent:"R"}));
    scan.insertAdjacentHTML("beforeend",icon(reset?"search":"compass"));
    scan.append(document.createTextNode(hint));
    scan.setAttribute("aria-pressed",String(!reset));
  }
  scan.onclick=()=>displaySearch(scan.getAttribute("aria-pressed")==="true");
  function adjust(amount) {
    if(!saved)return;
    power=lensPower(amount);
    camera.zoom=saved.zoom*power;
    camera.updateProjectionMatrix();
    controls.pointerSpeed=saved.speed/power;
    value.value=Number(power.toFixed(1))+"倍";
    minus.disabled=power<=2;plus.disabled=power>=10;
  }
  function open(){
    if(saved)return;
    if(!unlocked){toast("野帳に15種登録すると双眼鏡が使えます。");return;}
    const pose=prepare();
    if(pose==null)return;
    saved={look:head.quaternion.clone(),zoom:camera.zoom,speed:controls.pointerSpeed,pose};
    document.body.classList.add("using-lens");
    displaySearch(true);
    panel.hidden=false;
    adjust(power);
  }
  function close(){
    if(!saved)return false;
    const state=saved;
    saved=null;
    camera.zoom=state.zoom;
    camera.updateProjectionMatrix();
    controls.pointerSpeed=state.speed;
    head.quaternion.copy(state.look);
    document.body.classList.remove("using-lens");
    panel.hidden=true;
    restore(state.pose);
    return true;
  }
  function handle(e){
    if(!saved)return false;
    if(e.ctrlKey||e.metaKey||e.altKey)return true;
    if(["Escape","Backspace","KeyB"].includes(e.code)){
      e.preventDefault();
      if(!e.repeat)close();
    }else if(e.code==="Equal"||e.code==="NumpadAdd")adjust(power+1);
    else if(e.code==="KeyR"&&!e.repeat&&scanOn)scan.click();
    else if(e.code==="Minus"||e.code==="NumpadSubtract")adjust(power-1);
    return true;
  }
  function wheel(e) {
    if(!saved)return false;
    const unit=e.deltaMode===1?24:e.deltaMode===2?200:1;
    adjust(power*Math.exp(-Math.min(240,Math.max(-240,e.deltaY*unit))*.0028));
    return true;
  }
  function sync(n,available=false){
    scanOn=!!available;
    if(scan.hidden===scanOn)scan.hidden=!scanOn;
    panel.classList.toggle("lens-gold",n>=600);
    const enabled=n>=LENS_UNLOCK;
    if(enabled===unlocked)return;
    unlocked=enabled;
    if(!enabled)close();
    trigger.hidden=!enabled;
    key.hidden=!enabled;
  }
  trigger.onclick=e=>{e.stopPropagation();open();};
  minus.onclick=()=>adjust(Math.max(2,Math.ceil(power)-1));
  plus.onclick=()=>adjust(Math.floor(power)+1);
  back.onclick=close;
  return {open,close,sync,wheel,handle,aim,zoomBy:ratio=>adjust(power*ratio),get active(){return !!saved;},get power(){return saved?power:1}};
}

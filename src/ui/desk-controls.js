import {illustration} from "./field-art.js";
const buttons=(key,values,current)=>`<div class="desk-tabs">
  ${values.map(([value,title])=>`<button type="button" data-pref="${key}" value="${value}" aria-pressed="${value===current}">${title}</button>`).join("")}</div>`;
const slider=(key,title,prefs,lo,hi,scale=1)=>{
  const n=Math.round(prefs[key]*scale);
  return `<label class="desk-slider"><b>${title}</b><output>${n}%</output>
    <input type="range" data-pref="${key}" min="${lo}" max="${hi}" step="5" value="${n}" data-scale="${scale}"></label>`;
};
export function displayPage(prefs){
  const flag=(id,name)=>`<label class="desk-flag"><input type="checkbox" data-pref="${id}" ${prefs[id]?"checked":""}>${name}</label>`;
  return `<h3>文字の大きさ</h3>
    ${buttons("text",[[.9,"小"],[1,"標準"],[1.15,"大"],[1.3,"特大"]],prefs.text)}
    <p class="desk-notice desk-sample">${illustration("songbird")}白樺並木で、鳥の声に耳をすませてみよう。</p>
    ${slider("scale","表示倍率",prefs,90,120,100)}
    <h3>動きとお祝い</h3>
    ${flag("reduceMotion","画面の動きを減らす")}
    ${flag("shortCelebration","野帳に登録したときのお祝いを短くする")}
    ${flag("quietCelebration","お祝いは名前と進み具合だけにする")}
    <h3>野帳と散歩</h3>
    ${flag("alwaysCover","野帳を毎回表紙から開く")}
    ${flag("showNames","ほかの人の名前を表示する")}
    <h3>画質</h3>
    ${buttons("gfx",[["auto","自動"],["fps","滑らかさ優先"],["low","低"],["mid","中"],["high","高"]],prefs.gfx)}
    <small>細かい調整は、設定の「音と見え方」で。</small>
    <h3>動作の確認</h3>
    ${flag("walkPerf","散歩中の FPS と通信時間を表示")}
    ${flag("matchPerf","試合中の FPS と通信時間を表示")}
    <small>FPS は1秒間に描く画面の枚数、Ping は通信の往復にかかる時間です。</small>`;
}
export function bindDisplay(body,api){
  for(const el of body.querySelectorAll("[data-pref]")){
    const key=el.dataset.pref;
    if(el.tagName==="BUTTON"){
      el.onclick=()=>{
        api.adjust(key,key==="text"?Number(el.value):el.value);
        for(const sibling of el.parentElement.children)sibling.setAttribute("aria-pressed",String(el===sibling));
      };
    }else el.oninput=()=>{
      const check=el.type==="checkbox";
      api.adjust(key,check?el.checked:Number(el.value)/Number(el.dataset.scale));
      if(!check)el.previousElementSibling.textContent=el.value+"%";
    };
  }
}
export function cursorLab(prefs){
  return `<div class="lab-adjust"><h3>形</h3>
    ${buttons("cursor",[["arrow","矢印"],["circle","丸い照準"]],prefs.cursor)}
    ${slider("cursorSpeed","速さ",prefs,50,250)}
    ${slider("cursorSize","大きさ",prefs,75,175)}</div>
    <div class="lab-work">
    <p class="desk-notice"><b class="lab-goal" aria-live="polite">写真</b>の絵を選ぼう。<span class="lab-touch">指でなぞって絵の上で離してね。</span></p>
    <div class="lab-field" aria-label="カーソルのお試し">
      ${["photo","leaf","medal","buddy"].map((symbol,i)=>`<button type="button" aria-label="${["写真","葉","メダル","相棒"][i]}" data-test-cursor="${i}" aria-pressed="${!i}">${illustration(symbol)}</button>`).join("")}
      <i class="lab-cursor" aria-hidden="true"></i>
    </div>
    <div class="lab-score"><span>選べた数　<b aria-live="polite">0</b></span><button type="button">中央に戻す</button></div>
    </div><small>変わるのはメニューのカーソルです。散歩中の視点やパソコン自体の設定は変わりません。</small>`;
}
export function bindCursor(body,api){
  bindDisplay(body,api);
  const field=body.querySelector(".lab-field"), dot=field.querySelector("i");
  const buttons=[...field.querySelectorAll("button")],score=body.querySelector(".lab-score b");
  let next=0, count=0, last, x=.5,y=.5;
  const locked=!!document.pointerLockElement;
  if(locked)dot.hidden=true;
  function scoreHit(button){
    if(button!==buttons[next])return;
    score.textContent=String(++count);
    button.setAttribute("aria-pressed","false");
    next=[3,2,0,1][next];
    buttons[next].setAttribute("aria-pressed","true");
    body.querySelector(".lab-goal").textContent=buttons[next].getAttribute("aria-label");
  }
  function move(){
    dot.style.left=(x*100)+"%";dot.style.top=(y*100)+"%";
  }
  function reset(){
    x=.5;y=.5;last=null;move();
    if(locked)api.center(field);
  }
  body.querySelector(".lab-score button").onclick=reset;
  for(const button of buttons)button.onclick=e=>{
    if(locked||!e.detail||e.pointerType==="touch")return scoreHit(button);
  };
  if(locked)return;
  const aim=e=>{
    const r=field.getBoundingClientRect(),speed=api.prefs.cursorSpeed/100;
    const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
    x=Math.max(0,Math.min(1,last?x+(u-last.u)*speed:u));
    y=Math.max(0,Math.min(1,last?y+(v-last.v)*speed:v));
    move();last={u,v};
  };
  field.onpointermove=e=>{if(e.isPrimary)aim(e);};
  field.onpointerleave=e=>{if(e.isPrimary)last=null;};
  field.onpointercancel=e=>{if(e.isPrimary)reset();};
  field.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    if(e.pointerType==="touch")last=null;
    field.setPointerCapture(e.pointerId);aim(e);
  };
  field.onpointerup=e=>{
    if(!e.isPrimary||e.button!==0||!field.hasPointerCapture(e.pointerId))return;
    aim(e);
    const r=field.getBoundingClientRect();
    scoreHit(document.elementFromPoint(r.left+x*r.width,r.top+y*r.height)?.closest("button"));
  };
}

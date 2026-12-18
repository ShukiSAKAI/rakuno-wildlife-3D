import {icon} from "../ui/icons.js";
import {approvedPhoto,mediaOf} from "../exploration/records.js";
import {esc,photoSource} from "../exploration/elements.js";

// 班で「見せて」と頼まれたときだけ、選んだ相手に記録と写真の番号を送る。
export function photoExchange({ui,person,label,owned,lookup,allowed,receive,refresh}) {
  const waiting=new Map();
  let prompt=null;
  const box=document.createElement("div");
  box.id="showme";
  box.hidden=true;
  box.setAttribute("role","dialog");
  box.setAttribute("aria-label","班の仲間からのお願い");
  document.body.append(box);
  for(const t of ["click","pointerdown","mousedown","touchstart","wheel"])
    box.addEventListener(t,e=>e.stopPropagation(),{passive:true});

  function finish(name){
    clearTimeout(waiting.get(name)?.timer);
    waiting.delete(name);
  }
  function ask(name,to){
    if(waiting.has(name)||!allowed(name))return;
    ui.sendTeam?.({t:"sr",n:name,to});
    const timer=setTimeout(()=>{finish(name);refresh();},60000);
    waiting.set(name,{to,timer,until:Date.now()+60000});
    ui.showToast(`${label(name)}の写真を頼みました。返事が届くまで散歩できます`,2800);
    refresh();
  }

  function dismiss(){
    if(!prompt)return;
    clearTimeout(prompt.timer);
    prompt=null;box.hidden=true;box.replaceChildren();
  }
  function offer(o,who,to){
    const name=o.name,preview=!to;
    const decline=()=>{if(!preview)ui.sendTeam?.({t:"sa",n:name,no:1,to});};
    // 返事の瞬間に別の人の依頼にすり替わらないようにする。
    if(prompt)return decline();
    box.innerHTML=`<div class="sm-paper"><img src="${esc(o.photo)}" alt="" width="56" height="56">
      <div><p>${esc(person(who))}に<b>${esc(label(name))}</b>の写真を見せる？</p>
      <small translate="no">${photoSource(o)}</small></div></div>
      <div class="sm-buttons"><button type="button" class="sm-no">今はやめる</button>
      <button type="button" class="sm-yes">${icon("photo")} 見せる</button></div>
      <small class="sm-ctrl"><kbd>Ctrl</kbd> を押しながらクリック</small>`;
    box.hidden=false;
    const cancel=()=>{dismiss();decline();};
    prompt={to,timer:setTimeout(cancel,60000)};
    box.querySelector(".sm-no").onclick=cancel;
    box.querySelector(".sm-yes").onclick=()=>{
      dismiss();
      if(preview)return receive(o,who,true);
      if(!allowed(name)||owned(name)!==o){decline();return;}
      ui.sendTeam?.({t:"sa",n:name,o:o.id,media:mediaOf(o),to});
      ui.showToast(`${person(who)}に${label(name)}の写真を送りました`,2400);
    };
  }
  function handle(m,who){
    const {t,id,n:name}=m;
    if(typeof name!=="string"||!id)return;
    if(t==="sr"){
      const o=allowed(name)&&owned(name);
      if(!o)return ui.sendTeam?.({t:"sa",n:name,no:1,to:id});
      return offer(o,who,id);
    }
    const request=waiting.get(name);
    if(t!=="sa"||!request||request.to!==id||Date.now()>=request.until)return;
    if(m.no||!allowed(name)){
      finish(name);refresh();
      ui.showToast(`${person(who)}は、今は見せられないそうです`,2400);
      return;
    }
    const o=lookup(m.o);
    if(!o||o.name!==name)return;
    finish(name);
    if(!approvedPhoto(o,m.media)){
      refresh();
      ui.showToast("同じ写真を確認できませんでした。お互いに最新版で遊んでいるか確認してください。",3900);
      return;
    }
    receive(o,who,false);
  }
  function members(online){
    if(prompt?.to&&!online?.has(prompt.to))dismiss();
    for(const [name,{to}] of waiting)if(!online?.has(to))finish(name);
  }
  return {ask,handle,members,preview:o=>offer(o,"開発者"),pending:name=>waiting.has(name)};
}

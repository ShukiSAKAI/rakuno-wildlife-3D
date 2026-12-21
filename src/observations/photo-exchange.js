import {icon} from "../ui/icons.js";
import {approvedPhoto,mediaOf} from "../exploration/records.js";
import {esc,photoSource} from "../exploration/elements.js";

// 班で「見せて」と頼まれたときだけ、選んだ相手に記録と写真の番号を送る。
export function photoExchange({ui,person,label,owned,lookup,allowed,receive,refresh}) {
  const waiting=new Map();
  let prompt=null,sequence=0;
  const box=document.createElement("div");
  box.id="showme";
  box.hidden=true;
  box.setAttribute("role","dialog");
  box.setAttribute("aria-label","班の仲間からのお願い");
  document.body.append(box);
  for(const t of ["click","pointerdown","mousedown","touchstart","wheel"])
    box.addEventListener(t,e=>e.stopPropagation(),{passive:true});

  // 返事に追い越された「返事待ち」を後から表示しない。
  const slot=name=>"photo-request-"+name;
  function finish(name){
    clearTimeout(waiting.get(name)?.timer);
    waiting.delete(name);
    ui.dismissToast?.(slot(name));
  }
  function ask(name,to){
    if(waiting.has(name)||!allowed(name))return;
    ui.sendTeam?.({t:"sr",n:name,to});
    const timer=setTimeout(()=>{finish(name);refresh();},60000);
    waiting.set(name,{to,timer,until:Date.now()+60000});
    ui.showToast(`${label(name)}の写真を頼みました。返事が届くまで散歩できます`,2800,slot(name));
    refresh();
  }

  function dismiss(){
    if(!prompt)return;
    clearTimeout(prompt.timer);
    prompt=null;box.hidden=true;box.replaceChildren();
    ui.updatePhotoNotice?.();
  }
  function reply(key,yes){
    if(!prompt||prompt.key!==key)return;
    const {o,who,to}=prompt,name=o.name;
    dismiss();
    if(!to){
      if(yes)receive(o,who,true);
      return;
    }
    if(!yes||!allowed(name)||owned(name)!==o){
      ui.sendTeam?.({t:"sa",n:name,no:1,to});
      return;
    }
    ui.sendTeam?.({t:"sa",n:name,o:o.id,media:mediaOf(o),to});
    ui.showToast(`${person(who)}に${label(name)}の写真を送りました`,2400);
  }
  function letter(inbox){
    const {o,who,key}=prompt;
    const answer=type=>inbox ? `data-ol="replyRecord:${key}:${type}"` : "";
    return `<div class="sm-paper">
      <span class="sm-stamp">${icon("photo")}<img src="${esc(o.photo)}" alt="" width="72" height="72"></span>
      <div>
        <p><span translate="no">${esc(person(who))}</span>に</p>
        <p><b data-keep-original>${esc(label(o.name))}</b>の写真を見せる？</p>
      </div></div>
      <small class="sm-by" translate="no">${photoSource(o)}</small>
      <div class="sm-buttons">
        <button type="button" class="sm-no" ${answer("no")}>今はやめる</button>
        <button type="button" class="sm-yes" ${answer("yes")}>${icon("photo")} 見せる</button>
        ${!inbox&&prompt.to?`<button type="button" class="sm-later">あとで</button>`:""}
      </div>`;
  }
  // 返事は、ほかの窓の上に出さず「お知らせ」にも残す。時間切れと退出は両方から消す。
  function update(){
    if(!prompt || prompt.later)return;
    const now=performance.now();
    if(now<prompt.nextCheck)return;
    prompt.nextCheck=now+120;
    const hide=!!prompt.to&&!ui.canAnswerPhoto?.(!box.hidden);
    if(box.hidden!==hide)box.hidden=hide;
  }
  function offer(o,who,to){
    if(prompt){
      if(to)ui.sendTeam?.({t:"sa",n:o.name,no:1,to});
      return;
    }
    const key=++sequence;
    prompt={o,who,to,key,timer:setTimeout(()=>reply(key,false),60000)};
    box.innerHTML=letter(false)+`<div class="sm-tools">
      <small class="sm-ctrl"><kbd>Ctrl</kbd> を押しながらクリック</small>
    </div>`;
    const image=box.querySelector("img");
    image.onerror=()=>image.hidden=true;
    if(image.complete&&!image.naturalWidth)image.hidden=true;
    box.querySelector(".sm-no").onclick=()=>reply(key,false);
    box.querySelector(".sm-yes").onclick=()=>reply(key,true);
    const later=box.querySelector(".sm-later");
    if(later)later.onclick=()=>{
      if(prompt?.key!==key)return;
      prompt.later=true;box.hidden=true;
      ui.showToast("オンラインの「お知らせ」から返事ができます。",2600,"offers");
    };
    ui.updatePhotoNotice?.();
    update();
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
      ui.showToast(`${person(who)}は、今は見せられないそうです`,2400,slot(name));
      return;
    }
    const o=lookup(m.o);
    if(!o||o.name!==name)return;
    finish(name);
    if(!approvedPhoto(o,m.media)){
      refresh();
      ui.showToast("同じ写真を確認できませんでした。お互いに最新版で遊んでいるか確認してください。",3900,slot(name));
      return;
    }
    receive(o,who,false,slot(name));
  }
  function members(online){
    if(prompt?.to&&!online?.has(prompt.to))dismiss();
    for(const [name,{to}] of waiting)if(!online?.has(to))finish(name);
  }
  return {ask,handle,members,update,reply,preview:o=>offer(o,"開発者"),pending:name=>waiting.has(name),
    notice:()=>prompt?.to?letter(true):""};
}

import { tagEndpoint } from "../games/tag/tag-session.js";
import { AREAS } from "../games/tag/tag-areas.js";
import { CALLS, RULES, ROOM_SPECIES, places, roomConfig } from "./room-rules.js";
import { groupText } from "./group-text.js";
import { photoSize } from "../walk/walk-photos.js";
import { face } from "./portraits.js";
import { icon } from "../ui/icons.js";

const label=id=>AREAS[id]?.label || "ランダム";
const game=rule=>rule==="hunt"?"hunt":"tag";
const range=(n,a=1)=>Array.from({length:n-a+1},(_,i)=>[i+a,i+a]);
const select=(key,title,options,value)=>`<label>${title}<select name="${key}">${options.map(([id,name])=>
  `<option value="${id}" ${id===value?"selected":""}>${name}</option>`).join("")}</select></label>`;
const passField='<label>合言葉<input name="pass" type="password" maxlength="40" placeholder="なし・または4〜20文字" autocomplete="off"></label>';
const title=r=>ROOM_SPECIES[r.species][0]+"の部屋";
const venue=r=>label(r.area || (r.config.areas.length===1 && r.config.areas[0]));
const spectatable=r=>r?.phase==="play" && r.config.watch && !r.locked && r.total<r.limit;
function state(r) {
  if(r.phase==="check")return "参加確認中";
  if(r.total>=r.limit)return "満員";
  if(r.locked)return "募集終了";
  if(spectatable(r))return "試合中・観戦可";
  return r.phase==="open"?"募集中":"次の試合待ち";
}
const recruiting=r=>r.phase==="open" && !r.locked && r.total<r.limit;
const address=(r)=>`${RULES[r.config.rule]} ・ ${venue(r)} ・ ${r.config.duration/60}分`;

// 参加中の部屋は、散歩に戻っても班とは別の通信でつないでおく。
export function createHall({ctx,btn,esc,refresh,root,open,close}) {
  const $=s=>root.querySelector(s);
  const button=(a,text,ic="",cls="")=>btn("hall:"+a,text,ic,cls);
  const main=(a,text,ic="")=>button(a,text,ic,"ol-main");
  const rooms=new Map(), muted=new Set();
  let focusId, lastStyle, nextLook=0, nextCount=0, count=0;
  let resume, lostAt=0, retry, keep;
  let invitedGame="",invitation="",ws, self, current, people=[], pending, ready=false, error="", page="", filter="", joinId="", bird=1;
  let deadline, timer, pendingPeople=[], messages=[], live=[], target, interested=false;
  let snapshot=[], caught, inGame=null, watchRoom="";
  function say(text){
    if(!current?.chat || !ws || ws.readyState!==1)return false;
    text=groupText(text);
    if(!text || [...text].length>160){
      ctx.showToast("1〜160文字で入力してください。",3300);return false;
    }
    send("say",{text,revision:current.revision});return true;
  }
  function gameTalk(handler){
    inGame=handler;
    inGame?.({enabled:!!current?.chat});
  }
  function stopWatch(){
    if(page==="live")send("watch",{value:false});
    live=[];snapshot=[];target=null;caught=null;
  }
  const send=(t,data={})=>{
    if (ws?.readyState!==1) return;
    const raw=JSON.stringify({t,id:current?.id,...data});
    if (new TextEncoder().encode(raw).length<=1024) ws.send(raw);
  };
  function syncLook(){
    const style=ctx.net().publicStyle;
    if(ws?.readyState===1 && style!==lastStyle && (style==="junkan" || performance.now()>=nextLook)){
      send("look",{style});lastStyle=style;nextLook=performance.now()+750;
    }
  }
  // 窓を閉じている間は公開募集中の件数だけ。待機室の接続は増やさない。
  async function tick(now){
    syncLook();
    if(!ctx.net().online){count=nextCount=0;return;}
    if(ws || document.hidden || now<nextCount)return;
    nextCount=now+60000;
    try{
      const endpoint=tagEndpoint(ctx.relay,location.hostname).replace(/^ws/,"http").replace(/\/tag$/,"/rooms");
      const response=await fetch(endpoint,{signal:AbortSignal.timeout(5500)});
      const data=response.ok ? await response.json():null;
      if(!ws && ctx.net().online){
        count=Number.isInteger(data?.count)&&data.count>0&&data.count<=60?data.count:0;
        refresh();
      }
    }catch{if(!ws && count){count=0;refresh();}}
  }
  function connect(){
    if(ws) return;
    error="";
    let s;
    try { s=ws=new WebSocket(tagEndpoint(ctx.relay,location.hostname)); }
    catch { error="部屋に接続できません。接続先を確認してください。"; return; }
    s.onopen=()=>{if(s===ws){lastStyle=ctx.net().publicStyle;send("hall",{name:ctx.myName(),style:lastStyle,resume});}};
    s.onmessage=({data})=>{
      if(s!==ws || typeof data!=="string" || data.length>1024) return;
      let m;
      try { m=JSON.parse(data); } catch { return; }
      if (m?.t==="hello") {
        self=m.id;resume=m.resume;
        if (lostAt && !m.restored) {reset();ctx.stopTraining();ctx.showToast("参加中の部屋に戻れませんでした。");}
        lostAt=0;ready=!!m.restored;
        clearInterval(keep);
        keep=setInterval(()=>send("pong"),25000);
      }
      if (m?.t==="clear") { rooms.clear(); ready=false; }
      if (m?.t==="listed") ready=true;
      if (m?.t==="offer") rooms.set(m.room.id,m.room);
      if (m?.t==="remove") rooms.delete(m.id);
      if(ready && !current && ["listed","offer","remove"].includes(m.t)){
        count=[...rooms.values()].filter(recruiting).length;
        nextCount=performance.now()+60000;
      }
      if (ready && page==="join" && joinId && (m.room?.id===joinId && m.t==="offer" || m.id===joinId && m.t==="remove")) {
        refresh();return;
      }
      if (m?.t==="out") { reset(); ctx.stopTraining(); }
      if (m?.t==="notice") {watchRoom="";error=m.message;ctx.showToast(error,3000);return;}
      if (m?.t==="room") { pending={...m.room,revision:m.revision}; pendingPeople=[];deadline=Date.now()+m.left*1000;return; }
      if (m?.t==="seat" && current && m.i>=0 && m.i<=people.length){
        people[m.i]=m.person;
        current.revision=m.revision;
        current.total=people.length;
        refresh();return;
      }
      if (m?.t==="people" && pending){
        pendingPeople.push(...m.people);
        if (!m.last) return;
        if(!pending.chat || (current && (current.phase==="play")!==(pending.phase==="play")))messages=[];
        const check=pending.phase==="check" && current?.phase!=="check";
        const entered=!current;
        current=pending;pending=null;people=pendingPeople;error="";
        inGame?.({enabled:current.chat});
        if (entered || check || (page==="chat" && !current.chat) || (page==="live" && current.phase!=="play")) page="";
        if(entered && watchRoom===current.id && !root.hidden && page==="" && current.phase==="play" && current.config.watch && people.some(p=>p[0]===self && !p[6])){
          page="live";
          send("watch",{value:true});
        }
        if(entered)watchRoom="";
        if (check || current.phase==="draw") {
          ctx.stopTraining();
        }
        if(check){
          if (!ctx.busy()) open();
          ctx.showToast("まもなく出発。待機室で参加を選んでください。",4000);
        }
        if(entered && page!=="live" && interested && current.config.rule!=="hunt"){const room=current.id;setTimeout(()=>{if(current?.id===room)send("want");},250);}
        clearInterval(timer);
        if (current.phase==="check") timer=setInterval(()=>{
          const el=$("[data-hall-time]");
          if (el) el.textContent=Math.max(0,Math.ceil((deadline-Date.now())/1000));
        },250);
      }
      if(m?.t==="ticket"){
        ctx.stopTraining();
        close();
        if(!ctx.enterRoom({...m,bird})) ctx.showToast("ほかの画面を閉じて待機室に戻ってください。");
        return;
      }
      if(m?.t==="cheer") {
        if(inGame)inGame({message:"観客席から応援が届いたよ！"});
        else ctx.showToast("選手に応援を送りました");return;
      }
      if(m?.t==="said" && current) {
        if (muted.has(m.id)) return;
        messages.push(m); if(messages.length>60) messages.shift();
        inGame?.({message:m.name+"　"+m.text,own:m.id===self});
        const log=$(".hr-log");
        if(log){log.innerHTML=history();log.scrollTop=log.scrollHeight;}
        else if(!inGame && !page && !root.hidden)refresh();
        return;
      }
      if(m?.t==="live" && page==="live") {
        live.push(...m.rows);
        if (m.last) { snapshot=live;live=[];caught=m.caught;draw(snapshot); }
        return;
      }
      if(ready && (!page || m.t==="listed" || m.t==="people")) refresh();
    };
    s.onclose=()=>{
      if(s!==ws)return;
      ws=null;clearInterval(keep);
      if(current && resume){
        lostAt||=Date.now();
        if(Date.now()-lostAt<60000){
          page="";
          retry=setTimeout(connect,Math.min(5000,900+(Date.now()-lostAt)/4));
          refresh();return;
        }
      }
      reset();error="部屋との接続が切れました。";
      ctx.stopTraining();refresh();
    };
  }
  function reset(){
    inGame?.({enabled:false});
    watchRoom="";clearTimeout(retry);clearInterval(timer);lostAt=0;rooms.clear(); people=[];messages=[];muted.clear();current=pending=null;page="";ready=false;focusId=null;
  }
  root.addEventListener("error",e=>{
    if(e.target.matches?.(".hr-photo img")){
      const img=e.target;
      if(img.dataset.small && img.src!==img.dataset.small)img.src=img.dataset.small;
      else img.remove();
    }
  },true);
  function picture(r){
    const [name,id]=ROOM_SPECIES[r.species];
    const o=ctx.records.find(o=>o.id===id && o.name===name);
    return o && !o.photoRestricted && !o.obscured && o.photoCredit==="no rights reserved" && /^https:\/\//.test(o.photo) ?
      `<span class="hr-photo">${icon("leaf")}<img src="${esc(photoSize(o.photo,"medium"))}" data-small="${esc(o.photo)}" loading="lazy" alt="${name}" title="${name}　${esc(o.user)}　CC0"></span>`:"";
  }
  const card=r=>`${picture(r)}<span><b>${title(r)}</b>　${r.total}/${r.limit}人
    <small>${address(r)}</small><small>${esc(r.host)} ・ ${CALLS[r.config.call]}</small>
    <strong>${state(r)}${r.password?" ・ 合言葉あり":""}</strong></span>`;
  function venueImage(r) {
    const place=r.area || (r.config.areas.length===1?r.config.areas[0]:"");
    return places.includes(place)?`assets/ui/venue-${places.indexOf(place)}.webp`:"assets/ui/guide-campus.webp";
  }
  function postcard(r) {
    const open=recruiting(r), status=state(r), photo=venueImage(r);
    const roomCaption=`${esc(r.host)} ・ ${venue(r)} ・ ${r.config.duration/60}分`;
    const stack=(r.looks||[]).slice(0,3).map(face).join("");
    return button("room-"+r.id,`<span class="hall-view"><img loading="lazy" src="${photo}" alt="">${picture(r)}</span>
      <span class="hall-caption"><b>${title(r)}${r.password?icon("lock"):""}</b>
      <strong>${RULES[r.config.rule]} ・ ${esc(CALLS[r.config.call])}</strong>
      <small>${roomCaption}</small></span><span class="hall-attend"><span class="hr-stack">${stack}</span>
      <b>${r.total} / ${r.limit}人</b><small>${spectatable(r)?icon("telescope")+"観戦する":open?"参加する":status}</small></span>`,"","hall-room"+(spectatable(r)?" watching":open?"":" closed"));
  }
  function featured(){
    if(current || !ready)return "";
    const available=[...rooms.values()].filter(recruiting);
    const r=available.find(r=>!r.password)||available[0];
    const liveRoom=[...rooms.values()].find(spectatable);
    return (r ? `<h3>対戦募集中　${available.length}部屋</h3>`+postcard(r):"")+
      (liveRoom?`<h3>${icon("telescope")}観戦できる試合</h3>`+postcard(liveRoom):"");
  }
  const history=()=>messages.filter(m=>!muted.has(m.id)).map(m=>`<p><b>${esc(m.name)}</b>　${esc(m.text)}</p>`).join("");
  const preset=[[5,0],[7,1],[10,2]];
  const levels=rule=>rule==="hunt"?[[0,"やさしい"],[1,"ふつう"],[2,"強い"]]:
    [[3,"はじめて"],[0,"やさしい"],[1,"ふつう"],[4,"強い"],[2,"とても強い"]];
  function createForm(){
    return `<form class="hr-form">
      ${select("rule","遊び",Object.entries(RULES),filter||"normal")}
      ${select("preset","遊び方",[[0,"のんびり"],[1,"おすすめ"],[2,"本気の対戦"]],1)}
      ${select("call","ひとこと",CALLS.map((s,i)=>[i,s]),0)}
      ${select("venue","会場",[["","ランダム"],...places.map(id=>[id,label(id)])],"")}
      <fieldset data-ban><legend>抽選から外す会場</legend>${places.map(id=>`<label><input name="ban" type="checkbox" value="${id}">${label(id)}</label>`).join("")}</fieldset>
      <label><input name="listed" type="checkbox" checked>部屋を一覧に載せる</label>
      <label><input name="watch" type="checkbox" checked>観戦を許可</label>
      ${passField}
      <details><summary>人数・時間・CPUを調整</summary>
      ${select("capacity","定員",[[0,"会場の上限"],...range(32,2)],0)}
      ${select("minutes","制限時間（分）",range(15,5),7)}
      <div data-count ${filter==="hunt"?"hidden":""}>${select("count","最初の鬼",[[0,"おすすめ"],...range(31)],0)}</div>
      ${select("fill","CPUで補う人数", [[-1,"定員まで自動"],[0,"人だけ"],...range(32,2).map(([n])=>[n,"合計"+n+"人まで"])],-1)}
      ${select("level","CPUの強さ",levels(filter),1)}
      </details></form>`;
  }
  root.addEventListener("change",e=>{
    const f=e.target.closest(".hr-form");
    if (!f) return;
    const el=f.elements;
    if(e.target===el.preset) [el.minutes.value,el.level.value]=preset[+el.preset.value];
    if(el.venue) f.querySelector("[data-ban]").hidden=!!el.venue.value;
    if(e.target===el.rule){
      f.querySelector("[data-count]").hidden=el.rule.value==="hunt";
      const prev=+el.level.value;
      el.level.replaceChildren(...levels(el.rule.value).map(([id,name])=>new Option(name,id)));
      el.level.value=el.rule.value==="hunt" && prev>2 ? prev===3 ? 0 : 2 : prev;
    }
  });
  root.addEventListener("submit",e=>{
    if(!e.target.matches(".hr-form")) return;
    e.preventDefault(); if(page==="chat") act("send"); else if(page==="join") act("joinRoom");
  });
  function directory(){
    if (!ws && !error) return {body:"<p>対戦部屋を開くと、表示名を使って対戦の中継に接続します。</p>",foot:main("retry","部屋をさがす","online")};
    if (!ready) return {body:`<p>${error||"部屋をさがしています…"}</p>`,foot:error?main("retry","つなぎ直す"):""};
    if (page==="create") return {heading:"部屋を作る",body:createForm(),foot:main("save","この内容で作る")};
    if (page==="join") {
      const r=rooms.get(joinId);
      if(joinId && !r) return {heading:"部屋に参加",body:"<p>この部屋の募集は終了しました。</p>",foot:main("directory","部屋一覧へ")};
      return {heading:"部屋に参加",body:`<form class="hr-form" data-room="${esc(joinId)}">${r?`<div class="hr-card">${card(r)}</div>${spectatable(r)?`<div class="hr-spectate"><img alt="" src="${venueImage(r)}"><p>${icon("telescope")}選手の動きを上空から見て、気になる選手を追えます。</p></div>`:""}`:
        `<label>部屋番号<input name="number" type="text" inputmode="numeric" maxlength="6" placeholder="6桁" value="${esc(invitation)}"></label>
        ${select("game","遊び",[["tag","鬼ごっこ"],["hunt","生き物争奪戦"]],invitedGame||game(filter))}`}${!r||r.password?passField:""}</form>`,
        foot:spectatable(r)?button("joinRoom","次の試合を待つ")+main("joinWatch","観戦する","telescope"):main("joinRoom",r?.phase==="play"?"次の試合を待つ":"待機室に入る")};
    }
    const shown=[...rooms.values()].filter(r=>!filter||r.config.rule===filter).sort((a,b)=>Number(recruiting(b))-Number(recruiting(a)));
    const group=(items,caption,symbol)=>items.length?`<h3>${icon(symbol)}${caption} <span>${items.length}</span></h3><div class="hr-posts">${items.map(postcard).join("")}</div>`:"";
    const sections=group(shown.filter(recruiting),"募集中の部屋","online")+
      group(shown.filter(spectatable),"観戦できる試合","telescope")+
      group(shown.filter(r=>!recruiting(r)&&!spectatable(r)),"ほかの部屋","clock");
    return {body:`<div class="hr-filter">${[["","すべて"],...Object.entries(RULES)].map(([id,name])=>button("rule-"+id,name,"",filter===id?"ol-main":"")).join("")}</div>
      ${sections||`<p class="hr-quiet">${filter&&rooms.size?"このルールの部屋はありません。「すべて」でほかの部屋を見られます。":"部屋を作って仲間を待つか、ひとりで練習してみよう。"}</p>`}`,
      foot:button("number","番号で参加","lock")+main("create","部屋を作る","online")};
  }
  function waiting(){
    const r=current, c=r.config, host=people[0][0]===self, mine=people.find(p=>p[0]===self);
    const active=r.phase==="open", check=r.phase==="check";
    if(page==="chat" && r.chat) return {heading:"部屋の会話",body:`<div class="hr-log" role="log">${history()}</div>
      <form class="hr-form"><label>${r.phase==="play"?(mine[6]?"選手だけに届きます":"観戦・待機中の人だけに届きます"):"部屋の人だけに届きます"}<input name="message" maxlength="320" autocomplete="off" placeholder="160文字まで"></label></form>`,
      foot:main("send","送る","chat")};
    if(page==="live") return {heading:"観戦中",body:'<canvas class="hr-map" width="560" height="500" aria-label="会場を上から見る"></canvas><p data-live-score>選手の位置を確認中…</p><div class="hr-rank"></div>',foot:button("sky","全体を見る")+(r.chat?button("cheer","応援","heart"):"")+main("next","次の選手")};
    const seats=[mine,...people.filter(p=>p!==mine)];
    const focus=seats.find(p=>p[0]===focusId);
    const front=(focus && focus!==mine ? [mine,focus,...seats.slice(1).filter(p=>p!==focus)] : seats).slice(0,4);
    const outfit=p=>p===mine?ctx.net().style:p[8];
    const list=seats.map(p=>{
      const [id,name,answer,,want,training,selected,away]=p;
      const status=away?"再接続待ち":selected?"対戦中":training?"練習中":answer===1?"準備完了":answer===-1?"見送り":"準備中";
      const row=face(outfit(p))+`<span class="hr-participant">${esc(name)}${p===mine?"（自分）":""}<small>${p===people[0]?"主催者 ":""}${want?"鬼希望":""}</small></span><em class="hr-status" data-state="${answer}">${status}</em>`;
      return `<div class="hr-seat">${button("person-"+id,row,"",p===focus?"hr-chosen":"")}
        ${p===focus && p!==mine?'<div class="hr-tools">'+button("mute-"+id,muted.has(id)?"消音を解除":"消音")+(host&&active?button("host-"+id,"主催を交代")+button("kick-"+id,"外す"):"")+'</div>':""}</div>`;
    }).join("");
    let body=`<div class="hr-place"><em data-rule="${c.rule}">${RULES[c.rule]}</em><b>${venue(r)}　·　${c.duration/60}分</b></div>
      <div class="hr-scene"><canvas width="504" height="180" aria-label="${esc(front.map(p=>p[1]).join("、"))}"
        data-cast="${esc(front.map(outfit).join(","))}" data-ready="${front.map(p=>p[2]===1?p[0]:"").join(",")}"></canvas>
        ${people.length>4?`<b>ほか${people.length-4}人</b>`:""}</div>
      <div class="hr-place"><b>参加者　${r.total} / ${r.limit}人</b><span>${r.password?icon("lock"):""}部屋番号　${r.id}</span></div>`;
    if(check) body+=`<div class="ol-note">参加しますか？　残り <b data-hall-time>${Math.max(0,Math.ceil((deadline-Date.now())/1000))}</b> 秒<br>答えない場合は、次の試合まで待てます。</div>`;
    const answers=()=>`<div class="hr-row">${main("yes",mine[2]===1?"準備完了済み":"準備完了","check")}${button("no",mine[2]===-1?"見送り済み":"見送る")}</div>`;
    const canWatch=!mine[6] && c.watch && r.phase==="play";
    if(check)body+=answers();
    body+='<div class="hr-seats" aria-label="参加者">'+list+'</div>';
    if(active && c.fill===-1 && r.total<r.limit)body+='<small>空いた枠にはCPUが入ります。主催者の合図で出発します。</small>';
    if(active && host)body+=answers();
    const recent=messages.findLast(m=>!muted.has(m.id));
    if(r.chat)body+=button("talk",`<span>部屋チャット<small>${recent?esc(recent.name+"　"+recent.text.slice(0,40)):"参加者と話す"}</small></span>`,"chat","hr-talk");
    body+=`<div class="hr-row">${button("walk","散歩で待つ","walk")}${active?button("train","練習場へ","run"):""}</div>`;
    if(active && c.rule!=="hunt")body+=button("want",mine[4]?"鬼希望をやめる":"鬼を希望","paw","hr-want");
    if(active && c.areas.length>1) body+=`<details><summary>避けたい会場に1票 ・ ${mine[3]?label(mine[3]):"任意"}</summary><div class="hr-filter">${c.areas.map(id=>button("vote-"+id,label(id),"",mine[3]===id?"ol-main":"")).join("")}${button("vote-","取り消す")}</div></details>`;
    body+=`<small>${c.listed?"一覧に掲載":"番号のみ"} ・ ${r.password?"合言葉あり":"鍵なし"} ・ ${state(r)}</small>`;
    if(host) body+=`<details><summary>募集の管理</summary><div class="hr-row">${button("lock",r.locked?"募集再開":"募集停止")}${button("chat",r.chat?"会話を止める":"会話を再開")}${active?button("rename","名前を再抽選"):""}</div></details>`;
    return {heading:title(r),body,foot:button("exit","退出する")+ (canWatch?main("watch","観戦する","telescope"):host&&active?main("check","参加を確認して開始","play"):active?main(mine[2]===1?"no":"yes",mine[2]===1?"準備を取り消す":"準備完了","check"):main("walk","散歩しながら待つ"))};
  }
  function draw(rows){
    const canvas=$(".hr-map");
    if(!canvas || !current || !rows.length) return;
    const g=canvas.getContext("2d"), area=AREAS[current.area];
    const focus=rows.find(p=>p[6]===target), scale=222/area.radius;
    if (!focus) target=null;
    canvas.setAttribute("aria-label",focus?focus[0]+"を追跡中":"会場を上から見る");
    const rank=[...rows].sort((a,b)=>b[4]-a[4]);
    $("[data-live-score]").textContent=focus ? (focus[3]?"鬼　":"")+focus[0]+"を追跡中　"+focus[4]+"点" :
      "上空から観戦　"+(current.config.rule==="hunt"?"緑は選手":"赤は鬼 ・ 緑は逃走者")+(caught?" ・ 二重丸は捕まえた場所":"");
    const table=$(".hr-rank");
    if(table.dataset.ids!==rows.map(p=>p[6]).join()){
      table.dataset.ids=rows.map(p=>p[6]).join();
      table.innerHTML=rows.map(p=>button("follow-"+p[6],esc(p[0]))).join("");
    }
    for(const [i,p] of rows.entries()){
      const b=table.children[i], n=rank.indexOf(p);
      b.style.order=n;
      b.setAttribute("aria-pressed",String(p===focus));
      const name=(n+1)+"位　"+(p[3]?"鬼　":"")+p[0]+"　"+p[4]+"点";
      if(b.textContent!==name)b.textContent=name;
    }
    if(focus)return;
    g.fillStyle="#dce8cf";g.fillRect(0,0,560,500);
    const x=v=>280+(v-(focus?.[1]??area.x))*scale, y=v=>250+(v-(focus?.[2]??area.z))*scale;
    g.fillStyle="#f9f6e8";g.beginPath();g.arc(x(area.x),y(area.z),area.radius*scale,0,Math.PI*2);g.fill();
    g.textAlign="center";g.font="bold 18px sans-serif";
    for(const [name,a,b,it] of rows) {
      g.fillStyle=it?"#bc502f":"#285d54";
      g.beginPath();g.arc(x(a),y(b),9,0,Math.PI*2);g.fill();
      if(focus || rows.length<=8)g.fillText(name,x(a),y(b)-14);
    }
    if(caught){
      g.strokeStyle="#af5624";g.lineWidth=3;
      for(const r of [14,20]){g.beginPath();g.arc(x(caught.x),y(caught.z),r,0,Math.PI*2);g.stroke();}
    }
  }
  function back(){
    if(!page)return false;
    watchRoom="";
    if(page==="live") stopWatch();
    page="";error="";refresh();return true;
  }
  function act(a){
    const [op,val]=a.split("-");
    const form=$(".hr-form");
    const formData=form && new FormData(form), get=k=>formData.get(k);
    const warn=message=>ctx.showToast(message,3300);
    if(op==="retry") connect();
    else if(op==="directory")return back();
    else if(op==="rule") filter=val;
    else if(op==="create") page="create";
    else if(op==="number" || op==="room"){invitedGame=invitation="";joinId=val||"";page="join";}
    else if(op==="save"){
      const rule=get("rule"), areas=get("venue")?[get("venue")]:places.filter(id=>!formData.getAll("ban").includes(id));
      if(!["full","event"].includes(ctx.access(game(rule))))return warn("受付で野帳の解放条件を確認してください。");
      const config=roomConfig({rule,areas,capacity:+get("capacity"),duration:+get("minutes")*60,count:rule==="hunt"?0:+get("count"),
        fill:+get("fill"),level:+get("level"),listed:!!get("listed"),watch:!!get("watch"),call:+get("call")});
      if(!config)return warn("人数に合う会場を1か所以上残してください。鬼は参加人数より少なくします。");
      return send("create",{config,pass:get("pass").trim()});
    }else if(op==="joinRoom" || op==="joinWatch"){
      const r=rooms.get(joinId);
      if(joinId && !r)return back();
      const mode=r?game(r.config.rule):get("game");
      const id=joinId||get("number");
      if(!/^\d{6}$/.test(id))return warn("部屋番号を6桁で入力してください。");
      const access=ctx.access(mode);
      if(access==="locked" || access==="invite" && joinId)return warn("受付で参加条件を確認してください。招待された場合は番号を入力してください。");
      if(op==="joinWatch" && !spectatable(r))return warn("この試合は観戦できません。");
      watchRoom=op==="joinWatch"?id:"";
      return send("joinRoom",{id,game:mode,pass:(get("pass")||"").trim()});
    }else if (!current) return;
    else if(op==="person"){
      focusId=focusId===val?null:val;
      refresh();
      const list=$(".hr-seats"),tools=$(".hr-tools");
      if(list && tools)list.scrollTop+=Math.max(0,tools.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom);
      return;
    }
    else if(op==="talk") page="chat";
    else if(op==="send"){
      if(say(get("message")))form.reset();
      return;
    }else if(op==="cheer")return send("cheer");
    else if(op==="watch"){stopWatch();page="live";send("watch",{value:true});}
    else if(["next","follow","sky"].includes(op)){
      target=op==="sky"?null:op==="follow"?val:snapshot[(snapshot.findIndex(p=>p[6]===target)+1)%snapshot.length]?.[6];
      draw(snapshot);return;
    }
    else if(op==="walk")return close();
    else if(op==="train"){
      if(!["full","event"].includes(ctx.access(game(current.config.rule))))return warn("練習場は野帳がそろうと使えます。");
      close();ctx.train(current.config,bird);return;
    }else if(op==="mute"){if(muted.has(val))muted.delete(val);else muted.add(val);}
    else if(op==="yes" || op==="no")return send("ready",{value:op==="yes"?1:-1});
    else if(op==="vote")return send("vote",{value:val||null});
    else if(["exit","want","check","kick","host","lock","chat","rename"].includes(op))return send(op,{to:val});
    refresh();
  }
  return {connect,act,back,say,gameTalk,view:()=>lostAt?{body:"通信が切れたので、待機室につなぎ直しています。最大60秒間、席を残します。",foot:button("walk","散歩へ")}:current?waiting():directory(),
    tick,syncLook,featured,
    get invitable(){return current?.phase==="open" && !current.locked && current.total<current.limit?{id:current.id,game:game(current.config.rule)}:null;},
    invitation(id,mode){
      if(current || !/^[1-9]\d{5}$/.test(id))return;
      invitedGame=mode==="hunt"?"hunt":"tag";
      invitation=id;joinId=rooms.has(id)?id:"";page="join";refresh();
    },
    get section(){return page||current?.id||"directory";},
    get count(){return count;},
    get here(){return !!current;},get detail(){return !!page;},
    get tracking(){
      if(page!=="live" || !target || root.hidden)return null;
      const canvas=$(".hr-map"), focus=snapshot.find(p=>p[6]===target);
      return canvas && focus ? {canvas,focus,rows:snapshot} : null;
    },
    get status(){return current && (page==="live"?"観戦中":RULES[current.config.rule]+"・待機中");},
    training:value=>send("training",{value}),
    hide(){
      invitedGame=invitation="";
      if(page==="live")stopWatch();
      page="";
      if(!current) this.disconnect();
    },
    configure(rule,want,eagle,invited){
      filter=rule||"";interested=want;bird=eagle||1;
      if(invited&&!current){page="join";joinId="";}
      connect();
    },
    disconnect(){const s=ws;ws=null;resume=null;clearInterval(keep);s?.close(1000);reset();}
  };
}

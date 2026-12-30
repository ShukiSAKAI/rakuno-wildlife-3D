import { HUNT_EDITION } from "../games/hunt/hunt-layout.js";
import {makeStamp,keepStamp} from "../games/tag/match-stamps.js";
import {mountStudio,studioRoot} from "../games/tag/team-photo.js";
import {podium,distinctions,journey} from "../games/tag/podium.js";
import {addFrame,frameIndex,archive} from "./replay.js";
import { highlights, report } from "./broadcast.js";
import {createTagSounds} from "../games/tag/tag-sounds.js";
import { playBell,getSfxOutput } from "../audio/sounds.js";
import { drawWatchMap, tiedPlace } from "./watch-map.js";
import { watchControls } from "./watch-controls.js";
import { tagEndpoint } from "../games/tag/tag-session.js";
import { AREAS } from "../games/tag/tag-areas.js";
import { CALLS, RULES, ROOM_SPECIES, places, roomConfig, roomNumber, roomSettings, validRoomPassword } from "./room-rules.js";
import { groupText } from "./group-text.js";
import { photoSize } from "../walk/walk-photos.js";
import { face } from "./portraits.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { waitingControls } from "./waiting-controls.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";

const label=id=>AREAS[id]?.label || "ランダム";
const game=rule=>rule==="hunt"?"hunt":"tag";
const range=(n,a=1)=>Array.from({length:n-a+1},(_,i)=>[i+a,i+a]);
const select=(key,title,options,value)=>`<label>${title}<select name="${key}">${options.map(([id,name])=>
  `<option value="${id}" ${id===value?"selected":""}>${name}</option>`).join("")}</select></label>`;
const passField='<label>合言葉<input name="pass" type="password" maxlength="40" placeholder="なし・または4〜20文字" autocomplete="off"></label>';
const title=r=>ROOM_SPECIES[r.species][0]+"の部屋";
const venue=r=>label(r.area || (r.same&&r.last) || (r.config.areas.length===1 && r.config.areas[0]));
import {TIMES} from "../games/tag/tag-match.js";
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
export function createHall({ctx,btn,invitedRecently=()=>false,esc,refresh,root,open,close}) {
  const $=s=>root.querySelector(s);
  const button=(a,text,ic="",cls="",pressed)=>btn("hall:"+a,text,ic,cls,pressed);
  const main=(a,text,ic="")=>button(a,text,ic,"ol-main");
  const rooms=new Map(), muted=new Set();
  let roomAsk,returnToGroup=false;
  // 確認を開いた時点の権限や相手が変わったら、そのまま実行しない。
  function cancelQuestion(){
    roomAsk?.abort();
    roomAsk=null;
  }
  async function decide(kind,data,accept){
    if(!current)return;
    cancelQuestion();
    const request=roomAsk=new AbortController(),id=current.id,revision=current.revision;
    const yes=await askConfirm({...confirmCopy(kind,data),signal:request.signal});
    if(roomAsk!==request)return;
    roomAsk=null;
    if(yes&&current?.id===id&&current.revision===revision)accept(revision);
  }
  function exitChoice(){
    return people[0]?.[0]===self && people.length>1 && ["open","check"].includes(current?.phase);
  }
  let focusId, lastStyle, hallName, nextLook=0, nextCount=0, count=0;
  let resume, lostAt=0, retry, keep;
  let huntReady=false;
  let invitedGame="",invitation="",ws, self, current, people=[], pending, ready=false, error="", page="", filter="", joinId="", bird=1;
  let deadline, timer, pendingPeople=[], messages=[], live=[], target, lastTarget, interested=false;
  const finale=createTagSounds(getSfxOutput);
  let souvenir,finalRows=[],finalPath,album,studio,releaseStudio;
  const listeners=new Set();
  function photoState(){
    const ids=album?.ids||[];
    return {key:album?.key,active:!!album,joined:ids.includes(self),styles:people.filter(p=>ids.includes(p[0])).map(p=>p[8])};
  }
  function changeAlbum(value){
    album=value;
    for(const notify of listeners)notify(photoState());
  }
  const photos={
    subscribe(fn){listeners.add(fn);fn(photoState());return ()=>listeners.delete(fn);},
    set(value,key){if(album&&album.key===key)send("photo",{key,value});}
  };
  // 残り時間は一覧の比較に含めない。更新中に参加ボタンを押しても同じ要素で受け取る。
  function showDeadline(){
    const el=$("[data-hall-time]");
    if(!el)return;
    const seconds=String(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
    if(el.textContent!==seconds)el.textContent=seconds;
  }
  function mount(){
    if(current?.phase==="check")showDeadline();
    if (heat) displayHeat(secondsLeft());
    releaseStudio?.();releaseStudio=null;
    const el=$(".team-studio");
    if(page==="studio"&&el)releaseStudio=mountStudio(el,ctx.renderer,studio);
  }
  let autoFollow=false, snapshot=[], caught, inGame=null, watchRoom="";
  const camera=watchControls(root,act,ctx.resumeWatch);
  let practicing=false,nextWarm=0;
  const trainees=new Map();
  let heat,heatTimer,pendingDrill,boardKey,boardRows=[],onBoard;
  const drillNames={dash:"ダッシュ",jump:"ジャンプ",web:"糸",glide:"滑空",dive:"急降下",parkour:"パルクール",flight:"ワシ",swoop:"急襲",hide:"隠密",cards:"札集め",chase:"追跡",escape:"逃走",hunt:"争奪戦"};
  let heatListener,boardTimer,nextBoard=0,measuring=false;
  // 秒数が変わっても待機室のボタンと入力中の文字を作り直さない。
  function heatLabel(){
    return drillNames[heat.key.slice(2)]+"（"+(heat.key[0]==="2"?"実戦":"基本")+"） "+heat.n+'人　あと<span data-heat-left></span>秒';
  }
  const secondsLeft=()=>Math.max(0,Math.ceil((heat.until-performance.now())/1000));
  function displayHeat(left){
    for(const el of root.querySelectorAll("[data-heat-left]")){
      if(el.textContent!==String(left))el.textContent=left;
    }
  }
  function updateHeat(){
    if(!heat)return;
    const left=secondsLeft();
    displayHeat(left);
    heatListener?.(heat,left);
  }
  const drillKey=c=>(c.practical?"2-":"1-")+c.id;
  function cancelDrill(){
    if(pendingDrill){send("training",{value:false});pendingDrill.finish(null);}
  }
  function clearHeat(){
    clearInterval(heatTimer);clearTimeout(boardTimer);heat=null;heatListener=null;onBoard=null;boardRows=[];boardKey=null;
    cancelDrill();
  }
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
  let tape,frame,recentTape,replay,saved=[],picks=[];
  const durationText=t=>Math.floor(t/60000)+":"+String(Math.floor(t/1000)%60).padStart(2,"0");
  let archiveError=false,writing=false,listing=false;
  function recording(m,recent=false) {
    const suffix=recent?"":"-"+m.id;
    const photo=venueImage(m), date=new Date(m.id);
    const duration=durationText(recent?m.frames.at(-1).t:m.length);
    const when=date.toLocaleDateString()+"　"+date.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    const info=recent?"直前の試合":(m.id===recentTape?.id?"直前の試合・保存済み":when);
    return `<section class="hr-tape">
      <div class="hr-print"><img alt="" loading="lazy" src="${photo}"><span>${duration}</span></div>
      <div><small>${info}</small><b>${label(m.area)}　${RULES[m.rule]}</b>
        <small>${recent?when:m.count+"人　"+(m.bytes/1048576).toFixed(2)+" MB"}</small></div>
      <div class="hr-reel">
        ${main("playTape"+suffix,recent?"見返す":"再生","play")}
        ${button("photoTape"+suffix,illustration("camera")+"集合写真")}
        ${recent?(writing?'<span role="status">保存中…</span>':button("store",illustration("save")+"保存")):button("forget"+suffix,"削除","","hr-forget")}
      </div></section>`;
  }
  function library(){
    // 同じ試合の入口を二重に並べない。端末から削除した場合は直前の試合として再び保存できる。
    const fresh=recentTape&&!saved.some(m=>m.id===recentTape.id);
    const header=fresh?recording(recentTape,true):"";
    const info='<p class="hr-storage">この端末に選手名と服装も保存します。チャットは残りません。</p>';
    const list=saved.map(m=>recording(m)).join("");
    const alert=archiveError?'<p role="alert" class="hr-save-error">リプレイを扱えませんでした。端末の保存設定や空き容量をご確認ください。</p>':"";
    const empty=listing?'<p role="status">読み込み中…</p>':archiveError?button("library","もう一度読み込む"):'<p class="hr-quiet">まだ保存していません。試合に参加したり観戦したりすると、ここから保存できます。</p>';
    return {heading:"リプレイ",body:`<div class="hr-library">${alert}${info}${header}<h3>保存した試合 <span>${saved.length}</span></h3>${list||empty}</div>`,foot:button("directory","戻る")};
  }
  async function libraryAction(op,id){
    if(op==="store"&&(!recentTape||writing||saved.some(m=>m.id===recentTape.id)))return;
    const store=op==="store"?recentTape:null;
    if(store)writing=true;
    if(op==="library")listing=true;
    archiveError=false;
    page="library";
    refresh();
    try{
      if(store){
        await archive("save",store);
        ctx.showToast("リプレイを保存しました",1200);
      }
      if(op==="drop")await archive("remove",id);
      if(op==="playTape"||op==="photoTape"){
        const data=id?JSON.parse(await (await archive("read",id)).text()):recentTape;
        if(page!=="library"||!data)return;
        if(op==="photoTape"){
          // 集合写真の「入賞CPU」は従来どおり再生終了時の先頭3人。中継に最終判定の札数は含まれない。
          const rows=[...data.frames.at(-1).rows].sort((a,b)=>b[4]-a[4])
            .map((p,i)=>({id:p[6],rank:i+1,style:p[11]}));
          studio={rows,local:ctx.net().style};
          page="studio";refresh();return;
        }
        tape=data;page="live";autoFollow=true;
        camera.reset();
        camera.recorded=!!tape.track?.length;
        replay={room:{config:tape,area:tape.area},speed:1,paused:false,t:0,last:performance.now(),end:tape.frames.at(-1).t};
        refresh();advance();
        return;
      }
      saved=(await archive("list")).reverse();
    }catch{
      archiveError=true;
    }finally{
      if(store)writing=false;
      if(op==="library")listing=false;
    }
    if(page!=="library")return;
    refresh();
    if(store){
      const key=archiveError?"store":"playTape-"+store.id;
      const target=$('[data-ol="hall:'+key+'"]');
      target?.focus({preventScroll:true});
      target?.closest("section")?.scrollIntoView({block:"nearest"});
    }
  }
  function advance(delta=0){
    const r=replay,now=performance.now();
    r.t=Math.max(0,Math.min(r.end,r.t+delta+(r.paused?0:(now-r.last)*r.speed)));
    r.last=now;
    if(r.t===r.end)r.paused=true;
    const index=frameIndex(tape.frames,r.t),next=tape.frames[index];
    if(frame!==next){
      frame=next;
      present(frame,frame.rows);
    }
    const set=(sel,value)=>{
      const el=$(sel);
      if(el && el.textContent!==value)el.textContent=value;
    };
    set("[data-replay]",durationText(r.t)+" / "+durationText(r.end));
    set('[data-ol="hall:pause"]',r.t===r.end?"最初から":r.paused?"再生":"停止");
    set('[data-ol="hall:speed"]',r.speed+"倍");
  }
  let practiceWatch=null,practiceTimer,slotCursor=0;
  function progressText(key,p){
    const id=key.slice(2),v=p[14],advanced=key.startsWith("2-");
    if(!id)return "札 "+p[5]+"枚";
    if(id==="hunt")return v+"/"+(advanced?2:1)+"組";
    if(id==="jump")return v+"/4段";
    if(id==="cards")return v+"/"+(advanced?12:5)+"種";
    if(id==="escape")return "札 "+v+"/"+(advanced?7:3)+"枚";
    if(id==="chase")return advanced&&!v?"察知前":"追跡中";
    if(id==="parkour")return ["助走","跳躍","滑空","着地"][v]||"";
    if(!advanced||id==="dive")return v+"m";
    if(id==="hide")return "隠密 "+v+"/2枚";
    if(id==="web")return "糸 "+v+"/2本";
    if(id==="swoop")return ["助走","急襲の準備","急襲","再加速"][v]||"";
    if(id==="glide")return v===3?"急降下へ":v===2?"滑空中":"跳躍";
    return v===2?"着地へ":v?"復路":"往路";
  }
  function receivePractice(m){
    if(!practiceWatch||page!=="live"||current?.phase!=="open"||current.id!==m.id)return;
    if(m.t==="warmEnd"){
      back();
      ctx.showToast(m.update?"争奪戦の札が異なります。ページを再読み込みしてください。":m.busy?"練習の観戦席は満員です。":m.ms?"練習終了　"+(m.ms/1000).toFixed(2)+"秒":"練習が終わりました。");
      return;
    }
    const w=practiceWatch;
    if(!tape){
      const area=current.config.areas[0],rule=m.key?(m.key.endsWith("-hunt")?"hunt":"normal"):current.config.rule;
      tape={area,rule,deck:rule==="hunt" && huntReady ? HUNT_EDITION : undefined,practice:true,partial:true,seed:m.key?17331:Number(current.id)||1,duration:m.key?120:900,frames:[],picks:[]};
      w.key=m.key;
      w.label=m.key?drillNames[m.key.slice(2)]+(m.key[0]==="2"?"・実戦":"・基本"):"自由練習";
      refresh();
    }
    for(const [id,x,y,z,yaw,f,at,visual,count,slots,progress] of m.rows){
      const seat=people.find(q=>q[0]===id);
      if(!seat)continue;
      for(const slot of slots){
        const k=id+"."+slot;
        if(!w.seen.has(k)&&w.seen.size<12000){w.seen.add(k);tape.picks.push([id,slot]);}
      }
      live.push([seat[1],x/100,z/100,Number(["2-swoop","1-swoop","2-chase","1-chase"].includes(m.key)),null,count,id,y/100,yaw/1000,m.ms+TIMES.prep+at-m.now,f,seat[8],0,visual,progress]);
    }
    if(!m.last)return;
    clearTimeout(practiceTimer);
    practiceTimer=setTimeout(()=>{if(practiceWatch===w){back();ctx.showToast("練習の映像が途切れました。");}},5000);
    if(live.length){
      if(!live.some(q=>q[6]===target)&&target)target=live[0][6];
      const ms=m.ms;
      w.origin??=m.now;
      w.prep=ms<0;
      frame={ms,t:m.now-w.origin,left:Math.ceil(ms<0?-ms/1000:Math.max(0,tape.duration-ms/1000)),n:tape.picks.length,rows:live};
      tape.frames.push(frame);
      if(tape.frames.length>32)tape.frames.shift();
      present(frame,live);
    }
    live=[];
  }
  function stopWatch(){
    const wasPractice=!!practiceWatch;
    clearTimeout(practiceTimer);
    if(practiceWatch){send("watchPractice",{to:null});practiceWatch=null;}
    if(!replay && !tape?.practice && tape?.frames.length)recentTape=tape;
    tape=frame=null;picks=[];
    if(page==="live"&&!replay&&!wasPractice)send("watch",{value:false});
    replay=null;
    root.classList.remove("show-table","clean-view","flying","cast-cursor");
    camera.reset();
    live=[];snapshot=[];target=null;autoFollow=false;caught=null;
  }
  const send=(t,data={})=>{
    if (ws?.readyState!==1) return;
    if (!huntReady && ((t==="create" && data.config.rule==="hunt") || (t==="joinRoom" && data.game==="hunt"))) {
      watchRoom="";
      return roomWarning("争奪戦の札を更新中です。少し待ってページを再読み込みしてください。");
    }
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
    huntReady=false;
    clearTimeout(retry);
    error="";
    let s;
    try { s=ws=new WebSocket(tagEndpoint(ctx.relay,location.hostname)); }
    catch { error="部屋に接続できません。接続先を確認してください。"; return; }
    s.onopen=()=>{if(s===ws){lastStyle=ctx.net().publicStyle;hallName=ctx.myName();send("hall",{v:11,name:hallName,style:lastStyle,resume,deck:HUNT_EDITION});}};
    s.onmessage=({data})=>{
      if(s!==ws || typeof data!=="string" || data.length>1024) return;
      let m;
      try { m=JSON.parse(data); } catch { return; }
      if(current&&m?.id===current.id&&m.t==="heat"){
        clearInterval(heatTimer);
        heat=m.left>1200?{key:m.key,n:m.n,until:performance.now()+m.left}:null;
        if(heat)heatTimer=setInterval(()=>{
          if(heat.until-performance.now()<1200){
            clearInterval(heatTimer);heat=null;heatListener?.(null);refresh();
          }else updateHeat();
        },250);
        heatListener?.(heat,Math.ceil(m.left/1000));
        refresh();return;
      }
      if(current&&m?.id===current.id&&m.t==="times"){
        if(m.key!==boardKey)return;
        if(m.first)boardRows=[];
        boardRows.push(...m.rows);
        if(m.last)onBoard?.(boardRows.flatMap(([id,ms])=>{
          const person=people.find(q=>q[0]===id);
          return person?[{name:person[1],mine:id===self,ms}]:[];
        }));
        return;
      }
      if(m?.id===current?.id&&pendingDrill&&(m.t==="drillBusy"||m.t==="drill"&&m.key===pendingDrill.key)){
        const now=performance.now();
        pendingDrill.finish(m.t==="drill"?now+m.left-(now-pendingDrill.sent)/2:null);return;
      }
      if(m?.t==="endTraining"){clearHeat();ctx.stopTraining();return;}
      if(m?.t==="album"){changeAlbum(m);return;}
      if (m?.t==="hello") {
        // 端末が先に切断に気づくと、前の接続がまだ席を使っている。
        // 新しい接続の番号で上書きせず、元の席を数秒だけ探し直す。
        if(lostAt && !m.restored && Date.now()-lostAt<5000){
          ws=null;
          s.close(1000);
          retry=setTimeout(connect,2000);
          return;
        }
        huntReady=m.deck===HUNT_EDITION;
        self=m.id;resume=m.resume;
        if (lostAt && !m.restored) {reset();ctx.stopTraining();ctx.showToast("参加中の部屋に戻れませんでした。");}
        lostAt=0;ready=!!m.restored;
        if(m.restored && practicing)send("training",{value:true});
        clearInterval(keep);
        keep=setInterval(()=>send("pong"),25000);
      }
      if(m?.t==="warmView"||m?.t==="warmEnd"){receivePractice(m);return;}
      if(m?.t==="warm"){
        if(!practicing || current?.phase!=="open")return;
        const now=performance.now();
        for(const [key,x,y,z,yaw,f,stamp] of m.rows){
          const seat=m.compact?people[key]:people.find(p=>p[0]===key);
          const id=seat?.[0],at=m.compact?m.now-stamp:stamp;
          if(!seat || !seat[5] || seat[7])continue;
          const old=trainees.get(id);
          if(old?.at>=at)continue;
          trainees.set(id,{id,name:seat[1],style:seat[8],x:x/100,y:y/100,z:z/100,yaw:yaw/1000,f,at,received:now});
        }
        return;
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
      if (m?.t==="out") {
        const walk=returnToGroup;
        reset();ctx.stopTraining();
        if(walk)close();
        else if(syncName()){refresh();return;}
      }
      if (m?.t==="notice") {watchRoom="";error=m.message;roomWarning(error);return;}
      if (m?.t==="room") { if(m.room.phase!=="open")clearHeat(); pending={...m.room,revision:m.revision}; pendingPeople=[];deadline=Date.now()+m.left*1000;return; }
      if (m?.t==="seat" && current && m.i>=0 && m.i<=people.length){
        if(current.revision!==m.revision || people[m.i]?.[7]!==m.person[7])cancelQuestion();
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
        const started=pending.phase==="play" && current?.phase!=="play";
        const entered=!current;
        if(current?.revision!==pending.revision || current?.phase!==pending.phase || people[0]?.[0]!==pendingPeople[0]?.[0])cancelQuestion();
        // 参加者の出入りだけなら入力中の設定は残し、確定する前に人数をもう一度調べる。
        const revised=page==="nextRound"&&(pending.phase!=="open" || current?.revision!==pending.revision && current?.total===pending.total);
        current=pending;pending=null;people=pendingPeople;error="";
        if(revised || (page==="nextRound"&&people[0]?.[0]!==self) || (["exitChoice","passTo"].includes(page)&&!exitChoice()))page="";

        inGame?.({enabled:current.chat});
        if (entered || check || (page==="chat" && !current.chat) || (page==="live" && !replay && current.phase!==(practiceWatch?"open":"play"))) page="";
        const reserved=current.config.watch && people.some(p=>p[0]===self && p[2]===-2 && !p[6]);
        if(page!=="live" && (practiceWatch || tape || snapshot.length))stopWatch();
        if(started){changeAlbum(null);finalRows=[];finalPath=null;}
        if(started && reserved){
          if(replay)stopWatch();
          ctx.stopTraining();
          if(!ctx.busy()){
            page="live";
            autoFollow=people.every(p=>!p[6]);
            open();
            send("watch",{value:true});
          }else ctx.showToast("試合が始まりました。待機室から観戦できます。",4000);
        }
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
          ctx.showToast(reserved?"開始したら自動で観戦します。":"まもなく出発。待機室で参加を選んでください。",4000);
        }
        if(entered && page!=="live" && interested && current.config.rule!=="hunt"){const room=current.id;setTimeout(()=>{if(current?.id===room)send("want");},250);}
        clearInterval(timer);
        if (current.phase==="check") {
          showDeadline();
          timer=setInterval(showDeadline,250);
        }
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
      if(m?.t==="fieldPicks" && page==="live" && !replay){
        if(m.start===0)picks.length=0;
        if(m.start===picks.length)picks.push(...m.part);
        return;
      }
      if(m?.t==="honors" && page==="live" && !replay && Array.isArray(m.part) && m.part.length<=2 && finalRows.length<32){
        finalRows.push(...m.part);return;
      }
      if(m?.t==="trail" && page==="live" && !replay && finalRows.length){
        souvenir=keepStamp(makeStamp({at:Date.now(),room:ROOM_SPECIES[current.species],
          records:ctx.records,area:current.area,rule:current.config.rule,rows:finalRows,replay:tape,reason:"time"}));
        souvenir.saved.then(ok=>{if(ok)ctx.showToast("観戦の記念切手を対戦受付の切手帳に貼りました",3000);});
        finalPath=m.path;stopWatch();page="podium";finale.play("podium");refresh();return;
      }
      if(m?.t==="live" && page==="live" && !replay && current){
        live.push(...m.rows);
        if(m.last){
          const {rule,duration}=current.config;
          tape??={id:Date.now(),area:current.area,rule,duration,seed:m.seed,size:m.size,deck:rule==="hunt" && huntReady ? HUNT_EDITION : undefined,picks,frames:[]};
          frame=addFrame(tape,m,live,performance.now());
          present(frame,live);live=[];
        }
        return;
      }
      if(ready && (!page || m.t==="listed" || m.t==="people")) refresh();
    };
    s.onclose=()=>{
      if(s!==ws)return;
      cancelQuestion();returnToGroup=false;
      changeAlbum(null);ws=null;clearInterval(keep);
      if(measuring||pendingDrill){
        clearHeat();measuring=false;
        ctx.stopTraining();
        ctx.showToast("接続が切れたため、練習の計測を中断しました。");
      }
      if(current && resume){
        lostAt||=Date.now();
        if(Date.now()-lostAt<60000){
          if(page==="live")stopWatch();
          page="";
          retry=setTimeout(connect,Math.min(5000,900+(Date.now()-lostAt)/4));
          refresh();return;
        }
      }
      reset();error="部屋との接続が切れました。";
      ctx.stopTraining();refresh();
    };
  }
  function disconnect(){
    const s=ws;
    ws=null;resume=null;clearInterval(keep);s?.close(1000);reset();
  }
  // 対戦の表示名は接続時に決まる。試合や待機室を中断せず、退出後に更新する。
  function syncName(){
    if(current || !ws || ws.readyState!==1 || hallName===ctx.myName())return false;
    disconnect();
    connect();
    return true;
  }
  function reset(){
    cancelQuestion();returnToGroup=false;
    clearHeat();changeAlbum(null);finalRows=[];finalPath=null;
    if(page==="live")stopWatch();
    inGame?.({enabled:false});
    measuring=false;practicing=false;trainees.clear();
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
    const place=r.area || (r.config?.areas?.length===1?r.config.areas[0]:"");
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
  const history=()=>messages.filter(m=>!muted.has(m.id)).map(m=>`<p${m.id===self?' class="hr-me"':""}><b>${esc(m.name)}</b>${esc(m.text)}</p>`).join("")||
    `<div class="hr-silent">${illustration("friends")}まだ会話はありません</div>`;

  const levels=rule=>rule==="hunt"?[[0,"やさしい"],[1,"ふつう"],[2,"強い"]]:
    [[3,"はじめて"],[0,"やさしい"],[1,"ふつう"],[4,"強い"],[2,"とても強い"]];
  const roomVisibility=(listed,watch,key)=>
    [listed?"一覧掲載":"番号のみ",key?"合言葉あり":"合言葉なし",watch?"観戦可":"観戦不可"].join("・");
  function saveRoom(r){
    const {listed=true,watch=true}=r?.config||{};
    const name=r?"変更する":"この内容で作る";
    return main(r?"applyRound":"save",`<span>${name}<small data-room-status>${roomVisibility(listed,watch,r?.password)}</small></span>`);
  }
  function roomWarning(message,key) {
    const form=$(".hr-form");
    if(!form || !["create","nextRound","join"].includes(page))return ctx.showToast(message,3300);
    const field=key&&form.elements.namedItem(key);
    const warning=document.createElement("p");
    warning.className="hr-warning";
    warning.setAttribute("role","alert");
    warning.id="room-warning";
    clearWarning(form);
    if(field){
      field.setAttribute("aria-invalid","true");
      field.setAttribute("aria-describedby",warning.id);
      field.closest("label").after(warning);
      field.focus({preventScroll:true});
    }else form.prepend(warning);
    warning.textContent=message;
    warning.scrollIntoView({block:"nearest"});
  }
  function clearWarning(form){
    form.querySelector(".hr-warning")?.remove();
    for (const field of form.querySelectorAll("[aria-invalid]")){
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
  }
  root.addEventListener("input",e=>{
    const form=e.target.closest(".hr-form");
    if(!form)return;
    clearWarning(form);
    // 一覧に届いている部屋は、番号だけで遊びを合わせる。非掲載の部屋は手動で選べる。
    if(page==="join" && e.target.name==="number"){
      const room=rooms.get(roomNumber(e.target.value));
      if(room)form.elements.game.value=game(room.config.rule);
    }
    const status=$("[data-room-status]");
    if(!status)return;
    const el=form.elements;
    const key=!el.clearPass?.checked && (current?.password||!!el.pass.value.trim());
    const text=roomVisibility(el.listed.checked,el.watch.checked,key);
    if(status.textContent!==text)status.textContent=text;
  });
  function createForm(r){
    const c=r?.config,rule=c?.rule||filter||"normal",hunt=rule==="hunt";
    const rules=Object.entries(RULES).filter(([id])=>!r||id!=="hunt");
    const venue=c?.areas.length===1?c.areas[0]:"";
    const password=r?.password?`<label><input type="checkbox" name="clearPass">合言葉をなくす</label>
      <label>新しい合言葉<input type="password" name="pass" maxlength="40" autocomplete="new-password" placeholder="空欄なら今のまま"></label>`:passField;
    return `<form class="hr-form hr-create">
      <div class="hr-course"><img src="${venue?venueImage(r):"assets/ui/guide-campus.webp"}" alt=""><div>
      ${r&&hunt?'<input type="hidden" name="rule" value="hunt"><b>生き物争奪戦</b>':select("rule","遊び",rules,rule)}
      ${select("venue","会場",[["","ランダム"],...places.map(id=>[id,label(id)])],venue)}
      </div></div>
      ${select("call","ひとこと",CALLS.map((s,i)=>[i,s]),c?.call??0)}
      <div class="hr-public">
        <label><input name="listed" type="checkbox" ${c?.listed===false?"":"checked"}>部屋を一覧に載せる</label>
        <label><input name="watch" type="checkbox" ${c?.watch===false?"":"checked"}>観戦を許可</label>
        ${password}
      </div>
      <fieldset data-ban ${venue?"hidden":""}><legend>抽選から外す会場</legend>${places.map(id=>`<label><input name="ban" type="checkbox" value="${id}" ${c&&!venue&&!c.areas.includes(id)?"checked":""}>${label(id)}</label>`).join("")}</fieldset>
      ${r?.last?`<label data-rematch ${venue?"hidden":""}><input name="same" type="checkbox" ${r.same?"checked":""}>前の会場（${label(r.last)}）で再戦</label>`:""}
      ${select("minutes","制限時間",range(15,5).map(([n])=>[n,n+"分"+(n===7?"（標準）":"")]),(c?.duration??420)/60)}
      ${select("level","CPUの強さ",levels(rule),c?.level??1)}
      <details><summary>定員・<span data-oni ${hunt?"hidden":""}>鬼・</span>CPUの人数</summary>
      ${select("capacity","定員",[[0,"会場の上限"],...range(32,2)],c?.capacity??0)}
      <div data-count ${hunt?"hidden":""}>${select("count","最初の鬼",[[0,"人数に合わせる"],...range(31)],c?.count??0)}</div>
      ${select("fill","CPUで補う人数", [[-1,"定員まで自動"],[0,"人だけ"],...range(32,2).map(([n])=>[n,"合計"+n+"人まで"])],c?.fill??-1)}
      </details></form>`;
  }
  root.addEventListener("change",e=>{
    const f=e.target.closest(".hr-form");
    if (!f) return;
    const el=f.elements;
    if(el.clearPass)el.pass.disabled=el.clearPass.checked;
    if(el.same)f.querySelector("[data-rematch]").hidden=!!el.venue.value;
    if(el.venue){
      f.querySelector("[data-ban]").hidden=!!el.venue.value;
      if(e.target===el.venue) f.querySelector(".hr-course img").src=
        el.venue.value?venueImage({area:el.venue.value}):"assets/ui/guide-campus.webp";
    }
    if(e.target===el.rule && el.level){
      f.querySelector("[data-oni]").hidden=f.querySelector("[data-count]").hidden=el.rule.value==="hunt";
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
    const link=button("library","リプレイ","telescope","hr-talk");
    if (!ws && !error) return {body:link+"<p>「部屋をさがす」を押すと、表示名を使って接続します。部屋番号がある人もここから参加できます。</p>",foot:main("retry","部屋をさがす","online")};
    if (!ready) return {body:link+`<p>${error||"部屋をさがしています…"}</p>`,foot:error?main("retry","つなぎ直す"):""};
    if (page==="create") return {heading:"部屋を作る",body:createForm(),foot:saveRoom()};
    if (page==="join") {
      const r=rooms.get(joinId);
      if(r && r.total>=r.limit)return {heading:"満員です",body:"<p>空席がなくなりました。班のまま別の部屋で遊べます。</p>",foot:button("directory","ほかの部屋へ")+main("create","部屋を作る","online")};
      if(joinId && !r) return {heading:"部屋に参加",body:"<p>この部屋の募集は終了しました。</p>",foot:main("directory","部屋一覧へ")};
      return {heading:"部屋に参加",body:`<form class="hr-form" data-room="${esc(joinId)}">${r?`<div class="hr-card">${card(r)}</div>${spectatable(r)?`<div class="hr-spectate"><img alt="" src="${venueImage(r)}"><p>${icon("telescope")}選手の動きを上空から見て、気になる選手を追えます。</p></div>`:""}`:
        `<label>部屋番号<input name="number" type="text" inputmode="numeric" autocomplete="off" placeholder="6桁" value="${esc(invitation)}"></label>
        ${select("game","遊び",[["tag","鬼ごっこ"],["hunt","生き物争奪戦"]],invitedGame||game(filter))}`}${!r||r.password?passField:""}</form>`,
        foot:spectatable(r)?button("joinRoom","次の試合を待つ")+main("joinWatch","観戦する","telescope"):main("joinRoom",r?.phase==="play"?"次の試合を待つ":"待機室に入る")};
    }
    const shown=[...rooms.values()].filter(r=>!filter||r.config.rule===filter).sort((a,b)=>Number(recruiting(b))-Number(recruiting(a)));
    const group=(items,caption,symbol)=>items.length?`<h3>${icon(symbol)}${caption} <span>${items.length}</span></h3><div class="hr-posts">${items.map(postcard).join("")}</div>`:"";
    const sections=group(shown.filter(recruiting),"募集中の部屋","online")+
      group(shown.filter(spectatable),"観戦できる試合","telescope")+
      group(shown.filter(r=>!recruiting(r)&&!spectatable(r)),"ほかの部屋","clock");
    return {body:`<div class="hr-filter">${[["","すべて"],...Object.entries(RULES)].map(([id,name])=>button("rule-"+id,name,"",filter===id?"ol-main":"",filter===id)).join("")}</div>
      ${sections||`<p class="hr-quiet">${filter&&rooms.size?"このルールの部屋はありません。「すべて」でほかの部屋を見られます。":"部屋を作って仲間を待つか、ひとりで練習してみよう。"}</p>`}
      ${link}`,
      foot:button("number","番号で参加","lock")+main("create","部屋を作る","online")};
  }
  function broadcastView(r){
    const c=r.config;
    return {heading:practiceWatch?"練習を観戦":replay?"リプレイ":"観戦中",body:`<canvas class="hr-map" width="560" height="500" aria-label="観戦"></canvas>
      <div class="cast-line${practiceWatch?" practice-line":""}"><b>${practiceWatch?practiceWatch.label+"　"+AREAS[c.areas[0]].label:RULES[c.rule]+"　"+venue(r)}</b><time></time><span data-field></span></div>
      <span class="cast-tip">${practiceWatch?"左右クリック 選手切替":"C 自動観戦"}　Ctrl ボタン操作　H 表示切替</span><div class="cast-news" role="status" hidden></div>
      <div class="cast-buttons">${replay && tape.track?.length?button("original","自分の視点"):""}${practiceWatch?"":button("auto","自動","telescope")}${button("rank",practiceWatch?"選手":"得点順","medal","",false)}${button("sky","全体を見る","","cast-pc")}${button("fly","自由","camera","cast-pc")}${button("center","背後へ","","cast-pc")}${button("view","視点","camera","cast-phone")}${r.chat&&!practiceWatch?button("cheer","応援","heart"):""}</div>
      ${replay?`<div class="cast-replay"><small data-replay></small>${button("rewind","−5秒")}${button("pause","停止")}${button("forward","＋5秒")}${button("speed","1倍")}</div>`:""}
      <div class="cast-flight"><div data-stick>移動</div><button data-lift="KeyE">上昇</button><button data-lift="KeyQ">下降</button></div><div class="hr-rank" role="group" aria-label="選手を選ぶ"></div><div class="cast-top" role="group" aria-label="得点順" hidden></div>`,foot:button("prev","前へ")+'<div class="cast-name"><small data-mode>観戦中</small><b data-live-score>選手を確認中…</b></div>'+main("next","次の選手")};
  }
  function teamSeats(r){
    const net=ctx.net(),free=r.limit-r.total;
    const mates=net.roster().filter(p=>p[5]&&!net.isBlocked(p[4]));
    const disabled=r.locked||free<=0;
    const rows=mates.map(([,,name,style,id])=>{
      const reason=disabled?"受付停止中":net.moodOf(id)===2||ctx.mood()===2?"招待休止中":invitedRecently(id)?"招待済み":"";
      return `<button type="button" class="ol-person" data-invite="${esc(id)}" data-kind="3" data-mate ${reason?"disabled":""}>${face(style)}<span class="ol-name">${esc(name)}<small>${reason||"この部屋に誘う"}</small></span></button>`;
    }).join("");
    return {heading:"班の仲間を誘う",body:`<div class="hr-card">${picture(r)}<span><b>${title(r)}</b>　空き ${free}人<small>${RULES[r.config.rule]} ・ ${venue(r)} ・ ${r.config.duration/60}分</small></span></div>
      <p>${disabled?"募集を再開するか、退出して別の部屋を選べます。":mates.length?"相手が参加を選ぶと入室します。席は先着順です。":"今は誘える仲間がいません。"}</p>
      ${r.password?"<p>合言葉は別に伝えてください。</p>":""}${disabled?"":rows}`,
      foot:main("directory","待機室へ戻る","back")};
  }
  function waiting(){
    const r=current, c=r.config, host=people[0][0]===self, mine=people.find(p=>p[0]===self);
    const active=r.phase==="open", check=r.phase==="check";
    if(page==="nextRound" && host && active){
      return {heading:"部屋の設定",body:createForm(r),foot:saveRoom(r)};
    }
    if(exitChoice() && (page==="exitChoice" || page==="passTo")){
      const summary=`<div class="hr-card hr-depart">${picture(r)}<span><b>${title(r)}　${r.total}人</b><small>${address(r)}</small></span></div>`;
      if(page==="passTo"){
        const heirs=people.slice(1).filter(q=>!q[7]);
        const rows=heirs.map(q=>button("passExit-"+q[0],face(q[8])+'<span class="ol-name">'+esc(q[1])+"</span>","","ol-person")).join("");
        return {heading:"主催を譲る相手",body:summary+(rows||"<p>ほかの人は再接続を待っています。</p>"),foot:main("cancelExit","部屋に残る","back")};
      }
      return {heading:"主催者の退出",body:summary+
        button("passTo","<span>主催を譲って退出する<small>次の主催者を選び、部屋を残します</small></span>","online","hr-talk")+
        button("disband","<span>部屋を解散する<small>全員が部屋の一覧に戻ります</small></span>","close","hr-talk"),
        foot:main("directory","部屋に残る","back")};
    }
    if(page==="podium" && finalRows.length){
      const table=finalRows.map(p=>`<div class="hr-place"><strong>${p.rank}位</strong><bdi>${esc(p.name)}</bdi><b>${p.points}点</b></div>`).join("");
      return {heading:"試合結果",body:`<div class="hr-final">
        <section class="hr-ceremony"><div>${podium(finalRows,esc)}
          ${main("studio",illustration("camera")+"集合写真を撮る")}</div>
          <div><h3>みんなの成績</h3>${table}</div>
        </section>
        ${distinctions(finalRows,esc)}${journey(finalPath,"優勝者")}</div>`,
        foot:main("directory","待機室へ戻る","back")};
    }
    if(page==="mates" && active)return teamSeats(r);
    if(page==="chat" && r.chat) return {heading:"部屋の会話",body:`<div class="hr-log" role="log">${history()}</div>
      <form class="hr-form hr-compose"><label>${r.phase==="play"?(mine[6]?"選手だけに届きます":"観戦・待機中の人だけに届きます"):"部屋の人だけに届きます"}<input name="message" maxlength="320" autocomplete="off" placeholder="160文字まで"></label></form>`,
      foot:main("send","送る","chat")};

    const seats=[mine,...people.filter(p=>p!==mine)];
    const focus=seats.find(p=>p[0]===focusId);
    const front=(focus && focus!==mine ? [mine,focus,...seats.slice(1).filter(p=>p!==focus)] : seats).slice(0,4);
    const outfit=p=>p===mine?ctx.net().style:p[8];
    const list=seats.map(p=>{
      const [id,name,answer,,want,training,selected,away]=p;
      const status=away?"再接続待ち":selected?"対戦中":training?"練習中":answer===-2?(r.phase==="play"?"観戦席":"観戦予定"):answer===1?"準備完了":answer===-1?"見送り":"準備中";
      const row=face(outfit(p))+`<span class="hr-participant">${esc(name)}${p===mine?"（自分）":""}<small>${p===people[0]?"主催者 ":""}${want?"鬼希望":""}</small></span><em class="hr-status" data-state="${answer}">${status}</em>`;
      return `<div class="hr-seat">${button("person-"+id,row,"",p===focus?"hr-chosen":"")}
        ${active&&c.watch&&training&&p!==mine&&!away?button("practiceView-"+id,"練習を観戦","telescope","hr-watch-training"):""}
        ${p===focus && p!==mine?'<div class="hr-tools">'+button("mute-"+id,muted.has(id)?"消音を解除":"消音")+(host&&active?button("host-"+id,"主催を交代")+button("kick-"+id,"外す"):"")+'</div>':""}</div>`;
    }).join("");
    let body=`<div class="hr-place"><em data-rule="${c.rule}">${RULES[c.rule]}</em><b>${venue(r)}　·　${c.duration/60}分</b></div>
      <div class="hr-scene"><canvas width="504" height="180" aria-label="${esc(front.map(p=>p[1]).join("、"))}"
        data-cast="${esc(front.map(outfit).join(","))}" data-ready="${front.map(p=>p[2]===1?p[0]:"").join(",")}"></canvas>
        ${people.length>4?`<b>ほか${people.length-4}人</b>`:""}</div>
      <div class="hr-place"><b>参加者　${r.total} / ${r.limit}人</b><span>${r.password?icon("lock"):""}部屋番号　${r.id}</span></div>`;
    const reserved=mine[2]===-2;
    if(active||check){
      const cpu=c.fill===0?"人だけ":"CPU "+levels(c.rule).find(([id])=>id===c.level)?.[1]+" ・ "+(c.fill===-1?"定員まで":c.fill+"人まで");
      body+=`<div class="hr-replay-plan"><b>${!r.last?"次の試合":r.same||c.areas.length===1&&c.areas[0]===r.last?label(r.last)+"で再戦":c.areas.length===1?label(c.areas[0]):"会場を再抽選"} ・ 準備完了 ${people.filter(p=>p[2]===1).length}人</b>
        <small>${cpu}${c.rule==="hunt"?"":" ・ 鬼 "+(c.count?c.count+"人":"人数に合わせる")}</small>
        ${active&&host?button("nextRound","部屋の設定を変える","controls","hr-talk"):""}</div>`;
    }
    if(active&&heat)body+='<div class="hr-viewer">'+button("heat","一緒にスタート","run")+"<span>"+heatLabel()+"</span></div>";
    if(active || check){
      if(active && host && r.total===1 && c.watch && c.fill && !reserved)
        body+='<div class="hr-viewer">'+button("cpuWatch","CPU戦を観戦","telescope")+"<span>自分は参加せず、すぐに始めます。</span></div>";
      else if(c.watch)body+=`<div class="hr-viewer">${button("reserve",reserved?"観戦を取り消す":"観戦する","telescope",reserved?"reserved":"",reserved)}<span>${reserved?"開始したら自動で観戦します。":"試合を上空から見ます。"}</span></div>`;
      else body+='<p class="hr-no-watch">この部屋では観戦できません。</p>';
    }
    const controls=waitingControls({room:r,mine,host,button});
    body=controls.top+body;
    body+='<div class="hr-seats" aria-label="参加者">'+list+'</div>';
    if(active && ctx.net().groupSize)body+=button("mates","班の仲間を誘う　空き "+(r.limit-r.total)+"人","online","hr-talk");
    if(active && c.fill===-1 && r.total<r.limit)body+='<small>空いた枠にはCPUが入ります。主催者の合図で出発します。</small>';
    body+=controls.ready;
    const recent=messages.findLast(m=>!muted.has(m.id));
    if(active&&finalRows.length)body+=button("podium","前の試合の表彰台","medal","hr-talk");
    if(!check)body+=button("library",recentTape?"直前の試合を保存・再生":"リプレイ","telescope","hr-talk");
    if(r.chat)body+=button("talk",`<span>部屋チャット<small>${recent?esc(recent.name+"　"+recent.text.slice(0,40)):"参加者と話す"}</small></span>`,"chat","hr-talk");
    body+=`<div class="hr-row">${button("walk","散歩で待つ","walk")}${active?button("train","練習場へ","run"):""}</div>`;
    if(active&&r.last&&ctx.net().groupSize)body+=button("groupWalk","部屋を出て班の散歩に戻る","walk","hr-talk");
    if(active)body+=button("drills","種目別コース","run","hr-talk");
    if(active && !reserved && c.rule!=="hunt")body+=button("want",mine[4]?"鬼希望をやめる":"鬼を希望","paw","hr-want");
    if(active && !reserved && !r.same && c.areas.length>1) body+=`<details><summary>避けたい会場に1票 ・ ${mine[3]?label(mine[3]):"任意"}</summary><div class="hr-filter">${c.areas.map(id=>button("vote-"+id,label(id),"",mine[3]===id?"ol-main":"")).join("")}${button("vote-","取り消す")}</div></details>`;
    body+=`<small>${c.listed?"一覧に掲載":"番号のみ"} ・ ${r.password?"合言葉あり":"鍵なし"} ・ ${state(r)}</small>`;
    if(host) body+=`<details><summary>募集の管理</summary><div class="hr-row">${button("lock",r.locked?"募集再開":"募集停止")}${button("chat",r.chat?"会話を止める":"会話を再開")}${active?button("rename","名前を再抽選"):""}</div></details>`;
    return {heading:title(r),body,foot:controls.foot};
  }
  function present(m,rows){
    snapshot=rows;caught=m.caught;
    if(autoFollow && snapshot.length){
      target=(snapshot.find(p=>p[6]===tape.self)||snapshot.find(p=>p[3])||snapshot[0])[6];
      autoFollow=false;
    }
    if(snapshot.length){
      const now=performance.now();
      camera.left=Number.isFinite(m.left)?Math.min(tape.duration,m.left):null;
      if(!tape.partial && report(camera.news,snapshot,tape.rule,m,now) && !camera.clean && !replay?.paused)playBell();
      if(camera.auto){
        const best=highlights(snapshot,tape.rule,m);
        if(now>=camera.nextCut || !snapshot.some(p=>p[6]===target)){
          target=best.subject[6];camera.nextCut=now+10000;
          camera.pair=best.other?.[6];
        }
        if(!camera.pair && best.subject[6]===target)camera.pair=best.other?.[6];
      }
    }
    draw(snapshot);
  }
  function draw(rows){
    const canvas=$(".hr-map");
    if(!canvas || !tape || !rows.length) return;
    const g=canvas.getContext("2d"), area=AREAS[tape.area];
    const focus=rows.find(p=>p[6]===target);
    if (!focus) target=null;
    canvas.setAttribute("aria-label",focus?focus[0]+"を追跡中":"会場を上から見る");
    const rank=practiceWatch?rows:[...rows].sort((a,b)=>b[4]-a[4]);
    const news=$(".cast-news"), seconds=camera.left;
    const time=$(".cast-line time");
    const clock=Number.isFinite(seconds)?Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"):"";
    const display=(practiceWatch?.prep?"開始まで ":"")+clock;
    if(time.textContent!==display)time.textContent=display;
    news.hidden=!(performance.now()<camera.news.until);
    if(!news.hidden && news.textContent!==camera.news.text)news.textContent=camera.news.text;
    $('[data-ol="hall:original"]')?.setAttribute("aria-pressed",String(camera.recorded));
    $('[data-ol="hall:auto"]')?.setAttribute("aria-pressed",String(camera.auto));
    const onis=rows.filter(p=>p[3]).length;
    const field=$("[data-field]"), countText=practiceWatch?rows.length+"人":onis?"鬼 "+onis+"人　逃走 "+(rows.length-onis)+"人":rows.length+"人";
    if(field.textContent!==countText)field.textContent=countText;
    root.classList.toggle("flying",!!camera.free && document.body.classList.contains("touch"));
    if(focus && canvas.classList.contains("overhead"))g.clearRect(0,0,canvas.width,canvas.height);
    canvas.classList.toggle("overhead",!focus);
    const mode=$("[data-mode]"), modeText=camera.auto?"自動観戦":!focus?"全体マップ":camera.free?"自由飛行":(focus[3]?"鬼":"選手")+"を追跡中";
    if(mode.textContent!==modeText)mode.textContent=modeText;
    if(practiceWatch)for(const op of ["prev","next","rank"]){
      const button=$('[data-ol="hall:'+op+'"]');
      if(button)button.hidden=rows.length<2&&!!focus;
    }
    const partial=rows.some(p=>p[4]==null);
    const place=p=>tiedPlace(rank,p[4]);
    const score=$("[data-live-score]"), scoreText=camera.free?(root.classList.contains("flying")?"なぞって見回す":"WASD 移動　Q / E 昇降"):focus&&practiceWatch?focus[0]+"　"+(practiceWatch.prep?"準備中":progressText(practiceWatch.key,focus)):focus&&partial?focus[0]+(focus[4]==null?"":"　"+focus[4]+"点"):focus?place(focus)+"位　"+focus[0]+"　"+focus[4]+"点":onis?"三角が鬼・丸が逃走者":"丸が選手";
    if(score.textContent!==scoreText)score.textContent=scoreText;
    // 上位3人（PC は追っている選手も）を出したままにする。全員の表を開いている間と、得点のない練習の観戦では隠す。
    const top=$(".cast-top");
    if(top){
      const phone=document.body.classList.contains("touch")||innerWidth<=580;
      const showTop=!practiceWatch && !partial && rows.length>1 && !root.classList.contains("show-table");
      const picked=showTop?rank.slice(0,3):[];
      if(showTop && !phone && focus && !picked.includes(focus))picked.push(focus);
      const html=picked.map(p=>button("follow-"+p[6],`<em>${place(p)}位</em><span>${esc(p[0])}</span><i>${p[4]}点</i>`,"",(p[3]?"oni":"")+(p===focus?" chosen":""))).join("");
      if(top.hidden===showTop)top.hidden=!showTop;
      if(top.dataset.html!==html){
        top.dataset.html=html;top.innerHTML=html;
        // 試合のお知らせを順位表のすぐ下に出す。行数が変わったときだけ高さを測り直す。
        if(top.dataset.rows!==String(picked.length)){top.dataset.rows=picked.length;root.style.setProperty("--cast-top",(showTop?top.offsetHeight+6:0)+"px");}
      }
    }
    const ranking=root.classList.contains("show-table");
    $('[data-ol="hall:rank"]').setAttribute("aria-pressed",String(ranking));
    if(ranking){
      const table=$(".hr-rank"),ids=rows.map(p=>p[6]).join();
      if(table.dataset.ids!==ids){
        table.dataset.ids=ids;
        table.innerHTML=rows.map(p=>button("follow-"+p[6],esc(p[0]))).join("");
      }
      for(const [i,p] of rows.entries()){
        const b=table.children[i], n=rank.indexOf(p);
        if(b.style.order!==String(n))b.style.order=n;
        const active=String(p===focus);
        if(b.getAttribute("aria-pressed")!==active)b.setAttribute("aria-pressed",active);
        const name=partial||practiceWatch?p[0]:place(p)+"位　"+(p[3]?"鬼　":"")+p[0]+"　"+p[4]+"点";
        if(b.textContent!==name)b.textContent=name;
      }
    }
    if(focus)return;
    camera.picks=[];
    drawWatchMap(canvas,ctx.terrain,area,rows,caught);
  }
  function back(){
    finale.stop();
    if(page==="studio"){page=studio.channel?"podium":"library";refresh();return true;}
    if(!page)return false;
    if(page==="passTo"){page="exitChoice";refresh();return true;}
    returnToGroup=false;
    watchRoom="";
    if(page==="live"){
      const wasReplay=!!replay;
      stopWatch();
      if(wasReplay){page="library";refresh();return true;}
    }
    page="";error="";refresh();return true;
  }
  function act(a){
    const [op,val]=a.split("-");
    const form=$(".hr-form");
    const formData=form && new FormData(form), get=k=>formData.get(k);
    const warn=message=>ctx.showToast(message,3300);
    const password=(formData?.get("pass")||"").trim();
    if(["save","applyRound","joinRoom","joinWatch"].includes(op) && !validRoomPassword(password))
      return roomWarning("合言葉は空欄か4〜20文字で入力してください。","pass");
    if(op==="studio"&&current&&finalRows.length){
      studio={rows:finalRows,channel:photos,attach:souvenir?.attach};
      page="studio";refresh();return;
    }
    if(["library","store","drop","playTape","photoTape"].includes(op))return libraryAction(op,Number(val));
    if(op==="forget"){askConfirm(confirmCopy("deleteReplay")).then(yes=>yes&&libraryAction("drop",Number(val)));return;}
    if(replay && ["rewind","forward","pause","speed"].includes(op)){
      if(op==="rewind"||op==="forward"||replay.t===replay.end)camera.news={quiet:performance.now()+500};
      if(op==="pause"){
        if(replay.t===replay.end)replay.t=0;
        replay.paused=!replay.paused;
      }
      if(op==="speed")replay.speed=replay.speed===4 ? .25 : replay.speed*2;
      advance(op==="rewind"?-5000:op==="forward"?5000:0);
      return;
    }
    // 保存した試合は部屋に入っていなくても視点を操作できる。
    if(page==="live" && op==="original" && replay && tape.track?.length){
      target=tape.self;
      camera.recorded=true;
      camera.auto=false;camera.free=null;camera.pair=null;camera.stick=null;
      root.classList.remove("show-table");
      draw(snapshot);return;
    }
    else if(page==="live" && op==="auto"){
      if(practiceWatch)return;
      camera.recorded=false;
      camera.auto=!camera.auto;
      camera.nextCut=0;camera.pair=null;camera.free=null;
      if(camera.auto){camera.pitch=.46;camera.distance=11;}
      root.classList.remove("show-table");
      draw(snapshot);return;
    }
    // スマホは「背後へ → 自由 → 全体」を1つのボタンで順に切り替える。全体から戻るときは前に追っていた選手へ。
    else if(page==="live" && op==="view"){
      const next=camera.free?"sky":!target?"center":"fly";
      if(next==="sky")lastTarget=target;
      if(next==="center"&&snapshot.some(p=>p[6]===lastTarget))target=lastTarget;
      return act(next);
    }
    else if(page==="live" && op==="rank"){root.classList.toggle("show-table");draw(snapshot);return;}
    else if(page==="live" && op==="clean"){camera.clean=root.classList.toggle("clean-view");return;}
    else if(page==="live" && ["prev","next","follow","sky","center","fly"].includes(op)){
      if(!snapshot.length)return;
      const i=snapshot.findIndex(p=>p[6]===target);
      root.classList.remove("show-table");
      camera.recorded=false;
      camera.stick=null;camera.auto=false;camera.pair=null;
      camera.free=op==="fly"&&!camera.free?{}:null;
      if(op==="center"){camera.yaw=null;camera.pitch=.48;camera.distance=11;}
      if(op==="sky")target=null;
      else if(op==="follow")target=val;
      else if(op==="next"||op==="prev"||i<0){
        const index=op==="prev"?Math.max(0,i)-1:i+1;
        target=snapshot[(index+snapshot.length)%snapshot.length][6];
      }
      draw(snapshot);return;
    }
    if(op==="retry") connect();
    else if(op==="directory")return back();
    else if(op==="rule") filter=val;
    else if(op==="nextRound")page="nextRound";
    else if(op==="create") page="create";
    else if(op==="number" || op==="room"){invitedGame=invitation="";joinId=val||"";page="join";}
    else if((op==="save"||op==="applyRound")&&formData){
      const rule=get("rule"), areas=get("venue")?[get("venue")]:places.filter(id=>!formData.getAll("ban").includes(id));
      if(op==="save"&&ctx.access(game(rule))==="locked")return warn("近くの写真を一枚開くと遊べます。");
      const input={rule,areas,capacity:+get("capacity"),duration:+get("minutes")*60,count:rule==="hunt"?0:+get("count"),
        fill:+get("fill"),level:+get("level"),listed:!!get("listed"),watch:!!get("watch"),call:+get("call")};
      if(op==="applyRound" && current){
        const {config,error}=roomSettings(current.config,input,people.length);
        if(error)return roomWarning(error);
        const pass=get("clearPass")?"":password||undefined;
        const same=!get("venue")&&!!get("same");
        if(same&&!areas.includes(current.last))return warn("前の会場を抽選に戻すか、再戦のチェックを外してください。");
        return decide("changeSettings",{},revision=>send("settings",{config,revision,pass,same}));
      }
      const config=roomConfig(input);
      if(!config)return roomWarning("人数に合う会場を1か所以上残してください。鬼は参加人数より少なくします。");
      return send("create",{config,pass:password});
    }else if(op==="joinRoom" || op==="joinWatch"){
      const r=rooms.get(joinId);
      if(joinId && !r)return back();
      const mode=r?game(r.config.rule):get("game");
      const id=roomNumber(joinId||get("number"));
      if(!id)return roomWarning("部屋番号を6桁で入力してください。","number");
      if(ctx.access(mode)==="locked")return warn("近くの写真を一枚開くと遊べます。");
      if(op==="joinWatch" && !spectatable(r))return warn("この試合は観戦できません。");
      watchRoom=op==="joinWatch"?id:"";
      return send("joinRoom",{id,game:mode,pass:password});
    }else if (!current) return;
    else if(op==="podium"&&finalRows.length)page="podium";
    else if(op==="mates" && current.phase==="open")page="mates";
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
    else if(op==="practiceView"&&current?.phase==="open"&&current.config.watch){
      if(!people.some(q=>q[0]===val&&q[5]&&!q[7]))return warn("練習が終わりました。");
      stopWatch();page="live";target=val;
      practiceWatch={label:"練習",seen:new Set()};
      send("watchPractice",{to:val});
      practiceTimer=setTimeout(()=>{if(practiceWatch){back();warn("練習の映像を受信できませんでした。");}},6000);
    }
    else if(op==="watch"){stopWatch();page="live";send("watch",{value:true});}
    else if(op==="exit"||op==="groupWalk"){
      returnToGroup=op==="groupWalk";
      if(exitChoice())page="exitChoice";
      else return decide("leaveRoom",{},revision=>send("exit",{revision}));
    }
    else if(op==="cancelExit"){returnToGroup=false;page="";}
    else if(op==="passTo")page="passTo";
    else if(op==="disband")return decide("disband",{},revision=>send("exit",{mode:"disband",revision}));
    else if(op==="walk")return close();
    else if(op==="train"||op==="drills"||op==="heat"){
      if(op==="heat"&&!heat)return warn("募集が終わりました。");
      if(ctx.access(game(current.config.rule))==="locked")return warn("近くの写真を一枚開くと遊べます。");
      const key=op==="heat"?heat.key:null;
      close();ctx.train({...current.config,drills:op!=="train",heat:key},bird);return;
    }else if(op==="mute"){if(muted.has(val))muted.delete(val);else muted.add(val);}
    else if(op==="reserve" && current.config.watch){
      const mine=people.find(p=>p[0]===self);
      return send("ready",{value:mine?.[2]===-2?0:-2});
    }
    else if(op==="yes" || op==="no")return send("ready",{value:op==="yes"?1:-1});
    else if(op==="vote")return send("vote",{value:val||null});
    else if(["passExit","kick","host"].includes(op)){
      const member=people.find(p=>String(p[0])===val);
      if(!member)return warn("相手が部屋を出ました。選び直してください。");
      const kind=op==="passExit"?"passAndLeave":op==="kick"?"kick":"passHost";
      return decide(kind,{name:member[1]},revision=>op==="passExit"?send("exit",{mode:"pass",to:val,revision}):send(op,{to:val,revision}));
    }
    else if(["want","check","cpuWatch","lock","chat","rename"].includes(op))return send(op,{to:val});
    refresh();
  }
  return {photos,mount,connect,act,back,say,gameTalk,view:()=>page==="studio"?{heading:"集合写真",body:studioRoot,foot:""}:page==="library"?library():page==="live"?broadcastView(replay?.room||current):lostAt?{body:"通信が切れたので、待機室につなぎ直しています。最大60秒間、席を残します。",foot:button("walk","散歩へ")}:current?waiting():directory(),
    tick,syncLook,featured,
    get invitable(){return current?.phase==="open" && !current.locked && current.total<current.limit?{id:current.id,game:game(current.config.rule)}:null;},
    invitation(id,mode){
      if(current || !/^[1-9]\d{5}$/.test(id))return;
      invitedGame=mode==="hunt"?"hunt":"tag";
      invitation=id;joinId=rooms.has(id)?id:"";page="join";refresh();
    },
    get section(){return page||(current?.phase==="check"?current.id+":reply":current?.id)||"directory";},
    get watchAllowed(){return !!current?.config.watch;},
    playSaved(id){open();return libraryAction("playTape",id);},
    get stampRoom(){return current&&ROOM_SPECIES[current.species];},
    get outfit(){return ctx.net().publicStyle;},
    rememberRound(data){recentTape=data;},
    get count(){return count;},
    syncName,
    get here(){return !!current;},get detail(){return !!page;},
    get tracking(){
      if(page!=="live" || root.hidden)return null;
      if(replay)advance();
      const canvas=$(".hr-map"), focus=target && snapshot.find(p=>p[6]===target);
      return canvas && tape && snapshot.length ? {canvas,focus,rows:snapshot,camera,tape,frame,clock:replay?.t,area:AREAS[tape.area]} : null;
    },
    get status(){return current && (page==="live"?"観戦中":RULES[current.config.rule]+"・待機中");},
    watchHeat(fn){heatListener=fn;if(fn)fn(heat,heat?Math.ceil((heat.until-performance.now())/1000):0);},
    times(course,show){
      boardKey=drillKey(course);onBoard=show;
      clearTimeout(boardTimer);
      boardTimer=setTimeout(()=>{
        nextBoard=performance.now()+260;
        send("times",{key:boardKey});
      },Math.max(0,nextBoard-performance.now()));
    },
    cancelDrill,
    beginDrill(course,team){
      if(!current||current.phase!=="open"||pendingDrill||ws?.readyState!==1)return null;
      const key=drillKey(course);
      return new Promise(resolve=>{
        const timer=setTimeout(cancelDrill,5000);
        pendingDrill={key,sent:performance.now(),finish:at=>{
          clearTimeout(timer);pendingDrill=null;
          if(!at)ctx.showToast("同時スタートの受付を確認できませんでした。もう一度お試しください。");
          measuring=!!at;resolve(at);
        }};
        send("drill",{key,team});
      });
    },
    finishDrill(course,ms){send("finishDrill",{key:drillKey(course),ms});},
    get practiceSeed(){return Number(current?.id)||1;},
    training(value){
      if(!value)measuring=false;
      practicing=value;nextWarm=0;slotCursor=0;trainees.clear();
      send("training",{value});
    },
    warm({x,y,z,yaw,f,visual,run},history,progress){
      const now=performance.now();
      if(practicing && current?.phase==="open" && now>=nextWarm && ws?.bufferedAmount<2048){
        nextWarm=now+135;
        const data={x,y,z,yaw,f,compact:true};
        if(current.config.watch){
          data.visual=visual;data.count=run?.taken.size;data.progress=progress;
          if(history?.length){
            const end=Math.min(history.length,slotCursor+4);
            data.slots=history.length<=8?history:history.slice(-4).concat(history.slice(slotCursor,end));
            slotCursor=end>=history.length?0:end;
          }
        }
        send("warm",data);
      }
      for(const [id,p] of trainees){
        if(now-p.received>900 || !people.some(q=>q[0]===id && q[5] && !q[7]))trainees.delete(id);
      }
      return trainees;
    },
    hide(){
      releaseStudio?.();releaseStudio=null;
      finale.stop();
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
    disconnect
  };
}

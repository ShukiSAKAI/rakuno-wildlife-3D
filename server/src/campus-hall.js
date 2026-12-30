import { HUNT_EDITION } from "../../src/games/hunt/hunt-layout.js";
import { cleanStyle } from "../../src/community/activity.js";
import { ROOM_SPECIES, allowedPlaces, roomConfig, roomSettings, validRoomPassword, choose, capacity, drawRoom } from "../../src/community/room-rules.js";
import { CHAT_INTERVAL, GROUP_TEXT_MAX, chatWait, groupText } from "../../src/community/group-text.js";
import { getArea } from "../../src/games/tag/tag-areas.js";

const drills=new Set("dash jump web glide dive parkour flight swoop hide cards chase escape hunt".split(" "));
function board(r,p,key){
  const rows=r.people.flatMap(q=>{
    const ms=q.times?.get(key);
    return ms?[[q.id,ms]]:[];
  }).sort((a,b)=>a[1]-b[1]);
  for(let i=0;i<Math.max(rows.length,1);i+=10)
    tell(p,{t:"times",id:r.id,key,rows:rows.slice(i,i+10),first:i===0,last:i+10>=rows.length});
}
function watchedBy(q,p){
  return q.practiceView&&p.training&&q.practiceView.key===(p.drill||"")&&q.practiceView.at===(p.wave||0);
}
function endView(q,ms){
  if(!q.practiceView)return;
  q.practiceView=null;
  tell(q,{t:"warmEnd",id:q.waiting?.id,ms});
}
// 同じ組の観戦者には一度だけ組み立てたデータを送る。長い行でも末尾を落とさない。
function sendRows(peers,header,rows,size){
  function part(start,end){
    const raw=JSON.stringify({...header,rows:rows.slice(start,end),last:end===rows.length});
    if(bytes.encode(raw).length>1024){
      if(end-start<=1)return;
      const mid=(start+end)>>1;
      part(start,mid);part(mid,end);
      return;
    }
    for(const peer of peers)try{peer.ws.send(raw);}catch{ /* 切断通知で処理 */ }
  }
  for(let i=0;i<rows.length;i+=size)part(i,Math.min(i+size,rows.length));
}
function streamPractice(r,p,now,m){
  if(!r.config.watch)return;
  const v=m.visual;
  const visual=Array.isArray(v)&&(v.length===3||v.length===6)&&v.every(Number.isSafeInteger)
    &&v[0]>=0&&v[0]<=100&&v[1]>=-1&&v[1]<=100&&v[2]>=0&&v[2]<=4
    &&(v.length===3||Math.hypot(v[3]-m.x,v[4]-m.y,v[5]-m.z)<=160)?v:null;
  const count=Number.isInteger(m.count)&&m.count>=0&&m.count<=20000?m.count:0;
  const slots=Array.isArray(m.slots)&&m.slots.length<=8&&m.slots.every(n=>Number.isInteger(n)&&n>=0&&n<20000)?m.slots:[];
  const progress=Number.isInteger(m.progress)&&m.progress>=0&&m.progress<=20000?m.progress:0;
  p.viewRow=[...p.warm,visual,count,slots,progress];
  const viewers=r.people.filter(q=>watchedBy(q,p)&&now>=(q.nextView||0)&&!q.expires&&!(q.ws.bufferedAmount>8192));
  if(!viewers.length)return;
  const ref=viewers[0];
  for(const q of viewers)q.nextView=now+95;
  const rows=r.people.filter(a=>watchedBy(ref,a)&&!a.expires&&a.viewRow&&now-a.viewRow[6]<900).map(a=>a.viewRow);
  sendRows(viewers,{t:"warmView",id:r.id,key:p.drill||"",ms:now-ref.practiceView.origin,now},rows,9);
}
function leaveHeat(r,p,now){
  p.practiceView=null;
  for(const q of r.people)if(watchedBy(q,p)&&!r.people.some(a=>a!==p&&watchedBy(q,a)))endView(q,p.finished);
  p.viewRow=null;p.finished=null;p.wave=0;
  const joined=r.heat&&p.runAt===r.heat.at&&now<p.runAt;
  p.runAt=0;p.drill=null;p.warm=null;p.training=false;
  if(!joined)return;
  if(!r.people.some(q=>q.runAt===r.heat.at))r.heat=null;
  signal(r,now);
}
function signal(r,now,to=r.people){
  const h=r.heat;
  const left=h?h.at-now:0;
  const n=h?r.people.filter(p=>p.runAt===h.at&&p.training).length:0;
  for(const q of to)tell(q,{t:"heat",id:r.id,key:left>0?h.key:"",left:Math.max(0,left),n});
}
const bytes=new TextEncoder();
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const token=()=>crypto.randomUUID().replaceAll("-","");
function tell(p,data) {
  const raw=JSON.stringify(data);
  if (bytes.encode(raw).length<=1024) try { p.ws.send(raw); } catch { /* 切断通知で処理 */ }
}
const error=(p,message)=>tell(p,{t:"notice",message});
function summary(r) {
  const {id,species,config,phase,locked,chat}=r;
  return {id,species,config,phase,locked,chat,last:r.last,same:r.same,host:r.people[0].name,total:r.people.length,
    looks:r.people.slice(0,3).map(p=>p.style),limit:capacity(config),password:!!r.secret,area:r.match?.areaId};
}

// 試合への入場券と待機室は別にする。普段の班には番号、合言葉、会話を送らない。
export class CampusHall {
  constructor(games) {
    this.games=games;
    this.visitors=new Set();
    this.rooms=new Map();
    this.tickets=new Map();
    this.sleeping=new Map();
  }
  openCount() {
    let count=0;
    for(const r of this.rooms.values())if(r.config.listed && r.phase==="open" && !r.locked && r.people.length<capacity(r.config))count++;
    return count;
  }
  open(p,m) {
    const previous=this.sleeping.get(m.resume);
    p.huntReady=m.deck===HUNT_EDITION;
    // 札が異なる接続には、再入室の鍵も観戦席も渡さない。
    const old=previous?.waiting?.config.rule==="hunt" && !p.huntReady ? null : previous;
    if (!old && this.visitors.size+this.sleeping.size>=this.games.options.maxPeers || typeof m.name!=="string") return false;
    if(old){
      clearTimeout(old.dropTimer);
      this.sleeping.delete(m.resume);
      const r=old.waiting;
      if(r && old.expires>Date.now()){
        for(const key of ["name","id","ready","selected","ticket","want","player","vote","after","waiting","times"])p[key]=old[key];
        r.people[r.people.indexOf(old)]=p;
        const pending=this.tickets.get(old.ticket);
        if(pending)pending.q=p;
      }else if(r)this.exit(old);
    }
    this.visitors.add(p);
    p.hall=true;
    p.tagVersion=m.v===11?11:10;
    p.style=cleanStyle(m.style);
    p.name??=this.games.options.cleanName(m.name).replace(/[\ud800-\udfff]/gu,"") || "ゲスト";
    p.resume=token();
    tell(p,{t:"hello",id:p.id,resume:p.resume,restored:!!p.waiting,deck:HUNT_EDITION});
    if(p.waiting){
      this.update(p.waiting,p.style!==old?.style);
      if(p.waiting.heat?.at>Date.now())signal(p.waiting,Date.now(),[p]);
    }
    else this.list(p);
    return true;
  }
  list(p) {
    tell(p,{t:"clear"});
    for (const r of this.rooms.values()) if (r.config.listed) tell(p,{t:"offer",room:summary(r)});
    tell(p,{t:"listed"});
  }
  update(r,announce=true) {
    if (announce && r.config.listed) {
      const m=r.people.length ? {t:"offer",room:summary(r)} : {t:"remove",id:r.id};
      for (const p of this.visitors) if (!p.waiting) tell(p,m);
    }
    if (!r.people.length) return;
    const left=Math.max(0,Math.ceil((r.until-Date.now())/1000));
    const roster=r.people.map(({id,name,ready,vote,want,training,selected,expires,style})=>
      [id,name,ready,vote,want,training,selected,!!expires,style]);
    // 同じ待機室での1席の更新は、既に名簿のある人には変更分だけ送る。
    // 初参加・再接続・試合の切り替えには必ず全員を送り直す。
    const header=summary(r);
    const signature=JSON.stringify({...header,total:0,looks:undefined});
    const changed=roster.flatMap((row,i)=>row.some((x,j)=>x!==r.roster?.[i]?.[j])?[i]:[]);
    const single=signature===r.signature && roster.length>=r.roster.length && changed.length===1;
    r.signature=signature;r.roster=roster;
    const sync=[];
    for(const p of r.people){
      if(single && p.synced===r)tell(p,{t:"seat",i:changed[0],person:roster[changed[0]],revision:r.revision});
      else { sync.push(p);p.synced=r; }
    }
    if(!sync.length)return;
    for(const p of sync)tell(p,{t:"room",room:header,left,revision:r.revision});
    for(let i=0;i<roster.length;i+=4){
      const part={t:"people",people:roster.slice(i,i+4),last:i+4>=roster.length};
      for(const p of sync)tell(p,part);
    }
  }
  enter(p,r) {
    r.revision++;
    r.people.push(p);
    Object.assign(p,{waiting:r,ready:0,want:false,vote:null,training:false,selected:false,watching:false});
    this.update(r);
    if(r.heat?.at>Date.now())signal(r,Date.now(),[p]);
  }
  notifyPhoto(r) {
    const invited=r.people.filter(q=>q.photoKey);
    const ids=invited.filter(q=>q.opted).map(q=>q.id);
    for(const q of invited)tell(q,{t:"album",key:q.photoKey,ids});
  }
  beginPhoto(r) {
    r.last=r.match.areaId;
    r.same=false;
    for(const q of r.people)q.vote=null;
    const key=token();
    for(const q of r.people){
      q.photoKey=!q.expires&&(q.selected||q.watching)?key:null;
      q.opted=false;
    }
    this.notifyPhoto(r);
  }
  revoke(p){
    if(!p.photoKey)return;
    p.photoKey=null;
    if(p.opted){p.opted=false;this.notifyPhoto(p.waiting);}
  }
  disband(r){
    // 1人ずつ退出させる途中で参加確認が成立したり、募集が再掲されたりしないようにする。
    clearTimeout(r.timer);
    this.rooms.delete(r.id);
    const members=r.people;
    r.people=[];
    this.update(r);
    for(const q of members){
      error(q,"主催者が部屋を解散しました。");
      this.exit(q,true);
    }
  }
  exit(p,disbanding=false) {
    this.revoke(p);
    const r=p.waiting;
    if (!r) return;
    clearTimeout(p.dropTimer);
    this.sleeping.delete(p.resume);
    leaveHeat(r,p,Date.now());
    p.waiting=null;p.synced=null;p.times=null;p.readKey=null;
    r.revision++;
    if(!disbanding)r.people=r.people.filter(q=>q!==p);
    if (p.ticket) this.tickets.delete(p.ticket);
    if (!disbanding && !r.people.length) {
      this.rooms.delete(r.id);
      clearTimeout(r.timer);
      if (r.match?.cpuOnly) this.games.finish(r.match,"alone");
      else if (r.match && !r.match.endAt) this.abort(r);
    }
    if(!disbanding)this.update(r);
    if (this.visitors.has(p)) { tell(p,{t:"out"}); this.list(p); }
    if (r.phase==="check" && r.people.length && r.people.every(q=>q.ready)) this.draw(r);
  }
  close(p,transient) {
    this.visitors.delete(p);
    this.revoke(p);
    if(transient && p.waiting){
      p.expires=Date.now()+60000;
      if(p.ready!==-2)p.ready=0;
      leaveHeat(p.waiting,p,Date.now());
      this.sleeping.set(p.resume,p);
      p.dropTimer=setTimeout(()=>this.exit(p),60000);
      this.update(p.waiting,false);
    }else this.exit(p);
  }
  rename(r) {
    const used=new Set([...this.rooms.values()].map(r=>r.species));
    r.species=choose(ROOM_SPECIES.map((_,i)=>i).filter(i=>!used.has(i)),random);
  }
  async handle(p,m,now) {
    if (!m || typeof m!=="object") return;
    const r=p.waiting;
    if(m.t==="pong")return;
    if(m.t==="photo"){
      if(!r||r.phase!=="open"||r.id!==m.id||!p.photoKey||m.key!==p.photoKey||
         typeof m.value!=="boolean"||p.opted===m.value)return;
      if(m.value && now<(p.nextPhoto||0))return tell(p,{t:"album",key:p.photoKey,ids:r.people.filter(q=>q.opted).map(q=>q.id)});
      p.nextPhoto=now+800;p.opted=m.value;
      this.notifyPhoto(r);return;
    }
    // 練習場は同じ部屋の練習者だけで位置を交換する。本戦の判定や部屋一覧には使わない。
    if(m.t==="watchPractice"){
      if(!r||r.id!==m.id||r.phase!=="open"||!r.config.watch||p.training||p.selected)return;
      if(m.to===null){p.practiceView=null;return;}
      const runner=r.people.find(q=>q.id===m.to&&q.training&&!q.expires);
        if(runner?.drill?.endsWith("-hunt") && (!p.huntReady || !runner.huntReady)){
          tell(p,{t:"warmEnd",id:r.id,update:true});return;
        }
      if(!runner||r.people.filter(q=>q!==p&&q.practiceView).length>=8){
        tell(p,{t:"warmEnd",id:r.id,busy:!!runner});return;
      }
      const shared=r.people.find(q=>watchedBy(q,runner));
      p.practiceView={key:runner.drill||"",at:runner.wave||0,origin:shared?.practiceView.origin??(runner.runAt||runner.began||now)};
      return;
    }
    if(["times","drill","finishDrill"].includes(m.t)){
      if(!r||r.phase!=="open"||r.id!==m.id||p.selected||p.expires)return;
      const key=m.key;
      if(typeof key!=="string"||!/^([12])-[a-z]{3,8}$/.test(key)||!drills.has(key.slice(2)))return;
      if(key.endsWith("-flight")&&r.config.areas[0]==="central")return;
      if(m.t==="times"){
        if(now<(p.readAt||0))return;
        p.readAt=now+200;p.readKey=key;
        return board(r,p,key);
      }
      if(m.t==="finishDrill"){
        if(!p.training||p.drill!==key||!p.runAt||!Number.isInteger(m.ms)||m.ms<200||m.ms>120000||
          now<p.runAt||Math.abs(now-p.runAt-m.ms)>2500)return;
        p.runAt=0;p.finished=m.ms;
        p.times??=new Map();
        if(!p.times.has(key)||p.times.get(key)>m.ms)p.times.set(key,m.ms);
        for(const q of r.people)if(q===p||q.readKey===key)board(r,q,key);
        return;
      }
      if(p.training||typeof m.team!=="boolean")return;
      if(now<(p.joinAt||0))return tell(p,{t:"drillBusy",id:r.id});
      p.joinAt=now+650;
      if(m.team){
        if(!r.heat||r.heat.at<=now)r.heat={at:now+15000,key};
        if(r.heat.key!==key||r.heat.at-now<1200)return tell(p,{t:"drillBusy",id:r.id});
      }
      p.practiceView=null;p.training=true;p.warm=null;p.drill=key;p.runAt=m.team?r.heat.at:now+3000;
      p.wave=m.team?p.runAt:p.id;p.began=p.runAt;p.viewRow=null;p.finished=null;
      this.update(r);
      tell(p,{t:"drill",id:r.id,key,left:p.runAt-now});
      if(m.team)signal(r,now);
      return;
    }
    if(m.t==="warm"){
      if(!r || r.id!==m.id || r.phase!=="open" || !p.training || p.selected || now<(p.nextWarm||0))return;
      const {x,y,z,yaw,f}=m,area=getArea(r.config.areas[0],r.config.rule);
      if(![x,y,z,yaw].every(Number.isFinite) || Math.abs(y)>1000 || Math.abs(yaw)>1e5 ||
        ![0,1,2].includes(f) || Math.hypot(x-area.x,z-area.z)>area.radius+15)return;
      p.nextWarm=now+100;
      p.warm=[p.id,Math.round(x*100),Math.round(y*100),Math.round(z*100),Math.round(yaw*1000),f,now];
      streamPractice(r,p,now,m);
      const rows=[], compact=m.compact===true;
      for(let i=0;i<r.people.length;i++){
        const q=r.people[i], a=q.warm;
        if(q===p||!q.training||q.wave!==p.wave||(q.drill||null)!==(p.drill||null)||q.expires||!a||now-a[6]>=900)continue;
        rows.push(compact?[i,a[1],a[2],a[3],a[4],a[5],now-a[6]]:a);
      }
      sendRows([p],{t:"warm",compact,now},rows,25);
      return;
    }
    if(m.t==="training"){
      if(!r || r.id!==m.id || r.phase!=="open" || p.selected || typeof m.value!=="boolean" || !!p.training===m.value)return;
      if(!m.value)leaveHeat(r,p,now);
      else {p.training=true;p.practiceView=null;p.began=now+3000;p.wave=0;p.viewRow=null;}
      this.update(r);return;
    }
    if(m.t==="look"){
      const next=cleanStyle(m.style);
      if(p.style!==next && (next==="junkan" || now>=(p.lookAt||0))){
        p.style=next;p.lookAt=now+500;
        if(r)this.update(r);
      }
      return;
    }
    if(m.t==="cheer" && r?.chat && r.id===m.id && r.phase==="play" && p.watching && !p.selected){
      if(now<(r.cheerAt||0))return;
      r.cheerAt=now+4000;
      for(const q of r.people)if(q.selected || q===p)tell(q,{t:"cheer"});
      return;
    }
    if (m.t==="say") {
      if (!r?.chat || r.id!==m.id || r.revision!==m.revision) return error(p,"宛先が変わりました。参加者を確認してください。");
      const text=groupText(m.text);
      if (!text || [...text].length>GROUP_TEXT_MAX) return error(p,"160文字までで送ってください。");
      if (chatWait(p.after||0,now)) return error(p,"少し待ってから送ってください。");
      p.after=Math.max(now,p.after||0)+CHAT_INTERVAL;
      for (const q of r.people) if (p.selected===q.selected)
        tell(q,{t:"said",id:p.id,name:p.name,text});
      return;
    }
    if (m.t==="exit" && r && m.id===r.id) {
      if (p.selected && r.match?.members.some(q=>q.id===p.player && (!q.bot || q.rejoin)))
        return error(p,"対戦を終えてから退出してください。");
      if(m.mode!==undefined){
        if(p!==r.people[0]||!["open","check"].includes(r.phase))return;
        if(m.revision!==undefined && m.revision!==r.revision)return error(p,"参加者が変わりました。もう一度確認してください。");
        if(m.mode==="disband"){
          return this.disband(r);
        }
        if(m.mode!=="pass")return;
        const heir=r.people.find(q=>q.id===m.to && q!==p && !q.expires);
        if(!heir)return error(p,"譲る相手が部屋にいません。選び直してください。");
        r.people=[heir,...r.people.filter(q=>q!==heir)];
      }else if(m.revision!==undefined && m.revision!==r.revision)return error(p,"部屋が変わりました。もう一度確認してください。");
      return this.exit(p);
    }
    if (m.t==="watch" && r && m.id===r.id && !p.selected && r.config.watch && r.phase==="play") {
      if(!p.watching && m.value===true)p.watchOffset=0;
      p.watching=m.value===true;
      this.scheduleWatch(r);
      return;
    }
    if (p.next>now || p.checking) return;
    p.next=now+150;
    if (!r) {
      if (!["create","joinRoom"].includes(m.t) || !validRoomPassword(m.pass)) return error(p,"合言葉は空欄か4〜20文字で入力してください。");
      if (p.retry>now) return error(p,"少し待ってから試してください。");
      const create=m.t==="create";
      let id=m.id;
      if (!create && (typeof id!=="string" || !/^\d{6}$/.test(id))) return error(p,"部屋番号は6桁です。");
      if (create) do { id=String(100000+Math.floor(random()*900000)); } while (this.rooms.has(id));
      const config=create && roomConfig(m.config);
      if ((create ? config?.rule : m.game)==="hunt" && !p.huntReady) return error(p,"争奪戦の札が更新されました。ページを再読み込みしてください。");
      if (create && !config) return error(p,"会場、人数、時間を確認してください。");
      p.checking=true;
      let secret;
      try { secret=m.pass ? await this.games.options.hash("hall:"+id+":"+m.pass) : ""; }
      finally { p.checking=false; }
      if (!this.visitors.has(p) || p.waiting) return;
      if (create) {
        if (this.rooms.has(id)) return error(p,"もう一度作成してください。");
        const next={id,config,secret,people:[],revision:0,phase:"open",chat:true,locked:false,until:0};
        this.rename(next);
        this.rooms.set(id,next);
        return this.enter(p,next);
      }
      const next=this.rooms.get(id);
      if (!next || next.secret!==secret || (next.config.rule==="hunt"?"hunt":"tag")!==m.game) {
        p.retry=now+1800;
        return error(p,"部屋番号、遊び、合言葉を確かめてください。");
      }
      if (next.locked || next.phase==="check" || next.people.length>=capacity(next.config))
        return error(p,"今は募集を締め切っています。");
      return this.enter(p,next);
    }
    if (m.id!==r.id) return;
    if (m.t==="ready" && ([-1,1].includes(m.value) || (m.value===-2 && r.config.watch) || (m.value===0 && p.ready===-2)) && ["open","check"].includes(r.phase)) {
      p.ready=m.value;
      if (r.phase==="check" && r.people.every(q=>q.ready)) return this.draw(r);
    } else if (m.t==="vote" && r.phase==="open" && !r.same && (m.value===null || r.config.areas.includes(m.value))) p.vote=m.value;
    else if (m.t==="want" && r.phase==="open") p.want=!p.want;
    else if (r.people[0]!==p) return;
    else if((m.t==="settings"||m.t==="nextRound"&&r.last) && r.phase==="open"){
      const edit=m.t==="settings";
      if((!edit||m.same!==undefined)&&typeof m.same!=="boolean"||m.revision!==r.revision)
        return error(p,"部屋が変わりました。設定を確認してください。");
      const {rule,fill,level,duration,count}=m;
      const {config,error:reason}=roomSettings(r.config,edit?m.config:{...r.config,rule,fill,level,duration,count},r.people.length);
      if(reason)return error(p,reason);
      if(m.same&&(!r.last||!allowedPlaces(config,r.people.length).includes(r.last)))
        return error(p,"前の会場には入りきれません。会場を選び直してください。");
      if(edit && m.pass!==undefined){
        if(!validRoomPassword(m.pass))return error(p,"合言葉は空欄か4〜20文字で入力してください。");
        p.checking=true;
        let secret;
        try{secret=m.pass?await this.games.options.hash("hall:"+r.id+":"+m.pass):"";}
        finally{p.checking=false;}
        if(p.waiting!==r || p.expires || r.people[0]!==p || r.revision!==m.revision || r.phase!=="open")
          return error(p,"部屋が変わりました。設定を確認してください。");
        r.secret=secret;
      }
      if(r.config.listed&&!config.listed)for(const v of this.visitors)if(!v.waiting)tell(v,{t:"remove",id:r.id});
      if(config.areas[0]!==r.config.areas[0])for(const q of r.people)q.times=null;
      if(r.heat){r.heat=null;signal(r,now);}
      r.config=config;r.same=!!m.same;r.revision++;r.signature=null;
      for(const q of r.people){
        if(q.training)tell(q,{t:"endTraining"});
        if(q.practiceView)endView(q);
        if(config.rule==="hunt")q.want=false;
        q.ready=0;q.vote=null;q.training=false;q.warm=null;q.drill=null;q.runAt=0;q.practiceView=null;q.viewRow=null;q.finished=null;
        tell(q,{t:"notice",message:edit?"部屋の設定が変わりました。参加方法を選び直してください。":"次の試合の条件が変わりました。参加方法を選んでください。"});
      }
      return this.update(r);
    }
    else if (m.t==="lock") r.locked=!r.locked;
    else if (m.t==="chat") { r.chat=!r.chat; r.revision++; }
    else if (m.t==="cpuWatch" && r.phase==="open") {
      if (!r.config.watch || !r.config.fill || r.people.length!==1) return error(p,"部屋の参加者とCPUの設定を確認してください。");
      p.ready=-2;
      return this.draw(r);
    }
    else if (m.t==="check" && r.phase==="open") {
      if(p.ready!==-2)p.ready=1;
      for(const q of r.people){q.training=false;q.warm=null;q.drill=null;q.runAt=0;q.practiceView=null;q.viewRow=null;q.finished=null;}
      r.heat=null;
      r.phase="check"; r.until=now+20000;
      if (r.people.every(q=>q.ready)) return this.draw(r);
      r.timer=setTimeout(()=>this.draw(r),20000);
    } else if (r.phase!=="open") return;
    else if (m.t==="rename") this.rename(r);
    else if (m.t==="host" || m.t==="kick") {
      const q=r.people.find(q=>q.id===m.to);
      if (!q || q===p || (m.revision!==undefined && m.revision!==r.revision)) return;
      if (m.t==="kick") { this.exit(q); return error(q,"主催者が参加を解除しました。"); }
      if(q.expires)return error(p,"相手の再接続を待ってください。");
      r.revision++;
      r.people=[q,...r.people.filter(x=>x!==q)];
    } else return;
    this.update(r,["lock","chat","check","host","rename"].includes(m.t));
  }
  draw(r) {
    clearTimeout(r.timer);
    const players=r.people.filter(q=>q.ready===1 && !q.expires);
    // 観戦予約（-2）は見送り（-1）とは別に扱い、主催者でも選手には数えない。
    const cpuOnly=!players.length && r.config.watch && r.config.fill!==0 && r.people.some(q=>q.ready===-2 && !q.expires);
    if(!players.length && !cpuOnly){
      r.phase="open"; r.until=0;
      for(const q of r.people) {
        if(q.ready!==-2)q.ready=0;
        error(q,"選手が必要です。少なくとも1人が「準備完了」を選んでください。");
      }
      this.update(r);
      return;
    }
    const settings=r.same?{...r.config,areas:[r.last]}:r.config;
    const draw=drawRoom(settings,players,random,cpuOnly);
    if(!draw&&r.same)return this.reset(r,"前の会場に入れる人数とCPUの設定を確認してください。");
    if (!draw) return this.reset(r,"人数が足りません。参加者を待つか、準備完了にしてください。");
    const {areaId,ban,fill}=draw;
    const {rule,duration,level,count}=r.config;
    // 古い端末が混ざる場合は全員が同じ飛行条件で遊べる版を使う。
    const v=rule==="hunt"?7:players.every(p=>p.tagVersion===11)?11:10;
    for(const q of r.people){q.photoKey=null;q.opted=false;}
    const match=r.match={hall:r,ban,candidates:allowedPlaces(settings,players.length),key:token(),v,rule,areaId,duration,fill,level,count,manual:true,
      limit:players.length,minPlayers:players.length,area:getArea(areaId,rule,v),members:[]};
    r.phase="draw"; r.revision++;
    if(cpuOnly){
      match.cpuOnly=true;
      return this.begin(r);
    }
    for(const q of players) {
      q.training=false; q.watching=false; q.selected=true; q.ticket=token();
      this.tickets.set(q.ticket,{q,match});
    }
    this.update(r);
    for(const q of players) tell(q,{t:"ticket",v,ticket:q.ticket,candidates:match.candidates,ban,areaId,rule,duration,fill,level,count,want:q.want});
    r.timer=setTimeout(()=>this.abort(r),15000);
  }
  redeem(p,m) {
    const entry=this.tickets.get(m.ticket);
    if (!entry) return false;
    const {q,match}=entry, r=q.waiting;
    if (!r || r.match!==match || match.endAt || (match.rule==="hunt" && m.deck!==HUNT_EDITION)) return false;
    this.tickets.delete(m.ticket);
    clearTimeout(p.joinTimer);
    p.intro=m.intro===1;
    p.podium=m.podium===1;
    p.style=q.style;
    p.room=match;
    p.name=q.name;
    p.want=q.want;
    q.player=p.id;
    match.members.push(p);
    if (match.members.length===match.limit) this.begin(r);
    return true;
  }
  begin(r) {
    clearTimeout(r.timer);
    r.timer=null;
    r.phase="play";
    this.games.rooms.add(r.match);
    this.games.start(r.match);
    this.update(r);
  }
  scheduleWatch(r) {
    if (!r.people.some(q=>q.watching && !q.selected && !q.expires)) {
      clearInterval(r.timer);r.timer=null;
    } else if (!r.timer) {
      this.spectate(r);
      r.timer=setInterval(()=>this.spectate(r),150);
    }
  }
  spectate(r) {
    const spectators=r.people.filter(q=>q.watching && !q.selected && !q.expires);
    if (!r.match) return;
    if (!spectators.length) return this.scheduleWatch(r);
    const match=r.match;
    const scores=this.games.results(match,"live");
    const styles=new Map(r.people.map(q=>[q.player,q.style]));
    const rows=match.members.map(p=>{
      const pos=p.pos||p.spawn;
      return [p.name,Math.round(pos.x*10)/10,Math.round(pos.z*10)/10,p.it?1:0,
        scores.find(s=>s.id===p.id)?.points||0,p.catches||0,p.id,
        Number.isFinite(pos.y)?Math.round(pos.y*10)/10:null, Math.round((pos.yaw||0)*100)/100, (pos.at??match.started)-match.started, pos.f||0,styles.get(p.id)||null,pos.h?1:0,p.visual||null];
    });
    const now=Date.now(), elapsed=now-match.started;
    const info={left:Math.min(match.duration,Math.max(0,Math.ceil((match.endAt-now)/1000))),gather:now<match.chaseAt,
      caught:match.caught && now-match.caught.at<3500 ? match.caught : undefined,
      prize:match.lastPrize && now-match.lastPrize.at<3500 ? match.lastPrize : undefined,
      gold:(match.plan||[]).filter(e=>e.start<=elapsed-match.prepMs && e.end>elapsed-match.prepMs &&
        !e.card.claimed && e.card.team!=="red").slice(0,4).map(e=>[Math.round(e.card.x),Math.round(e.card.z)])};
    const picks=match.watchPicks||[];
    for(const q of spectators){
      while(q.watchOffset<picks.length){
        const start=q.watchOffset;
        const part=picks.slice(start,start+32);
        tell(q,{t:"fieldPicks",start,part});
        q.watchOffset+=part.length;
      }
    }
    info.seed=match.watchSeed;
    info.ms=elapsed-match.prepMs;
    info.size=match.cards.length;
    for (let i=0;i<rows.length;i+=3) {
      const last=i+3>=rows.length;
      const data={t:"live",rows:rows.slice(i,i+3),last,...(last?info:{})};
      for (const q of spectators) tell(q,data);
    }
  }
  abort(r) {
    const match=r.match;
    if (!match || match.endAt) return;
    for (const p of match.members) { p.room=null; this.games.leave(p,"timeout"); }
    this.reset(r,"全員が接続できませんでした。もう一度開始できます。");
  }
  reset(r,message) {
    clearTimeout(r.timer);
    clearInterval(r.timer);
    r.phase="open"; r.match=null; r.until=0; r.revision++;
    for (const p of r.people) {
      this.tickets.delete(p.ticket);
      p.ready=0; p.selected=false; p.watching=false;
      if (message) error(p,message);
    }
    this.update(r);
  }
}

import { cleanStyle } from "../../src/community/activity.js";
import { ROOM_SPECIES, roomConfig, choose, capacity, drawRoom } from "../../src/community/room-rules.js";
import { CHAT_INTERVAL, GROUP_TEXT_MAX, chatWait, groupText } from "../../src/community/group-text.js";
import { getArea } from "../../src/games/tag/tag-areas.js";

const bytes=new TextEncoder();
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const token=()=>crypto.randomUUID().replaceAll("-","");
const password=value=>typeof value==="string" && (!value || (value===groupText(value) && [...value].length>=4 && [...value].length<=20));
function tell(p,data) {
  const raw=JSON.stringify(data);
  if (bytes.encode(raw).length<=1024) try { p.ws.send(raw); } catch { /* 切断通知で処理 */ }
}
const error=(p,message)=>tell(p,{t:"notice",message});
function summary(r) {
  const {id,species,config,phase,locked,chat}=r;
  return {id,species,config,phase,locked,chat,host:r.people[0].name,total:r.people.length,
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
    const old=this.sleeping.get(m.resume);
    if (!old && this.visitors.size+this.sleeping.size>=this.games.options.maxPeers || typeof m.name!=="string") return false;
    if(old){
      clearTimeout(old.dropTimer);
      this.sleeping.delete(m.resume);
      const r=old.waiting;
      if(r && old.expires>Date.now()){
        for(const key of ["name","id","ready","selected","ticket","want","player","vote","after","waiting"])p[key]=old[key];
        r.people[r.people.indexOf(old)]=p;
        const pending=this.tickets.get(old.ticket);
        if(pending)pending.q=p;
      }else if(r)this.exit(old);
    }
    this.visitors.add(p);
    p.hall=true;
    p.style=cleanStyle(m.style);
    p.name??=this.games.options.cleanName(m.name).replace(/[\ud800-\udfff]/gu,"") || "ゲスト";
    p.resume=token();
    tell(p,{t:"hello",id:p.id,resume:p.resume,restored:!!p.waiting});
    if(p.waiting)this.update(p.waiting,p.style!==old?.style);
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
  }
  exit(p) {
    const r=p.waiting;
    if (!r) return;
    clearTimeout(p.dropTimer);
    this.sleeping.delete(p.resume);
    p.waiting=null;p.synced=null;
    r.revision++;
    r.people=r.people.filter(q=>q!==p);
    if (p.ticket) this.tickets.delete(p.ticket);
    if (!r.people.length) {
      this.rooms.delete(r.id);
      clearTimeout(r.timer);
      if (r.match && !r.match.endAt) this.abort(r);
    }
    this.update(r);
    if (this.visitors.has(p)) { tell(p,{t:"out"}); this.list(p); }
    if (r.phase==="check" && r.people.length && r.people.every(q=>q.ready)) this.draw(r);
  }
  close(p,transient) {
    this.visitors.delete(p);
    if(transient && p.waiting){
      p.expires=Date.now()+60000;
      p.ready=0;
      p.training=false;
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
      return this.exit(p);
    }
    if (m.t==="watch" && r && m.id===r.id && !p.selected && r.config.watch && r.phase==="play") {
      p.watching=m.value===true;
      this.scheduleWatch(r);
      return;
    }
    if (p.next>now || p.checking) return;
    p.next=now+150;
    if (!r) {
      if (!["create","joinRoom"].includes(m.t) || !password(m.pass)) return error(p,"合言葉は空欄か4〜20文字で入力してください。");
      if (p.retry>now) return error(p,"少し待ってから試してください。");
      const create=m.t==="create";
      let id=m.id;
      if (!create && (typeof id!=="string" || !/^\d{6}$/.test(id))) return error(p,"部屋番号は6桁です。");
      if (create) do { id=String(100000+Math.floor(random()*900000)); } while (this.rooms.has(id));
      const config=create && roomConfig(m.config);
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
    if (m.t==="ready" && [-1,1].includes(m.value) && ["open","check"].includes(r.phase)) {
      p.ready=m.value;
      if (r.phase==="check" && r.people.every(q=>q.ready)) return this.draw(r);
    } else if (m.t==="vote" && r.phase==="open" && (m.value===null || r.config.areas.includes(m.value))) p.vote=m.value;
    else if (m.t==="want" && r.phase==="open") p.want=!p.want;
    else if (m.t==="training" && !p.selected) p.training=m.value===true;
    else if (r.people[0]!==p) return;
    else if (m.t==="lock") r.locked=!r.locked;
    else if (m.t==="chat") { r.chat=!r.chat; r.revision++; }
    else if (m.t==="check" && r.phase==="open") {
      p.ready=1;
      r.phase="check"; r.until=now+20000;
      if (r.people.every(q=>q.ready)) return this.draw(r);
      r.timer=setTimeout(()=>this.draw(r),20000);
    } else if (r.phase!=="open") return;
    else if (m.t==="rename") this.rename(r);
    else if (m.t==="host" || m.t==="kick") {
      const q=r.people.find(q=>q.id===m.to);
      if (!q || q===p) return;
      if (m.t==="kick") { this.exit(q); return error(q,"主催者が参加を解除しました。"); }
      r.people=[q,...r.people.filter(x=>x!==q)];
    } else return;
    this.update(r,["lock","chat","check","host","rename"].includes(m.t));
  }
  draw(r) {
    clearTimeout(r.timer);
    const players=r.people.filter(q=>q.ready===1 && !q.expires);
    const draw=drawRoom(r.config,players,random);
    if (!draw) return this.reset(r,"人数が足りません。参加者を待つか、準備完了にしてください。");
    const {areaId,ban,fill}=draw;
    const {rule,duration,level,count}=r.config;
    const v=rule==="hunt"?7:9;
    const match=r.match={hall:r,key:token(),v,rule,areaId,duration,fill,level,count,manual:true,
      limit:players.length,minPlayers:players.length,area:getArea(areaId,rule,v),members:[]};
    r.phase="draw"; r.revision++;
    for(const q of players) {
      q.training=false; q.watching=false; q.selected=true; q.ticket=token();
      this.tickets.set(q.ticket,{q,match});
    }
    this.update(r);
    for(const q of players) tell(q,{t:"ticket",ticket:q.ticket,ban,areaId,rule,duration,fill,level,count,want:q.want});
    r.timer=setTimeout(()=>this.abort(r),15000);
  }
  redeem(p,m) {
    const entry=this.tickets.get(m.ticket);
    if (!entry) return false;
    const {q,match}=entry, r=q.waiting;
    if (!r || r.match!==match || match.endAt) return false;
    this.tickets.delete(m.ticket);
    clearTimeout(p.joinTimer);
    p.room=match;
    p.name=q.name;
    p.want=q.want;
    q.player=p.id;
    match.members.push(p);
    if (match.members.length===match.limit) {
      clearTimeout(r.timer);
      r.phase="play";
      this.games.rooms.add(match);
      this.games.start(match);
      this.update(r);
      r.timer=null;
    }
    return true;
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
    const rows=match.members.map(p=>{
      const pos=p.pos||p.spawn;
      return [p.name,Math.round(pos.x*10)/10,Math.round(pos.z*10)/10,p.it?1:0,
        scores.find(s=>s.id===p.id)?.points||0,p.catches||0,p.id,
        Number.isFinite(pos.y)?Math.round(pos.y*10)/10:null, Math.round((pos.yaw||0)*100)/100];
    });
    const caught=match.caught && Date.now()-match.caught.at<3500 ? match.caught : undefined;
    for (let i=0;i<rows.length;i+=5) {
      const last=i+5>=rows.length;
      const data={t:"live",rows:rows.slice(i,i+5),last,caught:last?caught:undefined};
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

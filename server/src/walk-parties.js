// 散歩用の班。盤と招待券は接続が途切れても復帰できるよう中継の部屋に一時保存する。
import {records,mapBounds,starts} from "./walk-records.js";
import {MOODS, PURPOSES, REPLIES, FOCUS, VISITS, TICKET_MS, NEAR, isIndex, seatFor,
  playAction, startGame, syncPlayers, myRound, addNote} from "../../src/exploration/party.js";

const archive={all:records, byId:new Map(records.map(o=>[o.id,o]))};
const byId=archive.byId;
const [x0,z0,x1,z1]=mapBounds;
const SESSION_MS=6*3600000, RESUME_MS=15*60000, DAY=86400000;
const uid=()=>crypto.randomUUID().replaceAll("-","").slice(0,16);
const newParty=host=>({host,notes:[],flag:null,round:null,route:null,capacity:8});
const codeOK = code=>typeof code==="string" && /^[0-9A-F]{8}$/.test(code);
const pickFlag = (slot,now) => {
  const [x,z]=starts[slot];
  return {x,z,at:now+10*60000,purpose:0};
};
// 端末の送信間隔と目印座標の丸めに限って少し余裕を持たせる。
const near=(a,o)=>a.s && o && Math.hypot(o.x-a.s.x,o.z-a.s.z)<=NEAR+4;
// 一枚展では盤に置いた時点と写真が一致するものだけを候補にする。
const sharedPhotos=r=>!r || ["race","pair"].includes(r.mode) ? [] :
  r.card.photos.map(id=>byId.get(id)).filter((o,i)=>o && r.card.media?.[i]===o.media);

export class WalkParties {
  constructor(room,sql) {
    this.room=room;
    this.sql=sql;
    sql.exec("CREATE TABLE IF NOT EXISTS walk_sessions (g TEXT PRIMARY KEY, body TEXT NOT NULL, expiry INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS walk_tickets (code TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, body TEXT NOT NULL, expiry INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS walk_resume (who TEXT PRIMARY KEY, g TEXT NOT NULL, expiry INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS walk_candidates (who TEXT PRIMARY KEY, body TEXT NOT NULL, expiry INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS walk_gallery (id TEXT PRIMARY KEY, owner TEXT NOT NULL, photo INTEGER NOT NULL, media INTEGER NOT NULL, focus INTEGER NOT NULL, expiry INTEGER NOT NULL, ok INTEGER NOT NULL, created INTEGER NOT NULL)");
  }
  cleanup(now) {
    const lost=this.sql.exec("SELECT DISTINCT g FROM walk_resume WHERE expiry<=?",now).toArray();
    for (const table of ["walk_tickets","walk_resume","walk_gallery","walk_candidates"]) this.sql.exec("DELETE FROM "+table+" WHERE expiry<=?",now);
    const stale=this.sql.exec("SELECT g FROM walk_sessions WHERE expiry<=?",now).toArray();
    for (const g of new Set([...lost,...stale].map(r=>r.g))) {
      if (!this.room.members(g).length && !this.sql.exec("SELECT 1 FROM walk_resume WHERE g=? LIMIT 1",g).toArray().length) this.drop(g);
    }
  }
  drop(g) {
    this.sql.exec("DELETE FROM walk_sessions WHERE g=?",g);
    this.sql.exec("DELETE FROM walk_resume WHERE g=?",g);
    this.sql.exec("DELETE FROM group_book WHERE group_id=?",g);
  }
  get(g) {
    if (!g) return null;
    const row=this.sql.exec("SELECT body FROM walk_sessions WHERE g=?",g).toArray()[0];
    return row && JSON.parse(row.body);
  }
  capacity(g) { return this.get(g)?.capacity || 8; }
  save(g,data) {
    this.sql.exec("INSERT OR REPLACE INTO walk_sessions VALUES (?,?,?)",g,JSON.stringify(data),Date.now()+SESSION_MS);
  }
  // 送信先では同一の接続上で順に組み立てる。1通あたり最大1024バイト。
  send(ws,body) {
    const json=JSON.stringify(body);
    if (json.length<=800) return this.room.sendTo(ws,{t:"walk",...body});
    for (let i=0;i<json.length;i+=420) this.room.sendTo(ws,{t:"walkPart",first:i===0,last:i+420>=json.length,part:json.slice(i,i+420)});
  }
  notify(g,data,peers=this.room.members(g)) {
    for (const {ws,a} of peers) {
      const round=myRound(data.round,a.id,byId);
      this.send(ws,{event:"state",g,host:data.host,flag:data.flag,capacity:data.capacity,seat:data.seat,route:data.route,
        ticket:data.host===a.id ? data.ticket : null,round,notes:data.notes});
    }
  }
  changed(g,data,peers,m) {
    // 手紙が32枚・8人分の返事があっても、返信はその手紙一通だけ送る。
    let item;
    if (m.action==="note" || m.action==="reply") item={note:data.notes.find(n=>n.id===m.id)};
    else if (m.action==="route" || m.action==="agree") item={route:data.route};
    else if (m.action==="flag" || m.action==="clearFlag") item={flag:data.flag};
    for (const {ws,a} of peers) {
      this.send(ws,{event:"change",g,...(item||{round:myRound(data.round,a.id,byId)})});
    }
  }
  // 何も始めていない従来のグループは従来どおり一人になった時点で解散。
  sync(g,peers) {
    const data=this.get(g);
    if (!data) return null;
    const ids=peers.map(p=>p.a.id);
    if (!ids.length) {
      if (!this.sql.exec("SELECT 1 FROM walk_resume WHERE g=? AND expiry>? LIMIT 1",g,Date.now()).toArray().length) this.drop(g);
      return null;
    }
    if (!ids.includes(data.host)) data.host=ids[0];
    if (data.held || data.returning) {
      const away=new Set(this.sql.exec("SELECT who FROM walk_resume WHERE g=? AND expiry>?",g,Date.now()).toArray().map(r=>r.who));
      for (const id of Object.keys(data.held||{})) if(!ids.includes(id) && !away.has(id))delete data.held[id];
      for (const id of Object.keys(data.returning||{})) if(!away.has(id))delete data.returning[id];
    }
    if (data.route) data.route.agreed=data.route.agreed.filter(id=>ids.includes(id));
    if (data.round) {
      syncPlayers(data.round,ids,byId);
      for (const key of Object.keys(data.round.card.pencils)) if (!ids.includes(key)) delete data.round.card.pencils[key];
    }
    for (const note of data.notes) for (const id of Object.keys(note.replies)) if (!ids.includes(id)) delete note.replies[id];
    this.save(g,data);
    return data;
  }
  disconnect(a) {
    const data=this.get(a.group);
    if(!data)return;
    // 接続中の人の一覧には残さず、本人の再接続時だけ担当と返事を戻す。
    data.returning ||= {};
    data.returning[a.id]={
      round:data.round?.id,slot:data.round?.card.pencils?.[a.id],
      route:data.route?.agreed?.includes(a.id)?data.route.id:null,
      replies:data.notes.filter(n=>Object.hasOwn(n.replies,a.id)).map(n=>[n.id,n.replies[a.id]]),
    };
    this.sql.exec("INSERT OR REPLACE INTO walk_resume VALUES (?,?,?)",a.id,a.group,Date.now()+RESUME_MS);
    this.save(a.group,data);
  }
  // 解散しても主催者が展示の候補を選べるよう、最後の共有盤の写真番号だけを翌日まで保つ。
  depart(a) {
    const data=this.get(a.group);
    if (!data || data.host!==a.id) return;
    const photos=sharedPhotos(data.round).map(o=>[o.id,o.media]);
    if (!photos.length) return;
    this.sql.exec("INSERT OR REPLACE INTO walk_candidates VALUES (?,?,?)",a.id,JSON.stringify(photos),Date.now()+DAY);
  }
  resume(id) {
    const row=this.sql.exec("SELECT g FROM walk_resume WHERE who=? AND expiry>?",id,Date.now()).toArray()[0];
    if (!row) return null;
    this.sql.exec("DELETE FROM walk_resume WHERE who=?",id);
    const data=this.get(row.g);
    if(!data || this.room.members(row.g).length>=(data.capacity||8))return null;
    const saved=data.returning?.[id];
    if(saved){
      delete data.returning[id];
      const r=data.round;
      if(r && r.id===saved.round && isIndex(saved.slot,r.card.photos) && !r.card.photos[saved.slot])r.card.pencils[id]=saved.slot;
      if(data.route && saved.route===data.route.id && !data.route.agreed.includes(id))data.route.agreed.push(id);
      for(const [photo,reply] of saved.replies){
        const n=data.notes.find(n=>n.id===photo);
        if(n)n.replies[id]=reply;
      }
      this.save(row.g,data);
    }
    return row.g;
  }
  ticket(ws,a,m,now) {
    const split=m.split===true, cap=split?m.cap:8;
    if (!Number.isInteger(cap) || cap<2 || cap>8) return;
    this.cleanup(now);
    const g=a.group || uid(), data=this.get(g) || newParty(a.id);
    if (data.host!==a.id) return this.error(ws,"host");
    if (this.room.members(g).length>cap) return this.error(ws,"capacity");
    const code=uid().slice(0,8).toUpperCase(), expiry=now+TICKET_MS;
    const teams={groups:[g],cap,split};
    data.ticket={code,expiry,split,cap};
    data.allocation=code;
    data.capacity=cap;
    delete data.seat;
    if (split) {
      data.seat=0;
      data.flag ||= pickFlag(0,now);
    }
    this.sql.exec("INSERT OR REPLACE INTO walk_tickets VALUES (?,?,?,?)",code,a.id,JSON.stringify(teams),expiry);
    a.group=g;
    ws.serializeAttachment(a);
    this.save(g,data);
    this.room.announceGroup(g);
  }
  join(ws,a,m,now) {
    if (a.group) return this.error(ws,"leave");
    if (!codeOK(m.code) || now-(a.tryAt||0)<1000) return this.error(ws,"ticket");
    a.tryAt=now;
    const ticket=this.sql.exec("SELECT body FROM walk_tickets WHERE code=? AND expiry>?",m.code,now).toArray()[0];
    if (!ticket) return this.error(ws,"ticket");
    const spec=JSON.parse(ticket.body);
    const active=spec.groups.map(g=>this.get(g)?.allocation===m.code);
    if (!active.some(Boolean)) return this.error(ws,"ticket");
    const sizes=spec.groups.map((g,i)=>active[i] ? this.room.members(g).length : spec.cap);
    if (m.seat!==undefined && (!Number.isInteger(m.seat) || m.seat< -1 || m.seat>=starts.length)) return this.error(ws,"ticket");
    const preferred=Number.isInteger(m.seat) ? m.seat : -1;
    let slot=seatFor(sizes,spec.cap,preferred);
    if (preferred>=0 && preferred!==slot) return this.error(ws,"full");
    if (slot<0) {
      if (!spec.split || spec.groups.length>=starts.length) return this.error(ws,"full");
      slot=spec.groups.length;
      const g=uid();
      spec.groups.push(g);
      const data=newParty(a.id);
      data.capacity=spec.cap;
      data.allocation=m.code;
      data.seat=slot;
      data.flag=pickFlag(slot,now);
      this.save(g,data);
      this.sql.exec("UPDATE walk_tickets SET body=? WHERE code=?",JSON.stringify(spec),m.code);
    }
    a.group=spec.groups[slot];
    ws.serializeAttachment(a);
    this.room.announceGroup(a.group,undefined,ws);
  }
  error(ws,why,id,slot,round) {
    this.send(ws,{event:"error",why,id:Number.isSafeInteger(id)?id:undefined,slot:isIndex(slot,Array(9))?slot:undefined,round});
  }
  gallery(ws,a,m,now,owner) {
    // 承認は開発者だけ。掲載できるのは確認対象の学内写真一枚と定型の注目点のみ。
    this.cleanup(now);
    const recent=this.sql.exec("SELECT body FROM walk_candidates WHERE who=? AND expiry>?",a.id,now).toArray()[0];
    const candidates=recent ? JSON.parse(recent.body).filter(([id,media])=>byId.get(id)?.media===media) : [];
    const expires=Number.isSafeInteger(m.until) && m.until>now && m.until<=now+31*DAY;
    let hide=null;
    if (m.action==="submit") {
      const party=this.get(a.group);
      const active=party?.host===a.id && sharedPhotos(party.round).some(o=>o.id===m.id);
      if (!(active || candidates.some(([id])=>id===m.id)) || !byId.has(m.id) || byId.get(m.id).media!==m.media ||
          !isIndex(m.focus,FOCUS) || !expires) return this.error(ws,"exhibit");
      const old=this.sql.exec("SELECT id,ok FROM walk_gallery WHERE owner=?",owner).toArray()[0];
      if (!old &&
          this.sql.exec("SELECT COUNT(*) AS n FROM walk_gallery").toArray()[0].n>=48) return this.error(ws,"full");
      if (old?.ok) hide=old.id;
      this.sql.exec("DELETE FROM walk_gallery WHERE owner=?",owner);
      this.sql.exec("INSERT INTO walk_gallery VALUES (?,?,?,?,?,?,0,?)",uid(),owner,m.id,m.media,m.focus,m.until,now);
    } else if (typeof m.key==="string" && /^[a-f0-9]{16}$/.test(m.key)) {
      const row=this.sql.exec("SELECT photo,media,ok,owner=? AS mine FROM walk_gallery WHERE id=?",owner,m.key).toArray()[0];
      if (m.action==="publish" && a.dev && row && byId.get(row.photo)?.media===row.media)
        this.sql.exec("UPDATE walk_gallery SET ok=1 WHERE id=?",m.key);
      if (m.action==="withdraw" && row && (row.mine || a.dev)) {
        this.sql.exec("DELETE FROM walk_gallery WHERE id=?",m.key);
        if (row.ok) hide=m.key;
      }
      if (m.action==="expiry") {
        if (!expires || !row?.mine) return this.error(ws,"exhibit");
        this.sql.exec("UPDATE walk_gallery SET expiry=?, ok=0 WHERE id=?",m.until,m.key);
        if (row.ok) hide=m.key;
      }
    } else if (m.action!=="gallery") return this.error(ws,"exhibit");
    if (hide) this.room.broadcast({t:"walk",event:"withdrawn",key:hide},ws);
    const list=this.sql.exec("SELECT id AS key,photo,media,focus,expiry,ok,owner=? AS mine FROM walk_gallery WHERE ok=1 OR owner=? OR ?=1 ORDER BY created DESC LIMIT 48",owner,owner,a.dev?1:0)
      .toArray().filter(item=>byId.get(item.photo)?.media===item.media);
    this.send(ws,{event:"gallery",list,candidates,action:m.action});
  }
  handle(ws,a,m,now,owner=a.id) {
    if (!a.walkAt || now-a.walkAt>=1000) {a.walkAt=now; a.walkCount=0;}
    if (++a.walkCount>5) {
      if (a.walkCount===6) this.error(ws,"wait");
      return;
    }
    if (typeof m.action!=="string") return;
    if (m.action==="mood" && isIndex(m.value,MOODS)) {
      if (a.mood!==m.value) {
        a.mood=m.value;
        if(a.mood===2 && a.ad){a.ad=0;this.room.broadcast({t:"recruit",id:a.id,value:0});}
        this.room.broadcast({t:"mood",id:a.id,value:m.value});
        if (m.value===2) this.sql.exec("DELETE FROM invites WHERE to_id=? OR from_id=?",a.id,a.id);
      }
      return;
    }
    if (["gallery","publish","submit","withdraw","expiry"].includes(m.action)) return this.gallery(ws,a,m,now,owner);
    if (m.action==="ticket") {
      if (now-(a.issueAt||0)<2000) return this.error(ws,"wait");
      a.issueAt=now;
      return this.ticket(ws,a,m,now);
    }
    if (m.action==="join") return this.join(ws,a,m,now);
    if (!a.group || m.g!==a.group) return this.error(ws,"group");
    const peers=this.room.members(a.group), ids=peers.map(p=>p.a.id);
    const saved=this.get(a.group),data=saved||newParty(a.id);
    const o=byId.get(m.id);
    if((!o || o.media!==m.media) && ["reserve","find","note","route"].includes(m.action))return this.error(ws,"missing",m.id,undefined,
      m.action==="reserve"||m.action==="find"?data.round?.id:undefined);
    let why="";
    switch (m.action) {
      case "start": {
        if (data.host!==a.id) return this.error(ws,"host");
        if (data.round && m.round!==data.round.id) return this.error(ws,"changed");
        if (typeof m.mode!=="string" || now-(a.startAt||0)<1000) return this.error(ws,"wait");
        a.startAt=now;
        const round=startGame({mode:m.mode,fixed:m.fixed,area:m.area,id:uid(),seed:parseInt(uid().slice(0,8),16)},records,ids);
        if (!round) return this.error(ws,"invalid");
        data.round=round;
        data.held={};
        break;
      }
      case "flag":
        if (!Number.isFinite(m.x) || !Number.isFinite(m.z) || m.x<x0 || m.x>x1 || m.z<z0 || m.z>z1 ||
            !isIndex(m.purpose,PURPOSES) || !Number.isSafeInteger(m.at) || m.at<now-60000 || m.at>now+DAY) return this.error(ws,"flag");
        data.flag={x:Math.round(m.x),z:Math.round(m.z),purpose:m.purpose,at:m.at};
        break;
      case "clearFlag": data.flag=null; break;
      case "note":
        if (!near(a,o)) return this.error(ws,"near");
        why=addNote(data.notes,o,m.parent,a.id,byId);
        break;
      case "reply": {
        const note=data.notes.find(n=>n.id===m.id);
        if (!note || !isIndex(m.choice,REPLIES) || note.from===a.id) return;
        note.replies[a.id]=m.choice;
        break;
      }
      case "route":
        if (!o || !isIndex(m.venue,VISITS)) return;
        data.route={id:o.id,media:o.media,venue:m.venue,from:a.id,agreed:[a.id]};
        break;
      case "agree":
        if (data.route?.id!==m.id || !o) return;
        data.route.agreed=[...new Set([...data.route.agreed.filter(x=>ids.includes(x)),a.id])];
        break;
      case "reserve": {
        if(!data.round || data.round.id!==m.round)return this.error(ws,"changed");
        if(!near(a,o))return this.error(ws,"near",m.id,undefined,data.round.id);
        if(!["shared","event"].includes(data.round.mode))return this.error(ws,"invalid");
        const old=data.held?.[a.id];
        data.held ||= {};
        data.held[a.id]=[o.id,...(old?.includes(m.held) && m.held!==o.id ? [m.held] : [])];
        this.save(a.group,data);
        return;
      }
      case "find":
        if (!data.round || data.round.id!==m.round)return this.error(ws,"changed");
        if (!near(a,o) && !data.held?.[a.id]?.includes(m.id)) return this.error(ws,"near",m.id,undefined,data.round.id);
        // 同じ判定で一枚だけ置く。
        why=playAction(data.round,a.id,m,archive,ids,now);
        if (!why && data.held?.[a.id]) data.held[a.id]=data.held[a.id].filter(id=>id!==m.id);
        break;
      case "settle":
        if (data.round?.id!==m.round || data.round?.mode!=="race" || !data.round.finishAt ||
            now<data.round.finishAt || m.id!==data.round.used.at(-1))return;
        why=playAction(data.round,a.id,m,archive,ids,now);
        break;
      case "aim": case "question": case "place": case "clue": case "nextGoal":
        why=playAction(data.round,a.id,m,archive,ids,now);
        if(!why && m.action==="nextGoal")data.held={};
        break;
      default: return;
    }
    if (why==="choose") {
      data.held ||= {};
      data.held[a.id]=[m.id,...(data.held[a.id]||[]).filter(id=>id!==m.id).slice(0,1)];
      this.save(a.group,data);
    }
    if (why) return this.error(ws,why,m.id,m.slot,m.action==="find"?data.round?.id:undefined);
    if(m.action==="find" && data.round?.mode==="duo")data.held={};
    this.save(a.group,data);
    if (saved) this.changed(a.group,data,peers,m);
    else this.notify(a.group,data,peers);
  }
}

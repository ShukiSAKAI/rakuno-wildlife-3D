import { HUNT_EDITION, huntVersion } from "../hunt/hunt-match.js";
import { RALLY, SET_REWARD, PRIZE, OLD_PRIZE, SHARE_MIN } from "./tag-prize.js";
import { getArea } from "./tag-areas.js";
import { defaultSeconds, matchTimes, validDuration } from "./tag-match.js";
import { validStandings } from "./tag-standings.js";
import { canFly } from "./tag-flight.js";
import { publicFill, validFill } from "./tag-npc.js";

// 散歩の通信とは別の接続。合言葉は入室時の一通だけで送る。
export function tagEndpoint(relay, origin, search = globalThis.location?.search) {
  const u = new URL(relay);
  const local = ["localhost","127.0.0.1","[::1]"];
  // 公開ページのリンクに埋め込んだ接続先へ合言葉を送らない。
  if (new URLSearchParams(search).has("relay") && !(local.includes(origin) && local.includes(u.hostname)))
    throw Error("接続先を確認してください");
  if (u.protocol !== "wss:" && !(u.protocol === "ws:" && local.includes(u.hostname) && local.includes(origin)))
    throw Error("接続先を確認してください");
  return u.origin + "/tag";
}

export function connectRoom({ relay, ticket, version, candidates, ban, pass, invited = false, name, rule, count, want, areaId, duration, prizes, fill, level, oniPowers=true, trails=false, onMessage, fail }) {
  const endpoint=tagEndpoint(relay,location.hostname);
  let socket=new WebSocket(endpoint), returnKey, retry, disconnected=0;
  const hunt = rule === "hunt";
  const deck = hunt ? HUNT_EDITION : undefined;
  const bytes = new TextEncoder();
  // 鬼ごっこの第9版で出発地点と役割別の札、試合時間を更新。第10版でタッチの点と金札の山分け。争奪戦は従来のまま。
  const v = trails && !hunt ? (version===11?11:10) : fill !== undefined ? (oniPowers ? (hunt ? 7 : 8) : 6) :
    prizes ? 5 : duration !== undefined ? 4 : areaId === undefined ? 2 : 3;
  const chunk = v>=8 ? 4 : 6, limit = v>=8 ? 32 : 16;
  const privateRoom = !!pass || !!ticket;
  let closed = false, partial, self, members, matchArea, cardCount;
  function validPick({id,pick,effect,extra,points}) {
    const slot = n => Number.isInteger(n) && n >= 0 && n < cardCount;
    if (!members?.has(id) || !slot(pick)) return false;
    if (effect === undefined) return extra === undefined;
    if (points !== undefined && (v<10 || !Number.isSafeInteger(points) || points<SHARE_MIN || points>RALLY.points)) return false;
    if (v>=9) return effect==="rally" && Array.isArray(extra) && extra.length<=RALLY.count &&
      extra.every(slot) && new Set([pick,...extra]).size===extra.length+1;
    return matchArea.id === "campus" && ["magnet","wind","sense"].includes(effect) && Array.isArray(extra) &&
      (effect === "magnet" ? extra.length >= 1 && extra.length <= (v >= 7 ? PRIZE : OLD_PRIZE).count : extra.length === 0) &&
      extra.every(slot) && new Set([pick, ...extra]).size === extra.length+1;
  }
  function validBonus(row) {
    const pts = row.prizePoints;
    if (v>=9) return (pts===undefined || Number.isSafeInteger(pts) && pts>=0 && (v>=10 || pts%RALLY.points===0)) &&
      (row.targetPoints===undefined || row.targetPoints===SET_REWARD.points) && (pts||0)+(row.targetPoints||0)<=row.points;
    return pts === undefined || (v >= 5 && matchArea.id === "campus" && Number.isSafeInteger(pts) &&
      pts >= 0 && pts <= row.points && pts % (hunt ? 12 : 30) === 0);
  }
  function validMove({id,x,y,z,yaw,h,f}) {
    return members?.has(id) && [x,y,z,yaw].every(Number.isFinite) && [0,1].includes(h) &&
      [0,1,2].includes(f) && (!f || canFly(matchArea.id)) &&
      Math.hypot(x-matchArea.x,z-matchArea.z) <= matchArea.radius+1.01 &&
      y>=-50 && y<=250 && Math.abs(yaw)<=10000;
  }
  const deadline = setTimeout(() => lost("timeout"), 12000);
  function close() {
    closed = true;
    clearTimeout(deadline);clearTimeout(retry);
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close(1000);
  }
  function lost(reason) {
    if (closed) return;
    close();
    const errors = {
      missing: "友達の部屋が見つかりません。部屋が開いているか、合言葉が合っているか確かめてください。",
      full: "部屋が満員です。少し待ってから入り直してください。",
      busy: "この合言葉の部屋は試合中です。",
      timeout: "待ち時間が過ぎました。もう一度部屋に入ってください。",
      invalid: "入室できませんでした。名前と合言葉を確認してください。",
      update: "対戦のルールが一致しません。少し待ってからページを再読み込みしてください。ひとりで練習することもできます。",
      idle: "通信が途切れたため、部屋を退出しました。",
    };
    fail(errors[reason] || "部屋に接続できませんでした。もう一度お試しください。");
  }
  function send(msg) {
    const raw = JSON.stringify(msg);
    if (bytes.encode(raw).length > 1024) { lost("invalid"); return false; }
    socket.send(raw);
    return true;
  }
  socket.onopen = () => {
    if (ticket) return void send({t:"ticket",ticket,intro:1,podium:1,deck});
    send({t:invited ? "visit" : "join", v:hunt ? huntVersion(v) : v, areaId, duration, name, pass, rule, count:hunt?0:count, want:hunt?false:want,fill,level});
    pass = "";
  };
  function interrupted(){
    if (closed) return;
    if (!ticket || !members || !returnKey) return lost("closed");
    // 切断前に一部だけ届いた中間発表は、復帰後の通知とつなげない。
    partial=null;
    if (!disconnected) {disconnected=Date.now();onMessage({t:"recovering"});}
    if (Date.now()-disconnected>=60000) return lost("closed");
    retry=setTimeout(()=>{
      if(closed)return;
      try { socket=new WebSocket(endpoint); }catch{return interrupted();}
      socket.onopen=()=>send({t:"return",key:returnKey,deck});
      socket.onmessage=receive;
      socket.onclose=interrupted;
    },Math.min(4000,750+(Date.now()-disconnected)/4));
  }
  socket.onclose=interrupted;
  socket.onmessage=receive;
  function receive({data}) {
    if (typeof data !== "string" || data.length > 1024 || bytes.encode(data).length > 1024) return lost("invalid");
    let m;
    try { m = JSON.parse(data); } catch { return lost("invalid"); }
    if (!m || typeof m.t !== "string") return lost("invalid");
    if (m.t === "error") return lost(m.reason);
    if (m.t==="returnKey" || m.t==="resumed") {
      if (!ticket || typeof m.key!=="string" || m.key.length!==36) return lost("invalid");
      returnKey=m.key;
      if(m.t==="resumed"){
        if(!disconnected || ![m.x,m.y,m.z].every(Number.isFinite)) return lost("invalid");
        disconnected=0;onMessage(m);
      }
      return;
    }
    // 分割された名簿と順位を順に戻し、全員分がそろうまでは画面を更新しない。
    if (m.t === "part") {
      if (v < 3 || (!["lobby","start","end"].includes(m.of) && !(v>=11 && m.of==="standings")) || !Array.isArray(m.items) || m.items.length !== chunk ||
          m.offset !== (partial?.items.length ?? 0) || m.offset + m.items.length >= limit ||
          (partial && partial.of !== m.of)) return lost("invalid");
      partial ??= {of:m.of, items:[]};
      partial.items.push(...m.items);
      return;
    }
    if (partial || m.offset !== undefined) {
      const key = m.t === "end" || m.t === "standings" ? "rows" : "players";
      if (partial?.of !== m.t || m.offset !== partial.items.length || !Array.isArray(m[key]) ||
          !m[key].length || m[key].length > chunk || m.offset + m[key].length > limit) return lost("invalid");
      m[key] = partial.items.concat(m[key]);
      delete m.offset;
      partial = null;
    }
    if (m.t === "lobby" || m.t === "start") {
      if (m.v !== v || (hunt && m.deck !== deck)) return lost("update");
      const area = v >= 3 && getArea(m.areaId,m.rule,v);
      if (!ticket && invited && m.t === "lobby" && m.players?.[0]?.id === m.self) return lost("missing");
      if (members || (v >= 3 && (!area || (!privateRoom && (areaId !== m.areaId || m.rule !== rule)))) ||
          (hunt ? m.rule!=="hunt" : !["normal","grow"].includes(m.rule)) ||
          !Array.isArray(m.players) || m.players.length > (area ? area.limit : 6) ||
          !m.players.every(p=>typeof p?.id==="string" && typeof p.name==="string") ||
          new Set(m.players.map(p=>p.id)).size !== m.players.length ||
          !m.players.some(p=>p.id===m.self)) return lost("invalid");
      if (v >= 6) {
        if (!(ticket ? m.fill===fill && (fill===0 || (Number.isInteger(fill) && fill>=2 && fill<=area.limit)) : validFill(m.fill,m.areaId,m.rule,v)) || !(v>=9?[0,1,2,3,4]:[0,1,2]).includes(m.level) ||
            (!privateRoom && (m.fill!==publicFill(m.areaId) || m.level!==1)) ||
            m.players.some(p=>p.bot!==undefined && typeof p.bot!=="boolean")) return lost("invalid");
        const humans=m.players.filter(p=>!p.bot);
        if (!humans.some(p=>p.id===m.self) ||
            m.players.length!==(m.t==="start" ? Math.max(humans.length,m.fill) : humans.length)) return lost("invalid");
      }
      if (v >= 4) {
        if (!validDuration(m.duration,v) || (!privateRoom && m.duration!==defaultSeconds(m.areaId,v))) return lost("invalid");
        const times = matchTimes(m.rule,m.areaId,m.duration);
        if(ticket && (m.prep===8000||m.prep===11000)){
          if(!Array.isArray(candidates)||candidates.length>4||!candidates.includes(m.areaId)||
            !candidates.every(id=>typeof id==="string"&&getArea(id)))return lost("invalid");
          m.candidates=candidates;
          m.draw=candidates.length>1;
          m.ban=ban;
          times.prep=m.prep;
        }
        if (m.t==="start" && Object.keys(times).some(k=>m[k]!==times[k])) return lost("invalid");
      }
      if (m.t==="start" && (m.players.length<2 || !Array.isArray(m.onis) ||
          (hunt ? m.onis.length!==0 : !m.onis.length || m.onis.length>=m.players.length) ||
          new Set(m.onis).size !== m.onis.length ||
          !m.onis.every(id=>m.players.some(p=>p.id===id)))) return lost("invalid");
      if (m.t === "start") {
        if (v >= 5 && (!Number.isInteger(m.cardCount) || m.cardCount < 1 || m.cardCount > 65535 ||
            !Number.isInteger(m.seed) || m.seed < 1 || m.seed > 0x7fffffff)) return lost("invalid");
        self = m.self;
        matchArea = area;
        cardCount = m.cardCount;
        members = new Set(m.players.map(p=>p.id));
      }
      clearTimeout(deadline);
    } else if (m.t === "pick" && v >= 5) {
      if (!validPick(m)) return lost("invalid");
    } else if (m.t === "move" && v >= 4) {
      if (!validMove(m)) return lost("invalid");
    } else if (m.t === "moves") {
      if (!members || v < 3 || !Array.isArray(m.moves) || m.moves.length > members.size) return lost("invalid");
      for (const entry of m.moves) {
        if (!Array.isArray(entry) || entry.length !== (v>=4?7:6) || !members.has(entry[0]) ||
            !entry.slice(1).every(Number.isSafeInteger) || ![0,1].includes(entry[5])) return lost("invalid");
        const [id,x,y,z,yaw,h,f] = entry;
        const move = {t:"move",id,x:x/100,y:y/100,z:z/100,yaw:yaw/1000,h};
        if (v >= 4) {
          move.f = f;
          if (!validMove(move)) return lost("invalid");
        }
        if (id !== self) onMessage(move);
      }
      return;
    } else if (m.t === "separated") {
      if (v<4 || m.id===self || !members?.has(m.id)) return lost("invalid");
    } else if (m.t === "left") {
      if (!members?.delete(m.id) || m.id === self) return lost("invalid");
    } else if (m.t === "standings") {
      if (v<11 || !validStandings(m,members)) return;
    } else if (m.t === "end") {
      if (!members || !Array.isArray(m.rows) || m.rows.length !== members.size ||
          !m.rows.every(r=>members.has(r?.id) && Number.isSafeInteger(r.points) && validBonus(r)) ||
          new Set(m.rows.map(r=>r.id)).size !== members.size) return lost("invalid");
    }
    onMessage(m);
  };
  return {
    close,
    start() {
      return socket.readyState===1 && privateRoom && v>=3 && !members && send({t:"start"});
    },
    move(pos) {
      if (disconnected || socket.readyState!==1 || socket.bufferedAmount >= 2048) return false;
      return send({...pos,t:"move"});
    },
  };
}

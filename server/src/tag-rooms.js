// 鬼ごっこと生き物争奪戦。合言葉は入室時に照合し、試合も参加者の情報も保存しない。
import { catchValue, netScale } from "../../src/games/tag/tag-match.js";
import { AREA, TIMES, pickCount, chooseOni, scoreRow, rankRows, arenaSlots, specialAt, canPick, pursuitAvailable,
  drawStarts, matchTimes, defaultSeconds, validDuration, returnLock, updateReturnLock } from "../../src/games/tag/tag-match.js";
import { FLIGHT_SECONDS, FLIGHT_WAIT, OLD_FLIGHT_WAIT, canFly, freeFlight } from "../../src/games/tag/tag-flight.js";
import { HUNT_AREA, HUNT_TIMES, HUNT_EDITION, huntRule, makeHunt, newHuntScore, takeHunt, rankHunt } from "../../src/games/hunt/hunt-match.js";
import { getArea } from "../../src/games/tag/tag-areas.js";
import { planPrizes, prizeNow, drawReward, activePrizes, nearestPrize, rallyReward, splitPrize, markTarget, RALLY, PRIZE, OLD_PRIZE } from "../../src/games/tag/tag-prize.js";
import { botRoster, protectZone, publicFill, fillLimit, validFill, GRACE_SECONDS } from "../../src/games/tag/tag-npc.js";
import { newRun } from "../../src/games/tag/tag-rules.js";
import { createPractice } from "../../src/games/tag/tag-practice.js";
import { checkpoints } from "../../src/games/tag/tag-standings.js";
import {reportFor} from "../../src/games/tag/tag-report.js";
import { CampusHall } from "./campus-hall.js";
import { npcTerrain } from "./npc-terrain.js";

const SMALL = 6, MATCH = 8000, LARGE_MATCH = 20000, WAIT = 300000, IDLE = 20000;
const FRAME_BYTES = 1024;
const SHIELD = 3000;
const bytes = new TextEncoder();
const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
const random = () => randomInt() / 0x80000000;
const oniIds = room => room.members.filter(p => p.it).map(p => p.id);

function oniCount(room, n) {
  if (room.rule === "hunt") return 0;
  if (room.v >= 6) return pickCount(room.rule, room.count, n, room.v);
  // 旧版の人数設定は、待合室も試合中も従来どおり。
  return Math.min(n - 1, room.count || (room.rule === "normal" ? Math.ceil(n / 4) : 1));
}

function syncFlight(p, now) {
  const unlimited=freeFlight(p.room.v,p.room.rule,p.it);
  if (unlimited) {
    p.flightReady=0;
    if (p.f) p.landAt=Infinity;
  } else if (p.f && p.landAt===Infinity) p.landAt=now+FLIGHT_SECONDS*1000;
  return unlimited;
}
function flight(p, requested, now) {
  const unlimited=syncFlight(p,now);
  // ワシの種類を変えても飛行は延びない。通信が途切れたときも離陸時刻から数える。
  if (p.f && (!requested || now >= p.landAt)) {
    p.f = 0;
    p.flightReady = unlimited ? 0 : Math.min(now, p.landAt) + (p.room.v >= 7 ? FLIGHT_WAIT : OLD_FLIGHT_WAIT) * 1000;
  }
  if (requested && !p.f && now >= (p.flightReady ?? 0)) {
    p.f = requested;
    p.landAt = unlimited ? Infinity : now + FLIGHT_SECONDS * 1000;
  }
  return p.f || 0;
}

function movement(m, p, now) {
  const area = p.room.area;
  if (m.f !== undefined && (p.room.v < 4 || ![0,1,2].includes(m.f) || (m.f && !canFly(area.id)))) return null;
  if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite) || Math.abs(m.yaw) > 10000 ||
      Math.hypot(m.x - area.x, m.z - area.z) > area.radius + 1 || m.y < -50 || m.y > 250 ||
      (m.h !== 0 && m.h !== 1)) return null;
  // ワシを含めて合成速度は最大58m/秒。通信の揺れで数通が一緒に届いても通し、瞬間移動は通さない。
  const last = p.pos ?? p.spawn;
  if (last) {
    const d = Math.hypot(m.x - last.x, m.y - last.y, m.z - last.z);
    const remaining = p.margin + 70 * (now - last.at) / 1000 - d;
    if (remaining < 0) return null;
    p.margin = Math.min(12, remaining);
  }
  // 隠密が切れてすぐに入り直したり、合図を送り続けて隠れ続けたりはできない。
  if (p.hiddenSince != null && (!m.h || now - p.hiddenSince > (p.room.v>=9 ? 6900 : 6500))) {
    p.hiddenSince = null;
    p.hideReady = now + 6500;
  }
  if (m.h && now >= (p.hideReady ?? 0)) p.hiddenSince ??= now;
  const h = p.hiddenSince != null ? 1 : 0;
  const f = p.room.v >= 4 ? flight(p, m.f, now) : undefined;
  // 観戦用の見た目だけ。移動・取得・得点には使わない。
  const v=m.visual;
  p.visual=Array.isArray(v) && (v.length===3 || v.length===6) && v.every(Number.isSafeInteger)
    && v[0]>=0 && v[0]<=100 && v[1]>=-1 && v[1]<=100 && v[2]>=0 && v[2]<=4
    && (v.length===3 || Math.hypot(v[3]-m.x,v[4]-m.y,v[5]-m.z)<=160) ? v : null;
  return { t: "move", id: p.id, x: m.x, y: m.y, z: m.z, yaw: m.yaw, h, f };
}

function leaveZone(p, pos, zone, now) {
  protectZone(p, pos, zone, now / 1000);
  if (p.inZone) p.nextTag = Math.max(p.nextTag, now + 1);
  protectZone(p, pos, null, now / 1000);
}

// 予告の開始・終了は全員に反映する。途中で移動しなかった人も、消えた時刻から3秒守る。
function closeZone(room, now) {
  for (const p of room.members) leaveZone(p, p.pos, room.zone, now);
  if (room.zone.card.claimed) room.justTaken = {card:room.zone.card, at:now};
  room.zone = null;
}

function updateZone(room, p, pos, now) {
  // 第10版は金の円を安全地帯にしない。札を取った人の3秒の保護だけを残す。
  if (room.v>=10) return protectZone(p,pos,null,now/1000,room.v);
  if (room.v>=9) {
    const ms=now-room.started-room.prepMs;
    const live=activePrizes(room.plan,ms);
    // 直前の移動からの線分も検査し、短い通信間隔で円の縁をかすめた時も保護する。
    const a=p.pos;
    if (a && now>a.at && now-a.at<=500) for(const f of live) {
      if(f.card.team!=="gold") continue;
      const dx=pos.x-a.x,dz=pos.z-a.z;
      const k=Math.max(0,1-(ms-f.start)/(now-a.at),Math.min(1,((f.card.x-a.x)*dx+(f.card.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      if (protectZone(p,{x:a.x+dx*k,z:a.z+dz*k},f,now/1000)) p.nextTag=Math.max(p.nextTag,now);
    }
    if (p.inZone) p.nextTag=Math.max(p.nextTag,now);
    protectZone(p,pos,live,now/1000);
    if (p.inZone) p.nextTag=Math.max(p.nextTag,now);
    return;
  }
  // 同じ時刻の2通は取得の通知が先でも移動の通知が先でも同じ扱いにする。
  if (room.justTaken?.at === now) return leaveZone(p, pos, room.justTaken, now);
  const start = room.started + room.prepMs;
  if (room.zone && now >= start + room.zone.end) closeZone(room, start + room.zone.end);
  if (!room.zone) {
    const focus = prizeNow(room.plan, now - start);
    if (!focus) return;
    room.zone = room.plan.find(event => event.card === focus.card);
    for (const q of room.members) protectZone(q, q.pos, focus, now / 1000);
  }
  // 送信の間に円の縁を横切る場合も、タッチ判定と同じ区間で札に最も近い位置を調べる。
  const a = p.pos;
  if (p.inZone) protectZone(p, a, room.zone, now / 1000);
  else if (a && now > a.at && now - a.at <= 500) {
    const dx = pos.x - a.x, dz = pos.z - a.z, card = room.zone.card;
    const t = ((card.x - a.x) * dx + (card.z - a.z) * dz) / (dx * dx + dz * dz || 1);
    const from = Math.max(0, (start + room.zone.start - a.at) / (now - a.at));
    const k = Math.max(from, t);
    if (k > 0 && k < 1) protectZone(p, {x:a.x + k * dx, z:a.z + k * dz}, room.zone, now / 1000);
  }
  if (p.inZone) p.nextTag = Math.max(p.nextTag, now);
  protectZone(p, pos, room.zone, now / 1000);
}

function recordMove(room, p, move, now) {
  const { x, y, z, f, h, yaw } = move;
  const pos = { x, y, z, f, h, yaw, at: now };
  if (room.v >= 6 && room.plan && !room.hunt) updateZone(room, p, pos, now);
  room.report?.move(p.id,pos,f||p.airborne);
  p.prev = p.pos;
  p.pos = pos;
  if (room.batch) p.pending = move;
  else broadcast(room, move, p);
}

function initBots(room, seed) {
  // 写真や名前を中継に置かず、鬼ごっこの能力だけ試合内の分類番号から決める。
  const groups = ["Mammalia","Aves","Insecta","Plantae","Amphibia","Arachnida","Reptilia","Fungi"];
  for (const [slot,c] of room.cards.entries()) {
    c.slot = slot;
    c.record = room.hunt ? {id:c.id, taxonId:c.taxonId, iconic:c.iconic} :
      {id:slot, taxonId:c.species, iconic:groups[Math.abs(c.species) % groups.length]};
  }
  const createBot = createPractice(npcTerrain, room.cards, seed, room.area, room.level);
  room.makeSubstitute=()=>createPractice(npcTerrain,room.cards,seed,room.area,room.level);
  for (const p of room.bots) {
    Object.assign(p, p.spawn, {f:0, h:0, run:newRun(room.v>=9 ? room.duration : undefined)});
    p.brain = createBot(p, p.run);
  }
  room.lastStep = room.started + room.prepMs;
}

function takeCard(room, p, pick, now) {
  const card = room.cards[pick];
  if (room.hunt) {
    if (!takeHunt(room.hunt, p.score, pick)) return false;
    p.species?.add(card.taxonId);
  } else {
    if (p.taken.has(pick)) return false;
    p.taken.add(pick);
    p.species.add(card.species);
    if (room.v>=9) markTarget(p,card,now/1000);
  }
  if(card.prize&&card.team!=="red")p.gold=(p.gold||0)+1;
  room.watchPicks?.push([p.id,pick]);
  p.slots?.push(pick);
  p.run?.collect(card.record, card.special || (!room.hunt && !!card.prize));
  return true;
}

// 受信順に中継で確定し、引き寄せた札も取得順にまとめて全員に知らせる。
function collect(room, p, pick, now) {
  const elapsed = now - room.started - room.prepMs;
  if (elapsed < 0) return;
  const card = room.cards[pick];
  const net = room.v >= 7 && p.it && now >= room.chaseAt && netScale(room.v);
  if (!canPick(card, p.pos, p.run?.stats.insight ?? (room.v>=9 ? 2.15 : 1.8), net)) return;
  const msg = { t: "pick", pick, id: p.id };
  if (card.prize) {
    const current = room.v>=9 ? nearestPrize(activePrizes(room.plan,elapsed),{...p.pos,it:p.it}) : prizeNow(room.plan, elapsed);
    if (!current?.open || current.card !== card) return;
    const available = c => room.hunt ? c.active : !p.taken.has(c.slot);
    const limits = room.v>=9 ? RALLY : room.v >= 7 ? PRIZE : OLD_PRIZE;
    if (room.v>=10 && card.team) return sharePrize(room, p, card, pick, now);
    const reward = room.v>=9 ? rallyReward(room.cards,card,p.pos,available) : drawReward(room.cards, card, p.pos, available, random, limits);
    if (!takeCard(room, p, pick, now)) return;
    if (card.team==="gold") {
      for (const q of room.members) if (q.pos && canPick(card,q.pos)) leaveZone(q,q.pos,{card},now);
    }
    card.claimed = true;
    if(room.hall)room.lastPrize={at:now,id:p.id,red:card.team==="red"};
    if (room.zone) closeZone(room, now);
    if (!room.hunt) p.prizePoints = (p.prizePoints || 0) + card.prize;
    for (const slot of reward.extra) takeCard(room, p, slot, now);
    p.run?.reward(reward.effect, now / 1000, limits);
    return broadcast(room, { ...msg, ...reward });
  }
  const special = room.v<9 && !room.hunt && pick === room.cards.length - 1;
  if (special && (room.plan || room.claimed || now < room.specialAt)) return;
  if (!takeCard(room, p, pick, now)) return;
  if (special) room.claimed = true;
  if (special || room.hunt) broadcast(room, msg);
  else if (!p.bot || p.rejoin) send(p, msg);
}

// 第10版。最初に取得を知らせた人と同じ陣営で、そのとき円の中にいた全員で点と引き寄せる札を分ける。
function sharePrize(room, first, card, pick, now) {
  const insight = q => q.run?.stats.insight ?? 2.15;
  const winners = room.members.filter(q => q === first || (q.pos && q.it === first.it && !q.taken.has(pick) && canPick(card, q.pos, insight(q))));
  card.claimed = true;
  if(room.hall)room.lastPrize={at:now,id:first.id,red:card.team==="red"};
  const canDraw = q => c => !q.taken.has(c.slot);
  const n = winners.length;
  for (const {p, points, effect, extra, limits} of splitPrize(room.cards, card, winners, canDraw)) {
    if (!takeCard(room, p, pick, now)) continue;
    p.prizePoints = (p.prizePoints || 0) + points;
    for (const slot of extra) takeCard(room, p, slot, now);
    p.run?.reward(effect, now / 1000, limits);
    if (!p.it) p.safeUntil = now / 1000 + GRACE_SECONDS;
    broadcast(room, { t: "pick", pick, id: p.id, effect, extra, points, n });
  }
}

function setRole(p, it, at) {
  if (p.it === it) return;
  if (p.it) p.itMs += at - p.itSince;
  p.it = it;
  if (!p.bot) syncFlight(p,at);
  p.returnLock = null;
  p.itSince = at;
  p.lastCatch = null;
  p.nextTag = Math.max(p.nextTag, at);
}

// 2人の送信がずれていても、同じ時刻の位置で距離を測る。
function at(p, k, t) {
  if (t === p.pos.at) return p.pos[k];
  return p.prev[k] + (p.pos[k] - p.prev[k]) * (t - p.prev.at) / (p.pos.at - p.prev.at);
}
function separation(a, b) {
  if (!a.pos || !b.pos) return 0;
  const t = Math.min(a.pos.at,b.pos.at);
  for (const p of [a,b]) {
    if (p.pos.at !== t && (!p.prev || p.prev.at > t || p.pos.at - p.prev.at > 500)) return 0;
  }
  return Math.hypot(at(a,"x",t)-at(b,"x",t), at(a,"y",t)-at(b,"y",t), at(a,"z",t)-at(b,"z",t));
}

// 高速で通り過ぎた場合も、二人の移動を同じ時刻で比べる。猶予中や通信が途切れた間は除く。
function contact(a, b, since, now) {
  const u = a.pos, v = b.pos;
  if (!u || !v || u.f || v.f || now - Math.min(u.at, v.at) > 1000) return false;
  if (u.at === v.at && u.at >= since && Math.abs(u.y - v.y) <= 2.5 && Math.hypot(u.x - v.x, u.z - v.z) <= 2.8) return true;
  if (!a.prev || !b.prev || a.prev.f || b.prev.f || u.at - a.prev.at > 500 || v.at - b.prev.at > 500) return false;
  const from = Math.max(a.prev.at, b.prev.at, since), to = Math.min(u.at, v.at);
  if (from >= to) return false;
  const relative = (k, t) => at(a, k, t) - at(b, k, t);
  const x = relative("x", from), y = relative("y", from), z = relative("z", from);
  const dx = relative("x", to) - x, dy = relative("y", to) - y, dz = relative("z", to) - z;
  // 高さの差が許容範囲に入る区間で、水平方向の距離が最も短くなる瞬間を求める。
  let lo = 0, hi = 1;
  if (dy) {
    const t1 = (-2.5 - y) / dy, t2 = (2.5 - y) / dy;
    lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    if (lo > hi) return false;
  } else if (Math.abs(y) > 2.5) return false;
  const t = Math.max(lo, Math.min(hi, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x + t * dx, z + t * dz) <= 2.8;
}

// 最終通知には最大31人の鬼の番号も入る。第8版では名簿・順位を4人ずつ送る。
function packets(msg, version) {
  const chunk=version>=8 ? 4 : SMALL;
  const key = msg.t === "end" || msg.t === "standings" ? "rows" : "players";
  const list = msg[key];
  const parts = [];
  if (list?.length > chunk) {
    let offset = 0;
    while (offset + chunk < list.length) {
      parts.push(JSON.stringify({ t:"part", of:msg.t, offset, items:list.slice(offset, offset + chunk) }));
      offset += chunk;
    }
    msg = { ...msg, [key]:list.slice(offset), offset };
  }
  parts.push(JSON.stringify(msg));
  if (parts.some(raw=>bytes.encode(raw).length > FRAME_BYTES)) {
    return [JSON.stringify({t:"error",reason:"invalid"})];
  }
  return parts;
}
function sendPackets(p, parts) {
  if (p.rejoin) {
    // 通信断中は動きの全履歴をためず、得点・役割に関わる変更だけを残す。
    if (!parts[0].startsWith('{"t":"moves"') && p.rejoin.events.length<4096)
      p.rejoin.events.push(...parts);
    return;
  }
  if (p.bot) return;
  try { for (const raw of parts) p.ws.send(raw); } catch { /* 切断の通知で退出する */ }
}
function send(p, msg) {
  sendPackets(p, packets(msg,p.room?.v));
}
function broadcast(room, msg, except) {
  const parts = packets(msg,room.v);
  for (const p of room.members) if (p !== except) sendPackets(p, parts);
}
function roster(room, msg) {
  const players = room.members.map(({ id, name, want, bot }) => ({ id, name, want, bot }));
  for (const p of room.members) if (!p.bot) send(p, { ...msg, v:room.v, areaId:room.areaId, duration:room.duration,
    fill:room.fill, level:room.level, rule:room.rule, deck:room.rule==="hunt" ? HUNT_EDITION : undefined, self:p.id, players });
}

// 7人以上またはNPCがいる試合では、描画用の最新位置を100ミリ秒ごとに最大16人ずつまとめる。
// 座標はセンチメートル、向きはミリラジアン。タッチと札の判定には元の精度・時刻を使う。
function flushMoves(room) {
  const moves = [];
  for (const p of room.members) {
    if (!p.pending) continue;
    const {id,x,y,z,yaw,h,f} = p.pending;
    const entry = [id, Math.round(x*100), Math.round(y*100), Math.round(z*100), Math.round(yaw*1000), h];
    if (room.v >= 4) entry.push(f);
    moves.push(entry);
    p.pending = null;
  }
  for (let i=0;i<moves.length;i+=16) broadcast(room, {t:"moves", moves:moves.slice(i,i+16)});
}

export class TagRooms {
  rooms = new Set();
  peers = new Set();
  returning = new Map();

  constructor(options) { this.options = options; this.hall=new CampusHall(this); }

  connect(ws) {
    const p = { ws, id: crypto.randomUUID().slice(0, 8), window: Date.now(), count: 0, margin: 12 };
    this.peers.add(p);
    if (this.peers.size - this.hall.visitors.size > this.options.maxPeers) return this.leave(p, "full");
    p.joinTimer = setTimeout(() => this.leave(p, "timeout"), 10000);
    ws.addEventListener("message", e => this.receive(p, e.data));
    ws.addEventListener("close", e => this.leave(p,null,!!e.code && e.code!==1000));
    ws.addEventListener("error", () => this.leave(p,null,true));
  }

  receive(p, raw) {
    if (!this.peers.has(p)) return;
    const now = Date.now(), { maxBytes, maxRate } = this.options;
    if (now - p.window >= 1000) { p.window = now; p.count = 0; }
    if (++p.count > maxRate) return;
    if (typeof raw !== "string" || raw.length > maxBytes || bytes.encode(raw).length > maxBytes) return this.leave(p, "invalid");
    let m;
    try { m = JSON.parse(raw); } catch { return this.leave(p, "invalid"); }
    if (p.hall) {
      this.hall.handle(p,m,now).catch(()=>this.leave(p,"invalid"));
      return;
    }
    if (!p.room) {
      if (p.joining) return;
      if (m?.t==="hall") {
        clearTimeout(p.joinTimer);
        if (!this.hall.open(p,m)) this.leave(p,"full");
        return;
      }
      if (m?.t==="return") {
        if (!this.resume(p,m.key,m.deck)) this.leave(p,"missing");
        return;
      }
      if (m?.t==="ticket") {
        if (!this.hall.redeem(p,m)) this.leave(p,"invalid");
        return;
      }
      // 旧版の中継で招待だけの参加者が誤って部屋を作らないように、入室の合図を分ける。
      const invited = m?.t === "visit";
      if (m?.rule === "hunt") {
        const v=huntRule(m.v);
        if (v===undefined) return this.leave(p,"update");
        m.v=v;
      }
      if (invited && (![7,8,9,10,11].includes(m.v) || !m.pass)) return this.leave(p, "invalid");
      if ((!invited && m?.t !== "join") || typeof m.name !== "string" || typeof m.pass !== "string") return this.leave(p, "invalid");
      if (![2,3,4,5,6,7,8,9,10,11].includes(m.v) || (m.v>=8 && m.rule==="hunt")) return this.leave(p, "update");
      if (m.v >= 3 ? !getArea(m.areaId) : m.areaId !== undefined)
        return this.leave(p, "invalid");
      if (m.v >= 4 ? !validDuration(m.duration,m.v) || (!m.pass && m.duration !== defaultSeconds(m.areaId,m.v)) : m.duration !== undefined)
        return this.leave(p, "invalid");
      if (m.v >= 6 ? !validFill(m.fill,m.areaId,m.rule,m.v) || !(m.v>=9 ? [0,1,2,3,4] : [0,1,2]).includes(m.level) ||
          (!m.pass && (m.fill !== publicFill(m.areaId) || m.level !== 1)) :
          m.fill !== undefined || m.level !== undefined) return this.leave(p, "invalid");
      if (!["normal", "grow", "hunt"].includes(m.rule) || !Number.isInteger(m.count) ||
          m.count < 0 || m.count >= (m.v >= 7 ? getArea(m.areaId,m.rule,m.v).limit : 3) ||
          (m.fill && m.count >= fillLimit(m.areaId,m.rule,m.v)) ||
          (m.rule === "hunt" && (m.count !== 0 || m.want !== false)) ||
          (!m.pass && m.count !== 0) || typeof m.want !== "boolean") return this.leave(p, "invalid");
      p.joining = true;
      this.join(p, m).catch(() => this.leave(p, "invalid"));
      return;
    }
    const room = p.room;
    if (!room.endAt) {
      if (room.hall) return;
      if (m?.t === "start" && room.manual && room.members[0] === p && room.members.length >= room.minPlayers)
        this.start(room);
      return;
    }
    if (m?.t !== "move") return;
    if (now >= room.endAt) return this.finish(room, "time");
    if (p.spawn && now < p.spawn.at) return;
    if (m.effect !== undefined || m.extra !== undefined || m.prizePoints !== undefined) return;
    if (m.pick !== undefined && (!Number.isInteger(m.pick) || m.pick < 0 || m.pick >= room.cards.length)) return;
    const move = movement(m, p, now);
    if (!move) return;
    p.airborne=m.air===true;
    recordMove(room, p, move, now);
    // 飛行の期限を過ぎて中継側で降ろしたときも、端末が降下を伝えるまで札を与えない。
    const collecting = m.pick !== undefined && !m.f;
    if (collecting) collect(room, p, m.pick, now);
    this.checkTag(room, p, now);
  }

  checkTag(room, p, now) {
    if (room.hunt) return;
    // 3秒の猶予中に離れた場合も覚えておく。タッチ判定は解除後の移動だけを使う。
    for (const q of room.members) {
      if (p.it === q.it || !q.pos) continue;
      const by = p.it ? p : q, target = p.it ? q : p;
      let since = Math.max(p.nextTag, q.nextTag, Math.round((target.safeUntil || 0) * 1000));
      if (by.returnLock?.id === target.id) {
        const lock = by.returnLock;
        const wasApart = lock.separated;
        since = Math.max(since, wasApart ? lock.until : now);
        updateReturnLock(by, separation(by, target), Math.min(by.pos.at, target.pos.at));
        if (!wasApart && lock.separated) send(by,{t:"separated",id:target.id});
        if (by.returnLock) continue;
      }
      if (!by.inZone && !target.inZone && now >= since && contact(p, q, since, now))
        return this.tag(room, by, target, now);
    }
  }

  async join(p, m) {
    const pass = m.pass.trim().normalize("NFC");
    if (m.pass !== "" && ([...pass].length < 4 || [...pass].length > 20 || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(pass))) {
      return this.leave(p, "invalid");
    }
    const key = pass ? await this.options.hash((m.rule === "hunt" ? "hunt:" : "tag:") + pass) : "";
    if (!this.peers.has(p)) return;
    clearTimeout(p.joinTimer);
    p.name = this.options.cleanName(m.name).replace(/[\ud800-\udfff]/gu, "") || "ゲスト";
    p.want = m.want;
    p.invited = m.t === "visit";
    // 合言葉の部屋では主催者の設定に合わせる。会場を選べない旧版は別室にする。
    let room = [...this.rooms].find(r => r.v === m.v && r.key === key && (key ||
      (r.rule === m.rule && r.areaId === m.areaId && !r.endAt && r.members.length < r.limit)));
    if (!room && p.invited) return this.leave(p, "missing");
    if (room?.endAt) return this.leave(p, "busy");
    if (room && room.members.length >= room.limit) return this.leave(p, "full");
    if (!room) {
      const area = m.v >= 3 ? getArea(m.areaId,m.rule,m.v) : m.rule === "hunt" ? HUNT_AREA : AREA;
      const minimum = Math.max(2, m.count + 1);
      const fill = m.fill ? Math.max(minimum, m.fill) : m.fill;
      room = { key, v:m.v, areaId:m.areaId, area, duration:m.duration, limit:m.v >= 3 ? area.limit : SMALL, manual:m.v >= 3 && !!key,
        rule:m.rule, count:m.count, fill, level:m.level, minPlayers:fill ? 1 : minimum, members:[], startAt:null };
      this.rooms.add(room);
    }
    p.room = room;
    room.members.push(p);
    this.lobby(room);
  }

  lobby(room) {
    clearTimeout(room.timer);
    if (room.manual || room.members.length < room.minPlayers) {
      room.startAt = null;
      room.timer = setTimeout(() => {
        for (const p of [...room.members]) this.leave(p, "timeout");
      }, WAIT);
    } else {
      room.startAt ??= Date.now() + (room.limit > SMALL ? LARGE_MATCH : MATCH);
      room.timer = setTimeout(() => this.start(room), Math.max(0, room.startAt - Date.now()));
    }
    roster(room, { t: "lobby", count: room.count, minPlayers: room.minPlayers,
      oniCount: oniCount(room, Math.max(room.fill || room.minPlayers, room.members.length)),
      wait: room.startAt ? Math.max(0, room.startAt - Date.now()) : null });
  }

  start(room) {
    if (!this.rooms.has(room) || room.endAt || room.members.length < room.minPlayers) return;
    clearTimeout(room.timer);
    if (room.fill > room.members.length) {
      room.bots = botRoster(room.rule, room.fill - room.members.length);
      room.members.push(...room.bots);
    }
    const now = Date.now();
    const seed = randomInt() || 1;
    const intro=room.hall && !room.cpuOnly && room.members.every(p=>p.bot||p.intro);
    const times = room.v >= 4 ? matchTimes(room.rule, room.areaId, room.duration)
      : room.rule === "hunt" ? HUNT_TIMES : TIMES;
    if(intro){
      const draw=room.candidates.length>1;
      times.prep=draw&&!room.hall.played?11000:8000;
      room.hall.played=true;
    }
    room.specialAt = now + specialAt(times);
    room.started = now;
    room.prepMs=times.prep;
    if(room.hall?.config.watch){room.watchSeed=seed;room.watchPicks=[];}
    room.chaseAt = now + times.prep + times.gather;
    room.endAt = room.chaseAt + times.chase;
    let onis = [];
    if (room.rule === "hunt") {
      room.hunt = makeHunt(seed, room.areaId);
      room.cards = room.hunt.cards;
      for (const [i, p] of room.members.entries()) {
        p.score = newHuntScore();p.species=new Set();
        p.spawn = { ...room.hunt.spawns[i], at: now + times.prep };
      }
    } else {
      room.cards = arenaSlots(seed, room.areaId, room.v);
      if (room.v<9) room.cards.at(-1).special = true;
      const starts=room.v>=9 ? drawStarts(seed,room.areaId,room.members.length) : room.area.spawns;
      onis = chooseOni(room.members, oniCount(room, room.members.length), random);
      for (const [i,p] of room.members.entries()) {
        if (room.v >= 3) p.spawn = { ...starts[i], at:now + times.prep };
        p.initial = p.it = onis.includes(p.id);
        p.itSince = p.nextTag = room.chaseAt;
        p.catches = p.itMs = p.catchPoints = 0;
        p.taken = new Set();
        p.species = new Set();
      }
    }
    if (room.v>=9 || room.v >= 5 && room.areaId === "campus")
      room.plan = planPrizes({v:room.v,areaId:room.areaId, rule:room.rule, seed, duration:room.duration, cards:room.cards,players:room.members});
    if (room.hall) {
      room.bots??=[];
      room.report=reportFor(room.members,room.duration);
      for (const p of room.members) if (!p.bot) {
        p.returnKey=crypto.randomUUID();
        send(p,{t:"returnKey",key:p.returnKey});
        // 復帰時の能力を再現するため、争奪戦の取得順も保つ。
        p.slots=[];
      }
    }
    if (room.bots) initBots(room, seed);
    roster(room, { t: "start", seed, onis, ...times, cardCount:room.v >= 5 ? room.cards.length : undefined });
    if (room.bots || room.members.length > SMALL) room.batch = setInterval(() => {
      if (room.bots) this.stepBots(room, Date.now());
      if (this.rooms.has(room)) flushMoves(room);
      const ms=Date.now()-room.started-room.prepMs;
      if(room.report?.due(ms))room.report.sample(ms,this.results(room,"live"));
    }, 100);
    if (room.v>=11 && !room.hunt && !room.cpuOnly) {
      room.checkpoints=checkpoints(room.duration).map(([at,ms])=>setTimeout(()=>{
        if(!this.rooms.has(room) || Date.now()>=room.endAt)return;
        const rows=this.results(room,"live").map(({id,points,n})=>({id,points,n}));
        broadcast(room,{t:"standings",at,rows});
      },room.prepMs+ms));
    }
    room.timer = setTimeout(() => this.finish(room, "time"), room.endAt - now);
    room.idle = setInterval(() => {
      for (const p of [...room.members]) {
        if (!p.bot && Date.now() - (p.pos?.at ?? now) >= IDLE) this.leave(p, "idle");
      }
    }, 2000);
  }

  stepBots(room, now) {
    if (now <= room.lastStep || now >= room.endAt || !this.rooms.has(room)) return;
    const dt = Math.min(.2, (now - room.lastStep) / 1000);
    room.lastStep = now;
    const live=room.v>=9 ? activePrizes(room.plan,now-room.started-room.prepMs) : null;
    const focus = !live && room.plan && prizeNow(room.plan, now - room.started - room.prepMs);
    const special = !room.hunt && !room.plan && !room.claimed && now >= room.specialAt && room.cards.at(-1);
    const runners = [], hunters = [];
    for (const p of room.members) {
      const actor = p.bot ? p : {id:p.id, inZone:p.inZone, safeUntil:p.safeUntil,
        time:(p.pos?.at ?? room.started)/1000, ...(p.pos || p.spawn)};
      actor.shield = p.nextTag;
      (p.it ? hunters : runners).push(actor);
    }
    const pursuitEnabled=room.v>=7 && pursuitAvailable(room.rule,hunters.length,room.members.length);
    const state = {runners, hunters, gather:now < room.chaseAt, special, focus, at:now, modern:room.v>=7, pursuitEnabled, v:room.v, grow:room.rule==="grow"};
    for (const p of room.bots) {
      if (live) state.focus=nearestPrize(live,p);
      p.brain.step(dt, now / 1000, state);
      const {id,x,y,z,yaw,h,f} = p;
      recordMove(room, p, {t:"move",id,x,y,z,yaw,h,f}, now);
    }
    // 全員の位置をそろえてから、端末と同じ優先順で1枚ずつ拾い、最後にタッチを調べる。
    for (const p of room.bots) {
      if (p.f) continue;
      const net = room.v >= 7 && !state.gather && p.it && netScale(room.v);
      const near = c => canPick(c, p.pos, p.run.stats.insight, net);
      const target=live ? nearestPrize(live,p) : focus;
      const priority = target?.open && !target.card.claimed ? target.card : !room.claimed && special;
      const card = priority && near(priority) ? priority : room.cards.find(c =>
        !c.special && !c.prize && (room.hunt ? c.active : !p.taken.has(c.slot)) && near(c));
      if (card) collect(room, p, card.slot, now);
    }
    if (!room.hunt && now >= room.chaseAt) for (const p of room.bots) {
      this.checkTag(room, p, now);
      if (!this.rooms.has(room)) break;
    }
  }

  tag(room, by, target, now) {
    // 第10版は、捕まった人が直前に逃げ続けた時間で点を決める。
    const value = room.v >= 10 ? catchValue(now - Math.max(room.chaseAt, target.itSince)) : undefined;
    by.catches++;
    if (value !== undefined) by.catchPoints = (by.catchPoints || 0) + value;
    if (room.hall && target.pos) room.caught={at:now,by:by.id,target:target.id,x:Math.round(target.pos.x),z:Math.round(target.pos.z)};
    by.lastCatch = now;
    if (room.rule === "normal") setRole(by, false, now);
    setRole(target, true, now);
    if (room.v >= 4 && room.rule === "normal") target.returnLock = returnLock(by.id,now);
    by.nextTag = target.nextTag = now + SHIELD;
    const onis = oniIds(room);
    broadcast(room, { t: "tag", onis, by: by.id, target: target.id, shield: SHIELD, at: now - room.chaseAt, ...(value !== undefined ? {value} : {}) });
    if (onis.length === room.members.length) this.finish(room, "caught");
  }

  // 退出で鬼や逃げる人がいなくなっても、タッチの点数は加算しない。
  rebalance(room, left) {
    const now = Date.now(), at = Math.max(now, room.chaseAt);
    const members = room.members, n = members.length;
    const chasers = members.filter(p => p.it);
    const growing = room.rule === "grow" && now >= room.chaseAt;
    if (growing && chasers.length === n) return this.finish(room, "disband");
    const count = growing ? Math.max(1, chasers.length) : oniCount(room, n);
    if (!left.it && chasers.length === count) return;
    if (chasers.length < count) {
      const add = chooseOni(members.filter(p => !p.it), count - chasers.length, random);
      for (const p of members) if (add.includes(p.id)) setRole(p, true, at);
    } else if (chasers.length > count) {
      const keep = chooseOni(chasers, count, random);
      for (const p of chasers) if (!keep.includes(p.id)) setRole(p, false, at);
    }
    const msg = { t: "tag", onis: oniIds(room), by: null, target: null, shield: 0, at: at - room.chaseAt };
    if (now < room.chaseAt) {
      for (const p of members) p.initial = p.it;
      msg.initial = msg.onis;
    }
    broadcast(room, msg);
  }

  results(room, reason) {
    if (room.hunt) {
      const rows = room.members.map(({ id, score: { points, sets, n, prizePoints } }) => ({ id, points, sets, n, prizePoints }));
      return rankHunt(rows, reason);
    }
    const end = reason === "time" ? room.endAt : Date.now();
    const elapsed = Math.max(0, end - room.chaseAt);
    const rows = room.members.map(p => scoreRow({
      id: p.id, ms: elapsed - p.itMs - (p.it ? Math.max(0, end - p.itSince) : 0),
      ...(room.v >= 10 ? { catchPoints: p.catchPoints || 0, itMs: p.itMs + (p.it ? Math.max(0, end - p.itSince) : 0) } : {}),
      n: p.taken.size, unique: p.species.size, catches: p.catches, initial: p.initial, it: p.it, prizePoints:p.prizePoints, targetPoints:p.targetPoints,
    }));
    return rankRows(rows, room.rule, reason);
  }

  substitute(p) {
    const room=p.room;
    const pos=p.pos||p.spawn;
    Object.assign(p,{x:pos.x,y:pos.y,z:pos.z,yaw:pos.yaw||0,h:0,f:0,bot:true});
    p.run=newRun(room.v>=9?room.duration:undefined);
    for(const slot of p.slots) {
      const c=room.cards[slot];
      p.run.collect(c.record,c.special || (!room.hunt && !!c.prize));
    }
    p.brain=room.makeSubstitute()(p,p.run);
    room.bots.push(p);
    const expire=()=>{
      this.returning.delete(p.returnKey);
      p.rejoin=null;
      // 本人が戻らなかったら、残った試合では最後までCPUとして扱う。
      if(room.members.every(q=>q.bot && !q.rejoin)) this.finish(room,"alone");
    };
    p.rejoin={until:Date.now()+60000,events:[],timer:setTimeout(expire,60000)};
    this.returning.set(p.returnKey,p);
  }

  resume(p,key,deck) {
    const old=this.returning.get(key);
    if(!old || (old.room.rule==="hunt" && deck!==HUNT_EDITION) || old.rejoin.until<=Date.now() || Date.now()>=old.room.endAt) return false;
    const {room,rejoin}=old;
    this.returning.delete(key);
    clearTimeout(p.joinTimer);clearTimeout(rejoin.timer);
    old.brain.dispose();
    room.bots.splice(room.bots.indexOf(old),1);
    room.members[room.members.indexOf(old)]=p;
    const {ws,window,count}=p;
    Object.assign(p,old,{ws,window,count,bot:false,brain:null,rejoin:null,run:null,margin:12,returnKey:crypto.randomUUID()});
    const {x,y,z}=old.pos||old.spawn;
    sendPackets(p,rejoin.events);
    send(p,{t:"resumed",key:p.returnKey,x,y,z});
    return true;
  }

  finish(room, reason) {
    if (!this.rooms.delete(room)) return;
    clearTimeout(room.timer);
    clearInterval(room.idle);
    clearInterval(room.batch);
    for (const timer of room.checkpoints||[]) clearTimeout(timer);
    const rows=this.results(room,reason);
    if(room.report && (reason==="time"||reason==="caught")){
      const final=room.report.finish(rows);
      this.hall.beginPhoto(room.hall);
      const watchers=room.hall.people.filter(q=>q.watching&&!q.selected&&!q.expires);
      const recipients=[...room.members.filter(p=>p.podium&&!p.bot),...watchers];
      // 氏名・衣装・成績は2人ずつ、経路は本人（観戦時は優勝者）の分だけ送る。
      for(let i=0;i<final.length;i+=2){
        const part=final.slice(i,i+2);
        for(const p of recipients)send(p,{t:"honors",part});
      }
      for(const p of recipients)send(p,{t:"trail",path:room.report.route(p.watching?final[0].id:p.id)});
    }
    broadcast(room, { t: "end", reason, rows });
    if (room.hall) this.hall.reset(room.hall);
    for (const p of room.members) {
      if (p.rejoin) {clearTimeout(p.rejoin.timer);this.returning.delete(p.returnKey);}
      if (p.bot) p.brain.dispose();
      else { p.room = null; this.leave(p); }
    }
  }

  leave(p, error, transient=false) {
    if (p.room?.endAt && Date.now() >= p.room.endAt) return this.finish(p.room, "time");
    if (!this.peers.delete(p)) return;
    if (p.hall) this.hall.close(p,transient);
    clearTimeout(p.joinTimer);
    if (error) send(p, { t: "error", reason: error });
    try { p.ws.close(1000, error || "bye"); } catch { /* 退出済み */ }
    const room = p.room;
    if (!room) return;
    if (transient && room.endAt && p.returnKey) return this.substitute(p);
    room.members.splice(room.members.indexOf(p), 1);
    if (!room.endAt) {
      if (room.hall) return this.hall.abort(room.hall);
      if (room.members[0]?.invited) {
        const next = room.members.findIndex(q => !q.invited);
        if (next === -1) {
          // 招待だけの参加者を待合室に取り残さない。
          for (const q of room.members.splice(0)) {
            q.room = null;
            this.leave(q, "missing");
          }
        } else {
          room.members.unshift(...room.members.splice(next, 1));
        }
      }
      if (room.members.length) this.lobby(room);
      else { clearTimeout(room.timer); this.rooms.delete(room); }
      return;
    }
    broadcast(room, { t: "left", id: p.id });
    for (const q of room.members) if (q.returnLock?.id === p.id) q.returnLock = null;
    if (room.members.length < 2 || room.members.every(q => q.bot && !q.rejoin)) this.finish(room, "alone");
    else if (!room.hunt) this.rebalance(room, p);
  }
}

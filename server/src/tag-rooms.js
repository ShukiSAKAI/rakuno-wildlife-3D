// 鬼ごっこと生き物争奪戦。合言葉は入室時に照合し、試合も参加者の情報も保存しない。
import { AREA, TIMES, pickCount, chooseOni, scoreRow, rankRows, arenaSlots, SPECIAL_AT, canPick } from "../../tag-match.js";
import { HUNT_AREA, HUNT_TIMES, makeHunt, newHuntScore, takeHunt, rankHunt } from "../../hunt-match.js";

const LIMIT = 6, MATCH = 8000, WAIT = 300000, IDLE = 20000;
const SHIELD = 3000;
const bytes = new TextEncoder();
const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
const random = () => randomInt() / 0x80000000;
const oniIds = room => room.members.filter(p => p.it).map(p => p.id);

function movement(m, p, now) {
  const area = p.room.hunt ? HUNT_AREA : AREA;
  if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite) || Math.abs(m.yaw) > 10000 ||
      Math.hypot(m.x - area.x, m.z - area.z) > area.radius + 1 || m.y < -50 || m.y > 250 ||
      (m.h !== 0 && m.h !== 1)) return null;
  // 速度は毎秒65mを想定する。通信の揺れで数通が一緒に届いても通し、瞬間移動は通さない。
  const last = p.pos ?? p.spawn;
  if (last) {
    const d = Math.hypot(m.x - last.x, m.y - last.y, m.z - last.z);
    const remaining = p.margin + 70 * (now - last.at) / 1000 - d;
    if (remaining < 0) return null;
    p.margin = Math.min(12, remaining);
  }
  // 隠密が切れてすぐに入り直したり、合図を送り続けて隠れ続けたりはできない。
  if (p.hiddenSince != null && (!m.h || now - p.hiddenSince > 6500)) {
    p.hiddenSince = null;
    p.hideReady = now + 6500;
  }
  if (m.h && now >= (p.hideReady ?? 0)) p.hiddenSince ??= now;
  const h = p.hiddenSince != null ? 1 : 0;
  return { t: "move", id: p.id, x: m.x, y: m.y, z: m.z, yaw: m.yaw, h };
}

// 収集数や得点は端末に任せない。特別な札を取ったときだけ、全員の画面から同時に消す。
function collect(room, p, pick, now) {
  if (now < room.started + TIMES.prep || p.taken.has(pick)) return;
  const special = pick === room.cards.length - 1;
  if (special && (room.claimed || now < room.started + SPECIAL_AT)) return;
  const card = room.cards[pick];
  if (!canPick(card, p.pos)) return;
  p.taken.add(pick);
  p.species.add(card.species);
  const msg = { t: "pick", pick, id: p.id };
  if (special) {
    room.claimed = true;
    broadcast(room, msg);
  } else send(p, msg);
}

function setRole(p, it, at) {
  if (p.it === it) return;
  if (p.it) p.itMs += at - p.itSince;
  p.it = it;
  p.itSince = at;
  p.nextTag = Math.max(p.nextTag, at);
}

// 高速で通り過ぎた場合も、二人の移動を同じ時刻で比べる。猶予中や通信が途切れた間は除く。
function contact(a, b, since, now) {
  const u = a.pos, v = b.pos;
  if (!u || !v || now - Math.min(u.at, v.at) > 1000) return false;
  if (u.at === v.at && Math.abs(u.y - v.y) <= 2.5 && Math.hypot(u.x - v.x, u.z - v.z) <= 2.8) return true;
  if (!a.prev || !b.prev || u.at - a.prev.at > 500 || v.at - b.prev.at > 500) return false;
  const from = Math.max(a.prev.at, b.prev.at, since), to = Math.min(u.at, v.at);
  if (from >= to) return false;
  const at = (p, k, t) => p.prev[k] + (p.pos[k] - p.prev[k]) * (t - p.prev.at) / (p.pos.at - p.prev.at);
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

function send(p, msg) {
  try { p.ws.send(JSON.stringify(msg)); } catch { /* 切断の通知で退出する */ }
}
function broadcast(room, msg, except) {
  for (const p of room.members) if (p !== except) send(p, msg);
}
function roster(room, msg) {
  const players = room.members.map(({ id, name, want }) => ({ id, name, want }));
  for (const p of room.members) send(p, { ...msg, v: 2, rule: room.rule, self: p.id, players });
}

export class TagRooms {
  rooms = new Set();
  peers = new Set();

  constructor(options) { this.options = options; }

  connect(ws) {
    const p = { ws, id: crypto.randomUUID().slice(0, 8), window: Date.now(), count: 0, margin: 12 };
    this.peers.add(p);
    if (this.peers.size > this.options.maxPeers) return this.leave(p, "full");
    p.joinTimer = setTimeout(() => this.leave(p, "timeout"), 10000);
    ws.addEventListener("message", e => this.receive(p, e.data));
    ws.addEventListener("close", () => this.leave(p));
    ws.addEventListener("error", () => this.leave(p));
  }

  receive(p, raw) {
    if (!this.peers.has(p)) return;
    const now = Date.now(), { maxBytes, maxRate } = this.options;
    if (now - p.window >= 1000) { p.window = now; p.count = 0; }
    if (++p.count > maxRate) return;
    if (typeof raw !== "string" || raw.length > maxBytes || bytes.encode(raw).length > maxBytes) return this.leave(p, "invalid");
    let m;
    try { m = JSON.parse(raw); } catch { return this.leave(p, "invalid"); }
    if (!p.room) {
      if (p.joining) return;
      if (m?.t !== "join" || typeof m.name !== "string" || typeof m.pass !== "string") return this.leave(p, "invalid");
      if (m.v !== 2) return this.leave(p, "update");
      if (!["normal", "grow", "hunt"].includes(m.rule) || ![0, 1, 2].includes(m.count) ||
          (m.rule === "hunt" && (m.count !== 0 || m.want !== false)) ||
          (!m.pass && m.count !== 0) || typeof m.want !== "boolean") return this.leave(p, "invalid");
      p.joining = true;
      this.join(p, m).catch(() => this.leave(p, "invalid"));
      return;
    }
    const room = p.room;
    if (!room.endAt || m?.t !== "move") return;
    if (now >= room.endAt) return this.finish(room, "time");
    if (room.hunt && now < room.started + HUNT_TIMES.prep) return;
    if (m.pick !== undefined && (!Number.isInteger(m.pick) || m.pick < 0 || m.pick >= room.cards.length)) return;
    const move = movement(m, p, now);
    if (!move) return;
    p.prev = p.pos;
    p.pos = { x: move.x, y: move.y, z: move.z, at: now };
    broadcast(room, move, p);
    if (room.hunt) {
      // 全員が同じ順で取得と補充を再現する。先に誰かが取った札には通知を返さない。
      if (m.pick !== undefined && canPick(room.cards[m.pick], p.pos) && takeHunt(room.hunt, p.score, m.pick))
        broadcast(room, { t: "pick", id: p.id, pick: m.pick });
      return;
    }
    if (m.pick !== undefined) collect(room, p, m.pick, now);
    if (now < p.nextTag) return;
    // 同時に別の組でタッチできる。猶予中の移動を後からタッチに数えない。
    for (const q of room.members) {
      if (p.it === q.it || now < q.nextTag) continue;
      if (contact(p, q, Math.max(p.nextTag, q.nextTag), now))
        return this.tag(room, p.it ? p : q, p.it ? q : p, now);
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
    // 鬼ごっこに限り、同じ合言葉なら最初に入った人の設定で遊ぶ。
    let room = [...this.rooms].find(r => r.key === key && (key || (r.rule === m.rule && !r.endAt && r.members.length < LIMIT)));
    if (room?.endAt) return this.leave(p, "busy");
    if (room?.members.length === LIMIT) return this.leave(p, "full");
    if (!room) {
      room = { key, rule: m.rule, count: m.count, minPlayers: m.count === 2 ? 3 : 2, members: [], startAt: null };
      this.rooms.add(room);
    }
    p.room = room;
    room.members.push(p);
    this.lobby(room);
  }

  lobby(room) {
    clearTimeout(room.timer);
    if (room.members.length < room.minPlayers) {
      room.startAt = null;
      room.timer = setTimeout(() => {
        for (const p of [...room.members]) this.leave(p, "timeout");
      }, WAIT);
    } else {
      room.startAt ??= Date.now() + MATCH;
      room.timer = setTimeout(() => this.start(room), Math.max(0, room.startAt - Date.now()));
    }
    roster(room, { t: "lobby", count: room.count, minPlayers: room.minPlayers,
      oniCount: room.rule === "hunt" ? 0 : pickCount(room.rule, room.count, Math.max(room.minPlayers, room.members.length)),
      wait: room.startAt ? Math.max(0, room.startAt - Date.now()) : null });
  }

  start(room) {
    const now = Date.now();
    const seed = randomInt() || 1;
    const times = room.rule === "hunt" ? HUNT_TIMES : TIMES;
    room.started = now;
    room.chaseAt = now + times.prep + times.gather;
    room.endAt = room.chaseAt + times.chase;
    let onis = [];
    if (room.rule === "hunt") {
      room.hunt = makeHunt(seed);
      room.cards = room.hunt.cards;
      for (const [i, p] of room.members.entries()) {
        p.score = newHuntScore();
        p.spawn = { ...room.hunt.spawns[i], at: now + times.prep };
      }
    } else {
      room.cards = arenaSlots(seed);
      onis = chooseOni(room.members, pickCount(room.rule, room.count, room.members.length), random);
      for (const p of room.members) {
        p.initial = p.it = onis.includes(p.id);
        p.itSince = p.nextTag = room.chaseAt;
        p.catches = p.itMs = 0;
        p.taken = new Set();
        p.species = new Set();
      }
    }
    roster(room, { t: "start", seed, onis, ...times });
    room.timer = setTimeout(() => this.finish(room, "time"), room.endAt - now);
    room.idle = setInterval(() => {
      for (const p of [...room.members]) {
        if (Date.now() - (p.pos?.at ?? now) >= IDLE) this.leave(p, "idle");
      }
    }, 2000);
  }

  tag(room, by, target, now) {
    by.catches++;
    if (room.rule === "normal") setRole(by, false, now);
    setRole(target, true, now);
    by.nextTag = target.nextTag = now + SHIELD;
    const onis = oniIds(room);
    broadcast(room, { t: "tag", onis, by: by.id, target: target.id, shield: SHIELD, at: now - room.chaseAt });
    if (onis.length === room.members.length) this.finish(room, "caught");
  }

  // 退出で鬼や逃げる人がいなくなっても、タッチの点数は加算しない。
  rebalance(room, left) {
    const now = Date.now(), at = Math.max(now, room.chaseAt);
    const members = room.members, n = members.length;
    const chasers = members.filter(p => p.it);
    const growing = room.rule === "grow" && now >= room.chaseAt;
    if (growing && chasers.length === n) return this.finish(room, "disband");
    const count = growing ? Math.max(1, chasers.length) : pickCount(room.rule, room.count, n);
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
      const rows = room.members.map(({ id, score: { points, sets, n } }) => ({ id, points, sets, n }));
      return rankHunt(rows, reason);
    }
    const end = reason === "time" ? room.endAt : Date.now();
    const elapsed = Math.max(0, end - room.chaseAt);
    const rows = room.members.map(p => scoreRow({
      id: p.id, ms: elapsed - p.itMs - (p.it ? Math.max(0, end - p.itSince) : 0),
      n: p.taken.size, unique: p.species.size, catches: p.catches, initial: p.initial, it: p.it,
    }));
    return rankRows(rows, room.rule, reason);
  }

  finish(room, reason) {
    if (!this.rooms.delete(room)) return;
    clearTimeout(room.timer);
    clearInterval(room.idle);
    broadcast(room, { t: "end", reason, rows: this.results(room, reason) });
    for (const p of room.members) { p.room = null; this.leave(p); }
  }

  leave(p, error) {
    if (p.room?.endAt && Date.now() >= p.room.endAt) return this.finish(p.room, "time");
    if (!this.peers.delete(p)) return;
    clearTimeout(p.joinTimer);
    if (error) send(p, { t: "error", reason: error });
    try { p.ws.close(1000, error || "bye"); } catch { /* 退出済み */ }
    const room = p.room;
    if (!room) return;
    room.members.splice(room.members.indexOf(p), 1);
    if (!room.endAt) {
      if (room.members.length) this.lobby(room);
      else { clearTimeout(room.timer); this.rooms.delete(room); }
      return;
    }
    broadcast(room, { t: "left", id: p.id });
    if (room.members.length < 2) this.finish(room, "alone");
    else if (!room.hunt) this.rebalance(room, p);
  }
}

// 生き物収集鬼ごっこ。合言葉は入室時に照合し、試合も参加者の情報も保存しない。
const LIMIT = 6, MATCH = 8000, WAIT = 300000, IDLE = 20000;
const PREP = 3000, GATHER = 15000, CHASE = 105000, SHIELD = 3000;
const CENTER_X = -435, CENTER_Z = 108, RADIUS = 145;
const bytes = new TextEncoder();
const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;

function movement(m, p, now) {
  if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite) || Math.abs(m.yaw) > 10000 ||
      Math.hypot(m.x - CENTER_X, m.z - CENTER_Z) > RADIUS + 1 || m.y < -50 || m.y > 250 ||
      !Number.isInteger(m.n) || m.n < p.n || m.n > 999 || (m.h !== 0 && m.h !== 1)) return null;
  // 速度は毎秒65mを想定する。通信の揺れで数通が一緒に届いても通し、瞬間移動は通さない。
  if (p.pos) {
    const d = Math.hypot(m.x - p.pos.x, m.y - p.pos.y, m.z - p.pos.z);
    const remaining = p.margin + 70 * (now - p.pos.at) / 1000 - d;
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
  return { t: "move", id: p.id, x: m.x, y: m.y, z: m.z, yaw: m.yaw, n: m.n, h };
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
  const players = room.members.map(({ id, name }) => ({ id, name }));
  for (const p of room.members) send(p, { ...msg, self: p.id, players });
}

export class TagRooms {
  rooms = new Set();
  peers = new Set();

  constructor(options) { this.options = options; }

  connect(ws) {
    const p = { ws, id: crypto.randomUUID().slice(0, 8), window: Date.now(), count: 0, n: 0, itMs: 0, margin: 12 };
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
      p.joining = true;
      this.join(p, m).catch(() => this.leave(p, "invalid"));
      return;
    }
    const room = p.room;
    if (!room.it || m?.t !== "move") return;
    if (now >= room.endAt) return this.finish(room, "time");
    const move = movement(m, p, now);
    if (!move) return;
    p.n = move.n;
    p.prev = p.pos;
    p.pos = { x: move.x, y: move.y, z: move.z, at: now };
    broadcast(room, move, p);
    if (now < room.nextTag) return;
    const target = room.members.find(q => q !== room.it && (p === room.it || p === q) && contact(room.it, q, room.nextTag, now));
    if (target) this.changeIt(room, target, now);
  }

  async join(p, m) {
    const pass = m.pass.trim().normalize("NFC");
    if (m.pass !== "" && ([...pass].length < 4 || [...pass].length > 20 || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(pass))) {
      return this.leave(p, "invalid");
    }
    const key = pass ? await this.options.hash("tag:" + pass) : "";
    if (!this.peers.has(p)) return;
    clearTimeout(p.joinTimer);
    p.name = this.options.cleanName(m.name);
    // 公開の募集は満員ごとに次の部屋へ。合言葉が同じ部屋は同時に二つ作らない。
    let room = [...this.rooms].find(r => r.key === key && (key || (!r.it && r.members.length < LIMIT)));
    if (room?.it) return this.leave(p, "busy");
    if (room?.members.length === LIMIT) return this.leave(p, "full");
    if (!room) {
      room = { key, members: [], startAt: null };
      this.rooms.add(room);
    }
    p.room = room;
    room.members.push(p);
    this.lobby(room);
  }

  lobby(room) {
    clearTimeout(room.timer);
    if (room.members.length < 2) {
      room.startAt = null;
      room.timer = setTimeout(() => this.leave(room.members[0], "timeout"), WAIT);
    } else {
      room.startAt ??= Date.now() + MATCH;
      room.timer = setTimeout(() => this.start(room), Math.max(0, room.startAt - Date.now()));
    }
    roster(room, { t: "lobby", wait: room.startAt ? Math.max(0, room.startAt - Date.now()) : null });
  }

  start(room) {
    const now = Date.now();
    room.chaseAt = now + PREP + GATHER;
    room.endAt = room.chaseAt + CHASE;
    room.it = room.members[randomInt() % room.members.length];
    room.itSince = room.nextTag = room.chaseAt;
    roster(room, { t: "start", seed: randomInt() || 1, it: room.it.id, prep: PREP, gather: GATHER, chase: CHASE });
    room.timer = setTimeout(() => this.finish(room, "time"), room.endAt - now);
    room.idle = setInterval(() => {
      for (const p of [...room.members]) {
        if (Date.now() - (p.pos?.at ?? now) >= IDLE) this.leave(p, "idle");
      }
    }, 2000);
  }

  changeIt(room, next, now) {
    room.it.itMs += Math.max(0, now - room.itSince);
    room.it = next;
    room.itSince = Math.max(now, room.chaseAt);
    room.nextTag = Math.max(room.chaseAt, now + SHIELD);
    broadcast(room, { t: "tag", it: next.id, shield: SHIELD });
  }

  finish(room, reason) {
    if (!this.rooms.delete(room)) return;
    clearTimeout(room.timer);
    clearInterval(room.idle);
    const end = reason === "time" ? room.endAt : Date.now();
    room.it.itMs += Math.max(0, end - room.itSince);
    const elapsed = Math.max(0, end - room.chaseAt);
    const rows = room.members.map(({ id, itMs, n }) => ({ id, ms: elapsed - itMs, n }))
      .sort((a, b) => b.ms - a.ms || b.n - a.n);
    broadcast(room, { t: "end", reason, rows });
    for (const p of room.members) { p.room = null; this.leave(p); }
  }

  leave(p, error) {
    if (p.room?.it && Date.now() >= p.room.endAt) return this.finish(p.room, "time");
    if (!this.peers.delete(p)) return;
    clearTimeout(p.joinTimer);
    if (error) send(p, { t: "error", reason: error });
    try { p.ws.close(1000, error || "bye"); } catch { /* 退出済み */ }
    const room = p.room;
    if (!room) return;
    room.members.splice(room.members.indexOf(p), 1);
    if (!room.it) {
      if (room.members.length) this.lobby(room);
      else { clearTimeout(room.timer); this.rooms.delete(room); }
      return;
    }
    broadcast(room, { t: "left", id: p.id });
    if (room.members.length < 2) this.finish(room, "alone");
    else if (room.it === p) this.changeIt(room, room.members[randomInt() % room.members.length], Date.now());
  }
}

// オンラインの中継サーバー（Cloudflare Workers + Durable Objects）。
// 全員が「キャンパス」という 1 つの部屋（Room）に WebSocket でつながり、届いた位置やジェスチャーを他の全員に配る。
// 内容は保存しない。参加者同士は直接つながらないので、互いの IP アドレスは見えない。
import { DurableObject } from "cloudflare:workers";

// つないでよいページ（Origin）。手元で試すときの localhost も許す
const ALLOWED_ORIGINS = [/^https:\/\/shukisakai\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const MAX_PEERS = 60;          // 部屋の人数の上限
const MAX_MSG_BYTES = 1024;    // 1 通の大きさの上限
const MAX_MSGS_PER_SEC = 20;   // 1 人が 1 秒に送れる数の上限（超えた分は捨てる）
const STYLES = ["junkan", "shoku", "kankyo", "joho", "jui", "kango"];
const GESTURES = ["bow", "wave", "joy", "angry", "sad", "point", "lie", "come"];
const MOUNTS = ["cow", "horse", "bear", "deer", "ojiro", "oowashi"]; // 乗れる動物
// チャットは定型文の番号だけを受け付ける（自由な文章は送れない）。1 人 1.5 秒に 1 回まで
const CHAT_IDS = 100, CHAT_GAP_MS = 1500;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/") return new Response("rakuno campus relay: ok\n");
    if (url.pathname !== "/ws") return new Response("not found\n", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket\n", { status: 426 });
    const origin = req.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) return new Response("forbidden origin\n", { status: 403 });
    const room = env.ROOM.get(env.ROOM.idFromName("campus"));
    return room.fetch(req);
  },
};

// 表示名: 制御文字を除き、前後の空白を取って 16 文字まで。空なら「ゲスト」
function cleanName(s) {
  const t = String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16);
  return t || "ゲスト";
}
const cleanStyle = (s) => (STYLES.includes(s) ? s : STYLES[0]);
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
// 位置と姿勢: x, y, z (m)、yaw（向き）、sp（歩く速さ）。
// 動物に乗っているときは ride（動物の種類）、fly（飛んでいるか）、rx・rz（動物の前後・左右の傾き）。そのときの x, y, z, yaw は動物のもの
function cleanState(m) {
  const ride = MOUNTS.includes(m.ride) ? m.ride : null;
  return {
    x: Math.round(num(m.x, 5000) * 100) / 100,
    y: Math.round(num(m.y, 2000) * 100) / 100,
    z: Math.round(num(m.z, 5000) * 100) / 100,
    yaw: Math.round(num(m.yaw, 100) * 1000) / 1000,
    sp: Math.round(num(m.sp, 100) * 10) / 10,
    ride,
    fly: !!ride && !!m.fly,
    rx: ride ? Math.round(num(m.rx, 3.2) * 1000) / 1000 : 0,
    rz: ride ? Math.round(num(m.rz, 3.2) * 1000) / 1000 : 0,
  };
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // 「ping」には部屋を起こさずに「pong」と返す（つながりを保つだけの通信を安くする）
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  peers() {
    return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((p) => p.a);
  }

  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const { ws } of this.peers()) {
      if (ws === except) continue;
      try { ws.send(s); } catch { /* 切れかけの相手は無視 */ }
    }
  }

  async fetch(req) {
    if (this.peers().length >= MAX_PEERS) return new Response("room is full\n", { status: 503 });
    const url = new URL(req.url);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    // 1 人ぶんの情報は WebSocket に付けておく（部屋が眠っても消えない）
    const a = {
      id: crypto.randomUUID().slice(0, 8),
      name: cleanName(url.searchParams.get("name")),
      style: cleanStyle(url.searchParams.get("style")),
      s: null,                 // 最後に届いた位置と姿勢
      chatAt: 0,               // 最後にチャットを送った時刻
      win: Date.now(), n: 0,   // 送りすぎの判定（1 秒ごとの数）
    };
    server.serializeAttachment(a);
    server.send(JSON.stringify({
      t: "welcome", id: a.id,
      peers: this.peers().filter((p) => p.ws !== server).map(({ a: o }) => ({ id: o.id, name: o.name, style: o.style, s: o.s })),
    }));
    this.broadcast({ t: "join", id: a.id, name: a.name, style: a.style }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > MAX_MSG_BYTES) return;
    const a = ws.deserializeAttachment();
    if (!a) return;
    const now = Date.now();
    if (now - a.win > 1000) { a.win = now; a.n = 0; }
    if (++a.n > MAX_MSGS_PER_SEC) { ws.serializeAttachment(a); return; }
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (m.t === "s") {
      a.s = cleanState(m);
      this.broadcast({ t: "s", id: a.id, ...a.s }, ws);
    } else if (m.t === "g" && GESTURES.includes(m.id)) {
      this.broadcast({ t: "g", id: a.id, g: m.id }, ws);
    } else if (m.t === "c" && Number.isInteger(m.id) && m.id >= 0 && m.id < CHAT_IDS) {
      if (now - a.chatAt >= CHAT_GAP_MS) {
        a.chatAt = now;
        this.broadcast({ t: "c", id: a.id, c: m.id }, ws);
      }
    } else if (m.t === "p") {
      a.name = cleanName(m.name); a.style = cleanStyle(m.style);
      this.broadcast({ t: "p", id: a.id, name: a.name, style: a.style }, ws);
    }
    ws.serializeAttachment(a);
  }

  async webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    try { ws.close(1000, "bye"); } catch { /* すでに閉じている */ }
    if (a) this.broadcast({ t: "leave", id: a.id }, ws);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}

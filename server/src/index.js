// オンラインの中継サーバー（Cloudflare Workers + Durable Objects）。
// 散歩はキャンパス全体で位置を共有する。鬼ごっこと争奪戦は試合ごとに部屋を分ける。
// グループの共有野帳だけ解散まで保存する。参加者同士は直接つながらない。
import { DurableObject } from "cloudflare:workers";
import { ACTIVITIES, AWAY, RECRUIT, PURPOSES, CALL_TIME, profileExtras, cleanStyle, gesturePacket } from "../../src/community/activity.js";
import { TagRooms } from "./tag-rooms.js";
import { MOODS, isIndex } from "../../src/exploration/party.js";
import { setupFriends, restoreFriends, friendAction } from "./walk-friends.js";
import { WalkParties } from "./walk-parties.js";
import { deliverGroupChat } from "./group-chat.js";
import {deliverGroupCard} from "./group-card.js";
import { cleanTitle } from "../../src/exploration/records.js";

// つないでよいページ（Origin）。手元で試すときの localhost も許す
const ALLOWED_ORIGINS = [/^https:\/\/shukisakai\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const MAX_PEERS = 60;          // 部屋の人数の上限
const MAX_MSG_BYTES = 1024;    // 1 通の大きさの上限
const messageBytes = new TextEncoder();
const MAX_GROUP_BOOK_ROWS = 4096;
const MAX_MSGS_PER_SEC = 20;   // 1 人が 1 秒に送れる数の上限（超えた分は捨てる）

const MOUNTS = ["cow", "horse", "bear", "deer", "ojiro", "oowashi"]; // 乗れる動物
// 全員へのあいさつは定型文の番号だけ。班の自由文は別の宛先・制限で扱う。
const CHAT_IDS = 100, CHAT_GAP_MS = 1500;
// グループ: 誘われた人が受けると、同じグループになる。誘いは 60 秒で無効。1 グループ 8 人まで
const INVITE_MS = 60000;
const KICK_MS = 60 * 60 * 1000; // 開発者に外された人が入れない時間（1 時間）
// つなぎ直しても同じ番号にするための合言葉（タブごとに作る 32 文字の 16 進数）。番号は合言葉のハッシュの先頭 16 文字で、合言葉そのものは保存も中継もしない
const PEER_KEY = /^[0-9a-f]{32}$/;

// ---- 企画展（68）: だれでも読める・書ける HTTP の入口。展示・反応・報告は部屋の SQLite に置く ----
// 開発者の合言葉のハッシュ（devmode.js と同じ値。合言葉そのものではない）
const DEV_HASH = "161c37c2ae77967281d5fc27dc77b697f40949b6163b123724bd1d3b505eaba0";
const EX = {
  REACTIONS: 8, TITLES: 10, PLACES: 8, COMMENTS: 12, // 言葉の数（クライアントの exhibition.js と同じ）
  PAPERS: 6, FASTS: 5, LAYOUTS: 3,                    // ポスターの見た目の数
  MAX_ITEMS: 3, REPORT_HIDE: 3, TTL_MS: 60 * 24 * 3600e3, MAX_BODY: 4096, WRITES_PER_MIN: 10, PER_IP: 9,
  COLS: 16, ROWS: 12, PER_OWNER: 3, PER_OWNER_DEV: 12, // 掲示板のます目（1ますに1枚。ますの数が全体の上限）
};
const sha256hex = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const corsHeaders = (origin) => ({ "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Dev", Vary: "Origin" });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/") return new Response("rakuno campus relay: ok\n");
    if (url.pathname === "/exhibits") {
      const origin = req.headers.get("Origin") || "";
      if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) return new Response("forbidden origin\n", { status: 403 });
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
      if (req.method !== "GET" && req.method !== "POST") return new Response("method not allowed\n", { status: 405, headers: corsHeaders(origin) });
      const room = env.ROOM.get(env.ROOM.idFromName("campus"));
      // 接続元の IP は Worker が付ける（遊ぶ人が送った同じ名前の見出しは捨てる）
      const fwd = new Request(req); fwd.headers.set("X-Ex-Ip", req.headers.get("CF-Connecting-IP") || "local");
      const res = await room.fetch(fwd);
      const h = new Headers(res.headers);
      for (const [k, v] of Object.entries(corsHeaders(origin))) h.set(k, v);
      return new Response(res.body, { status: res.status, headers: h });
    }
    if (url.pathname === "/rooms" && req.method==="GET") {
      const origin=req.headers.get("Origin")||"";
      if(!ALLOWED_ORIGINS.some(re=>re.test(origin))) return new Response("forbidden origin",{status:403});
      const relay=env.ROOM.get(env.ROOM.idFromName("tag"));
      const response=await relay.fetch(req);
      return new Response(response.body,{status:response.status,headers:{...corsHeaders(origin),"Content-Type":"application/json","Cache-Control":"private, max-age=15"}});
    }
    if (url.pathname !== "/ws" && url.pathname !== "/tag") return new Response("not found\n", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket\n", { status: 426 });
    const origin = req.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) return new Response("forbidden origin\n", { status: 403 });
    if (url.pathname === "/tag") return env.ROOM.get(env.ROOM.idFromName("tag")).fetch(req);
    const room = env.ROOM.get(env.ROOM.idFromName("campus"));
    // 開発者に外された人を、つなぎ直しても入れないようにするため、接続元の住所を部屋へ渡す（送られてきた同じ名前の欄は上書きする）
    const fwd = new Request(req); fwd.headers.set("X-Ws-Ip", req.headers.get("CF-Connecting-IP") || "local");
    return room.fetch(fwd);
  },
};

// 企画展の展示を確かめて、保存する形にする。開発者だけ自由な文を使える
function cleanExhibit(x, isDev) {
  if (!x || typeof x !== "object" || !Array.isArray(x.items)) return null;
  const n = (v, max) => (Number.isInteger(v) && v >= 0 && v < max ? v : null);
  const name = cleanName(x.name);
  let title;
  if (isDev && typeof x.title === "string") title = cleanText(x.title, 30) || null;
  else if (x.title && typeof x.title === "object") { const t = n(x.title.t, EX.TITLES); if (t === null) return null; title = { t, p: n(x.title.p, EX.PLACES) ?? 0 }; }
  if (!title) return null;
  const items = [];
  for (const it of x.items.slice(0, EX.MAX_ITEMS)) {
    if (!it || typeof it !== "object") return null;
    const sp = cleanText(it.n, 64); if (!sp) return null;
    let c = isDev && typeof it.c === "string" ? cleanText(it.c, 40) : n(it.c, EX.COMMENTS);
    if (c === null || c === "") c = 0;
    // 写真の見え方 v: [倍率 1〜4, 横のずれ −50〜50, 縦のずれ −50〜50]（作る画面で決めた切り取り）
    const V = Array.isArray(it.v) ? it.v : [];
    const num = (x, lo, hi, d) => (typeof x === "number" && Number.isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x)) * 100) / 100 : d);
    const z = num(V[0], 1, 4, 1), m = (z - 1) * 50; // ずらせるのは、拡大してはみ出した分まで（画面の fixV と同じ）
    items.push({ n: sp, o: Number.isInteger(it.o) && it.o >= 0 && it.o < 2147483647 ? it.o : null, c, v: [z, num(V[1], -m, m, 0), num(V[2], -m, m, 0)] });
  }
  if (!items.length) return null;
  const L = x.look && typeof x.look === "object" ? x.look : {};
  const look = { a: Number.isInteger(L.a) && L.a >= -8 && L.a <= 8 ? L.a : 0, p: n(L.p, EX.PAPERS) ?? 0, f: n(L.f, EX.FASTS) ?? 0, l: n(L.l, EX.LAYOUTS) ?? 0 };
  return { name, title, items, look };
}

// 表示名: 制御文字を除き、前後の空白を取って 16 文字まで。空なら「ゲスト」
function cleanName(s) {
  const t = String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16);
  return t || "ゲスト";
}
// クエストの生き物の名前・頼んだ人の名前（文字だけ。40 文字まで）
const cleanText = (s, n = 40) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
// 受けているクエスト: [{ n: 生き物の名前, r: 頼んだ人 }]（5 つまで）
const cleanQuests = (list) => (Array.isArray(list) ? list : []).slice(0, 5).map((q) => ({ n: cleanText(q?.n), r: cleanText(q?.r, 20), lv: Math.max(0, Math.min(20, Math.floor(Number(q?.lv) || 0))), h: !!q?.h })).filter((q) => q.n);
// グループの人にだけ届ける知らせの中身（決まった項目だけを、長さと数を制限して通す）
const intIn = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const shortId=v=>typeof v==="string" && /^[a-f0-9]{8,16}$/.test(v);
const TEAM_MSG = {
  qd: (m) => { const n = cleanText(m.n); return n ? { n } : null; },
  // 集合写真: gp（s: open 準備中 / go 3・2・1 / end やめた、ges: しぐさ）、gs（撮ったときのカメラの位置 3つ・向き 4つ・画角）
  gp: (m) => {
    if (!["open","go","end","yes","no"].includes(m.s) || !shortId(m.shot))return null;
    const to=cleanText(m.to,16);
    if(["yes","no"].includes(m.s) && !to)return null;
    return {s:m.s,shot:m.shot,to,ges:cleanText(m.ges,12),delay:[5,10].includes(m.delay)?m.delay:3};
  },
  gs: (m) => {
    const c = Array.isArray(m.c) && m.c.length === 7 && m.c.every((v) => Number.isFinite(v) && Math.abs(v) < 20000) ? m.c : null;
    const f = Number.isFinite(m.f) && m.f >= 10 && m.f <= 120 ? m.f : null;
    const o = typeof m.o === "string" ? m.o.replace(/[^aphukmbnsqwd]/g, "").slice(0, 12) : "bmns"; // 写すもの
    const ids=Array.isArray(m.ids) && m.ids.length<=8 && m.ids.every(shortId) ? m.ids : null;
    if(!shortId(m.shot)||!ids?.length || new Set(ids).size!==ids.length)return null;
    return c && f ? { c, f, o, shot:m.shot,ids,line:["row","pair","arc"].includes(m.line)?m.line:"",format:["original","wide","tall","square"].includes(m.format)?m.format:undefined,frame:m.frame!==false } : null;
  },
  // 今のをもう一度見せて: sr（見せて）/ sa（どうぞ。o: 記録の番号）。to の人にだけ届ける
  sr: (m) => { const n = cleanText(m.n, 64), to = cleanText(m.to, 32); return n && to ? { n, to } : null; },
  sa: (m) => {
    const n=cleanText(m.n,64),to=cleanText(m.to,32);
    if(!n||!to)return null;
    if(m.no===1)return {n,to,no:1};
    const o=intIn(m.o,1,2147483647),media=intIn(m.media,1,2147483647);
    if(!o||m.media!==undefined&&!media)return null;
    return {n,to,o,media}; // 旧版どうしは記録番号だけ。新版では写真番号まで一致した場合だけ開く。
  },
  // 協力クエスト: cs（始める。k: 番号、ns: 生き物の名前3つ）/ cf（1つ見つけた。n: 名前）
  cs: (m) => {
    const k = intIn(m.k, 1, 2147483646);
    const ns = Array.isArray(m.ns) && m.ns.length === 3 ? m.ns.map((x) => cleanText(x, 32)) : null;
    return k && ns && ns.every(Boolean) && new Set(ns).size === 3 ? { k, ns } : null;
  },
  cf: (m) => { const k = intIn(m.k, 1, 2147483646), n = cleanText(m.n, 32); return k && n ? { k, n } : null; },
};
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
    this.walks = new WalkParties(this,ctx.storage.sql);
    // 「ping」には部屋を起こさずに「pong」と返す（つながりを保つだけの通信を安くする）
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS group_book (
      group_id TEXT NOT NULL, species TEXT NOT NULL, player_id TEXT NOT NULL, name TEXT NOT NULL,
      PRIMARY KEY (group_id, species, player_id)
    )`);
    // 企画展: owner と who は合い鍵のハッシュ（合い鍵そのものは保存しない）
    // ポスター: 1人3枚まで。cell は掲示板のますの番号（重ならないよう、1ますに1枚）
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS posters (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, body TEXT NOT NULL, cell INTEGER NOT NULL UNIQUE,
      dev INTEGER NOT NULL DEFAULT 0, pick INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL,
      ip TEXT NOT NULL DEFAULT ''
    )`);
    // 開発者に外された人（番号、または接続元の住所と名前の組み合わせのハッシュ）と、入れない期限
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS kicks (who TEXT PRIMARY KEY, until INTEGER NOT NULL)`);
    setupFriends(ctx.storage.sql);
    // 複数人を順に誘えるよう、送り手と相手の組ごとに管理する。
    // 招待文、部屋番号や合言葉は保存しない。再接続しても連投は制限する。
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS walk_invites (
      from_id TEXT NOT NULL, to_id TEXT NOT NULL, at INTEGER NOT NULL,
      can_join INTEGER NOT NULL, PRIMARY KEY(from_id, to_id)
    )`);
    // 前の形の表（一人1枚）に残っている展示は、空いたますに移してから消す
    try {
      const rows = ctx.storage.sql.exec("SELECT * FROM exhibits ORDER BY pick DESC, at DESC").toArray();
      const used = new Set(ctx.storage.sql.exec("SELECT cell FROM posters").toArray().map((x) => x.cell));
      let c = 0;
      for (const x of rows) { // 空いたますに順に入れる。ますが足りない分は移さない
        while (c < EX.COLS * EX.ROWS && used.has(c)) c++;
        if (c >= EX.COLS * EX.ROWS) break;
        ctx.storage.sql.exec("INSERT OR IGNORE INTO posters (id, owner, body, cell, dev, pick, ok, at, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          x.id, x.owner, x.body, c, x.dev, x.pick, x.ok, x.at, x.ip || "");
        used.add(c);
      }
      ctx.storage.sql.exec("DROP TABLE exhibits");
    } catch { /* 前の表はない */ }
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS exhibit_reactions (ex TEXT NOT NULL, who TEXT NOT NULL, r INTEGER NOT NULL, PRIMARY KEY (ex, who))`);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS exhibit_reports (ex TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (ex, who))`);
  }

  // ---- 企画展 ----
  async exhibits(req) {
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
    const sql = this.ctx.storage.sql;
    // 期限: 60日更新のない展示を下ろす（開発者の展示とおすすめは残す）
    const old = Date.now() - EX.TTL_MS;
    for (const { id } of sql.exec("SELECT id FROM posters WHERE at < ? AND dev = 0 AND pick = 0", old).toArray()) this.dropExhibit(id);
    let key, devPass, body = null;
    if (req.method === "GET") {
      const u = new URL(req.url); key = u.searchParams.get("k"); devPass = req.headers.get("X-Dev");
    } else {
      if (Number(req.headers.get("Content-Length") || 0) > EX.MAX_BODY) return json({ error: "too large" }, 413);
      const raw = await req.text();
      if (new TextEncoder().encode(raw).length > EX.MAX_BODY) return json({ error: "too large" }, 413);
      try { body = JSON.parse(raw); } catch { return json({ error: "bad json" }, 400); }
      if (!body || typeof body !== "object") return json({ error: "bad json" }, 400);
      key = body.k; devPass = body.dev;
    }
    if (typeof key !== "string" || !/^[0-9a-z]{32}$/.test(key)) return json({ error: "bad key" }, 400);
    const who = await sha256hex("exhibit:" + key);
    // 接続元のハッシュ: 合い鍵を作り直しても、報告の数え直しや展示の量産ができないようにする
    const ipWho = await sha256hex("exip:" + (req.headers.get("X-Ex-Ip") || "local"));
    const isDev = typeof devPass === "string" && devPass.length <= 200 && (await sha256hex(devPass)) === DEV_HASH;
    if (req.method === "GET") return json(this.exhibitList(who, isDev, ipWho));
    // 書きこみの回数の上限（合い鍵ごと、1分に10回）
    const now = Date.now(), wr = (this.exWrites ||= new Map());
    for (const id of [who, ipWho]) { // 合い鍵ごとと接続元ごとの両方で数える
      const w = wr.get(id) || { t: now, n: 0 };
      if (now - w.t > 60000) { w.t = now; w.n = 0; }
      if (++w.n > EX.WRITES_PER_MIN * (id === ipWho ? 3 : 1)) return json({ error: "too many" }, 429);
      wr.set(id, w);
    }
    if (wr.size > 2000) wr.clear();
    const mine = sql.exec("SELECT id FROM posters WHERE owner = ?", who).toArray().map((x) => x.id);
    const exists = (id) => typeof id === "string" && sql.exec("SELECT id, owner FROM posters WHERE id = ?", id).toArray()[0];
    const cellOk = (c) => Number.isInteger(c) && c >= 0 && c < EX.COLS * EX.ROWS;
    const cellFree = (c, self) => !sql.exec("SELECT id FROM posters WHERE cell = ? AND id != ?", c, self || "").toArray().length;
    switch (body.op) {
      case "put": { // id があれば自分のポスターの差し替え、なければ新しく貼る（cell に）
        const ex = cleanExhibit(body.ex, isDev);
        if (!ex) return json({ error: "bad exhibit" }, 400);
        if (body.id) {
          if (!mine.includes(body.id)) return json({ error: "not found" }, 404);
          sql.exec("UPDATE posters SET body = ?, dev = ?, ok = 0, at = ? WHERE id = ?", JSON.stringify(ex), isDev ? 1 : 0, now, body.id);
        } else {
          if (mine.length >= (isDev ? EX.PER_OWNER_DEV : EX.PER_OWNER)) return json({ error: "limit" }, 409);
          if (!cellOk(body.cell)) return json({ error: "bad cell" }, 400);
          if (!cellFree(body.cell)) return json({ error: "taken" }, 409);
          if (!isDev && sql.exec("SELECT COUNT(*) AS c FROM posters WHERE ip = ?", ipWho).one().c >= EX.PER_IP) return json({ error: "too many" }, 429);
          sql.exec("INSERT INTO posters (id, owner, body, cell, dev, at, ip) VALUES (?, ?, ?, ?, ?, ?, ?)", crypto.randomUUID().slice(0, 12), who, JSON.stringify(ex), body.cell, isDev ? 1 : 0, now, ipWho);
        }
        // 差し替えても報告は消さない（隠れた展示を差し替えだけで出し直せないように）。消すのは開発者の「問題なし」だけ
        break;
      }
      case "move": { // 自分のポスター（開発者はどれでも）を空いたますへ動かす
        const e = exists(body.id);
        if (!e || (e.owner !== who && !isDev)) return json({ error: "not found" }, 404);
        if (!cellOk(body.cell)) return json({ error: "bad cell" }, 400);
        if (!cellFree(body.cell, body.id)) return json({ error: "taken" }, 409);
        sql.exec("UPDATE posters SET cell = ? WHERE id = ?", body.cell, body.id);
        break;
      }
      case "del": {
        const e = exists(body.id);
        if (!e || (e.owner !== who && !isDev)) return json({ error: "not found" }, 404);
        this.dropExhibit(body.id);
        break;
      }
      case "react": {
        const e = exists(body.id), r = Number.isInteger(body.r) && body.r >= -1 && body.r < EX.REACTIONS ? body.r : null;
        if (!e || r === null || e.owner === who) return json({ error: "bad reaction" }, 400);
        if (r < 0) sql.exec("DELETE FROM exhibit_reactions WHERE ex = ? AND who = ?", body.id, who);
        else sql.exec("INSERT INTO exhibit_reactions (ex, who, r) VALUES (?, ?, ?) ON CONFLICT (ex, who) DO UPDATE SET r = excluded.r", body.id, who, r);
        break;
      }
      case "report": {
        const e = exists(body.id);
        if (!e || e.owner === who) return json({ error: "bad report" }, 400);
        sql.exec("INSERT OR IGNORE INTO exhibit_reports (ex, who) VALUES (?, ?)", body.id, ipWho); // 報告は接続元ごとに1回
        break;
      }
      case "pick": case "ok": {
        if (!isDev) return json({ error: "forbidden" }, 403);
        if (!exists(body.id)) return json({ error: "not found" }, 404);
        if (body.op === "pick") sql.exec("UPDATE posters SET pick = ? WHERE id = ?", body.on ? 1 : 0, body.id);
        else { sql.exec("UPDATE posters SET ok = 1 WHERE id = ?", body.id); sql.exec("DELETE FROM exhibit_reports WHERE ex = ?", body.id); }
        break;
      }
      default: return json({ error: "bad op" }, 400);
    }
    return json({ ok: true, ...this.exhibitList(who, isDev, ipWho) });
  }
  dropExhibit(id) {
    const sql = this.ctx.storage.sql;
    sql.exec("DELETE FROM posters WHERE id = ?", id);
    sql.exec("DELETE FROM exhibit_reactions WHERE ex = ?", id);
    sql.exec("DELETE FROM exhibit_reports WHERE ex = ?", id);
  }
  exhibitList(who, isDev, ipWho) {
    const sql = this.ctx.storage.sql;
    const counts = new Map();
    for (const { ex, r, c } of sql.exec("SELECT ex, r, COUNT(*) AS c FROM exhibit_reactions GROUP BY ex, r").toArray()) {
      if (!counts.has(ex)) counts.set(ex, Array(EX.REACTIONS).fill(0));
      counts.get(ex)[r] = c;
    }
    const reps = new Map(sql.exec("SELECT ex, COUNT(*) AS c FROM exhibit_reports GROUP BY ex").toArray().map((x) => [x.ex, x.c]));
    const my = {};
    for (const { ex, r } of sql.exec("SELECT ex, r FROM exhibit_reactions WHERE who = ?", who).toArray()) my[ex] = r;
    const reported = new Set(sql.exec("SELECT ex FROM exhibit_reports WHERE who = ?", ipWho).toArray().map((x) => x.ex));
    const mine = [];
    const list = [];
    for (const row of sql.exec("SELECT id, owner, body, cell, dev, pick, ok, at FROM posters ORDER BY pick DESC, at DESC").toArray()) {
      const rep = reps.get(row.id) || 0;
      const own = row.owner === who;
      if (own) mine.push(row.id);
      const hidden = rep >= EX.REPORT_HIDE && !row.ok;
      if (hidden && !own && !isDev) continue;
      const e = { id: row.id, ...JSON.parse(row.body), dev: !!row.dev, pick: !!row.pick, cell: row.cell, at: row.at, r: counts.get(row.id) || Array(EX.REACTIONS).fill(0) };
      if (hidden) e.held = true;            // 報告で隠れている（本人と開発者にだけ見える）
      if (isDev) e.rep = rep;
      if (reported.has(row.id)) e.reported = true;
      list.push(e);
    }
    return { list, mine, my, dev: isDev, cols: EX.COLS, rows: EX.ROWS, max: isDev ? EX.PER_OWNER_DEV : EX.PER_OWNER };
  }

  peers() {
    // 同じ番号の新しいつながりに置きかわったもの（replaced）は数えない
    return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((p) => p.a && !p.a.replaced);
  }

  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const { ws } of this.peers()) {
      if (ws === except) continue;
      try { ws.send(s); } catch { /* 切れかけの相手は無視 */ }
    }
  }

  // 混雑時だけ、位置の通知を最大20ms・6件までまとめる。参加者の入れ替わりをまたがない。
  moves = [];
  queueMove(ws, move) {
    if (this.ctx.getWebSockets().length < 12) {
      this.broadcast(move, ws);
      return;
    }
    if (!this.moves.length) this.moveTimer = setTimeout(() => this.flushMoves(), 20);
    this.moves.push(move);
    if (this.moves.length >= 6) this.flushMoves();
  }

  flushMoves() {
    if (!this.moves.length) return;
    clearTimeout(this.moveTimer);
    const moves = this.moves;
    this.moves = [];
    const singles = moves.map(m => JSON.stringify(m));
    const packed = JSON.stringify({ t: "moves", list: moves });
    const senders = new Set(moves.map(m => m.id));
    for (const { ws, a } of this.peers()) {
      try {
        if (a.batch && moves.length > 1) {
          if (!senders.has(a.id)) ws.send(packed);
          else {
            const list = moves.filter(m => m.id !== a.id);
            if (list.length) ws.send(JSON.stringify({ t: "moves", list }));
          }
        } else {
          for (let i = 0; i < moves.length; i++) if (moves[i].id !== a.id) ws.send(singles[i]);
        }
      } catch { /* 切断中 */ }
    }
  }

  byId(id) { return this.peers().find((p) => p.a.id === id); }
  // 班に加わる権利は一度限り。返事の後も1分間は同じ相手への再送を止める。
  takeInvite(from, to, now) {
    return this.ctx.storage.sql.exec(`UPDATE walk_invites SET can_join = 0
      WHERE from_id = ? AND to_id = ? AND can_join = 1 AND at > ? RETURNING at`,
      from, to, now - INVITE_MS).toArray().length === 1;
  }
  invite(ws, a, m, now) {
    const purpose = m.purpose === undefined ? 0 : m.purpose;
    if (!isIndex(purpose, PURPOSES) || !shortId(m.to) || m.to === a.id) return;
    const game = purpose === 3;
    if (game && (!["tag","hunt"].includes(m.game) || typeof m.room !== "string" || !/^[1-9]\d{5}$/.test(m.room))) return;
    const other = this.byId(m.to);
    if (!other) return;
    const peer = other.a;
    const same = !!a.group && a.group === peer.group;
    if (same && !purpose) return;
    if (peer.mood===2 || a.mood===2 || AWAY.includes(peer.activity) || AWAY.includes(a.activity))
      return this.sendTo(ws,{t:"ivx",from:m.to,busy:true});
    const sql = this.ctx.storage.sql, cutoff = now - INVITE_MS;
    const recent = sql.exec("SELECT to_id, at FROM walk_invites WHERE from_id = ? AND at > ?",a.id,cutoff).toArray();
    // 班を組んだ後の部屋招待だけは、直前の班招待と分けて数える。
    const roomKey="room:"+peer.id;
    if (recent.length >= 8 || recent.some(row=>now-row.at<3000 || row.to_id===roomKey ||
      (row.to_id===peer.id && !(game&&same))))
      return this.sendTo(ws,{t:"inviteWait",id:peer.id});
    // 同時に届いた招待でも、班への参加は一つの組ごとに確かめる。
    sql.exec("DELETE FROM walk_invites WHERE at <= ?",cutoff);
    sql.exec("INSERT INTO walk_invites (from_id, to_id, at, can_join) VALUES (?, ?, ?, ?)",
      a.id, game?roomKey:peer.id, now, !same && !game ? 1 : 0);
    this.sendTo(other.ws,{t:"inv",from:a.id,name:a.name,purpose,same,
      ...(game ? {room:m.room, game:m.game} : {})});
    this.sendTo(ws,{t:"invited",id:peer.id,purpose});
  }
  members(group, except) { return group ? this.peers().filter((p) => p.a.group === group && p.ws !== except) : []; }
  sendTo(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch { /* 切れかけの相手は無視 */ } }
  // グループの全員に、いまの顔ぶれと、それぞれの目印を知らせる
  announceGroup(group, except, joining) {
    const ms = this.members(group, except);
    const walk = this.walks.sync(group,ms);
    if (ms.length < 2 && !walk) {
      for (const { ws, a } of ms) {
        a.group = null; ws.serializeAttachment(a);
        this.sendTo(ws, { t: "grp", members: [] });
      }
      this.broadcast({ t: "gm", g: group, members: [] });
      if (!this.walks.get(group)) this.ctx.storage.sql.exec("DELETE FROM group_book WHERE group_id = ?", group);
      return;
    }
    const members = ms.map(({ a }) => a.id);
    const pins = ms.filter(({ a }) => a.pin).map(({ a }) => ({ id: a.id, ...a.pin }));
    const quests = ms.filter(({ a }) => a.qs?.length).map(({ a }) => ({ id: a.id, list: a.qs }));
    for (const { ws } of ms) this.sendTo(ws, { t: "grp", g: group, members, pins, quests });
    this.broadcast({ t: "gm", g: group, members }); // だれとだれがグループかを、全員に知らせる
    this.announceMeetings(group, ms);
    if (walk) this.walks.notify(group,walk,ms);
    if (joining) {
      const list = this.ctx.storage.sql.exec(
        "SELECT species AS n, player_id AS id, name FROM group_book WHERE group_id = ?", group,
      ).toArray();
      if (list.length) this.sendTo(joining, { t: "gb", g: group, list });
    }
  }
  announceMeetings(group, members = this.members(group)) {
    const list = members.filter(({ a }) => a.pin?.meeting).map(({ a }) => ({
      id: a.id, name: a.name, x: a.pin.x, z: a.pin.z, key: a.pin.meeting,
      replies: members.filter((member) => member.a.attendance?.group === group &&
        member.a.attendance.key === a.pin.meeting).map((member) => ({
        id: member.a.id, name: member.a.name, state: member.a.attendance.state,
      })),
    }));
    for (const { ws } of members) this.sendTo(ws, { t: "meeting", g: group, list });
  }
  recordGroupBook(a, n) {
    const inserted = this.ctx.storage.sql.exec(`INSERT OR IGNORE INTO group_book (group_id, species, player_id, name)
      SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM group_book WHERE group_id = ?) < ?
      RETURNING species AS n, player_id AS id, name`, a.group, n, a.id, a.name, a.group, MAX_GROUP_BOOK_ROWS).toArray();
    if (!inserted.length) return;
    const msg = { t: "gb", g: a.group, list: inserted };
    for (const { ws } of this.members(a.group)) this.sendTo(ws, msg);
  }
  leaveGroup(ws, a) {
    const g = a.group;
    if (!g) return;
    this.walks.depart(a);
    a.group = null; ws.serializeAttachment(a);
    this.sendTo(ws, { t: "grp", members: [] });
    this.announceGroup(g);
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/exhibits") return this.exhibits(req);
    if (url.pathname === "/rooms") return Response.json({count:this.tags?.hall.openCount()||0});
    if (url.pathname === "/tag") {
      // 募集と試合の間だけ起きている。散歩中の人には位置も参加者一覧も配らない。
      this.tags ??= new TagRooms({
        maxPeers: MAX_PEERS, maxBytes: MAX_MSG_BYTES, maxRate: MAX_MSGS_PER_SEC, cleanName, hash: sha256hex,
      });
      const [client, server] = Object.values(new WebSocketPair());
      server.accept();
      this.tags.connect(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    // 合言葉があれば、つなぎ直しても同じ番号にする（スマホの画面が消えてつなぎ直したあとも、誘いを受けられるように）
    const key = url.searchParams.get("k");
    const id = key && PEER_KEY.test(key) ? (await sha256hex(`peer:${key}`)).slice(0, 16) : crypto.randomUUID().slice(0, 8);
    // 開発者に外された人は、しばらく入れない。古い版のゲームは合言葉を送らず、つなぎ直すたびに番号が変わるので、
    // 接続元の住所と名前の組み合わせでも見分ける（住所だけだと、学内の同じ Wi-Fi の人をまとめて止めてしまう）
    const ban = await sha256hex(`kick:${req.headers.get("X-Ws-Ip") || "local"}|${cleanName(url.searchParams.get("name"))}`);
    const now = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM kicks WHERE until < ?", now);
    if (this.ctx.storage.sql.exec("SELECT 1 FROM kicks WHERE who IN (?, ?)", id, ban).toArray().length) return new Response("kicked\n", { status: 403 });
    // 満員かどうかは、置きかわる自分の古いつながりを数えずに決める
    if (this.peers().filter((p) => p.a.id !== id).length >= MAX_PEERS) return new Response("room is full\n", { status: 503 });
    this.flushMoves();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    // 同じ番号の古いつながりが残っていれば閉じ、グループ・目印・位置・受けているクエスト・出欠を引き継ぐ（古いほうは「いなくなった」と知らせない）
    let carry = {};
    for (const old of this.peers().filter((p) => p.a.id === id)) {
      const { group, pin, s, qs, attendance } = old.a;
      carry = { group: group || null, pin: pin || null, s: s || null, qs, attendance, chatAfter:old.a.chatAfter };
      old.ws.serializeAttachment({ ...old.a, replaced: true, group: null });
      try { old.ws.close(1000, "replaced"); } catch { /* すでに閉じている */ }
    }
    // 1 人ぶんの情報は WebSocket に付けておく（部屋が眠っても消えない）
    const a = {
      id,
      name: cleanName(url.searchParams.get("name")),
      batch: url.searchParams.get("batch") === "1",
      style: cleanStyle(url.searchParams.get("style")),
      s: carry.s || null,      // 最後に届いた位置と姿勢
      chatAt: 0,               // 最後にチャットを送った時刻
      chatAfter: carry.chatAfter || 0,
      group: carry.group || this.walks.resume(id),
      mood: isIndex(Number(url.searchParams.get("mood")),MOODS) ? Number(url.searchParams.get("mood")) : 0,
      title: cleanTitle(url.searchParams.get("title")),
      pin: carry.pin || null,  // 地図に置いた目印 { x, z }（1 人 1 つ。グループの人にだけ届ける）
      win: Date.now(), n: 0,
      ban,                     // 外されたときに、つなぎ直しを止める目印   // 送りすぎの判定（1 秒ごとの数）
    };
    if (carry.qs) a.qs = carry.qs;
    if (carry.attendance) a.attendance = carry.attendance;
    const group = a.group;
    server.serializeAttachment(a);
    server.send(JSON.stringify({
      t: "welcome", id: a.id, walks: 1, groupChat: 1, cards: 1, groupCards:1,
      peers: this.peers().filter((p) => p.ws !== server).map(({ a: o }) => ({ id: o.id, name: o.name, style: o.style, s: o.s, g: o.group || null, mood:o.mood || 0, activity:o.activity||"", extras:profileExtras(o.extras), title:cleanTitle(o.title) })),
    }));
    this.broadcast({ t: "join", id: a.id, name: a.name, style: a.style, mood:a.mood, title:a.title }, server);
    for(const {a:o} of this.peers()){
      const left=o.adAt+CALL_TIME-now;
      if(o.ad && left>0 && o.mood!==2)this.sendTo(server,{t:"recruit",id:o.id,value:o.ad,left});
    }
    if (group) this.announceGroup(group,undefined,server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > MAX_MSG_BYTES || messageBytes.encode(raw).length > MAX_MSG_BYTES) return;
    const a = ws.deserializeAttachment();
    if (!a || a.replaced) return;
    const now = Date.now();
    if (now - a.win > 1000) { a.win = now; a.n = 0; }
    if (++a.n > MAX_MSGS_PER_SEC) {
      // 取り消しまで捨てたままにしない。上限を超えた最初の一通で、送信者だけに再確認を求める。
      if(a.n===MAX_MSGS_PER_SEC+1)this.sendTo(ws,{t:"refreshProfile"});
      ws.serializeAttachment(a);
      return;
    }
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== "string") return;
    if(m.t==="friend"){
      if(!a.device && typeof m.device==="string" && PEER_KEY.test(m.device)){
        ws.serializeAttachment(a);
        const device=await sha256hex("walk-friend:"+m.device);
        const latest=ws.deserializeAttachment();
        if(!latest || latest.replaced || latest.id!==a.id || latest.device && latest.device!==device)return;
        Object.assign(a,latest,{device});
        ws.serializeAttachment(a);
        if(!latest.device)restoreFriends(this,ws,a);
      }
      friendAction(this,ws,a,m,now);
    } else if (m.t==="recruit") {
      if(!isIndex(m.value,RECRUIT))return;
      if(m.value && (a.mood===2 || AWAY.includes(a.activity) || (a.adAt||0)+15000>now)){
        this.sendTo(ws,{t:"recruitWait"});return;
      }
      a.ad=m.value;
      if(a.ad)a.adAt=now;
      this.broadcast({t:"recruit",id:a.id,value:a.ad,left:CALL_TIME});
    } else if (m.t === "activity") {
      if (ACTIVITIES.includes(m.value) && a.activity!==m.value) {
        if(a.changedAt && now-a.changedAt<500){
          if(!a.retryActivity){
            this.sendTo(ws,{t:"refreshProfile"});
            a.retryActivity=true;
          }
          ws.serializeAttachment(a);
          return;
        }
        a.retryActivity=false;
        a.activity=m.value; a.changedAt=now;
        if(AWAY.includes(a.activity)){
          a.s=null;
          if(a.ad){a.ad=0;this.broadcast({t:"recruit",id:a.id,value:0});}
        }
        this.broadcast({t:"activity",id:a.id,value:m.value},ws);
      }
    } else if (m.t === "walk") {
      if (m.owner!==undefined) {
        if (!["gallery","publish","submit","withdraw","expiry"].includes(m.action) ||
            typeof m.owner!=="string" || !/^[a-f0-9]{32}$/.test(m.owner)) return;
        ws.serializeAttachment(a);
        const owner=await sha256hex("walk-art:"+m.owner);
        const latest=ws.deserializeAttachment();
        if (!latest || latest.replaced || latest.id!==a.id) return;
        this.walks.handle(ws,latest,m,now,owner);
        ws.serializeAttachment(latest);
        return;
      }
      this.walks.handle(ws,a,m,now);
    } else if (m.t === "s" && !AWAY.includes(a.activity)) {
      a.s = cleanState(m);
      this.queueMove(ws, { t: "s", id: a.id, ...a.s });
    } else if (m.t === "g") {
      const pose=gesturePacket(m.id);
      if(pose)this.broadcast({t:"g",id:a.id,...pose},ws);
    } else if (m.t === "gc") {
      deliverGroupChat(this, ws, a, m, now);
    } else if (m.t === "c" && Number.isInteger(m.id) && m.id >= 0 && m.id < CHAT_IDS) {
      if (now - a.chatAt >= CHAT_GAP_MS) {
        a.chatAt = now;
        this.broadcast({ t: "c", id: a.id, c: m.id }, ws);
      }
    } else if (m.t === "inv") {
      this.invite(ws,a,m,now);
    } else if (m.t === "acc" && typeof m.from === "string") {
      // 誘いを受ける（誘った人が 60 秒以内に自分を誘っていたときだけ）
      const o = this.byId(m.from);
      const ok = o && o.a.mood!==2 && a.mood!==2 && this.takeInvite(m.from, a.id, now);
      // 誘った人のグループに入る。誘った人がグループに入っていなければ、受けた人の今のグループに誘った人を入れる（受けた人のグループを解散させない）
      const g = ok && (o.a.group || a.group || crypto.randomUUID().slice(0, 8));
      if (ok && this.members(g).length < this.walks.capacity(g)) {
        if (a.group && a.group !== g) { ws.serializeAttachment(a); this.leaveGroup(ws, a); }
        o.a.group = g; o.ws.serializeAttachment(o.a);
        a.group = g; ws.serializeAttachment(a);
        this.announceGroup(g, undefined, ws);
      } else this.sendTo(ws, { t: "ivx", from: m.from, full: !!ok }); // 入れなかった（誘いが切れた・誘った人がいない・満員）
    } else if (m.t === "dec" && typeof m.from === "string") {
      const o = this.byId(m.from);
      if (o && this.takeInvite(m.from, a.id, now)) this.sendTo(o.ws, { t: "dec", id: a.id });
    } else if (m.t === "dev" && typeof m.p === "string" && m.p.length <= 200) {
      // 開発者の合言葉。合っていれば、この接続を開発者として扱う（ほかの人を外せる）
      if (!a.dev && (await sha256hex(m.p)) === DEV_HASH) {
        // 確認中に脱退や接続の置き換えがあっても、以前の所属を上書きしない。
        const current = ws.deserializeAttachment();
        if (current && !current.replaced && current.id === a.id) {
          ws.serializeAttachment({ ...current, dev: true });
          this.sendTo(ws, { t: "devok" });
        }
      }
      return;
    } else if (m.t === "kick" && typeof m.id === "string") {
      // 開発者だけ: 放置している人などを、部屋から外す
      const o = a.dev && this.byId(m.id);
      if (o && o.ws !== ws) {
        this.flushMoves();
        const g = o.a.group, until = now + KICK_MS;
        for (const who of [o.a.id, o.a.ban]) if (who) this.ctx.storage.sql.exec("INSERT OR REPLACE INTO kicks (who, until) VALUES (?, ?)", who, until);
        o.ws.serializeAttachment({ ...o.a, replaced: true, group: null }); // もういない扱い（閉じたときに二重に知らせない）
        this.sendTo(o.ws, { t: "kicked" });
        try { o.ws.close(4000, "kicked"); } catch { /* すでに閉じている */ }
        this.broadcast({ t: "leave", id: o.a.id }, o.ws);
        if (g) this.announceGroup(g);
      }
    } else if (m.t === "lg") {
      this.leaveGroup(ws, a);
    } else if (m.t === "pin") {
      // 目印を置く・消す（x が数でなければ消す）。グループの人にだけ届ける
      const pin = Number.isFinite(m.x) && Number.isFinite(m.z) ? { x: Math.round(num(m.x, 5000) * 10) / 10, z: Math.round(num(m.z, 5000) * 10) / 10, meeting: crypto.randomUUID() } : null;
      a.pin = pin;
      for (const o of this.members(a.group)) if (o.ws !== ws) this.sendTo(o.ws, { t: "pin", id: a.id, ...(a.pin || { x: null, z: null }) });
      ws.serializeAttachment(a);
      if (a.group) this.announceMeetings(a.group);
    } else if (m.t === "attendance") {
      if (!a.group || typeof m.key !== "string" || m.key.length !== 36 || !["going", "arrived", "clear"].includes(m.state)) return;
      const members = this.members(a.group);
      if (!members.some(({ a: member }) => member.pin?.meeting === m.key)) return;
      a.attendance = m.state === "clear" ? null : { group: a.group, key: m.key, state: m.state };
      ws.serializeAttachment(a);
      this.announceMeetings(a.group);
    } else if (m.t === "qs") {
      // 受けているクエストを、グループの人にだけ知らせる（グループの人が手伝えるように）
      a.qs = cleanQuests(m.list);
      for (const o of this.members(a.group)) if (o.ws !== ws) this.sendTo(o.ws, { t: "qs", id: a.id, list: a.qs });
    } else if (m.t === "qf") {
      // グループの人が探している生き物を見つけた場所を、グループの人にだけ知らせる（完了できるのは受けた本人だけ）
      const n = cleanText(m.n);
      if (n && Number.isFinite(m.x) && Number.isFinite(m.z)) {
        const msg = { t: "qf", id: a.id, n, x: Math.round(num(m.x, 5000) * 10) / 10, z: Math.round(num(m.z, 5000) * 10) / 10 };
        for (const o of this.members(a.group)) if (o.ws !== ws) this.sendTo(o.ws, msg);
      }
    } else if (m.t === "gb") {
      if (a.group && typeof m.n === "string" && m.n.length <= 64) {
        const n = cleanText(m.n, 64);
        if (n && n === m.n) this.recordGroupBook(a, n);
      }
    } else if (Object.hasOwn(TEAM_MSG, m.t)) {
      // グループ内だけでクエストや写真の知らせを届ける。
      if (!a.group) return;
      if(m.t==="gp" && m.s==="open"){
        if(a.mood===2 || now-(a.photoAt||0)<10000)return;
        a.photoAt=now;
      }
      const msg = TEAM_MSG[m.t](m);
      if (!msg) return;
      if (m.t === "qd") this.recordGroupBook(a, msg.n); // 更新前のクライアントからのクエスト報告も受け取る
      msg.t = m.t; msg.id = a.id;
      for (const o of this.members(a.group)) if (o.ws !== ws && (!msg.to || o.a.id === msg.to) &&
          (m.t!=="gp" || m.s!=="open" || o.a.mood!==2) &&
          (m.t!=="gs" || msg.ids.includes(o.a.id))) this.sendTo(o.ws, msg);
    } else if(m.t==="pg"){
      deliverGroupCard(this,ws,a,m);
    } else if (m.t === "p") {
      a.name = cleanName(m.name); a.style = cleanStyle(m.style);
      a.title=cleanTitle(m.title);a.extras=profileExtras(m.extras);
      this.broadcast({ t: "p", id: a.id, name: a.name, style: a.style, title:a.title,extras:a.extras }, ws);
    }
    ws.serializeAttachment(a);
  }

  async webSocketClose(ws) {
    this.flushMoves();
    const a = ws.deserializeAttachment();
    try { ws.close(1000, "bye"); } catch { /* すでに閉じている */ }
    if (a && !a.replaced) {
      this.broadcast({ t: "leave", id: a.id }, ws);
      if (a.group) { this.walks.disconnect(a); this.announceGroup(a.group, ws); }
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}

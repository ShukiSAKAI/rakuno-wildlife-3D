// 手元の中継だけを対象にする。接続先を引数や環境変数から受け取らない。
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import WebSocket from "ws";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const relay = new Miniflare(convertV4MiniflareOptions({
  host: "127.0.0.1", port: 0, cf: false,
  workers: [{
    name: "campus", modules: true, scriptPath: "src/index.js", compatibilityDate: "2025-09-01",
    durableObjects: { ROOM: { className: "Room", useSQLite: true } },
  }],
}));
const peers = [];
const sockets = new Set();
const hz = 8, seconds = 10;
const legacy = process.argv.includes("--legacy");
let measure;
let packets;

async function join(key = randomBytes(16).toString("hex")) {
  const batch = !legacy && peers.length !== 0;
  const ws = new WebSocket(`ws://127.0.0.1:${(await relay.ready).port}/ws?name=test&k=${key}&batch=${batch ? 1 : 0}`, {
    origin: "http://localhost:8001", handshakeTimeout: 5000,
  });
  sockets.add(ws);
  ws.on("close", () => sockets.delete(ws));
  ws.on("error", (err) => { console.error(err.message); process.exitCode = 1; });
  const [data] = await once(ws, "message", { signal: AbortSignal.timeout(5000) });
  const welcome = JSON.parse(data);
  assert.equal(welcome.t, "welcome");
  const p = { ws, key, id: welcome.id, others: new Set(welcome.peers.map(o => o.id)) };
  ws.on("message", (data) => {
    const m = JSON.parse(data);
    if (m.t === "join") p.others.add(m.id);
    if (m.t === "leave") p.others.delete(m.id);
    if (m.t === "s" || m.t === "moves") packets++;
    if (m.t === "s") measure(p, m);
    if (m.t === "moves") {
      assert.ok(batch && m.list.length > 0 && m.list.length <= 6);
      for (const move of m.list) measure(p, move);
    }
  });
  return p;
}

async function waitFor(check, label, timeout = 5000) {
  const end = performance.now() + timeout;
  while (!check()) {
    if (performance.now() > end) throw new Error(typeof label === "function" ? label() : label);
    await sleep(20);
  }
}

async function walk(n, stagger = false) {
  while (peers.length < n) peers.push(await join());
  await waitFor(() => peers.every(p => p.others.size === n - 1), "参加者の一覧が揃いません");
  const frames = seconds * hz;
  const expected = n * (n - 1) * frames;
  const times = new Float64Array(n * frames);
  const delays = [];
  const ids = new Map(peers.map((p, i) => [p.id, i]));
  const nextFrame = new Map(peers.map(p => [p, new Uint16Array(n)]));
  packets = 0;
  // 進行方向の座標 x を通し番号にし、送受信とも同じ時計で測る。
  measure = (p, m) => {
    const sender = ids.get(m.id);
    assert.ok(m.t === "s" && sender !== undefined && p.id !== m.id, "送り主または宛先が違います");
    assert.equal(m.z, sender * 2, "位置が別の参加者と入れ替わりました");
    assert.equal(m.x, nextFrame.get(p)[sender]++, "位置の抜け、重複または順番の逆転があります");
    const index = sender * frames + m.x;
    assert.ok(m.x < frames && times[index] > 0);
    delays.push(performance.now() - times[index]);
  };
  const start = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    for (let i = 0; i < n; i++) {
      if (stagger) {
        const wait = start + (frame + i / n) * 1000 / hz - performance.now();
        if (wait >= 1) await sleep(wait);
      }
      times[i * frames + frame] = performance.now();
      peers[i].ws.send(JSON.stringify({ t: "s", x: frame, y: 1.5, z: i * 2, yaw: 1.57, sp: hz, ride: null }));
    }
    await sleep(Math.max(0, start + (frame + 1) * 1000 / hz - performance.now()));
  }
  const duration = (performance.now() - start) / 1000;
  const onTime = delays.length;
  await waitFor(() => delays.length === expected, () =>
    `${n}人  送信終了時 ${onTime}通  15秒後 ${delays.length}/${expected}通  残り接続 ${sockets.size}人`, 15000);
  delays.sort((a, b) => a - b);
  const ms = q => delays[Math.ceil(q * delays.length) - 1].toFixed(1);
  console.log(`${n}人 ${stagger ? "分散" : "同時"}  送信 ${(n * frames / duration).toFixed(1)}件/秒  到着 ${delays.length}/${expected}件（${packets}通）  中央値 ${ms(.5)}ms  95% ${ms(.95)}ms  99% ${ms(.99)}ms`);
  if (n === 8 || legacy) assert.equal(packets, expected);
  else assert.ok(packets < expected, "混雑時に位置をまとめて送っていません");
}

try {
  for (const n of (process.argv.includes("--only60") ? [60] : [8, 30, 60])) await walk(n);
  await walk(60, true);
  const extra = new WebSocket(`ws://127.0.0.1:${(await relay.ready).port}/ws`, {
    origin: "http://localhost:8001", handshakeTimeout: 5000,
  });
  const [request, response] = await once(extra, "unexpected-response", { signal: AbortSignal.timeout(5000) });
  const socket = request.socket;
  response.resume();
  await once(response, "end");
  if (!socket.destroyed) socket.end();
  assert.equal(response.statusCode, 503);
  console.log("満員時に61人目の入室を制限しました");
  const old = peers[0];
  const closed = once(old.ws, "close", { signal: AbortSignal.timeout(5000) });
  peers[0] = await join(old.key);
  assert.equal(peers[0].id, old.id);
  assert.equal((await closed)[1].toString(), "replaced");
  assert.equal(peers[0].others.size, 59);
  const leaving = peers.pop();
  leaving.ws.close();
  await waitFor(() => peers.every(p => !p.others.has(leaving.id)), "退室が伝わりません");
  peers.push(await join());
  await waitFor(() => peers.every(p => p.others.size === 59), "再入室後の人数が揃いません");
  console.log("満員時の再接続と、退室後の新規入室を確認しました");
} finally {
  try {
    await Promise.all([...sockets].map(ws => {
      const closed = once(ws, "close", { signal: AbortSignal.timeout(5000) });
      ws.close();
      return closed;
    }));
  } finally {
    await relay.dispose();
  }
}

// 手元で本物の通信と時計を使って確認する。--full を付けると時間切れまで続ける。
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { localRelay } from "./local-relay.mjs";

const relay = localRelay();
const sockets = [];
const loops = [];
const pass = "試験の合言葉";
const local = "http://localhost:8001";
const full = process.argv.includes("--full");

async function connect(path, origin = local) {
  const url = "ws://127.0.0.1:" + (await relay.ready).port + path;
  const ws = new WebSocket(url, { origin, handshakeTimeout: 5000 });
  sockets.push(ws);
  if (origin !== local) {
    const [req, res] = await once(ws, "unexpected-response", { signal: AbortSignal.timeout(5000) });
    res.resume();
    await once(res, "end");
    if (!req.socket.destroyed) req.socket.end();
    assert.equal(res.statusCode, 403);
    return;
  }
  const messages = [];
  ws.on("message", d => {
    if (path === "/tag") {
      assert.ok(d.byteLength <= 1024);
      assert.ok(!d.toString().includes(pass));
    }
    messages.push(JSON.parse(d));
  });
  await once(ws, "open");
  return { ws, messages, send: msg => ws.send(JSON.stringify(msg)) };
}

async function expect(p, type, timeout = 5000) {
  const end = performance.now() + timeout;
  while (!p.messages.some(m => m.t === type)) {
    if (performance.now() > end) throw Error(type + " が届きません");
    await sleep(20);
  }
  return p.messages.find(m => m.t === type);
}

async function join(name, pass) {
  const p = await connect("/tag");
  p.send({ t: "join", name, pass });
  return p;
}
function run(p, x) {
  const move = () => {
    if (p.ws.readyState === WebSocket.OPEN) p.send({ t: "move", x, y: 42, z: 108, yaw: 0, n: 1, h: 0 });
  };
  move();
  loops.push(setInterval(move, 125));
}

try {
  await connect("/tag", "https://invalid.test");
  const walk = await connect("/ws");
  assert.deepEqual((await expect(walk, "welcome")).peers, []);
  const bad = await join("試験", " ");
  assert.equal((await expect(bad, "error")).reason, "invalid");
  const a = await join("公開1", ""), b = await join("公開2", "");
  const c = await join("仲間1", pass), d = await join("仲間2", pass);
  const other = await join("別室", "もう一つの合言葉");
  assert.equal((await expect(other, "lobby")).wait, null);
  const [pub, priv] = await Promise.all([expect(a, "start", 12000), expect(c, "start", 12000)]);
  assert.deepEqual(pub.players.map(p => p.name).sort(), ["公開1", "公開2"]);
  assert.deepEqual(priv.players.map(p => p.name).sort(), ["仲間1", "仲間2"]);
  assert.equal((await expect(b, "start")).seed, pub.seed);
  assert.equal((await expect(d, "start")).it, priv.it);
  run(a, -450); run(b, -410); run(c, -435); run(d, -436);
  const late = await join("追加", pass);
  assert.equal((await expect(late, "error")).reason, "busy");
  console.log("公開・合言葉ごとの募集と、試合中の入室制限を確認しました。");
  const tag = await expect(c, "tag", 22000);
  assert.notEqual(tag.it, priv.it);
  assert.equal(tag.shield, 3000);
  assert.equal((await expect(d, "tag")).it, tag.it);
  assert.equal(c.messages.filter(m => m.t === "move").length > 0, true);
  assert.ok(c.messages.every(m => m.t !== "move" || m.id === (priv.players.find(p => p.id !== priv.self).id)));
  assert.ok(a.messages.every(m => m.t !== "move" || m.x === -410));
  assert.equal(walk.messages.length, 1);
  assert.equal(other.messages.length, 1);
  c.ws.close();
  assert.equal((await expect(d, "end")).reason, "alone");
  console.log("鬼の交代、部屋ごとの位置配信、切断による試合終了を確認しました。");
  if (full) {
    const result = await expect(a, "end", 110000);
    assert.deepEqual(await expect(b, "end"), result);
    assert.equal(result.reason, "time");
    assert.deepEqual(result.rows.map(r => r.ms), [105000, 0]);
    assert.equal(result.rows[1].id, pub.it);
    console.log("制限時間と全員の得点・順位を確認しました。");
  }
} finally {
  loops.forEach(clearInterval);
  for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.close();
  await relay.dispose();
}

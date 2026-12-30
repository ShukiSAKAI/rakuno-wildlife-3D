// 手元で本物の通信と時計を使って確認する。--full を付けると時間切れまで続ける。
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { localRelay } from "./local-relay.mjs";
import { arenaSlots } from "../src/games/tag/tag-match.js";
import { huntVersion, makeHunt, newHuntScore, takeHunt } from "../src/games/hunt/hunt-match.js";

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

async function join(name, pass, options = {}) {
  const p = await connect("/tag");
  const request = { t: "join", v: 2, name, pass, rule: "normal", count: 0, want: false, ...options };
  if (request.rule === "hunt") request.v = huntVersion(request.v);
  p.send(request);
  return p;
}
function run(p, x, options) {
  const move = () => {
    if (p.ws.readyState !== WebSocket.OPEN) return;
    const pos = typeof options === "function" ? options() : options;
    p.send({ t: "move", x, y: 42, z: 108, yaw: 0, h: 0, ...pos });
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
  const a = await join("公開1", "", { want: true }), b = await join("公開2", "", { want: true });
  const runners = await Promise.all([3,4,5,6].map(n => join("公開"+n, "")));
  const c = await join("仲間1", pass), d = await join("仲間2", pass);
  const hunters = await Promise.all(Array.from({ length: 6 }, (_, n) => join("争奪戦"+n, pass, { rule: "hunt" })));
  const first = await join("増え鬼1", "", { rule: "grow", want: true });
  const flock = [first, await join("増え鬼2", "", { rule: "grow" }), await join("増え鬼3", "", { rule: "grow" })];
  const other = await join("別室", "もう一つの合言葉");
  assert.equal((await expect(other, "lobby")).wait, null);
  const race = full ? [await join("収集1", "冬の牧草"), await join("収集2", "冬の牧草")] : [];
  const [pub, priv] = await Promise.all([expect(a, "start", 12000), expect(c, "start", 12000)]);
  assert.equal(pub.v, 2);
  assert.equal(pub.rule, "normal");
  assert.deepEqual(pub.players.map(p => p.name).sort(), ["公開1", "公開2", "公開3", "公開4", "公開5", "公開6"]);
  assert.deepEqual(priv.players.map(p => p.name).sort(), ["仲間1", "仲間2"]);
  const second = await expect(b, "start");
  assert.deepEqual(pub.onis.sort(), [pub.self, second.self].sort());
  assert.equal(second.seed, pub.seed);
  assert.deepEqual((await expect(d, "start")).onis, priv.onis);
  const grow = await expect(first, "start");
  assert.equal(grow.rule, "grow");
  assert.deepEqual(grow.onis, [grow.self]);
  [a, b, ...runners].forEach((p, i) => run(p, -450 + i*10));
  run(c, -435); run(d, -436);
  flock.forEach(p => run(p, -435));
  const starts = await Promise.all(hunters.map(p => expect(p, "start")));
  const field = makeHunt(starts[0].seed);
  const dist = (p, q) => Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z);
  const target = field.cards.filter(c => c.active && c.index >= 0)
    .sort((a,b) => dist(a,field.spawns[0]) - dist(b,field.spawns[0]))[0];
  const depart = performance.now() + starts[0].prep;
  hunters.forEach((p, i) => {
    const start = starts[i];
    assert.deepEqual([start.rule, start.players.length, start.onis, start.seed], ["hunt", 6, [], starts[0].seed]);
    const spawn = field.spawns[start.players.findIndex(q => q.id === start.self)];
    run(p, spawn.x, () => {
      const t = Math.min(1, Math.max(0, performance.now()-depart) * .05 / Math.max(1, dist(spawn,target)));
      const at = k => spawn[k] + t * (target[k]-spawn[k]);
      return { x: at("x"), y: at("y"), z: at("z"), pick: t===1 ? target.slot : undefined };
    });
  });
  if (full) {
    const slots = arenaSlots((await expect(race[0], "start")).seed);
    const { x, y, z } = slots.at(-1);
    race.forEach(p => run(p, x, { y, z, pick: slots.length - 1 }));
  }
  const late = await join("追加", pass);
  assert.equal((await expect(late, "error")).reason, "busy");
  console.log("公開・合言葉ごとの募集と、試合中の入室制限を確認しました。");
  const tag = await expect(c, "tag", 22000);
  const picked = await expect(hunters[0], "pick");
  assert.equal(picked.pick, target.slot);
  assert.ok(starts.some(s => s.self === picked.id));
  for (const p of hunters) assert.deepEqual(await expect(p, "pick"), picked);
  console.log("同じ合言葉の鬼ごっこと争奪戦が別室になり、6人に同じ取得者が届きました。");
  assert.equal(tag.by, priv.onis[0]);
  assert.notEqual(tag.target, tag.by);
  assert.deepEqual(tag.onis, [tag.target]);
  assert.equal(tag.shield, 3000);
  assert.deepEqual(await expect(d, "tag"), tag);
  assert.equal(c.messages.filter(m => m.t === "move").length > 0, true);
  assert.ok(c.messages.every(m => m.t !== "move" || m.id === (priv.players.find(p => p.id !== priv.self).id)));
  assert.ok(a.messages.every(m => m.t !== "move" || pub.players.some(p => m.id === p.id && p.id !== pub.self)));
  assert.equal(walk.messages.length, 1);
  assert.equal(other.messages.length, 1);
  c.ws.close();
  assert.equal((await expect(d, "end")).reason, "alone");
  const caught = await expect(first, "end", 8000);
  assert.equal(caught.reason, "caught");
  assert.deepEqual(caught.rows.filter(r => r.winner).map(r => r.id), [grow.self]);
  assert.equal(caught.rows.reduce((sum, r) => sum + r.catches, 0), 2);
  assert.deepEqual(await expect(flock[1], "end"), caught);
  console.log("鬼の交代、増え鬼の全員捕獲、部屋ごとの位置配信、切断による試合終了を確認しました。");
  if (full) {
    const win = await expect(race[0], "pick", 50000);
    assert.deepEqual(await expect(race[1], "pick"), win);
    const result = await expect(a, "end", 70000);
    assert.deepEqual(await expect(b, "end"), result);
    assert.equal(result.reason, "time");
    assert.deepEqual(result.rows.map(r => r.points), [105, 105, 105, 105, 10, 10]);
    assert.deepEqual(result.rows.map(r => r.rank), [1, 1, 1, 1, 5, 5]);
    const pickups = await expect(race[0], "end");
    assert.equal(pickups.rows.find(r => r.id === win.id).n, 1);
    assert.equal(pickups.rows.find(r => r.id !== win.id).n, 0);
    assert.equal(race[0].messages.filter(m => m.t === "pick").length, 1);
    const score = newHuntScore();
    assert.ok(takeHunt(field, score, picked.pick));
    const hunt = await expect(hunters[0], "end");
    assert.equal(hunt.reason, "time");
    assert.deepEqual(hunt.rows[0], { id: picked.id, points: score.points, sets: 0, n: 1, rank: 1, winner: true });
    assert.equal(hunt.rows.length, 6);
    assert.ok(hunt.rows.slice(1).every(r => !r.points && !r.n && !r.sets && r.rank === 2 && !r.winner));
    for (const p of hunters) {
      assert.equal(p.messages.filter(m => m.t === "pick").length, 1);
      assert.equal(p.messages.some(m => m.t === "tag"), false);
      assert.deepEqual(await expect(p, "end"), hunt);
    }
    console.log("争奪戦は全員が同じ得点と順位で終了し、同じ札の再取得もタッチもありませんでした。");
    console.log("特別な札を一人だけが取れること、制限時間と全員の得点・順位を確認しました。");
  }
} finally {
  loops.forEach(clearInterval);
  for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.close();
  await relay.dispose();
}

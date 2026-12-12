import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { TagRooms } from "./src/tag-rooms.js";

// 試合の境界を手元の時計で1ミリ秒ずつ確かめる。実際の接続は check-tag.mjs で別に試す。
function setup(t) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 1000000 });
  const games = new TagRooms({
    maxPeers: 60, maxRate: 20, maxBytes: 1024, cleanName: s => s.slice(0, 16),
    hash: str => createHash("sha256").update(str).digest("hex"),
  });
  class Peer extends EventTarget {
    messages = [];
    constructor() { super(); games.connect(this); }
    send(raw) {
      assert.ok(Buffer.byteLength(raw) <= 1024);
      this.messages.push(JSON.parse(raw));
    }
    close() { this.dispatchEvent(new Event("close")); }
    raw(data) { this.dispatchEvent(new MessageEvent("message", { data })); }
    say(m) { this.raw(JSON.stringify(m)); }
    move(x = 0, options = {}) { this.say({ t: "move", x: -435 + x, y: 40, z: 108, yaw: 0, n: 0, h: 0, ...options }); }
    last(type) { return this.messages.findLast(m => m.t === type); }
    get id() { return this.last("lobby")?.self; }
  }
  const join = async (pass = "", name = "参加者") => {
    const p = new Peer();
    p.say({ t: "join", pass, name });
    await Promise.resolve();
    return p;
  };
  return { games, join, Peer, tick: n => t.mock.timers.tick(n) };
}

test("募集は2人から。途中参加で延長せず、1人に戻れば待ち直す", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  assert.equal(a.last("lobby").wait, 8000);
  tick(3000);
  const c = await join();
  assert.equal(c.last("lobby").wait, 5000);
  c.close(); b.close();
  assert.equal(a.last("lobby").wait, null);
  tick(6000);
  assert.equal(a.last("start"), undefined);
  const d = await join();
  tick(7999);
  assert.equal(a.last("start"), undefined);
  tick(1);
  assert.equal(a.last("start").seed, d.last("start").seed);
  assert.equal(d.last("start").players.length, 2);
});

test("6人を超えた公開募集は別室。同じ合言葉の満員時は新しい部屋を作らない", async t => {
  const { games, join, tick } = setup(t);
  const first = await join();
  for (let i = 0; i < 5; i++) await join();
  assert.equal(first.last("lobby").players.length, 6);
  assert.equal((await join()).last("lobby").wait, null);
  const p = await join("  すずめの羽  ");
  for (let i = 0; i < 5; i++) await join("すす\u3099めの羽");
  assert.equal(p.last("lobby").players.length, 6);
  assert.equal((await join("すずめの羽")).last("error").reason, "full");
  tick(8000);
  assert.equal((await join("すずめの羽")).last("error").reason, "busy");
  assert.equal(games.rooms.size, 3);
  assert.ok(!JSON.stringify(p.messages).includes("すずめの羽"));
});

test("不正な合言葉、バイト数超過、未入室のままの接続を残さない", async t => {
  const { games, Peer, join, tick } = setup(t);
  for (const pass of [null, {}, 1234, "   ", "abc", "a".repeat(21), "abcd\u0000"]) {
    assert.equal((await join(pass)).last("error").reason, "invalid");
  }
  const p = new Peer();
  p.say({ t: "join", name: "あ".repeat(340), pass: "" });
  assert.equal(p.last("error").reason, "invalid");
  const q = new Peer();
  tick(10000);
  assert.equal(q.last("error").reason, "timeout");
  const alone = await join();
  tick(300000);
  assert.equal(alone.last("error").reason, "timeout");
  assert.equal(games.peers.size, 0);
  assert.equal(games.rooms.size, 0);
});

test("全室合計で60人まで。空いた枠には別の参加者が入れる", async t => {
  const { join, games } = setup(t);
  const people = [];
  for (let i = 0; i < 60; i++) people.push(await join());
  assert.equal(games.rooms.size, 10);
  assert.equal((await join()).last("error").reason, "full");
  people[0].close();
  const extra = await join();
  assert.equal(extra.last("lobby").players.length, 6);
  assert.equal(games.peers.size, 60);
});

test("隠密の合図を続けて送っても効果時間は延びない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 1);
  tick(6501);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 0);
  a.move(0, { h: 0 }); a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 0);
  tick(6500);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 1);
});

test("送り主と役割は中継が決める。範囲外・瞬間移動・連投を転送しない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000);
  a.say({ t: "tag", it: b.id }); a.say({ t: "end" });
  a.move(0, { id: b.id, secret: "転送しない" });
  const msg = b.last("move");
  assert.equal(msg.id, a.id);
  assert.ok(!("secret" in msg));
  for (const options of [{ x: null }, { x: 0 }, { z: "108" }, { y: 2000 }, { n: -1 }, { n: 1000 }, { n: 0.1 }, { h: true }]) a.move(0, options);
  a.move(110);
  assert.equal(b.last("move"), msg);
  assert.ok(!b.last("tag") && !b.last("end"));
  tick(1000);
  const before = b.messages.length;
  for (let i = 0; i < 36; i++) a.move();
  assert.equal(b.messages.length - before, 20);
  tick(20000);
  assert.equal(a.last("error")?.reason || b.last("error")?.reason, "idle");
});

test("収集中・高さが異なる間・交代直後はタッチしない。鬼の退出で別の鬼を選ぶ", async t => {
  const { join, tick, games } = setup(t);
  const players = [await join(), await join(), await join()];
  tick(8000);
  const old = players.find(p => p.last("start").it === p.id);
  const [next, other] = players.filter(p => p !== old);
  tick(17999);
  old.move(); next.move(); other.move(80);
  assert.equal(old.last("tag"), undefined);
  tick(1);
  next.move(0, { y: 45 });
  assert.equal(old.last("tag"), undefined);
  tick(100);
  next.move(2); old.move();
  assert.equal(old.last("tag").it, next.id);
  tick(2999); old.move(); next.move();
  assert.equal(old.last("tag").it, next.id);
  tick(1); next.move(); old.move();
  assert.equal(old.last("tag").it, old.id);
  old.close();
  assert.ok([next.id, other.id].includes(next.last("tag").it));
  assert.equal(next.last("left").id, old.id);
  other.close();
  assert.equal(next.last("end").reason, "alone");
  assert.equal(games.peers.size, 0);
});

test("高速移動で位置の送信と送信の間にすれ違った場合もタッチできる", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000); tick(18000);
  a.move(-4); b.move(0); tick(125);
  a.move(4); b.move(0);
  assert.ok(a.last("tag"));
});

test("等速で追うときは相手の一つ前の位置に着いてもタッチにならない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000); tick(18000);
  a.move(-5); b.move(0); tick(125);
  a.move(0); b.move(5); tick(125);
  a.move(5); b.move(10);
  assert.equal(a.last("tag"), undefined);
});

test("追いかける時間だけ得点にし、同点なら回収数が多い順に並べる", async t => {
  const { join, tick, games } = setup(t);
  const group = [await join(), await join(), await join()];
  tick(8000);
  const it = group[0].last("start").it;
  for (let second = 0; second < 123; second++) {
    group.forEach((p, i) => p.move(10 * i, { n: i }));
    tick(1000);
  }
  const { rows, reason } = group[0].last("end");
  assert.equal(reason, "time");
  assert.deepEqual(rows.map(r => r.ms), [105000, 105000, 0]);
  assert.equal(rows[2].id, it);
  assert.ok(rows[0].n > rows[1].n);
  assert.equal(games.rooms.size, 0);
  assert.equal(games.peers.size, 0);
});

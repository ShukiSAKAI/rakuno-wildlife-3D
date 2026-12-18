import test from "node:test";
import assert from "node:assert/strict";

test("画面の復帰、遅れて届く音声中断、再生位置が止まる場合を区別する", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const events = new EventTarget();
  globalThis.document = events;
  globalThis.addEventListener = events.addEventListener.bind(events);
  const fire = type => events.dispatchEvent(new Event(type));
  const session = { type: "auto" };
  Object.defineProperty(globalThis, "navigator", { value: { audioSession: session }, configurable: true });
  const created = [];
  let finishSuspend;
  globalThis.window = { AudioContext: class {
    constructor() { created.push(session.type); }
    state = "running";
    currentTime = 0;
    sampleRate = 48000;
    async suspend() {
      if (this.delay) await new Promise(resolve => { finishSuspend = resolve; });
      this.state = "suspended";
    }
    async resume() {
      if (this.blocked) throw new Error("操作が必要");
      this.state = "running";
    }
    async close() { this.state = "closed"; }
    createGain() {
      return { gain: {
        value:1, ramps:[],
        cancelAndHoldAtTime() {},
        setValueAtTime(value) { this.value=value; },
        linearRampToValueAtTime(value, end) {
          this.value=value;
          this.ramps.push([value,end]);
        }
      }, connect(){} };
    }
    createBuffer() { return {}; }
    createBufferSource() { return {connect(){}, start(){}}; }
  }};
  const s = await import("../src/audio/sounds.js");
  const wait = async ms => {
    t.mock.timers.tick(ms);
    await new Promise(resolve => setImmediate(resolve));
  };

  fire("focus");
  fire("pointerdown");
  assert.deepEqual(created, []);
  s.enableGameAudio(true, true);
  s.activateAudio();
  const { ctx, out } = s.getAudio();
  assert.deepEqual(created, ["ambient"]);

  // 一瞬で画面が戻ったときはフェードを反転し、遅れて休止しない。
  fire("pagehide");
  assert.deepEqual(out.gain.ramps, [[0,.022]]);
  await wait(25);
  assert.equal(ctx.state, "running");
  fire("pageshow");
  await wait(100);
  assert.equal(ctx.state, "running");
  assert.deepEqual(out.gain.ramps.at(-1), [1,.055]);

  // 戻った後で休止の処理が終わる場合も無音にしない。
  ctx.delay = true;
  fire("pagehide");
  fire("focus");
  assert.equal(out.gain.value, 0);
  await wait(90);
  assert.equal(session.type, "ambient");
  fire("pageshow");
  finishSuspend();
  await wait(0);
  assert.equal(ctx.state, "running");
  assert.equal(out.gain.value, 1);
  assert.equal(session.type, "ambient");
  ctx.delay = false;

  ctx.state = "interrupted";
  ctx.onstatechange();
  await wait(450);
  assert.equal(ctx.state, "running");
  ctx.currentTime++;
  await wait(950);
  assert.ok(!s.audioPaused());

  fire("freeze");
  fire("focus");
  await wait(90);
  assert.equal(ctx.state, "suspended");
  assert.equal(s.getSfxOutput(), null);
  fire("resume");
  await wait(450);
  await wait(950);
  assert.ok(!s.audioPaused());
  assert.equal(ctx.state, "closed");
  const restored = s.getAudio().ctx;
  assert.ok(s.currentAudio(restored) && !s.currentAudio(ctx));
  assert.deepEqual(created, ["ambient", "ambient"]);
  restored.currentTime++;
  await wait(500);
  assert.ok(!s.audioPaused());
  s.enableGameAudio(true);
  assert.equal(session.type, "playback");
  fire("pagehide");
  await wait(2000);
  assert.equal(restored.state, "suspended");
  assert.equal(session.type, "auto");
  await restored.close();
  fire("pageshow");
  assert.deepEqual(created, ["ambient", "ambient", "playback"]);
  assert.ok(!s.audioPaused());

  // 自動再開が拒否されたら、次に触れた時点で同じ出力のまま再開する。
  const last = s.getAudio().ctx;
  document.hidden = true;
  fire("visibilitychange");
  await wait(100);
  last.blocked = true;
  document.hidden = false;
  fire("visibilitychange");
  await wait(450);
  await wait(950);
  assert.ok(s.audioPaused());
  last.blocked = false;
  fire("touchend");
  assert.equal(last.state, "running");
  assert.equal(created.length, 3);
});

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
    async resume() { this.state = "running"; }
    async close() { this.state = "closed"; }
    createGain() { return { gain:{value:1}, connect(){} }; }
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

  // 戻った後で休止の処理が終わる場合も無音にしない。
  ctx.delay = true;
  fire("pagehide");
  fire("focus");
  assert.equal(out.gain.value, 0);
  assert.equal(session.type, "auto");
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
  assert.equal(ctx.state, "suspended");
  assert.equal(s.getSfxOutput(), null);
  fire("resume");
  await wait(450);
  await wait(950);
  assert.ok(s.audioPaused());
  fire("pointerdown");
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
});

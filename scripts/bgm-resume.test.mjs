import test from "node:test";
import assert from "node:assert/strict";

// 実際の曲の合成まで通し、出力と通信だけを置き換える。
test("音の中断から復帰でき、配信がなくても曲をつなぎ、オフでは止める", async () => {
  const listeners = new EventTarget();
  const sources = [];
  let context;
  globalThis.location = new URL("http://localhost/");
  globalThis.document = listeners;
  globalThis.addEventListener = listeners.addEventListener.bind(listeners);
  globalThis.fetch = async () => ({status:404});
  globalThis.window = { AudioContext: class {
    constructor() { context = this; }
    state = "suspended";
    sampleRate = 48000;
    currentTime = 0;
    async suspend() { this.state = "suspended"; }
    async resume() { this.state = "running"; }
    createGain() { return { gain:{setTargetAtTime(){}}, connect(){} }; }
    createBuffer(n, length) { return { length, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
      return {
        connect: node => node,
        start() { sources.push(this); },
        stop() { this.stopped = true; },
      };
    }
  }};
  const { createBgm } = await import("../src/audio/bgm.js");
  const music = createBgm();
  const update = (mode, intro=false) => music.update("spring", "clear", 12, false, mode, intro);
  const sound = await import("../src/audio/sounds.js");
  music.start();
  sound.playWhistle();
  assert.equal(context,undefined);
  sound.enableGameAudio(true);
  music.start();
  update("off", true);
  assert.deepEqual(sources.map(s => s.buffer.length), [1]);
  update("auto", true);
  const theme = sources.at(-1);
  assert.ok(theme.loop && theme.buffer.length > 1);
  for(const [hide,show] of [["visibilitychange","visibilitychange"],["pagehide","pageshow"]]){
    listeners.hidden=hide==="visibilitychange";
    listeners.dispatchEvent(new Event(hide));
    listeners.dispatchEvent(new Event("focus"));
    assert.equal(context.state,"suspended");
    assert.equal(sound.getSfxOutput(),null);
    listeners.hidden=false;
    listeners.dispatchEvent(new Event(show));
    assert.equal(context.state,"running");
  }
  sound.enableGameAudio(false);
  listeners.dispatchEvent(new Event("pointerdown"));
  music.start();
  assert.equal(context.state,"suspended");
  sound.enableGameAudio(true);
  context.state = "interrupted";
  assert.ok(music.paused);
  listeners.dispatchEvent(new Event("pointerup"));
  assert.equal(music.paused, false);
  update("auto");
  await new Promise(resolve => setImmediate(resolve));
  update("auto");
  assert.equal(theme.stopped, undefined);
  assert.equal(sources.length, 2);
  update("off");
  assert.ok(theme.stopped);
  update("auto");
  assert.ok(sources.at(-1).loop && sources.length === 3);

  // 自分の音楽に切り替えると曲だけが止まり、次の更新でも鳴り出さない。
  music.setEnabled(false);
  sound.enableGameAudio(true, true);
  music.start();
  update("auto", true);
  assert.equal(sources.length, 3);
  assert.ok(sources.at(-1).stopped);
  assert.ok(sound.getSfxOutput());
  sound.setSfxVolume(0);
  listeners.dispatchEvent(new Event("pageshow"));
  assert.equal(sound.getSfxOutput(), null);
  assert.equal(context.state, "suspended");
  sound.setSfxVolume(.75);
  assert.equal(context.state, "running");
  assert.ok(sound.getSfxOutput().gain.value > 0);
  music.setEnabled(true);
  sound.enableGameAudio(true);
  music.start();
  update("auto", true);
  assert.ok(sources.at(-1).loop && sources.length === 4);
  const first=sources.at(-1);
  const ceremony=()=>music.update("spring","clear",12,false,"auto",false,true);
  ceremony();
  const end=sources.at(-1);
  assert.equal(first.stopped,true);
  assert.equal(end.buffer.length,48*24000);
  ceremony();
  assert.equal(sources.at(-1),end);
  update("auto");
  assert.equal(end.stopped,true);
  const normal=sources.at(-1);
  assert.equal(normal.buffer.length,32*24000);
  music.setEnabled(false);
  ceremony();
  assert.equal(sources.at(-1),normal);
  assert.ok(normal.stopped);
});

import test from "node:test";
import assert from "node:assert/strict";

// Web Audio と通信を置き換え、選曲・予約・復帰を本編のコードで試す。
test("音の中断から復帰でき、配信がなくても曲をつなぎ、オフでは止める", async () => {
  const listeners = new EventTarget();
  const sources = [];
  let context;
  globalThis.location = new URL("http://localhost/");
  globalThis.document = listeners;
  globalThis.addEventListener = listeners.addEventListener.bind(listeners);
  // 出力を絞ってから85ms後に休止する。
  const afterFade = () => new Promise(resolve => setTimeout(resolve, 100));
  const requests = [];
  let offline = true;
  const flush = () => new Promise(resolve => setImmediate(resolve));
  globalThis.fetch = async url => {
    requests.push(url.pathname);
    return offline ? {status:404} : {ok:true, arrayBuffer:async()=>new ArrayBuffer(4)};
  };
  globalThis.window = { AudioContext: class {
    constructor() { context = this; }
    state = "suspended";
    sampleRate = 48000;
    currentTime = 0;
    async suspend() { this.state = "suspended"; }
    async resume() { this.state = "running"; }
    createGain() {
      return { gain:{setTargetAtTime(v){this.value=v;}, setValueAtTime(){}, linearRampToValueAtTime(){}, cancelScheduledValues(){}}, connect(node){this.output=node;return node;} };
    }
    async decodeAudioData(bytes) {
      const data = new Float32Array(2400).fill(.1);
      return { numberOfChannels:1, sampleRate:100, length:data.length, getChannelData:()=>data, excerpt:bytes.byteLength>4 };
    }
    createBuffer(n, length) { return { length, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
      return {
        connect(node) {this.node=node;return node;},
        start(time) { this.startAt=time; sources.push(this); },
        stop(time) { this.stopAt=time; this.stopped = true; },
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
  await flush();
  assert.match(requests.at(-1),/assets\/music\/N01[.]mp3$/);
  assert.equal(music.fallback,true);
  assert.equal(music.playing,"p001");
  const theme = sources.at(-1);
  assert.ok(theme.buffer.excerpt);
  assert.ok(theme.loop && theme.buffer.length > 1);
  for(const [hide,show] of [["visibilitychange","visibilitychange"],["pagehide","pageshow"]]){
    listeners.hidden=hide==="visibilitychange";
    listeners.dispatchEvent(new Event(hide));
    listeners.dispatchEvent(new Event("focus"));
    await afterFade();
    assert.equal(context.state,"suspended");
    assert.equal(sound.getSfxOutput(),null);
    listeners.hidden=false;
    listeners.dispatchEvent(new Event(show));
    assert.equal(context.state,"running");
  }
  sound.enableGameAudio(false);
  listeners.dispatchEvent(new Event("pointerdown"));
  music.start();
  await afterFade();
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
  await flush();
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
  await afterFade();
  assert.equal(context.state, "suspended");
  sound.setSfxVolume(.75);
  assert.equal(context.state, "running");
  assert.ok(sound.getSfxOutput().gain.value > 0);
  music.setEnabled(true);
  sound.enableGameAudio(true);
  music.start();
  update("auto", true);
  await flush();
  assert.ok(sources.at(-1).loop && sources.length === 4);
  const first=sources.at(-1);
  const ceremony=()=>music.update("spring","clear",12,false,"auto",false,true);
  offline=false;
  ceremony();
  await flush();
  const end=sources.at(-1);
  assert.equal(first.stopped,true);
  assert.equal(music.playing,"H05");
  assert.equal(end.buffer.excerpt,false);
  ceremony();
  assert.equal(sources.at(-1),end);
  update("auto");
  await flush();
  assert.equal(end.stopped,true);
  const normal=sources.at(-1);
  assert.equal(normal.loop,false);
  // 曲の終わり8秒前に通信が切れても、終端に短縮版を予約する。
  offline=true;
  context.currentTime=17;
  update("auto");
  await flush();
  assert.equal(sources.at(-1).startAt,normal.stopAt);
  assert.ok(sources.at(-1).buffer.excerpt);
  context.currentTime=24;
  update("auto");
  assert.equal(music.fallback,true);
  offline=false;
  update("N02old");
  await flush();
  assert.equal(music.playing,"N02old");
  assert.equal(music.fallback,false);
  const chosen=sources.at(-1);
  assert.ok(chosen.loop && chosen.loopEnd>chosen.loopStart);
  const output = chosen.node.output.gain;
  music.setLevel(.5);
  assert.equal(output.value, .88 * .5);
  music.update("winter","snow",1,true,"N02old");
  assert.equal(output.value, .55 * .5);
  update("N02old");
  assert.equal(output.value, .88 * .5);
  await flush();
  assert.equal(sources.at(-1),chosen);
  assert.ok(requests.every(path=>/\/assets\/music\/[A-Za-z0-9]+[.]mp3$/.test(path)));
  // 再生を止めたあと、遅れて読み込めた曲が鳴り始めない。
  update("p003");
  update("off");
  await flush();
  assert.equal(music.playing,null);
  assert.equal(sources.at(-1),chosen);
  update("auto");
  await flush();
  const last=sources.at(-1);
  music.setEnabled(false);
  ceremony();
  assert.equal(sources.at(-1),last);
  assert.ok(last.stopped);
});

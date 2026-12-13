import { test } from "node:test";
import assert from "node:assert/strict";
import { createTagSounds } from "../src/games/tag/tag-sounds.js";

// 音量の出口だけを模擬し、音の波形と予約はゲームと同じ処理で作る。
function setup() {
  const voices = [], buffers = [];
  const ctx = {
    currentTime: 0,
    createBuffer(channels, size) {
      const data = Array.from({length:channels}, () => new Float32Array(size));
      buffers.push(data);
      return { getChannelData: i => data[i] };
    },
    createBufferSource() {
      const voice = {
        context:ctx,
        playbackRate:{
          setValueAtTime(v) { voice.pitch = v; },
          exponentialRampToValueAtTime(v) { voice.endPitch = v; },
        },
        start(t) { voice.at = t; voices.push(voice); },
        stop(t) { voice.stopAt = t; },
        connect(node) { voice.gain = node.gain; return node; },
        disconnect() {},
      };
      return voice;
    },
    createGain() {
      return {gain:{setTargetAtTime(v) { this.value = v; }},connect(node) { assert.equal(node, out); },disconnect() {}};
    },
  };
  const out={context:ctx};
  const sound=createTagSounds(()=>out);
  return {ctx,sound,voices,buffers};
}

test("鬼と逃げる側は違う合図。楽器は次の試合も再利用する", () => {
  const {ctx,sound,voices,buffers}=setup();
  sound.play("it");
  const instruments=buffers.length;
  const melody=voices.map(v=>v.pitch);
  assert.ok(instruments && melody.length>1);
  assert.ok(buffers.flat().every(data=>data.every(Number.isFinite) && data.some(x=>Math.abs(x)>.01)));
  sound.stop();
  assert.ok(voices.every(v=>v.gain.value===0 && v.stopAt<.05));
  ctx.currentTime=1;
  sound.play("escape");
  assert.notDeepEqual(voices.slice(melody.length).map(v=>v.pitch),melody);
  assert.equal(buffers.length,instruments);
});

test("同時に拾った札は一度だけ鳴り、続けて拾うと旋律が進む。間が空いたら最初の音に戻る", () => {
  const {ctx,sound,voices}=setup();
  function take(t) {
    ctx.currentTime=t;
    const start=voices.length;
    sound.play("collect");
    return voices.slice(start).map(v=>v.pitch);
  }
  const first=take(0);
  assert.deepEqual(take(.01),[]);
  assert.notDeepEqual(take(.4),first);
  assert.deepEqual(take(4),first);
});

test("長押しの間は音を連打しない。糸が掛かった瞬間にだけ引く音が鳴る", () => {
  const {ctx,sound,voices}=setup();
  sound.motion({grounded:true});
  sound.motion({grounded:true,boosting:true});
  const n=voices.length;
  assert.ok(n>0);
  ctx.currentTime=1;
  sound.motion({grounded:true,boosting:true});
  assert.equal(voices.length,n);
  sound.motion({grounded:false,hooked:true,vy:7});
  const hooked=voices.length;
  assert.ok(hooked>n);
  ctx.currentTime=2;
  sound.motion({grounded:false,hooked:true,vy:15});
  assert.equal(voices.length,hooked);
  sound.stop();
  assert.ok(voices.every(v=>v.stopAt>2 && v.stopAt<2.05));
});

test("急襲中の風音は一度だけ。ジャンプ解放では別の旋律が鳴る", () => {
  const {ctx,sound,voices}=setup();
  sound.motion({grounded:true});
  sound.motion({grounded:true,swooping:true});
  const wind=voices.map(v=>v.pitch);
  assert.ok(wind.length>1);
  ctx.currentTime=.3;
  sound.motion({grounded:true,swooping:true});
  assert.equal(voices.length,wind.length);
  ctx.currentTime=1;
  sound.play("unlock");
  const unlock=voices.slice(wind.length).map(v=>v.pitch);
  assert.ok(unlock.length>1);
  assert.notDeepEqual(unlock,wind);
});

test("消音中は楽器を作らず無音で遊べる", () => {
  const sound=createTagSounds(()=>null);
  assert.equal(sound.ready(),null);
  sound.play("gather");
  sound.motion({grounded:true});
  sound.motion({grounded:false,vy:8});
  sound.stop();
});

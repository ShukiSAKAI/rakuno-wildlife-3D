import test from "node:test";
import assert from "node:assert/strict";
import { openingScore } from "../src/shiori/shiori-music.js";

test("導入曲は映像の後も続き、左右とも音割れや周回時の段差がない", () => {
  const samples = [];
  const ctx = {
    createBuffer(channels, length, sampleRate) {
      for (let i = 0; i < channels; i++) samples.push(new Float32Array(length));
      return { duration: length / sampleRate, sampleRate, getChannelData: i => samples[i] };
    },
  };
  const score = openingScore(ctx);
  assert.equal(score.duration, 32);
  assert.equal(samples.length, 2);
  for (const data of samples) {
    assert.ok(Math.abs(data[0] - data.at(-1)) < .002);
    for (let second = 0; second < score.duration; second++) {
      const start = second * score.sampleRate;
      let peak = 0, power = 0;
      for (const v of data.subarray(start, start + score.sampleRate)) {
        peak = Math.max(peak, Math.abs(v));
        power += v * v;
      }
      assert.ok(peak < 1, `${second}秒目の音が大きすぎる`);
      assert.ok(Math.sqrt(power / score.sampleRate) > .005, `${second}秒目に音が途切れる`);
    }
  }
  assert.notDeepEqual(samples[0], samples[1]);
});

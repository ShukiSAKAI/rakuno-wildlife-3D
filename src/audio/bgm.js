import { activateAudio, getAudio, audioAllowed, currentAudio } from "./sounds.js";
import { validChoice, PLAYLISTS, chooseScene } from "./music-library.js";
import { birchExcerpt } from "./birch-excerpt.js";

const FADE = 0.65;
const LOOKAHEAD = 8;

// 再生する曲の実効値（RMS）を32サンプルおきに測り、音量をそろえる。
function trackGain(channels, start, end) {
  let power = 0, count = 0;
  for (const data of channels) {
    for (let i = start; i < end; i += 32) {
      power += data[i] * data[i];
      count++;
    }
  }
  // 静かな曲も約2倍まで。曲中の強弱は保つ。
  return power ? Math.min(1.9, .108 / Math.sqrt(power / count)) : 1;
}

function prepareTrack(buffer, loop) {
  const rate = buffer.sampleRate;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  let start = 0, end = buffer.length;
  const audible = (i) => channels.some((samples) => Math.abs(samples[i]) > 0.002);
  while (start < end && !audible(start)) start++;
  while (end > start && !audible(end - 1)) end--;
  if (start === end) return { start: 0, loopStart: 0, end: buffer.duration, gain: 1 };
  const fade = loop ? Math.floor(Math.min(2.5 * rate, (end - start) / 4)) : 0;
  if (fade) {
    for (const samples of channels) {
      for (let i = 0; i < fade; i++) {
        const blend = (i + 1) / fade;
        const tail = end - fade + i;
        samples[tail] = samples[tail] * (1 - blend) + samples[start + i] * blend;
      }
    }
  }
  return { start: start / rate, loopStart: (start + fade) / rate, end: end / rate, gain: trackGain(channels, start, end) };
}

export function createBgm() {
  const queues = new Map();
  let ctx, volume, current, next, pending, ducked = false, level = 1, enabled = true;
  const mixLevel = () => (ducked ? .55 : .88) * level;
  let retryAt = 0, failedMode;

  function pick(scene) {
    let queue = queues.get(scene);
    if (!queue?.length) {
      let previous;
      try { previous = localStorage.getItem("rakuno-bgm-last-" + scene); } catch {}
      queue = [...PLAYLISTS[scene]];
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue[0] === (current?.track ?? previous)) queue.push(queue.shift());
      queues.set(scene, queue);
    }
    return queue.shift();
  }

  function cancelPending() {
    pending?.controller.abort();
    pending = null;
    next?.source.stop();
    next = null;
  }
  function fadeOut() {
    if (!current) return;
    const now = ctx.currentTime, param = current.gain.gain;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      const value = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(value, now);
    }
    param.linearRampToValueAtTime(0, now + FADE);
    current.source.stop(now + FADE);
    current = null;
  }
  function release() {
    cancelPending();
    volume?.disconnect?.();
    current?.source.stop();
    current = volume = ctx = null;
    failedMode = null;
    ducked = false;
  }

  function play(buffer, track, mode, scene, fallback) {
    const loop = fallback || !scene || PLAYLISTS[scene].length === 1;
    const range = prepareTrack(buffer, loop);
    const now = ctx.currentTime;
    const queued = current?.mode === mode && Number.isFinite(current.end) && current.end > now;
    const start = queued ? current.end : now;
    if (!queued) fadeOut();
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.loopStart = range.loopStart;
    source.loopEnd = range.end;
    const end = loop ? Infinity : start + range.end - range.start;
    const fade = Math.min(FADE, (end - start) / 2);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(range.gain, start + fade);
    if (!loop) {
      gain.gain.setValueAtTime(range.gain, end - fade);
      gain.gain.linearRampToValueAtTime(0, end);
    }
    source.connect(gain).connect(volume);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(start, range.start);
    if (!loop) source.stop(end);
    const voice = { track, mode, source, gain, start, end, fallback };
    if (queued) next = voice;
    else current = voice;
    if (scene && !fallback) {
      try { localStorage.setItem("rakuno-bgm-last-" + scene, track); } catch {}
    }
  }

  async function switchTrack(request) {
    const { track, scene, mode, controller } = request;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const url = new URL("../../assets/music/" + track + ".mp3", import.meta.url);
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("BGM: " + response.status);
      const bytes = await response.arrayBuffer();
      if (pending !== request) return;
      const buffer = await ctx.decodeAudioData(bytes);
      if (pending !== request) return;
      failedMode = null;
      play(buffer, track, mode, scene, false);
    } catch {
      if (pending !== request) return;
      failedMode = mode;
      retryAt = performance.now() + 15000;
      // 再生中の曲は最後まで聴ける。通信が戻るまでは同梱した抜粋を繰り返す。
      if (current?.fallback) {
        current.mode = mode;
        return;
      }
      try {
        const bytes = Uint8Array.from(atob(birchExcerpt), c => c.charCodeAt(0));
        const buffer = await ctx.decodeAudioData(bytes.buffer);
        if (pending === request) play(buffer, "p001", mode, scene, true);
      } catch (err) {
        if (pending === request) console.warn("BGM:", err);
      }
    } finally {
      clearTimeout(timeout);
      if (pending === request) pending = null;
    }
  }

  return {
    setEnabled(on) {
      enabled = on;
      if (!enabled) release();
    },
    // BGM の音量（0〜1。設定で変える）
    setLevel(v) { level = v; if (volume) volume.gain.setTargetAtTime(mixLevel(), ctx.currentTime, 0.1); },
    start() {
      if (!enabled || !audioAllowed()) return;
      if (ctx && !currentAudio(ctx)) release();
      if (new URLSearchParams(location.search).get("bgm") === "off") return;
      if (!(window.AudioContext || window.webkitAudioContext)) return;
      let audio;
      try {
        activateAudio();
        if (ctx) return;
        audio = getAudio();
      } catch { return; }
      ctx = audio.ctx;
      volume = ctx.createGain();
      volume.gain.value = mixLevel();
      volume.connect(audio.out);
    },
    get paused() { return audioAllowed() && !!ctx && ctx.state !== "running"; },
    get playing() {
      return current && ctx.currentTime < current.end ? current.track : null;
    },
    get fallback() { return !!current?.fallback; },
    update(season, weather, hour, talking, choice, firstMeeting = false, ending = false, activity = "") {
      if (!enabled || !ctx || !audioAllowed()) return;
      if (!currentAudio(ctx)) {
        this.start();
        if (!ctx) return;
      }
      if (next && next.start <= ctx.currentTime) {
        current = next;
        next = null;
      }
      if (choice === "off") {
        cancelPending();
        fadeOut();
        failedMode = null;
        return;
      }
      if (ducked !== talking) {
        ducked = talking;
        volume.gain.setTargetAtTime(mixLevel(), ctx.currentTime, 0.14);
      }
      const auto = validChoice(choice) === "auto";
      const scene = auto ? chooseScene(season, weather, hour,
        ending ? "ending" : firstMeeting ? "opening" : activity) : null;
      const mode = scene || choice;
      if ((pending && pending.mode !== mode) || (next && next.mode !== mode)) cancelPending();
      if (pending || next) return;
      if (current?.mode === mode && !current.fallback && current.end - ctx.currentTime > LOOKAHEAD) return;
      if (failedMode === mode && performance.now() < retryAt) return;
      pending = { track: auto ? pick(scene) : choice, scene, mode, controller: new AbortController() };
      void switchTrack(pending);
    },
  };
}

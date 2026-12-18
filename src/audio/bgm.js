import { activateAudio, getAudio, audioAllowed, currentAudio } from "./sounds.js";
import { openingScore, endingScore } from "../shiori/shiori-music.js";

export const BGM_TITLES = {
  weekend: "陽気な週末",
  birds: "小鳥たちの遊び時間",
  chicks: "ひよこの冒険",
  summer: "2つの世界、2つの夏",
  scenery: "遠くの景色",
  memories: "何年経っても",
  sea: "母なる海へ",
  quiet: "静かな夜長に",
  cooking: "るんるんしたごしらえ",
  adventure: "きみだけのぼうけん",
  rain: "秋雨と共に",
  fog: "霧雨の森",
  snow: "Snowflake Chocolates",
  seaside: "Calming seaside",
};

const TRACKS = {
  walk: ["weekend", "birds", "chicks", "summer", "scenery", "memories", "adventure", "seaside"],
  spring: ["weekend", "birds"],
  summer: ["chicks", "summer"],
  autumn: ["scenery", "memories"],
  winter: ["sea", "quiet"],
  rain: ["rain", "seaside", "fog"],
  snow: ["snow", "sea", "quiet"],
  fog: ["fog", "rain", "seaside"],
  night: ["quiet", "sea", "seaside"],
};
const FADE = 0.65;
const LOOKAHEAD = 8;
const PUBLISHED_ORIGIN = "https://shukisakai.github.io";
const PUBLISHED_PLAYBACK = "https://rakuno-campus-bgm.parus-exuvia.workers.dev/playback.json";

// 再生する曲の実効値（RMS）を32サンプルおきに測り、導入曲と同程度にそろえる。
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
  const unavailable = new Set();
  let ctx, volume, current, requested, ducked = false, level = 1, enabled = true;
  const mixLevel = () => (ducked ? .55 : .88) * level;
  let retryAt = 0, playback, unconfigured = false;
  let opening, waitingSince = null;
  function setScore(kind) {
    if ((opening?.kind || "") === kind) return;
    const t = ctx.currentTime;
    if (opening) {
      const { gain, source } = opening;
      gain.gain.setTargetAtTime(0, t, .18);
      source.stop(t + 1);
      opening = null;
    }
    if (!kind) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = kind==="ending" ? endingScore(ctx) : openingScore(ctx);
    source.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, .10);
    source.connect(gain).connect(volume);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
    opening = { source, gain, kind };
  }

  async function loadPlayback() {
    const configUrl = location.origin === PUBLISHED_ORIGIN
      ? new URL(PUBLISHED_PLAYBACK)
      : new URL("../../assets/bgm/playback.json", import.meta.url);
    const response = await fetch(configUrl);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`BGM: ${response.status}`);
    const config = await response.json();
    const key = await crypto.subtle.importKey(
      "raw", Uint8Array.from(atob(config.key), (char) => char.charCodeAt(0)),
      "AES-GCM", false, ["decrypt"],
    );
    return { key, base: new URL(config.baseUrl ?? "./encrypted/", configUrl) };
  }

  function pick(scene) {
    let queue = queues.get(scene)?.filter((track) => !unavailable.has(track));
    const key = `rakuno-bgm-last-${scene}`;
    if (!queue?.length) {
      let previous;
      try { previous = localStorage.getItem(key); } catch {}
      queue = TRACKS[scene].filter((track) => !unavailable.has(track));
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue[0] === (current?.track ?? previous)) queue.push(queue.shift());
    }
    const track = queue.shift();
    queues.set(scene, queue);
    return track;
  }

  function release() {
    // 先読みした曲や切り替え中の曲も、効果音の出力には残さない。
    requested = null;
    volume?.disconnect?.();
    for (const voice of [opening, current, current?.previous]) voice?.source.stop();
    current = opening = volume = ctx = null;
    waitingSince = null;
    ducked = false;
  }
  async function switchTrack(request) {
    const { track, scene, after } = request;
    try {
      const config = await (playback ??= loadPlayback().catch((error) => { playback = null; throw error; }));
      if (!config) { unconfigured = true; return; }
      if (requested !== request) return;
      const response = await fetch(new URL(`${track}.bgm.enc`, config.base));
      if (response.status === 404) {
        unavailable.add(track);
        if (requested === request) requested = null;
        return;
      }
      if (!response.ok) throw new Error(`BGM: ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const audio = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, config.key, bytes.subarray(12));
      if (requested !== request) return;
      const buffer = await ctx.decodeAudioData(audio);
      if (requested !== request) return;
      const loop = !scene;
      const range = prepareTrack(buffer, loop);
      const now = ctx.currentTime;
      let start = after ? Math.max(now, after.end) : now;
      let old = after ? null : current;
      if (old?.previous && old.start > now) {
        old.source.stop(now);
        old = old.previous;
      }
      if (old && now < old.end) {
        const level = Math.min(1, Math.max(0, (now - old.start) / FADE), (old.end - now) / FADE);
        start = level > 0 ? Math.min(now + FADE, old.end) : Math.max(now, old.start);
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(level * old.scale, now);
        if (level > 0) old.gain.gain.linearRampToValueAtTime(0, start);
        old.source.stop(start);
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = loop;
      source.loopStart = range.loopStart;
      source.loopEnd = range.end;
      const end = loop ? Infinity : start + range.end - range.start;
      const fade = loop ? FADE : Math.min(FADE, (end - start) / 2);
      gain.gain.setValueAtTime(0, now);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(range.gain, start + fade);
      if (!loop) {
        gain.gain.setValueAtTime(range.gain, end - fade);
        gain.gain.linearRampToValueAtTime(0, end);
      }
      source.connect(gain).connect(volume);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(start, range.start);
      if (!loop) {
        source.stop(end);
        try { localStorage.setItem(`rakuno-bgm-last-${scene}`, track); } catch {}
      }
      const previous = after && start > now ? { ...after, previous: null } : null;
      current = { track, source, gain, scale: range.gain, start, end, request, previous };
    } catch (error) {
      if (requested === request) { requested = null; retryAt = performance.now() + 15000; }
      console.warn("BGM:", error);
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
    update(season, weather, hour, talking, choice, firstMeeting = false, ending = false) {
      if (!enabled || !ctx || !audioAllowed()) return;
      if (!currentAudio(ctx)) {
        this.start();
        if (!ctx) return;
      }
      const sceneMusic = (firstMeeting || ending) && choice !== "off";
      // 配信が遅い・通信不可のときは端末で合成した曲をつなぎにする。
      const playing = current && ctx.currentTime < current.end;
      const offline = unconfigured || !globalThis.crypto?.subtle;
      if (playing || choice === "off") waitingSince = null;
      else waitingSince ??= performance.now();
      const waiting = offline || retryAt > performance.now() || performance.now() - waitingSince > 4000;
      const bridge=!playing && choice !== "off" && (waiting || !!opening);
      setScore(sceneMusic && ending ? "ending" : sceneMusic || bridge ? "opening" : "");
      if (sceneMusic || choice === "off") {
        // 導入曲・修了の曲や消音に切り替えるときは、通常の曲と読み込み中の予約を止める。
        if (current) {
          const now = ctx.currentTime;
          current.gain.gain.cancelScheduledValues(now);
          current.gain.gain.setTargetAtTime(0, now, 0.15);
          current.source.stop(now + 0.8);
          if (current.previous) current.previous.source?.stop(now + 0.8);
        }
        current = null;
        requested = null;
        return;
      }
      if (ducked !== talking) {
        ducked = talking;
        volume.gain.setTargetAtTime(mixLevel(), ctx.currentTime, 0.14);
      }
      if (offline) return;
      const night = hour >= 20 || hour < 5;
      const scene = ["rain", "snow", "fog"].includes(weather) ? weather : night ? "night" : season;
      const auto = !Object.hasOwn(BGM_TITLES, choice);
      const playlist = auto ? (Object.hasOwn(TRACKS, scene) ? scene : "walk") : null;
      const mode = auto ? playlist : choice;
      if (performance.now() < retryAt) return;
      if (requested?.mode !== mode && current?.request.mode === mode && ctx.currentTime < current.end) {
        requested = current.request;
      }
      const sameMode = requested?.mode === mode;
      const advance = auto && sameMode && current?.request === requested && current.end - ctx.currentTime <= LOOKAHEAD;
      if (sameMode && !advance) return;
      const track = auto ? pick(playlist) : choice;
      if (!track || unavailable.has(track)) return;
      requested = { track, scene: playlist, mode, after: advance ? current : null };
      void switchTrack(requested);
    },
  };
}

import { getAudio } from "./sounds.js";

const TRACKS = {
  spring: ["weekend", "birds"],
  summer: ["chicks", "summer"],
  autumn: ["scenery", "memories"],
  winter: ["sea", "quiet"],
  riding: ["cooking", "adventure", "chicks"],
  rain: ["rain", "seaside", "fog"],
  snow: ["snow", "sea", "quiet"],
  fog: ["fog", "rain", "seaside"],
  night: ["quiet", "sea", "seaside"],
};
const FADE = 0.65;
const PUBLISHED_ORIGIN = "https://shukisakai.github.io";
const PUBLISHED_PLAYBACK = "https://rakuno-campus-bgm.parus-exuvia.workers.dev/playback.json";

function prepareLoop(buffer) {
  const rate = buffer.sampleRate;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  let start = 0, end = buffer.length;
  const audible = (i) => channels.some((samples) => Math.abs(samples[i]) > 0.002);
  while (start < end && !audible(start)) start++;
  while (end > start && !audible(end - 1)) end--;
  const fade = Math.floor(Math.min(2.5 * rate, (end - start) / 4));
  if (fade < 1) return { start: 0, loopStart: 0, end: buffer.duration };
  for (const samples of channels) {
    for (let i = 0; i < fade; i++) {
      const blend = (i + 1) / fade;
      const tail = end - fade + i;
      samples[tail] = samples[tail] * (1 - blend) + samples[start + i] * blend;
    }
  }
  return { start: start / rate, loopStart: (start + fade) / rate, end: end / rate };
}

export function createBgm() {
  const selected = new Map();
  const unavailable = new Set();
  let ctx, volume, current, requested, ducked = false;
  let retryAt = 0, playback;

  async function loadPlayback() {
    const configUrl = location.origin === PUBLISHED_ORIGIN
      ? new URL(PUBLISHED_PLAYBACK)
      : new URL("./assets/bgm/playback.json", import.meta.url);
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
    if (selected.has(scene)) return selected.get(scene);
    const key = `rakuno-bgm-last-${scene}`;
    let previous;
    try { previous = localStorage.getItem(key); } catch {}
    const choices = TRACKS[scene].filter((track) => track !== previous);
    const track = choices[Math.floor(Math.random() * choices.length)];
    selected.set(scene, track);
    try { localStorage.setItem(key, track); } catch {}
    return track;
  }

  async function switchTrack(track) {
    try {
      const config = await (playback ??= loadPlayback().catch((error) => { playback = null; throw error; }));
      if (!config || requested !== track) return;
      const response = await fetch(new URL(`${track}.bgm.enc`, config.base));
      if (response.status === 404) {
        unavailable.add(track);
        return;
      }
      if (!response.ok) throw new Error(`BGM: ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const audio = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, config.key, bytes.subarray(12));
      const buffer = await ctx.decodeAudioData(audio);
      if (requested !== track || current?.track === track) return;
      const loop = prepareLoop(buffer);
      const now = ctx.currentTime;
      let start = now;
      if (current) {
        const old = current;
        const level = Math.min(1, Math.max(0, (now - old.start) / FADE));
        start = level > 0 ? now + FADE : Math.max(now, old.start);
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(level, now);
        if (level > 0) old.gain.gain.linearRampToValueAtTime(0, start);
        old.source.stop(start);
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loop.loopStart;
      source.loopEnd = loop.end;
      gain.gain.setValueAtTime(0, now);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(1, start + FADE);
      source.connect(gain).connect(volume);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(start, loop.start);
      current = { track, source, gain, start };
    } catch (error) {
      if (requested === track) { requested = null; retryAt = performance.now() + 15000; }
      console.warn("BGM:", error);
    }
  }

  return {
    start() {
      if (!globalThis.crypto?.subtle || new URLSearchParams(location.search).get("bgm") === "off") return;
      const audio = getAudio();
      if (ctx) return;
      ctx = audio.ctx;
      volume = ctx.createGain();
      volume.gain.value = 0.18;
      volume.connect(audio.out);
    },
    update(season, weather, hour, riding, talking) {
      if (!ctx) return;
      if (ducked !== talking) {
        ducked = talking;
        volume.gain.setTargetAtTime(ducked ? 0.11 : 0.18, ctx.currentTime, 0.14);
      }
      const night = hour >= 20 || hour < 5;
      const scene = riding ? "riding" : ["rain", "snow", "fog"].includes(weather) ? weather : night ? "night" : season;
      const track = pick(Object.hasOwn(TRACKS, scene) ? scene : "spring");
      if (track === requested || unavailable.has(track) || performance.now() < retryAt) return;
      requested = track;
      if (track !== current?.track) void switchTrack(track);
    },
  };
}

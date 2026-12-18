// 効果音。録音は使わず、ブラウザの Web Audio で音を合成する。
// ブラウザは、ユーザーがキーやボタンを押したあとでないと音を出さないので、呼び出しは操作の中から行う。
let ctx = null, out = null, sfx = null, sfxLevel = 1;
const SFX_GAIN = 1.85;
// タイトルで「遊ぶ」を押すまでは、操作音でも端末の音声出力を取得しない。
let enabled = false, personal = false, away = false, frozen = false;
let recoveryTimer, sleepTimer, muted = false, stalledAt = null, primed = false;
const stalled = () => stalledAt !== null && ctx.currentTime === stalledAt;
export const audioAllowed = () => enabled && !away && !frozen && !document.hidden && (!personal || sfxLevel > 0);
export const currentAudio = context => !!ctx && context === ctx && ctx.state !== "closed";
export const audioPaused = () => audioAllowed() && !!ctx && (stalled() || ctx.state !== "running");
function session(on) {
  // 自分の音楽を選んだときは、最初の効果音より前に他のアプリと混ぜる設定にする。
  const type = on ? (personal ? "ambient" : "playback") : "auto";
  try {
    const a = navigator.audioSession;
    if (a && a.type !== type) a.type = type;
  } catch { /* 端末の既定の出力を使う */ }
}
// 音声側の時計で音を絞る。画面が先に休止してもフェードは最後まで進む。
function fadeOutput(level, seconds) {
  const gain = out.gain, t = ctx.currentTime;
  if (!gain.linearRampToValueAtTime) {
    gain.value = level;
    return false;
  }
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
  else {
    const value = gain.value;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(value, t);
  }
  if (seconds) gain.linearRampToValueAtTime(level, t + seconds);
  else gain.setValueAtTime(level, t);
  return seconds > 0;
}
function silence() {
  clearTimeout(recoveryTimer);
  stalledAt = null;
  if (!ctx || ctx.state === "closed") return;
  if (muted) return;
  muted = true;
  const current = ctx;
  function park() {
    if (ctx !== current || !muted || current.state === "closed") return;
    // 先に出力を休止し、端末の出力モードを再生中に切り替えない。
    current.suspend().then(() => {
      if (ctx !== current) return;
      if (audioAllowed()) wake();
      else session(false);
    }, () => {});
  }
  // 音量がゼロの区間も再生し、圧縮器と端末の出力バッファに最後の音が残らないようにする。
  if (fadeOutput(0, current.state === "running" ? .022 : 0)) {
    sleepTimer = setTimeout(park, 85);
  } else park();
}
export function enableGameAudio(on, mix = false) {
  enabled = on && !!(window.AudioContext || window.webkitAudioContext);
  personal = mix;
  if (!audioAllowed()) silence();
  else wake();
}
// 設定した0％はモードを切り替えてもそのままにする。
export function setSfxVolume(v) {
  const was = sfxLevel;
  sfxLevel = v;
  if (sfx) sfx.gain.value = v * SFX_GAIN;
  if (enabled && personal && !!was !== !!v) v ? wake() : silence();
}
function audio() {
  if (!audioAllowed()) return null;
  if (!ctx || ctx.state === "closed") {
    session(true);
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    muted = false;
    primed = false;
    stalledAt = null;
    out = ctx.createGain();
    // 効果音と曲のピークが重なったところだけ抑える。音量設定は各経路で独立。
    if (ctx.createDynamicsCompressor) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -7;
      limiter.knee.value = 4;
      limiter.ratio.value = 16;
      limiter.attack.value = .002;
      limiter.release.value = .18;
      const trim = ctx.createGain();
      trim.gain.value = .83;
      out.connect(limiter).connect(trim).connect(ctx.destination);
    } else out.connect(ctx.destination);
    sfx = ctx.createGain();
    sfx.gain.value = sfxLevel * SFX_GAIN;
    sfx.connect(out);
    ctx.onstatechange = () => {
      if (ctx.state === "interrupted" && audioAllowed()) scheduleCheck();
    };
  }
  if (ctx.state !== "running" || muted) wake();
  return ctx;
}
function wake() {
  if (!audioAllowed() || !ctx || ctx.state === "closed") return;
  session(true);
  if (muted) {
    clearTimeout(sleepTimer);
    muted = false;
    fadeOutput(1, .055);
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
// 復帰直後は画面の表示と音声の再開が前後する。遅れて中断された場合と、
// running のまま再生位置が止まった場合を区別し、後者だけ出力をつなぎ直す。
function scheduleCheck(retry = true) {
  clearTimeout(recoveryTimer);
  const current = ctx, time = current.currentTime;
  recoveryTimer = setTimeout(() => {
    if (ctx !== current || !audioAllowed() || ctx.state === "closed") return;
    const frozenClock = ctx.state === "running" && ctx.currentTime === time;
    if (!frozenClock && ctx.state === "running") return;
    if (!retry) {
      if (frozenClock) {
        stalledAt = time;
        // 操作を待たずに再作成を一度だけ試す。許可されなければ次の入力で再開する。
        try { activateAudio(); } catch { /* 端末が再生を保留している */ }
      } else wake();
      return;
    }
    if (frozenClock) ctx.suspend().then(wake, wake);
    else wake();
    scheduleCheck(false);
  }, retry ? 420 : 900);
}
function restore() {
  if (!ctx || !audioAllowed()) return;
  if (ctx.state === "closed") {
    try { activateAudio(); } catch { return; }
  } else wake();
  scheduleCheck();
}
// タップ中に音の出力を始める。最初の描画や通信が終わるまで待たない。
export function activateAudio() {
  // 再開とつなぎ直しの両方で時計が止まっていた場合だけ作り直す。
  if (audioAllowed() && stalled()) {
    ctx.onstatechange = null;
    fadeOutput(0, 0);
    ctx.close().catch(() => {});
    ctx = null;
    stalledAt = null;
  }
  const context = audio();
  if (!context || (primed && context.state === "running")) return;
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, context.sampleRate);
  source.connect(out);
  source.onended = () => source.disconnect();
  source.start();
  primed = true;
}
function gesture() {
  if (!ctx || !audioAllowed()) return;
  if (!primed || stalled() || ctx.state === "closed") {
    activateAudio();
    scheduleCheck();
  } else if (ctx.state !== "running") wake();
}
addEventListener("focus", restore);
for (const type of ["pointerdown", "pointerup", "touchend", "keydown", "click"]) addEventListener(type, gesture, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return silence();
  // 端末によっては pageshow より先に表示が戻る。
  away = false;
  restore();
});
addEventListener("pagehide", () => { away = true; silence(); });
addEventListener("pageshow", () => { away = frozen = false; restore(); });
document.addEventListener("freeze", () => { frozen = true; silence(); });
document.addEventListener("resume", () => { frozen = false; restore(); });
// 録画用: 音の部品（AudioContext と、すべての音が通る出口）を渡す。BGM やナレーションを同じ経路で鳴らすため
export function getAudio() {
  if (!audio()) return null;
  return { ctx, out };
}
// 鬼ごっこでも散歩と同じ効果音の音量を使う。音を出せない端末でも遊べるようにする。
export function getSfxOutput() {
  if (!sfxLevel || !audioAllowed() || !(window.AudioContext || window.webkitAudioContext)) return null;
  try { audio(); return sfx; } catch { return null; }
}
// 録画用: 効果音を MediaStream としても取り出す
export function captureAudioStream() {
  if (!audio()) return null;
  const dest = ctx.createMediaStreamDestination();
  out.connect(dest);
  return dest.stream;
}

// 音量の山（立ち上がり → 保つ → 消える）
function envelope(g, t0, attack, hold, release, peak) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.setValueAtTime(peak, t0 + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
}

// 綴じた紙をなでる音と、短い木の響き。紙の音の波形は最初の一度だけ作る。
let paper, lastUi = -Infinity;
export function playUi(kind) {
  const sink = getSfxOutput();
  if (!sink) return;
  const at = ctx.currentTime;
  if (at - lastUi < .085) return;
  lastUi = at;
  const back = kind === "back";
  if (kind === "page" || back) {
    if (!paper) {
      paper = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*.16), ctx.sampleRate);
      const data = paper.getChannelData(0);
      for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
    }
    const page = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    page.buffer = paper;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(back ? 2600 : 900, at);
    filter.frequency.exponentialRampToValueAtTime(back ? 850 : 3200, at+.13);
    envelope(gain, at, .036, .012, .106, kind==="page"?.043:.059);
    page.connect(filter).connect(gain).connect(sink);
    page.start(at);
  }
  const note = (pitch, delay, level) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.setValueAtTime(pitch, at+delay);
    osc.frequency.exponentialRampToValueAtTime(pitch*.96, at+delay+.075);
    envelope(gain, at+delay, .004, .005, .115, level);
    osc.connect(gain).connect(sink);
    osc.start(at+delay);
    osc.stop(at+delay+.13);
  };
  note(back ? 392 : 523.25, 0, kind==="page"?.026:.042);
  if (kind === "open") note(783.99, .055, .028);
}

// 先輩の野帳を開く音、受け取る合図、散歩の練習。曲と共通のレ・ミ・ファ♯を使う。
export function playShiori(cue) {
  if (cue === "page" || cue === "back") return playUi(cue);
  const sink = getSfxOutput();
  if (!sink) return;
  const at = ctx.currentTime;
  const notes = {
    hello: [587.33, 739.99],
    gift: [440, 587.33, 659.25, 739.99],
    step: [493.88, 587.33],
    found: [587.33, 739.99, 880],
    leave: [739.99, 880, 1174.66],
    reply: [587.33],
  }[cue];
  notes.forEach((hz, i) => {
    const start = at + i * (cue === "gift" ? .115 : .085);
    const long = cue !== "reply" && i === notes.length - 1;
    const length = long ? .65 : .23;
    const gain = ctx.createGain();
    envelope(gain, start, .012, .023, length, cue === "reply" ? .029 : .058);
    gain.connect(sink);
    for (const multiple of [1, 2.006]) {
      const osc = ctx.createOscillator(), partial = ctx.createGain();
      partial.gain.value = multiple === 1 ? 1 : .16;
      osc.frequency.value = hz * multiple;
      osc.connect(partial).connect(gain);
      osc.start(start);
      osc.stop(start + length + .04);
    }
  });
}

// 指笛「ピューイ」: 高い音が上がって、少し下がる
export function playWhistle() {
  if (!audioAllowed() || !sfxLevel) return;
  const a = audio(), t = a.currentTime + 0.02;
  const o = a.createOscillator(), g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(2700, t + 0.28);
  o.frequency.setValueAtTime(2700, t + 0.34);
  o.frequency.exponentialRampToValueAtTime(2300, t + 0.62);
  // 息のゆらぎ（小さなビブラート）
  const lfo = a.createOscillator(), lg = a.createGain();
  lfo.frequency.value = 9; lg.gain.value = 25;
  lfo.connect(lg).connect(o.frequency);
  envelope(g, t, 0.04, 0.5, 0.12, 0.25);
  o.connect(g).connect(sfx);
  o.start(t); lfo.start(t);
  o.stop(t + 0.75); lfo.stop(t + 0.75);
}

// キツネを呼ぶ声「るーるるるる」: 口を閉じたハミングに近い音で、最初を長く、あとを短く刻む
export function playRururu() {
  if (!audioAllowed() || !sfxLevel) return;
  const a = audio();
  let t = a.currentTime + 0.03;
  const syllables = [[0.55, 1], [0.16, 0.97], [0.16, 0.97], [0.16, 0.95], [0.38, 0.9]];
  const base = 320; // 声の高さ (Hz)
  for (const [len, k] of syllables) {
    const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(base * k, t);
    o.frequency.linearRampToValueAtTime(base * k * 0.985, t + len);
    // 「る」らしく、こもった響きにする
    f.type = "bandpass"; f.frequency.value = 650; f.Q.value = 1.4;
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.frequency.value = 6; lg.gain.value = 4;
    lfo.connect(lg).connect(o.frequency);
    envelope(g, t, 0.03, len - 0.06, 0.06, 0.5);
    o.connect(f).connect(g).connect(sfx);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
    t += len + 0.04;
  }
}

// 自転車のベル「チリンチリン」: 高い金属の音を2回
export function playBell() {
  if (!audioAllowed() || !sfxLevel) return;
  const a = audio(), t0 = a.currentTime + 0.02;
  for (const dt of [0, 0.22]) {
    for (const [f, peak] of [[2350, 0.16], [3420, 0.08], [5100, 0.04]]) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(f, t0 + dt);
      g.gain.setValueAtTime(0.0001, t0 + dt);
      g.gain.exponentialRampToValueAtTime(peak, t0 + dt + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.5);
      o.connect(g).connect(sfx);
      o.start(t0 + dt); o.stop(t0 + dt + 0.55);
    }
  }
}

// クエストの「あたたかい・つめたい」: 近いほど高く、少し大きい短い音（strength 0〜1）
export function playPing(strength = 0.5) {
  if (!audioAllowed() || !sfxLevel) return;
  const a = audio(), t0 = a.currentTime + 0.01, k = Math.max(0, Math.min(1, strength));
  const o = a.createOscillator(), g = a.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(620 + 900 * k, t0);
  envelope(g, t0, 0.005, 0.02, 0.12, 0.03 + 0.09 * k);
  o.connect(g).connect(sfx);
  o.start(t0); o.stop(t0 + 0.2);
}

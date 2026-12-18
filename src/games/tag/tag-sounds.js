// 鬼ごっこ専用の音。短い楽器音を一度だけ作り、音程と間合いを変えて演奏する。
// 基準はレ。数字はそこからの半音数（0, 2, 4, 7, 9 がレ、ミ、ファ♯、ラ、シ）。
const RATE = 24000;
const TAU = 2 * Math.PI;
const lengths = { wood: .48, string: .92, glass: 1.15, paper: .32, wind: .54 };

function instrument(ctx, kind) {
  const pitched = kind !== "paper" && kind !== "wind";
  const sound = ctx.createBuffer(pitched ? 2 : 1, Math.round(RATE * lengths[kind]), RATE);
  const data = sound.getChannelData(0);
  let seed = 3417, low = 0, high = 0, breeze = 0;
  for (let i = 0; i < data.length; ++i) {
    const t = i / RATE;
    const decay = k => Math.exp(-t * k);
    // 低いざわめきと、紙の端が触れる細かい音を分ける。
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += .07 * (noise - low);
    high += .48 * (noise - high);
    breeze += .12 * (low - breeze);
    const grain = high - low;
    const x = TAU * 293.665 * t;
    let v;
    switch (kind) {
      case "wood": {
        // 木片を打った瞬間だけ高い倍音が立ち、そのあとに丸い響きが残る。
        const p = x + .36 * (1 - decay(160));
        v = .76 * Math.sin(p) * decay(14) + .24 * Math.sin(4.01*p) * decay(51)
          + .09 * Math.sin(7.68*p) * decay(90) + grain * .35 * decay(110);
        break;
      }
      case "string":
        v = (.54*Math.sin(x) + .18*Math.sin(1.004*x)) * decay(7)
          + .24*Math.sin(2.002*x)*decay(13) + .16*Math.sin(3.01*x)*decay(18)
          + .07*Math.sin(5.03*x)*decay(29) + grain*.23*decay(89);
        break;
      case "glass":
        // 二本の少しずれた響き。角の取れた小さな鈴にする。
        v = (.47*Math.sin(2*x) + .22*Math.sin(2.006*x)) * decay(5.1)
          + .18*Math.sin(5.36*x)*decay(11) + .08*Math.sin(8.19*x)*decay(19);
        break;
      case "paper":
        v = (.58*grain + .5*(low-breeze)) * (.55 + .45*Math.cos(TAU*(8*t + 7*t*t))) * decay(11);
        break;
      case "wind":
        v = (breeze*1.6 + (low-breeze)*.64) * Math.sin(Math.PI*i/data.length)**2;
        break;
    }
    const attack = kind === "glass" ? .007 : kind === "wood" ? .0016 : .003;
    data[i] = v * Math.min(1, t/attack, (data.length-i)/(RATE*.015));
  }
  if (pitched) {
    // 先に原音を写してから、左右で少し違う時刻に小さな響きを返す。
    const right = sound.getChannelData(1);
    right.set(data);
    for (let i=data.length-1; i>=331; i--) {
      data[i] += .16*right[i-331] + (i>=1253 ? .075*right[i-1253] : 0);
      right[i] += (i>=501 ? .15*right[i-501] : 0) + (i>=978 ? .08*right[i-978] : 0);
    }
  }
  return sound;
}

const tune = [0, 4, 7, 9, 12, 16, 14, 19];
const cooldown = { collect:.075, jump:.17, dash:.36, web:.2, glide:.65, dive:.45, land:.24 };

// 1試合分の演奏。結果や退出時には、余韻を含めて散歩側に持ち越さない。
export function createTagSounds(output) {
  const bank = new Map(), voices = new Set(), last = new Map();
  let combo = 0, quietUntil = 0, previous = null;
  function ready() {
    const out = output();
    if (!out || out.context.state === "closed") return null;
    if (!bank.size) for (const key in lengths) bank.set(key, instrument(out.context, key));
    return out;
  }

  function play(cue) {
    const out = ready();
    if (!out) return;
    const ctx = out.context, now = ctx.currentTime;
    const since = now - (last.get(cue) ?? -Infinity);
    if (since < (cooldown[cue] ?? 0)) return;
    last.set(cue, now);
    // 鬼の交代と同時に札を拾っても、役割の知らせを前に出す。
    const accent = cue === "it" || cue === "escape";
    if (accent) quietUntil = now + .6;
    const volume = !accent && now < quietUntil ? .36 : 1;
    function note(kind, key, at, level, slide = 0) {
      const src = ctx.createBufferSource(), amp = ctx.createGain();
      const start = now + .008 + at;
      src.buffer = bank.get(kind);
      const rate = 2 ** (key / 12);
      src.playbackRate.setValueAtTime(rate, start);
      if (slide) src.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (slide / 12), start + .19);
      amp.gain.value = volume * level;
      src.connect(amp).connect(out);
      const voice = { src, amp };
      voices.add(voice);
      src.onended = () => { voices.delete(voice); src.disconnect(); amp.disconnect(); };
      src.start(start);
    }
    const wood = (key, t, v) => note("wood", key, t, v);
    const pluck = (key, t, v, bend) => note("string", key, t, v, bend);
    const bell = (key, t, v) => note("glass", key, t, v);
    switch (cue) {
      case "tick":
        wood(0, 0, .11); note("paper", 3, 0, .055);
        break;
      case "gather":
        pluck(-5, 0, .14); wood(4, .075, .14); wood(7, .15, .15); bell(0, .225, .12);
        break;
      case "collect": {
        combo = since < 2.5 ? (combo+1) % tune.length : 0;
        const key = tune[combo];
        note("paper", 5, 0, .048);
        wood(key, 0, .155); bell(key-5, .054, .079);
        if (combo === 4 || combo === 7) bell(12, .143, .055);
        break;
      }
      case "special":
        pluck(0, 0, .12); bell(4, .09, .09); bell(7, .19, .09); bell(12, .32, .10);
        break;
      case "it":
        // 鬼は低い弦と木の音で、足取りのように二度刻む。
        pluck(-5, 0, .18); wood(7, .008, .128); wood(4, .102, .105);
        pluck(-12, .22, .21); wood(0, .228, .15); pluck(-5, .38, .118);
        break;
      case "escape":
        // 逃げる側は跳ね上がる三音と、少し遅れて返る鈴。
        pluck(4, 0, .14); wood(9, .076, .16); bell(0, .154, .135);
        bell(4, .29, .093); bell(0, .47, .038);
        break;
      case "web":
        pluck(-5, 0, .17, 14); note("wind", 6, .01, .11, 6); wood(12, .135, .079);
        break;
      case "unlock":
        pluck(0, 0, .11); pluck(7, .072, .097); bell(12, .148, .085);
        break;
      case "swoop":
        note("wind", -6, 0, .16, 12); pluck(-5, .018, .09, 12);
        note("wind", 4, .14, .12, -9); bell(7, .29, .046);
        break;
      case "dash":
        note("paper", -3, 0, .088); note("wind", 4, 0, .123, 7); wood(-5, .012, .108);
        pluck(0, .058, .054, 7);
        break;
      case "jump":
        wood(0, 0, .132); pluck(4, .012, .107, 8);
        break;
      case "flight":
        note("wind", 0, 0, .12, 6); pluck(2, 0, .09); pluck(7, .095, .085); bell(11, .21, .06);
        break;
      case "glide":
        note("wind", -4, 0, .081); note("paper", -9, .06, .06);
        break;
      case "dive":
        note("wind", 3, 0, .1, -6); pluck(7, 0, .079, -12);
        break;
      case "land":
        wood(-10, 0, .083); note("paper", -4, .015, .095);
        break;
      case "hide":
        note("paper", -7, 0, .14); pluck(7, 0, .087); pluck(2, .09, .084); wood(-5, .2, .08);
        break;
      case "sense":
        bell(4, 0, .085); bell(11, .106, .062); bell(4, .28, .046); bell(11, .386, .031);
        break;
      case "finish":
        pluck(-5, 0, .14); wood(2, .067, .115); wood(4, .146, .12);
        pluck(7, .24, .15); bell(4, .32, .083);
        pluck(-12, .495, .145); pluck(4, .515, .092); bell(0, .53, .112);
        bell(7, .614, .045); bell(12, .709, .047);
        break;
      case "podium":
        for(const [i,pitch] of [0,4,7,12,9,7,12].entries()){
          const at=i*.185;
          pluck(pitch,at,.089);
          if(i%2===0){wood(pitch-12,at,.065);bell(pitch+12,at+.025,.035);}
        }
        break;
      case "alone":
        note("paper", -6, 0, .1); wood(4, 0, .096); pluck(0, .125, .106);
        break;
    }
  }
  function motion(state) {
    const prev = previous;
    previous = state;
    if (!prev) return;
    if (state.flying && !prev.flying) play("flight");
    else if (state.hooked && !prev.hooked) play("web");
    else if (!state.grounded && (prev.grounded || state.jumpsLeft < prev.jumpsLeft) && state.vy > 1) play("jump");
    else if (state.grounded && prev.vy < -8) play("land");
    if (state.swooping && !prev.swooping) play("swoop");
    else if (state.boosting && !prev.boosting) play("dash");
    if (state.gliding && !prev.gliding) play("glide");
    if (state.diving && !prev.diving) play("dive");
  }
  function stop() {
    for (const {src,amp} of voices) {
      const t = src.context.currentTime;
      amp.gain.setTargetAtTime(0, t, .006);
      src.stop(t+.032);
    }
    voices.clear();
    last.clear();
    previous = null;
    quietUntil = combo = 0;
  }
  return {ready, play, motion, stop};
}

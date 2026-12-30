// 散歩中の風・雨・足音。録音は使わず、効果音と同じ出力先にだけつなぐ。
// 動物の気配は短い打音。実際の鳴き声を表したり、観察記録に使ったりしない。
const clip = (n, max=1) => Number.isFinite(n) ? Math.max(0, Math.min(max,n)) : 0;
const rate = 24000;
const texture = { road:[.34,32], soil:[.12,23], grass:[.49,16], snow:[.62,20], wet:[.22,25], leaf:[.69,17] };

export function soundLevels(s, prefs, place, speed, distance) {
  const volume = clip(prefs.ambientVolume/100) * .30;
  const rain = s.sky === 'rain' || s.sky === 'sleet' ? clip(s.strength) : 0;
  const shelter = place === 'wall' ? .63 : place === 'trees' ? .72 : 1;
  const wind = clip(s.wind * shelter * (s.sky === 'blizzard' ? 1.15 : .8));
  return {
    wind: volume * wind * .17 * .84,
    rain: volume * rain * (place === 'trees' ? .12 : .17) * .48,
    step: volume * clip(speed/2) * (prefs.quietSteps ? .11 : .19) * .82,
    tap: prefs.animalTaps && distance <= 32 ? volume * .095/(1+(distance/6)**2) : 0,
    pace: 1/Math.max(.5, clip(speed/.82,3.7)),
  };
}

function generator(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

// 二つの音を一つのループに収め、つなぎ目の前後を重ねて段差を消す。
// 左右の音は取り出してから両耳へ送る。天気を変えても再生数を増やさない。
function weatherBuffer(ctx) {
  const frames = 2*rate, edge = Math.round(rate*.06);
  const buffer = ctx.createBuffer(2,frames,rate);
  const noise = generator(1198);
  let wind=0, water=0, wash=0;
  const a=buffer.getChannelData(0), b=buffer.getChannelData(1);
  for (let i=0; i < frames + edge; ++i) {
    wind += (noise()-wind)*.030;
    water += (noise()-water)*.235;
    wash += (water-wash)*.55;
    if (i < frames) { a[i]=wind; b[i]=wash; continue; }
    const j=i-frames, fadeIn=Math.sqrt(j/edge), fadeOut=Math.sqrt(1-j/edge);
    a[j] = a[j]*fadeIn + wind*fadeOut;
    b[j] = b[j]*fadeIn + wash*fadeOut;
  }
  return buffer;
}

function footfall(ctx, ground) {
  const buffer=ctx.createBuffer(1,Math.floor(.24*rate),rate);
  const data=buffer.getChannelData(0), noise=generator(3694);
  const [sharp,decay]=texture[ground] || [.25,30];
  let sample=0;
  for (let i=0; i<data.length; ++i) {
    const t=i/rate;
    sample += (noise()-sample)*.84*sharp;
    data[i]=sample*Math.exp(-decay*t)*clip(t/(ground ? .011 : .008))*clip((.24-t)/.04);
  }
  return buffer;
}

function toLevel(gain, value, time) {
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(time);
  else {
    const at = gain.value;
    gain.cancelScheduledValues(time);
    gain.setValueAtTime(at,time);
  }
  gain.linearRampToValueAtTime(value,time+.045);
}

export function createWalkAmbience({output, player, wildlife, head, nearRoad, greenAt, prefs}) {
  let live=null, failed=null, loop=null, age=0, x=player.x, z=player.z;
  const clips=new Map();
  function stop() {
    age=0; x=player.x; z=player.z;
    if (!live) return;
    const {bus,source}=live;
    live=null;
    bus.gain.value=0;
    bus.disconnect();
    try { source.stop(); } catch { /* 音声を再開できない端末 */ }
    source.disconnect();
  }
  function open(sink) {
    const ctx=sink.context, bus=ctx.createGain(), source=ctx.createBufferSource();
    const wind=ctx.createGain(), rain=ctx.createGain(), split=ctx.createChannelSplitter(2);
    loop ??= weatherBuffer(ctx);
    source.buffer=loop;
    source.loop=true;
    wind.gain.value=rain.gain.value=0;
    source.connect(split);
    split.connect(wind,0);
    split.connect(rain,1);
    wind.connect(bus);
    rain.connect(bus);
    bus.connect(sink);
    source.start();
    live={ctx,sink,bus,source,wind,rain,lastStep:-Infinity,lastTap:-Infinity};
  }
  function short(floor, level, pan=0) {
    const {ctx,bus}=live, src=ctx.createBufferSource(), gain=ctx.createGain();
    if (!clips.has(floor)) clips.set(floor,footfall(ctx,floor));
    src.buffer=clips.get(floor);
    gain.gain.value=level;
    src.connect(gain);
    let p;
    if (!floor && ctx.createStereoPanner) {
      p=ctx.createStereoPanner();
      p.pan.value=Math.max(-1,Math.min(1,pan));
      gain.connect(p);
      p.connect(bus);
    } else gain.connect(bus);
    src.onended=()=>{ src.disconnect(); gain.disconnect(); p?.disconnect(); };
    src.start();
  }
  function update(dt, weather, cover, onFoot) {
    if (!prefs.ambientVolume || !prefs.sfx || weather.match || document.hidden) return stop();
    age+=dt;
    if (age<.12 && live) return;
    // 飛行、瞬間移動、立ち止まったとき、画面を復帰した直後には足音を鳴らさない。
    const travel=onFoot && live && age>0 ? Math.hypot(x-player.x,z-player.z)/age : 0;
    const speed=travel<=20 ? travel : 0;
    x=player.x; z=player.z; age=0;
    let sink;
    try {
      sink=output();
      if (!sink || sink===failed || sink.context.state!=='running') return stop();
      if (live && live.sink!==sink) stop();
      if (!live) open(sink);
      const now=live.ctx.currentTime;
      let distance=Infinity,pan=0;
      if (prefs.animalTaps && now-live.lastTap>=1.35) {
        for (const animal of wildlife.list) {
          if (!animal.mesh?.visible || animal.t.legend) continue;
          const dx=animal.x-x,dz=animal.z-z,d=Math.hypot(dx,dz);
          if (d>=distance || d>32) continue;
          distance=d;
          pan=(dx*Math.cos(head.rotation.y)-dz*Math.sin(head.rotation.y))/Math.max(.01,d);
        }
      }
      const level=soundLevels(weather,prefs,cover,speed,distance);
      for (const key of ['wind','rain']) {
        if (live[key+'Level']===level[key]) continue;
        toLevel(live[key].gain,level[key],now);
        live[key+'Level']=level[key];
      }
      if (level.step && now-live.lastStep>=level.pace) {
        const wet=weather.sky==='rain' || weather.sky==='sleet';
        const floor=weather.snow>.6 ? 'snow' : nearRoad(x,z,.15) ? (wet ? 'wet' : 'road') :
          cover==='trees' && weather.rust>.3 ? 'leaf' : greenAt(x,z) ? 'grass' : 'soil';
        short(floor,level.step);
        live.lastStep=now;
      }
      if (level.tap>0) {
        short(null,level.tap,pan);
        live.lastTap=now;
      }
    } catch {
      // 音声機能が一部しかない環境でも、散歩とほかの音は止めない。
      failed=sink;
      stop();
    }
  }
  // ゲームの画面更新が止まっても、以前の足音を持ち越さない。
  addEventListener('pagehide',stop);
  document.addEventListener('freeze',stop);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) stop(); });
  document.addEventListener('reading-settings',()=>{ if (!prefs.sfx || !prefs.ambientVolume) stop(); });
  return {update,stop};
}

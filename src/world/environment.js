// 時間帯と天気。空の色・太陽の位置と明るさ・霧・雨や雪の粒をまとめて動かす。
// 時間は「早回し（1時間が1分）」「現実の時刻（日本時間）」「朝・昼・夕方・夜」から選ぶ。
// 天気は「おまかせ」にすると、季節ごとの起こりやすさに沿ってときどき移り変わる。
import * as THREE from "three";

export const SEASONS = {
  all: { name: "すべて" },
  spring: { name: "春", months: [3, 4, 5], day: 105 },  // day: 太陽の高さの計算に使う日（その季節のまん中、1月1日が 0）
  summer: { name: "夏", months: [6, 7, 8], day: 196 },
  autumn: { name: "秋", months: [9, 10, 11], day: 288 },
  winter: { name: "冬", months: [12, 1, 2], day: 15 },
};
export const seasonOfMonth = (m) => Object.keys(SEASONS).find((k) => SEASONS[k].months?.includes(m));

export const TIME_MODES = {
  fast: { name: "早回し（1時間＝1分）" },
  real: { name: "現実の時刻" },
  morning: { name: "朝", hour: 7 },
  fixed: { name: "昼", hour: 13 },
  evening: { name: "夕方", hour: 17.5 },
  night: { name: "夜", hour: 22 },
};
// 天気が移り変わるときの間隔（秒）
const AUTO_WEATHER = { auto: () => 300 + Math.random() * 300 }; // 5〜10分ごと
export const isAutoWeather = (w) => w in AUTO_WEATHER;
// その季節に合う天気を、起こりやすさに沿って1つ選ぶ（「おまかせ」で固定するとき）。雪は冬だけ
export function randomWeatherFor(season) {
  const odds = WEATHER_ODDS[season] || WEATHER_ODDS.summer;
  let r = Math.random() * Object.values(odds).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(odds)) if ((r -= v) < 0) return k;
  return "clear";
}

export const WEATHERS = {
  clear: { name: "晴れ", icon: "sun" },
  cloudy: { name: "くもり", icon: "cloud" },
  rain: { name: "雨", icon: "rain" },
  snow: { name: "雪", icon: "snow" },
  fog: { name: "霧", icon: "fog" },
};
// おまかせのときの起こりやすさ（江別の気候をおおまかに）
const WEATHER_ODDS = {
  spring: { clear: 45, cloudy: 30, rain: 18, fog: 7 },
  summer: { clear: 45, cloudy: 25, rain: 22, fog: 8 },
  autumn: { clear: 35, cloudy: 35, rain: 25, fog: 5 },
  winter: { clear: 25, cloudy: 30, snow: 45 },
};
// 天気ごとの見た目。sky: 空に混ぜる色と割合、sun: 日差しの強さの倍率、fog: 霧の始まりと終わり (m)
const LOOK = {
  clear: { tint: "#bcd9ec", mix: 0, sun: 1, hemi: 1, fog: [150, 900] },
  cloudy: { tint: "#a7adb3", mix: 0.65, sun: 0.35, hemi: 1.2, fog: [110, 650] },
  rain: { tint: "#7d858d", mix: 0.8, sun: 0.18, hemi: 1.0, fog: [60, 380] },
  snow: { tint: "#c9ced4", mix: 0.8, sun: 0.3, hemi: 1.3, fog: [45, 320] },
  fog: { tint: "#d6dadc", mix: 0.85, sun: 0.3, hemi: 1.3, fog: [12, 150] },
};

const LAT = 43.07 * Math.PI / 180;   // 江別の緯度
const SOLAR_NOON = 11.6;              // 江別（東経141.5度）の南中時刻（日本時間）
const FAST = 60;                      // 早回しの倍率（1時間が1分。1日が24分）

// 日本時間の「時（小数）」と、1月1日からの日数
function jstNow() {
  const d = new Date(Date.now() + 9 * 3600e3);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return { hour: d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, day: Math.floor((d - start) / 864e5), month: d.getUTCMonth() + 1 };
}

// 太陽の高度と方位（ラジアン）。方位は北が 0、東回り
function sunAngles(hour, day) {
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + day) / 365);
  const h = (hour - SOLAR_NOON) * 15 * Math.PI / 180;
  const sinEl = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(h);
  const el = Math.asin(sinEl);
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT)) + Math.PI;
  return { el, az };
}

const NIGHT = new THREE.Color("#18254d"), DUSK = new THREE.Color("#e8a07a"), DAY = new THREE.Color("#c6def0");
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createEnvironment({ scene, camera, sun, hemi }) {
  const settings = { season: "all", time: "fixed", weather: "clear" };
  let gameHour = 13, current = "clear", nextChange = 0, wide = false;
  let days = 0; // 早回しで日付が変わった回数（季節の早回しに使う）
  const look = { ...LOOK.clear, tint: new THREE.Color(LOOK.clear.tint), fog: [...LOOK.clear.fog] }; // いまの見た目（目標へ少しずつ近づける）
  const listeners = [];
  let rainbowChance = false;

  // ---- 雨（線）と雪（点）。カメラのまわり 70m の箱の中で降らせ、はみ出たら反対側へ戻す ----
  const BOX = 70, H = 40;
  const N_RAIN = 5000, N_SNOW = 4000;
  const rainPos = new Float32Array(N_RAIN * 6);
  const rainSeed = new Float32Array(N_RAIN * 3);
  for (let i = 0; i < N_RAIN; i++) rainSeed.set([Math.random() * BOX, Math.random() * H, Math.random() * BOX], i * 3);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#c8d4e0", transparent: true, opacity: 0.55 }));
  rain.frustumCulled = false; rain.visible = false;
  const snowPos = new Float32Array(N_SNOW * 3);
  const snowSeed = new Float32Array(N_SNOW * 4);
  for (let i = 0; i < N_SNOW; i++) snowSeed.set([Math.random() * BOX, Math.random() * H, Math.random() * BOX, Math.random() * 6.28], i * 4);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ color: "#ffffff", size: 0.14, transparent: true, opacity: 0.9, depthWrite: false });
  // 遠くは細かな粉雪、目の前を横切る粒は縁をぼかして淡くする。
  snowMat.onBeforeCompile = shader => {
    shader.vertexShader = "varying float vFlake;\n" + shader.vertexShader.replace("#include <logdepthbuf_vertex>", `
      float variation = fract(float(gl_VertexID) * 0.618034);
      gl_PointSize = clamp(gl_PointSize * (.46 + .82 * variation), 1., 18.);
      vFlake = smoothstep(.45, 3.5, -mvPosition.z) * (.64 + .36 * variation);
      #include <logdepthbuf_vertex>`);
    shader.fragmentShader = "varying float vFlake;\n" + shader.fragmentShader.replace("#include <map_particle_fragment>", `
      diffuseColor.a *= vFlake * (1. - smoothstep(.12, .5, length(gl_PointCoord - .5)));
      #include <map_particle_fragment>`);
  };
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false; snow.visible = false;
  // 夜の星（晴れているときだけ）
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.asin(0.08 + Math.random() * 0.92);
    starPos.set([Math.cos(e) * Math.cos(a) * 3000, Math.sin(e) * 3000, Math.cos(e) * Math.sin(a) * 3000], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#ffffff", size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false;
  // 空: 地平線（霧と同じ色）から真上へ、少しずつ濃い青にする。太陽のまわりはぼんやり明るくする
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uSun: { value: 0 }, uDusk: { value: 0 },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uHorizon, uZenith, uSunDir, uSunColor; uniform float uSun, uDusk; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(uHorizon, uZenith, pow(clamp(d.y, 0.0, 1.0), 0.55));
        float s = max(dot(d, uSunDir), 0.0);
        // 朝夕: 地平線のあたりを暖かい色の帯にする。太陽のある側ほど濃い
        vec2 hd = normalize(d.xz + 1e-5), hs = normalize(uSunDir.xz + 1e-5);
        float side = 0.35 + 0.65 * pow(max(dot(hd, hs), 0.0), 2.0);
        float band = exp(-abs(d.y) * 9.0) * side * uDusk;
        col = mix(col, vec3(1.0, 0.55, 0.3), band * 0.7);
        col += uSunColor * uSun * (pow(s, 900.0) * 3.0 + pow(s, 60.0) * 0.35 + pow(s, 8.0) * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  skyDome.frustumCulled = false; skyDome.renderOrder = -10;
  const ZENITH_DAY = new THREE.Color("#3f7fcf");
  scene.add(skyDome, rain, snow, stars);

  // ---- 月: 夜に、太陽の反対側の空に出す。青白い月の光で地面や建物を照らす ----
  const moonLight = new THREE.DirectionalLight("#b9cbff", 0);
  scene.add(moonLight, moonLight.target);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,250,1)"); gr.addColorStop(0.14, "rgba(245,247,255,1)"); gr.addColorStop(0.17, "rgba(210,222,255,.55)"); gr.addColorStop(0.3, "rgba(185,205,255,.25)");
    gr.addColorStop(0.55, "rgba(170,190,255,.12)"); gr.addColorStop(1, "rgba(170,190,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  moon.scale.set(300, 300, 1);
  moon.renderOrder = -5;
  scene.add(moon);
  let night = 0;

  // ---- 特別な空: 虹（雨がやんだ直後の昼）・真っ赤な夕焼け（晴れた夕方）・オーロラ（冬の晴れた夜。とてもまれ） ----
  const skyFx = { rainbow: 0, aurora: 0, vivid: 0 }; // 残りの時間（秒）
  let lastDuskDay = -1, lastNightDay = -1, dayCount = 0;
  // 虹: 太陽の反対側の空にかかる半円。内側が紫、外側が赤
  const rainbow = new THREE.Mesh(new THREE.RingGeometry(260, 300, 128, 1, 0, Math.PI), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: "varying float vR; void main(){ vR = (length(position.xy) - 260.0) / 40.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uOpacity; varying float vR; vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); } void main(){ float e = smoothstep(0.0, 0.18, vR) * smoothstep(1.0, 0.82, vR); gl_FragColor = vec4(hue(0.78 * (1.0 - vR)), e * uOpacity); }",
  }));
  rainbow.visible = false; rainbow.renderOrder = -4; rainbow.frustumCulled = false;
  // オーロラ: 北の空にゆらめく緑と紫のカーテン
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(1600, 300, 96, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0 }, uT: { value: 0 } },
    vertexShader: "uniform float uT; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.006 + uT * 0.25) * 90.0 + sin(p.x * 0.017 - uT * 0.4) * 30.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: "uniform float uOpacity; uniform float uT; varying vec2 vUv; void main(){ float w = 0.55 + 0.45 * sin(vUv.x * 40.0 + uT * 0.8 + sin(vUv.x * 9.0 - uT * 0.3) * 3.0); float a = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.4) * w; vec3 c = mix(vec3(0.15, 1.0, 0.45), vec3(0.65, 0.3, 0.95), smoothstep(0.35, 1.0, vUv.y)); gl_FragColor = vec4(c * a * uOpacity * 0.9, 1.0); }",
  }));
  aurora.visible = false; aurora.renderOrder = -4; aurora.frustumCulled = false;
  scene.add(rainbow, aurora);
  const VIVID = new THREE.Color("#ff4f2a");
  function startSky(kind, sec) {
    if (skyFx[kind] > 0) return;
    skyFx[kind] = sec;
    listeners.forEach((f) => f({ type: "sky", sky: kind }));
  }
  let rainAmt = 0, snowAmt = 0, t = 0;

  const seasonForWeather = () => settings.season !== "all" ? settings.season : seasonOfMonth(jstNow().month);
  function pickWeather() {
    const odds = WEATHER_ODDS[seasonForWeather()];
    // 今の天気は少し続きやすくする
    const w = Object.entries(odds).map(([k, v]) => [k, v * (k === current ? 1.6 : 1)]);
    let r = Math.random() * w.reduce((s, [, v]) => s + v, 0);
    for (const [k, v] of w) if ((r -= v) < 0) return k;
    return "clear";
  }
  function setWeatherNow(w, announce) {
    const changed = w !== current;
    if (current === "rain" && w !== "rain" && w !== "snow") rainbowChance = true; // 雨がやんだ
    current = w;
    if (changed && announce) listeners.forEach((f) => f({ type: "weather", weather: w }));
  }
  function apply(next = {}) {
    Object.assign(settings, next);
    if ("time" in next && settings.time === "fast") gameHour = jstNow().hour; // 早回しは今の時刻から始める
    if (isAutoWeather(settings.weather)) {
      if ("weather" in next || "season" in next) { setWeatherNow(pickWeather(), false); nextChange = t + AUTO_WEATHER[settings.weather](); }
      // 選んだ季節に雪がなければ（または冬なのに雨なら）、その季節の天気に変える
      else if (!WEATHER_ODDS[seasonForWeather()][current]) setWeatherNow(pickWeather(), false);
    } else setWeatherNow(settings.weather, false);
  }

  function hourNow() {
    if (settings.time === "real") return jstNow().hour;
    if (settings.time === "fast") return gameHour;
    return TIME_MODES[settings.time]?.hour ?? 13;
  }

  function update(dt) {
    t += dt;
    if (settings.time === "fast") {
      gameHour += dt * FAST / 3600;
      if (gameHour >= 24) { gameHour -= 24; days++; }
    }
    if (isAutoWeather(settings.weather) && t > nextChange) {
      nextChange = t + AUTO_WEATHER[settings.weather](); // 5〜10分ごとに天気を見直す
      setWeatherNow(pickWeather(), true);
    }
    // 見た目を目標の天気へ数秒かけて近づける
    const target = LOOK[current], k = 1 - Math.exp(-dt * 0.6);
    look.tint.lerp(new THREE.Color(target.tint), k);
    for (const key of ["mix", "sun", "hemi"]) look[key] += (target[key] - look[key]) * k;
    look.fog[0] += (target.fog[0] - look.fog[0]) * k; look.fog[1] += (target.fog[1] - look.fog[1]) * k;
    rainAmt += ((current === "rain" ? 1 : 0) - rainAmt) * k;
    snowAmt += ((current === "snow" ? 1 : 0) - snowAmt) * k;

    // 太陽の位置と空の色
    const day = settings.season !== "all" ? SEASONS[settings.season].day : jstNow().day;
    const { el, az } = sunAngles(hourNow(), day);
    const elDeg = el * 180 / Math.PI;
    const daylight = smooth(-6, 8, elDeg);           // 0: 夜、1: 昼
    const dusk = smooth(-6, 2, elDeg) * (1 - smooth(1, 9, elDeg)); // 朝焼け・夕焼け（太陽が低いときだけ。朝7時の空が紫がからないように）
    const sky = NIGHT.clone().lerp(DAY, daylight).lerp(DUSK, dusk * 0.6 * (1 - look.mix));
    sky.lerp(look.tint.clone().multiplyScalar(0.12 + 0.88 * daylight), look.mix);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    scene.fog.near = wide ? look.fog[0] * 2 : look.fog[0];
    scene.fog.far = wide ? Math.max(look.fog[1] * 2.9, 400) : look.fog[1];

    const sunEl = Math.max(el, 0.05);
    sun.position.set(Math.sin(az) * Math.cos(sunEl), Math.sin(sunEl), -Math.cos(az) * Math.cos(sunEl)).multiplyScalar(600);
    // 日なたと日陰の差をはっきりさせるため、日差しを強く、空からの光を弱くする（晴れの昼で 3.0 : 0.75。
    // 空からの光が強いと、影が日なたより3割ほどしか暗くならず、人や木の影が見えなくなる）
    sun.intensity = 3.0 * smooth(-2, 12, elDeg) * look.sun;
    sun.color.set("#fff6e0").lerp(new THREE.Color("#ffb070"), dusk);
    // 夜も景色の形がわかるよう、空からの明るさを少し残す
    hemi.intensity = (0.5 + 0.25 * daylight) * look.hemi;
    hemi.color.set("#eef6ff").lerp(new THREE.Color("#7f95d0"), 1 - daylight);
    // 月: 太陽の反対の方角の、高さ 35° あたり。くもりや雨のときは薄くなる
    night = 1 - smooth(-8, 2, elDeg);
    const clearSky = 1 - look.mix * 0.75;
    const maz = az + Math.PI, mel = 35 * Math.PI / 180;
    const mdir = new THREE.Vector3(Math.sin(maz) * Math.cos(mel), Math.sin(mel), -Math.cos(maz) * Math.cos(mel));
    moonLight.position.copy(camera.position).addScaledVector(mdir, 300);
    moonLight.target.position.copy(camera.position);
    moonLight.intensity = 0.9 * night * clearSky;
    moon.position.copy(camera.position).addScaledVector(mdir, 900);
    moon.material.opacity = night * (1 - look.mix * 0.85);
    moon.visible = moon.material.opacity > 0.01;
    stars.material.opacity = (1 - smooth(-12, -2, elDeg)) * (1 - look.mix) * 0.9;
    stars.position.copy(camera.position);
    // 空のグラデーションと太陽の光（晴れているほど、昼ほど、上が濃い青になる）
    const u = skyDome.material.uniforms;
    skyDome.position.copy(camera.position);
    u.uHorizon.value.copy(sky);
    u.uZenith.value.copy(sky).lerp(ZENITH_DAY, 0.9 * daylight * (1 - look.mix) * (1 - dusk));
    if (daylight < 1) u.uZenith.value.multiplyScalar(0.75 + 0.25 * daylight);
    u.uSunDir.value.copy(sun.position).normalize();
    u.uSunColor.value.copy(sun.color);
    u.uSun.value = smooth(-3, 4, elDeg) * look.sun;
    u.uDusk.value = dusk * (1 - look.mix * 0.8);

    // ---- 特別な空 ----
    const clear = current === "clear";
    // 虹: 雨がやんだ直後の昼に、半分くらいの確率で2分ほど
    if (rainbowChance) { rainbowChance = false; if (elDeg > 5 && elDeg < 42 && Math.random() < 0.5) startSky("rainbow", 120); }
    // 真っ赤な夕焼け: 晴れた日の夕方、4回に1回くらい
    const evening = elDeg < 8 && elDeg > -4 && hourNow() > 12;
    if (evening && clear && lastDuskDay !== days) { lastDuskDay = days; if (Math.random() < 0.25) startSky("vivid", 200); }
    // オーロラ: 冬の晴れた夜に、とてもまれ（夜ごとに 5%）
    if (elDeg < -12 && lastNightDay !== days) { lastNightDay = days; if (seasonForWeather() === "winter" && clear && Math.random() < 0.05) startSky("aurora", 240); }
    for (const k of Object.keys(skyFx)) if (skyFx[k] > 0) skyFx[k] = Math.max(0, skyFx[k] - dt);
    const fade = (left, total) => Math.min(1, left / 8, (total - left) / 8);
    rainbow.visible = skyFx.rainbow > 0;
    if (rainbow.visible) {
      const anti = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)).normalize();
      rainbow.position.copy(camera.position).addScaledVector(anti, 520); rainbow.position.y = camera.position.y - 40;
      rainbow.lookAt(camera.position.x, rainbow.position.y, camera.position.z);
      rainbow.material.uniforms.uOpacity.value = 0.55 * fade(skyFx.rainbow, 120) * (1 - look.mix * 0.6);
    }
    aurora.visible = skyFx.aurora > 0;
    if (aurora.visible) {
      aurora.position.set(camera.position.x, camera.position.y + 230, camera.position.z - 750); // 北の空（-z が北）
      aurora.material.uniforms.uT.value = t;
      aurora.material.uniforms.uOpacity.value = fade(skyFx.aurora, 240) * night;
    }
    if (skyFx.vivid > 0) {
      // 夕焼けを、いつもより赤く濃くする
      const k = fade(skyFx.vivid, 200) * dusk;
      scene.background.lerp(VIVID, 0.45 * k); scene.fog.color.lerp(VIVID, 0.35 * k);
      u.uHorizon.value.lerp(VIVID, 0.55 * k);
      sun.color.lerp(new THREE.Color("#ff6a3a"), 0.6 * k);
    }

    // 雨と雪
    const cx = camera.position.x - BOX / 2, cy = camera.position.y - H / 2, cz = camera.position.z - BOX / 2;
    rain.visible = rainAmt > 0.02;
    if (rain.visible) {
      rain.material.opacity = 0.55 * rainAmt;
      const fall = t * 22;
      for (let i = 0; i < N_RAIN; i++) {
        const x = ((rainSeed[i * 3] - cx) % BOX + BOX) % BOX + cx;
        const y = ((rainSeed[i * 3 + 1] - fall - cy) % H + H) % H + cy;
        const z = ((rainSeed[i * 3 + 2] - cz) % BOX + BOX) % BOX + cz;
        rainPos.set([x, y, z, x + 0.08, y + 0.7, z], i * 6);
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    snow.visible = snowAmt > 0.02;
    if (snow.visible) {
      snow.material.opacity = 0.9 * snowAmt;
      const fall = t * 1.16, drift = t*.43 + Math.sin(t*.58)*.66;
      for (let i = 0; i < N_SNOW; i++) {
        const ph = snowSeed[i * 4 + 3];
        const x = ((snowSeed[i * 4] + drift + Math.sin(t * 0.7 + ph) * 0.8 - cx) % BOX + BOX) % BOX + cx;
        const y = ((snowSeed[i * 4 + 1] - fall * (0.7 + (ph % 1) * 0.6) - cy) % H + H) % H + cy;
        const z = ((snowSeed[i * 4 + 2] + Math.cos(t * 0.5 + ph) * 0.8 - cz) % BOX + BOX) % BOX + cz;
        snowPos[i*3] = x; snowPos[i*3+1] = y; snowPos[i*3+2] = z;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    // 夜の深さ（0: 昼 〜 1: 夜）。自分のまわりの明かりに使う
    get night() { return night; },
    settings,
    apply,
    update,
    // 遊覧飛行中は遠くまで見えるように霧を遠ざける
    setWide(on) { wide = on; },
    // 早回しの時刻を合わせる（動作確認用）
    setHour(h) { gameHour = ((h % 24) + 24) % 24; },
    // 動作確認用: 特別な空を出す（"rainbow" / "vivid" / "aurora"）
    showSky(kind) { skyFx[kind] = 0; startSky(kind, kind === "rainbow" ? 120 : kind === "vivid" ? 200 : 240); },
    onChange(f) { listeners.push(f); },
    get weather() { return current; },
    // 見た目に使う季節（「すべて」のときは今の季節）
    get season() { return settings.season !== "all" ? settings.season : seasonOfMonth(jstNow().month); },
    get hour() { return hourNow(); },
    get days() { return days; },
  };
}

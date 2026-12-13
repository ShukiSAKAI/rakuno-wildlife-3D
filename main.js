import { TOUCH, setInputMode } from "./device.js";
import { createTitleTour } from "./title-tour.js";
import { getLanguage, observationNames, placeName, setTaxonNames, speciesName, t } from "./i18n.js";
import * as THREE from "three";
import { installRimLight, addLeafSway, updateLook, treeSight } from "./look.js";
import { createShioriGuide, loadGuideEntries } from "./shiori-guide-ui.js";
installRimLight();
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { makeCow, makeHorse, makeBear, makeDeer, makeFox, makeTanuki, makeSquirrel, makeDog, makePerson, makeShiori, seasonalStyle, AVATAR_STYLES, decodeLook, encodeLook, OUTFITS, makeWhiteTailedEagle, makeStellersSeaEagle, makeBicycle } from "./models.js";
import { playWhistle, playRururu, setSfxVolume, playBell } from "./sounds.js";
import { BGM_TITLES, createBgm } from "./bgm.js";
import { enhanceGround, grassMask } from "./ground.js";
import { createSnowprints } from "./snowprints.js";
import { createEnvironment, SEASONS, TIME_MODES, WEATHERS, seasonOfMonth, isAutoWeather, randomWeatherFor } from "./environment.js";
import { paintLandcover, createVegetation, classifyFields, PLANT_KINDS } from "./vegetation.js";
import { createForest, createBirchAvenue, createStreetLamps, createWaterSurfaces } from "./trees.js";
import { createWoodland } from "./woodland.js";
import { createViewCulling } from "./view-culling.js";
import { coniferLookup } from "./campus-trees.js";
import { grounds } from "./sports-grounds.js";
import { createTerrain, sampleTerrain } from "./terrain.js";
import { roadSurface, ROAD_W } from "./road-surface.js";
import { createSports, groundColor } from "./sports.js";
import { parkingLots } from "./parking-lots.js";
import { createParking } from "./parking.js";
import { GESTURES, GESTURE_KEYS } from "./gestures.js";
import { createNet, nameLabel } from "./net.js";
import { CHAT_CATEGORIES, phraseText, showBubble } from "./chat.js";
import { createQuests, npcDisplayName, photoAttrs, withSan } from "./quests.js";
import { warmPhoto, showDetailPhoto } from "./walk-photos.js";
import { createWalkGuide } from "./walk-guide.js";
import { createTutorial } from "./tutorial.js";
import { createWildlife, WILD_TYPES } from "./wildlife.js";
import { createTag } from "./tag.js";
import { guideBox } from "./tag-guides.js";
import { photoWidth } from "./hunt-photos.js";
import { createTreeHooks } from "./tag-motion.js";
import { createWalkMotion } from "./walk-motion.js";
import { createPhoto, setupImageSave } from "./photo.js";
import { createQuiz } from "./quiz.js";
import { createShiori } from "./shiori.js";
import { createShioriIntro } from "./shiori-intro.js";
import { createShioriWalk, guidePhoto, NEAR_RADIUS, WALK_GOALS } from "./shiori-walk.js";
import { createStamps } from "./stamps.js";
import { createCampusSpots, SEASON_BULLETINS } from "./campus-spots.js";
import { createExhibition } from "./exhibition.js";
import { createDrone } from "./drone.js";
import { icon, iconsReady } from "./icons.js";
import { createBigMap, BASEMAPS } from "./bigmap-gl.js";
import { createMarkers } from "./markers.js";
import { photoEdgeDistance } from "./marker-photo.js";
import { createMinimap } from "./minimap.js";
import { createSocial } from "./social.js";
import { toggleKeyHelp } from "./keyhelp.js";
import { createQuickWheel } from "./quickwheel.js";
import { createAvatarEditor, unlocksAt } from "./avatar-editor.js";
import { initDevMode } from "./devmode.js";
import { closeSheet, swipeToClose } from "./sheet.js";
import { createDiscovery } from "./discover.js";
import { loadTrivia } from "./trivia.js";
loadTrivia(); // 豆知識（読めなくてもゲームは続ける）
// 開発者モード（devmode.js）: 合言葉の URL を開いた端末だけ、鍵付きのものをすべて使える
const DEV = await initDevMode();
let devProgressPreview = false;
// ---- 音と見え方の設定（BGM・効果音の音量、画面の明るさ、文字の大きさ）。この端末に覚えておく ----
const uiPrefs = (() => { try { return { bgm: 100, sfx: 100, bright: 100, text: 1, gfx: "auto", ...JSON.parse(localStorage.getItem("uiPrefs") || "{}") }; } catch { return { bgm: 100, sfx: 100, bright: 100, text: 1, gfx: "auto" }; } })();
// 画質（120）: 0 高・1 中（光のにじみなし・少し粗く）・2 低（さらに影と足もとの草なし）
const GFX_KEYS = ["high", "mid", "low"], GFX_NAMES = ["高", "中", "低"];
let gfxLevel = 0, onGfxChange = null; // 起動時の値は下の uiPrefs.gfx から
function setGfxLevel(lv) {
  gfxLevel = Math.max(0, Math.min(2, lv));
  sun.castShadow = gfxLevel < 2; // 呼ばれるのは起動後だけ
  setRenderResolution();
  onGfxChange?.();
}
if (uiPrefs.gfx !== "auto") gfxLevel = Math.max(0, GFX_KEYS.indexOf(uiPrefs.gfx));

const saveUiPrefs = () => { try { localStorage.setItem("uiPrefs", JSON.stringify(uiPrefs)); } catch { /* 保存できなくても続ける */ } };
// 中身が変わったときだけ書き換える（毎回書き換えると、押している最中のボタンが反応しにくくなるため）
const setHTML = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };

// ---------------------------------------------------------------
// 設定
// ---------------------------------------------------------------
const EYE = 1.6;              // 目の高さ (m)
let tag = null, tagSaved = null, raceFlight = 0;
const WALK = 4.5, RUN = 12;   // 速さ (m/s)
const SNEAK_SPEED_FACTOR = 0.35;
const DEFAULT_BUILDING_H = 9; // 高さ情報が無い建物の高さ (m)
const ROOF_H = 3.5;           // 屋根だけの建物（ひさし・車寄せ）の屋根の高さ (m)
const PASS_H = 2.2;           // 建物の下がこの高さ以上あいていれば通れる (m)
const RIDE_REACH = 7;         // この距離まで近づけば、乗るボタン（E キー）で動物に乗れる (m)
const TAP_RIDE = 12;          // 動物をタップ・クリックして乗れる距離 (m)
// 視点: 1人称 → 3人称（すぐ後ろ）→ 引き（離れて見下ろす）→ 上空
const VIEWS = [
  { name: "1人称" },
  { name: "3人称", dist: 5, lift: 0.3 },
  { name: "引き", dist: 18, lift: 4 },
  { name: "上空" },
];

const GROUPS = {
  Plantae: ["植物", "#3f9b4a"],
  Aves: ["鳥類", "#2f7fd1"],
  Insecta: ["昆虫", "#e2a21b"],
  Fungi: ["菌類", "#a0612e"],
  Mammalia: ["哺乳類", "#d9534f"],
  Arachnida: ["クモ類", "#7b5ea7"],
  Amphibia: ["両生類", "#16a39a"],
  Reptilia: ["爬虫類", "#6f8f2b"],
  Actinopterygii: ["魚類", "#3bb0e0"],
  Mollusca: ["軟体動物", "#d07fb0"],
  Animalia: ["その他の動物", "#888888"],
  Other: ["その他", "#aaaaaa"],
};
const groupOf = (iconic) => (GROUPS[iconic] ? iconic : "Other");

// ---------------------------------------------------------------
// データ読み込み
// ---------------------------------------------------------------
// データも版番号つきで読む（index.html で main.js に付けた ?v= を使う）
const V = new URL(import.meta.url).searchParams.get("v") || "";
const withV = (p) => (V ? `${p}?v=${V}` : p);
const guideEntries = loadGuideEntries(withV("data/shiori-guide.json"));
const speciesNamesReady = fetch(withV("data/species-names.json"), { signal: AbortSignal.timeout(5000) })
  .then((response) => response.ok ? response.json() : {})
  .then(setTaxonNames).catch(() => { /* 名前が取得できないときも学名で表示する。 */ });
async function loadRequiredData(path, label) {
  try {
    const response = await fetch(withV(path), { signal: AbortSignal.timeout(25000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (cause) {
    throw Object.assign(new Error(path, { cause }), {
      startupMessage: () => t("{label}を読み込めませんでした。通信状況を確認して再読み込みしてください。", { label: t(label) }),
    });
  }
}
const [obsData, osm, dem, boundary] = await Promise.all(
  [
    ["data/observations.json", "生き物の観察データ"], ["data/osm.json", "地図データ"],
    ["data/dem.json", "標高データ"], ["data/boundary.json", "キャンパスの境界データ"],
  ].map(([path, label]) => loadRequiredData(path, label))
);
// 牧草地・畑などの区画（空中写真を見てなぞったもの）。無くても動くようにする
const hints = await fetch(withV("data/landcover.json"), { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : { polys: [] })).catch(() => ({ polys: [] }));
// 区画の形は OSM の土地利用に合わせ、種類だけを空中写真でなぞった区画から決める
const land = { polys: classifyFields(osm.fields, hints.polys) };
// 生き物クエストの設定（NPC と、クエストに出す生き物）
const questConfig = await fetch(withV("data/quests.json"), { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : { npcs: [] })).catch(() => ({ npcs: [] }));
const startupProgress = document.getElementById("startup-progress");
startupProgress.value = 1;
// シーンの組み立てでメインスレッドを使う前に、データ読み込み完了を画面に反映する。
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
// OSM の階数から出した高さ（1階 3.5m）が実物と合わない建物は、ここで直す (m)
const HEIGHT_OVERRIDES = { 中央館: 39 };
for (const b of osm.buildings) if (HEIGHT_OVERRIDES[b.name] && !b.part) b.height = HEIGHT_OVERRIDES[b.name];

// 経緯度 → ローカル座標 (m)。x=東, z=南（three.js では -z が北）
const bbox = obsData.bbox;
const LON0 = (bbox.west + bbox.east) / 2, LAT0 = (bbox.south + bbox.north) / 2;
const MY = 111320, MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const toXZ = (lon, lat) => [(lon - LON0) * MX, -(lat - LAT0) * MY];

// ---------------------------------------------------------------
// シーン
// ---------------------------------------------------------------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (cause) {
  throw Object.assign(new Error("WebGL 2", { cause }), {
    startupMessage: "3D描画を開始できませんでした。WebGL 2に対応したブラウザで開き直してください。",
  });
}
let resolutionScale = 1;
function setRenderResolution() {
  // 画面が高精細でもピクセル数を抑え、表示の大きさや操作座標は CSS ピクセルのままにする。
  const pixelBudget = TOUCH ? 2_000_000 : 3_700_000;
  const maxRatio = Math.min(devicePixelRatio, 2, Math.sqrt(pixelBudget / (innerWidth * innerHeight)));
  const cap = typeof gfxLevel === "number" ? [1, 0.8, 0.65][gfxLevel] : 1; // 画質（120）が低いほど粗くする
  const ratio = Math.min(maxRatio * cap, Math.max(0.6, maxRatio * resolutionScale));
  if (renderer.getPixelRatio() !== ratio) { renderer.setPixelRatio(ratio); if (typeof resizeComposer === "function") try { resizeComposer(); } catch {} }
}
setRenderResolution();
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.id = "scene";
// 色の調整（トーンマッピング）: 明るい所が白く飛ばないようにし、写真のような色の幅にする
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
// 影: 自分のまわりだけに落とす（下の updateShadows）。スマホは影の細かさを落として軽くする
renderer.shadowMap.enabled = true;
// ふちをぼかす方式（PCF・VSM）は、画面を読み出すと影があるのに、表示される画面では影が消える環境があった
// （Windows の Chrome・NVIDIA で確認）。どの環境でも影が見えるよう、ふちのくっきりした方式にする
renderer.shadowMap.type = THREE.BasicShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color("#bcd9ec");
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 150, 900);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 5000);
const hemi = new THREE.HemisphereLight("#eef6ff", "#5b6b45", 0.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff6e0", 3.0);
sun.position.set(-300, 500, 200);
scene.add(sun, sun.target);
{
  const coarse = TOUCH;
  const R = 70; // 影を落とす範囲（自分のまわりの半径 m）
  sun.castShadow = gfxLevel < 2;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 1400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  // 大きくずらすと、人の脚のような細い物の影が消える。影の1マス（約7cm）の2倍ほどにする
  sun.shadow.normalBias = 0.12;
  // ふちのくっきりした影の方式（上の BasicShadowMap）なので、ぼかしの大きさ（radius）は使わない
}
// 影を落とす・受けるものを決める。動物や人はあとから増えるので、ときどき見直す
function updateShadows() {
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.shadowSet) return;
    o.userData.shadowSet = true;
    if (o.material?.isMeshBasicMaterial || o.material?.isShaderMaterial || o.material?.transparent) return;
    o.castShadow = true; o.receiveShadow = true;
  });
}
// 太陽の向きはそのまま、影を計算する場所を自分の足元へ動かす（env.update のあとに呼ぶ）
const sunOffset = new THREE.Vector3();
// 夜、自分のまわりをほんのり明るくする（足もとが見えるくらいの、やわらかい光）
const nearGlow = new THREE.PointLight("#ffe6bf", 0, 18, 1);
scene.add(nearGlow);
function followSun(x, y, z, wide) {
  // 上空から見るときや飛んでいるときは、影の範囲の端が見えないように広げる（そのぶん影はぼやける）
  const R = wide ? 300 : 70, c = sun.shadow.camera;
  if (c.right !== R) { Object.assign(c, { left: -R, right: R, top: R, bottom: -R }); c.updateProjectionMatrix(); }
  sunOffset.copy(sun.position).normalize().multiplyScalar(600);
  // 影の細かさの1マスぶんずつ動かす（少しずつ動かすと、影のふちがちらつくため）
  const step = (2 * R) / sun.shadow.mapSize.x;
  x = Math.round(x / step) * step; z = Math.round(z / step) * step;
  sun.target.position.set(x, y, z);
  sun.position.set(x, y, z).add(sunOffset);
}
// 時間帯・天気・季節（設定はスタート画面で選び、ブラウザに覚えておく）
const env = createEnvironment({ scene, camera, sun, hemi });
const savedEnv = (() => { try { return JSON.parse(localStorage.getItem("envSettings")) || {}; } catch { return {}; } })();
// 季節・時間・天気の設定。いちばん大事なのは「季節と時間の早回し」（はじめの設定）。天気はそれに付いてくる。
//   季節: 早回し（今の季節・春・夏・秋・冬から始めて、24分ごとに進む）／固定（おまかせ・現実の季節・春夏秋冬・すべて）
//   時間: 早回し（1時間＝1分）／固定（現実の時刻・朝・昼・夕方・夜）。季節の早回しと時間の早回しは、いつもセット
//   天気: 移り変わる（5〜10分ごと）／固定（おまかせ＝季節に合う天気を1つ選んで固定・晴れ・くもり・雨・雪・霧）
//   雪は冬だけ（いちばん優先）。季節を天気の都合で変えることはしない
const SEASON_ORDER = ["spring", "summer", "autumn", "winter"];
const randomSeason = () => SEASON_ORDER[Math.floor(Math.random() * 4)];
// 現実の季節: 日本時間の今日の月から決める
const realSeason = () => seasonOfMonth(new Date(Date.now() + 9 * 3600e3).getUTCMonth() + 1);
let cycleStart = ["real", ...SEASON_ORDER].includes(savedEnv.cycleStart) ? savedEnv.cycleStart : "real"; // 早回しを始めた季節
let cycleBase = 0;  // 早回しを始めたときの日付（env.days）
const cycleSeason = () => SEASON_ORDER[(SEASON_ORDER.indexOf(cycleStart === "real" ? realSeason() : cycleStart) + env.days - cycleBase) % 4];
const seasonFromPref = (p) => (p === "random" ? randomSeason() : p === "real" ? realSeason() : p === "cycle" ? cycleSeason() : p);
let seasonPref = ["random", "real", "cycle", ...SEASON_ORDER].includes(savedEnv.seasonPref) ? savedEnv.seasonPref : savedEnv.seasonPref === "all" ? "real" : "cycle";
// 生き物の記録: all（すべての記録。はじめの設定）/ season（いまの季節の記録だけ）。季節の設定とは別に選ぶ
let recordPref = savedEnv.records === "season" ? "season" : "all";
const inGroup = () => { try { return net.groupSize > 0; } catch { return false; } };
// 実際に出す記録の季節。グループを組んでいる間は、みんなで同じ生き物を探せるように必ずすべて
const recordSeason = () => (recordPref === "season" && !inGroup() ? env.season : "all");
const savedTime = savedEnv.time in TIME_MODES ? savedEnv.time : "fast";
if ((savedTime === "fast") !== (seasonPref === "cycle")) seasonPref = savedTime === "fast" ? "cycle" : seasonPref === "cycle" ? "random" : seasonPref;
// 天気の選び方: auto（移り変わる）/ pick（おまかせで固定）/ 天気の名前（その天気で固定）
let weatherPref = savedEnv.weatherPref === "pick" || savedEnv.weatherPref === "auto" || savedEnv.weatherPref in WEATHERS ? savedEnv.weatherPref : "auto";
const weatherFromPref = () => (weatherPref === "auto" ? "auto" : weatherPref === "pick" ? randomWeatherFor(env.season) : weatherPref);
env.apply({ season: seasonFromPref(seasonPref), time: savedTime });
env.apply({ weather: weatherFromPref() });
// 雪は冬だけ: 冬でないのに雪で固定していたら、「おまかせ」（季節に合う天気）に切り替える
function keepSnowInWinter() {
  if (env.weather !== "snow" || env.season === "winter") return false;
  if (weatherPref !== "auto") weatherPref = "pick";
  env.apply({ weather: weatherFromPref() });
  return true;
}
keepSnowInWinter();

// --- 地面: 地形メッシュ + OSM と傾斜陰影（Hillshade）を描いたテクスチャ ---
const terrain = createTerrain({ dem, toXZ, inside: pointInPoly, roads: osm.roads, widths: ROAD_W });
const { x0: gx0, z0: gz0, x1: gx1, z1: gz1, nx: SEG_X, nz: SEG_Z, heightAt } = terrain;
const surfaceAt = heightAt;
const groundGeo = new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0, SEG_X, SEG_Z);
groundGeo.rotateX(-Math.PI / 2);
groundGeo.translate((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2);
const gp = groundGeo.attributes.position;
const groundUv1 = new Float32Array(gp.count * 2);
for (let i = 0; i < gp.count; i++) {
  const gx = gp.getX(i), gz = gp.getZ(i);
  gp.setY(i, terrain.heights[i]);
  // 第2UVチャネル(uv1): 7.5mごとにタイルする地面の細かな質感（草地・土・雪面）用
  groundUv1[i * 2] = gx / 7.5;
  groundUv1[i * 2 + 1] = gz / 7.5;
}
groundGeo.setAttribute("uv1", new THREE.BufferAttribute(groundUv1, 2));
groundGeo.computeVertexNormals();
// 地形の傾斜陰影（Hillshade）を一度だけ生成しておき、地面テクスチャに薄く重ねて起伏の立体感を際立たせる
const hillshadeCanvas = (() => {
  const w = SEG_X + 1, h = SEG_Z + 1, d = terrain.heights;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  const dxM = (gx1 - gx0) / (w - 1), dzM = (gz1 - gz0) / (h - 1);
  // 北西（左上）からの仮想光で丘の斜面をやわらかく照らす
  const lx = -0.58, ly = 0.62, lz = -0.53;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1), y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1), x1 = Math.min(w - 1, x + 1);
      const dzdx = ((d[y * w + x1] - d[y * w + x0]) * 1.4) / ((x1 - x0) * dxM || 1);
      const dzdz = ((d[y1 * w + x] - d[y0 * w + x]) * 1.4) / ((y1 - y0) * dzM || 1);
      let nx = -dzdx, ny = 1, nz = -dzdz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const dot = nx * lx + ny * ly + nz * lz;
      // 平地(dot≈0.62)を基準に、日なたを白、日陰を黒のやわらかいアルファで表現
      const diff = dot - 0.62;
      const idx = (y * w + x) * 4;
      if (diff >= 0) {
        img.data[idx] = 255; img.data[idx + 1] = 252; img.data[idx + 2] = 235;
        img.data[idx + 3] = Math.min(48, Math.round(diff * 135));
      } else {
        img.data[idx] = 18; img.data[idx + 1] = 32; img.data[idx + 2] = 28;
        img.data[idx + 3] = Math.min(72, Math.round(-diff * 195));
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
})();

function drawMapCanvas(size, opts = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const px = (lon, lat) => {
    const [x, z] = toXZ(lon, lat);
    return [((x - gx0) / (gx1 - gx0)) * size, ((z - gz0) / (gz1 - gz0)) * size];
  };
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([lon, lat], k) => { const [a, b] = px(lon, lat); k ? g.lineTo(a, b) : g.moveTo(a, b); });
    g.closePath(); g.fillStyle = fill; g.fill();
  };
  const line = (pts, color, width) => {
    g.beginPath();
    pts.forEach(([lon, lat], k) => { const [a, b] = px(lon, lat); k ? g.lineTo(a, b) : g.moveTo(a, b); });
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = "round"; g.stroke();
  };
  const mpp = (gx1 - gx0) / size; // 1px あたりのメートル
  const season = opts.season || "summer";
  const winter = season === "winter";
  const baseBySeason = { spring: "#92b862", summer: "#84ab59", autumn: "#9ba358", winter: "#e6ecf0" };
  g.fillStyle = opts.base || baseBySeason[season] || "#84ab59";
  g.fillRect(0, 0, size, size);

  osm.fields.forEach((f) => poly(f.pts, winter ? "#ecf0f4" : f.kind === "farmland" ? "#b4ab66" : "#95ba64"));
  paintLandcover(g, land.polys, px, mpp, season, toXZ, (gz1 - gz0) / size);

  // 森の床: 季節ごとの林床色＋やわらかな木漏れ日・落ち葉の濃淡
  const woodFloor = { spring: "#5b8342", summer: "#486e37", autumn: "#6d663a", winter: "#dce4ea" }[season] || "#486e37";
  const woodPatch = { spring: "#739c50", summer: "#3a5c2c", autumn: "#986d3c", winter: "#eef3f7" }[season] || "#3a5c2c";
  osm.woods.forEach((f, wi) => {
    poly(f.pts, woodFloor);
    if (!opts.buildings) {
      const pts = f.pts.map(([lon, lat]) => px(lon, lat));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const w = maxX - minX, h = maxY - minY;
      if (w > 20 && h > 20) {
        g.save();
        g.beginPath();
        pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
        g.closePath(); g.clip();
        g.fillStyle = woodPatch;
        g.globalAlpha = 0.22;
        const cnt = Math.min(30, Math.max(6, Math.round((w * h) / 2600)));
        for (let k = 0; k < cnt; k++) {
          const t1 = Math.sin((wi * 41 + k) * 12.9898) * 43758.5453;
          const t2 = Math.sin((wi * 41 + k) * 78.233) * 43758.5453;
          const rx = minX + (t1 - Math.floor(t1)) * w;
          const ry = minY + (t2 - Math.floor(t2)) * h;
          const r = 14 + ((t1 * 7) - Math.floor(t1 * 7)) * 34;
          g.beginPath(); g.ellipse(rx, ry, r, r * 0.72, k, 0, Math.PI * 2); g.fill();
        }
        g.restore();
      }
    }
  });

  for (const field of grounds) poly(field.pts, winter ? "#edf1f4" : groundColor(field));
  for (const lot of parkingLots) poly(lot.pts, winter ? "#cbd2d6" : "#777b7e");

  // 池と水路（浅瀬の岸辺グラデーション付き）
  osm.water.forEach((f) => {
    const pts = f.pts.map(([lon, lat]) => px(lon, lat));
    g.save();
    g.beginPath();
    pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fillStyle = winter ? "#bdd0dc" : "#4b8cb8";
    g.fill();
    if (!opts.buildings) {
      g.strokeStyle = winter ? "rgba(235,244,250,.8)" : "rgba(138,168,128,.75)";
      g.lineWidth = Math.max(2, 2.2 / mpp);
      g.stroke();
    }
    g.restore();
  });
  osm.waterways.forEach((f) => line(f.pts, winter ? "#bfd2de" : "#5594c0", Math.max(1, 3 / mpp)));

  // 道路と歩道: 縁石（影＋明るい縁）→ 舗装本体 の多層描写で起伏に沿う道をくっきり見せる
  const roadW = ROAD_W;
  const minL = opts.minLine || 0.5;
  // 地面の絵では、道は立体の帯（幅 w×1.04）で描くので、影・縁石は描かず、舗装も帯より細く塗って
  // 帯の外へぼけた灰色がにじまないようにする（地図の窓の絵 opts.buildings では従来どおり描く）
  const underRibbon = !opts.buildings;
  if (!underRibbon) {
    // 第1パス: 縁の暗い影・縁石
    osm.roads.forEach((r) => {
      const w = roadW[r.kind] || 2.2;
      const pw = Math.max(minL, w / mpp);
      line(r.pts, w > 3 ? "rgba(50,54,50,.48)" : "rgba(92,78,56,.34)", pw + Math.max(1.6, 1.4 / mpp));
      if (w > 3) line(r.pts, winter ? "#d6dce0" : "#d9d4c7", pw + Math.max(0.8, 0.7 / mpp));
    });
  }
  // 第2パス: 舗装本体（車道は落ち着いたスレートグレー、歩道は温かみのあるクリーム〜砂利色）
  osm.roads.forEach((r) => {
    const w = roadW[r.kind] || 2.2;
    const pw = Math.max(minL, (underRibbon ? w * 0.8 : w) / mpp);
    const col = w > 3
      ? (winter ? "#9aa2a8" : "#6b7075")
      : (winter ? "#c9cfd4" : "#d8ccb2");
    line(r.pts, col, pw);
  });
  // 第3パス: 広い車道（国道・主要道）の控えめな中央線
  if (!underRibbon && !winter) {
    g.save();
    g.setLineDash([Math.max(3, 5 / mpp), Math.max(3, 6 / mpp)]);
    osm.roads.forEach((r) => {
      const w = roadW[r.kind] || 2.2;
      if (w >= 7) line(r.pts, "rgba(244,240,224,.55)", Math.max(0.8, 0.3 / mpp));
    });
    g.restore();
  }

  // 地形の傾斜陰影（Hillshade）を薄く焼き込んで丘・谷の立体感をくっきり出す
  if (!opts.buildings) {
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(hillshadeCanvas, 0, 0, size, size);
    g.restore();
  }

  if (opts.buildings) osm.buildings.forEach((b) => poly(b.pts, "#d9d2c3"));
  return { canvas: c, px };
}
// 地面の絵は季節で塗り直す（季節が「すべて」のときは夏）
const landLook = () => (env.settings.season === "all" ? "summer" : env.settings.season);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const groundTex = new THREE.CanvasTexture(drawMapCanvas(4096, { season: landLook() }).canvas);
groundTex.colorSpace = THREE.SRGBColorSpace;
groundTex.anisotropy = maxAniso;

// 地面の近景ディテール（uv1 に 7.5m 周期でタイルする aoMap / bumpMap。データマップなので NoColorSpace のまま）
function makeGroundMicro(winter) {
  const S = 512;
  const aoC = document.createElement("canvas"); aoC.width = aoC.height = S;
  const aoG = aoC.getContext("2d");
  const bpC = document.createElement("canvas"); bpC.width = bpC.height = S;
  const bpG = bpC.getContext("2d");
  let s = winter ? 9137 : 4219;
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  // シームレスにタイルできるよう、端をはみ出す図形は上下左右9方向に折り返して描く
  const tileEllipse = (ctx, x, y, rx, ry, rot, fill) => {
    ctx.fillStyle = fill;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox + rx < 0 || x + ox - rx > S || y + oy + ry < 0 || y + oy - ry > S) continue;
      ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
    }
  };
  if (winter) {
    // 冬: やわらかな風紋（雪のうねり）＋きめ細かいパウダースノー粒
    aoG.fillStyle = "#f2f2f2"; aoG.fillRect(0, 0, S, S);
    bpG.fillStyle = "#808080"; bpG.fillRect(0, 0, S, S);
    for (let i = 0; i < 65; i++) {
      const x = rand() * S, y = rand() * S, rx = 32 + rand() * 58, ry = 8 + rand() * 16;
      const rot = 0.22 + (rand() - 0.5) * 0.2;
      tileEllipse(aoG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(218,218,218,0.22)" : "rgba(255,255,255,0.25)");
      tileEllipse(bpG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(155,155,155,0.28)" : "rgba(105,105,105,0.25)");
    }
    for (let i = 0; i < 4200; i++) {
      const x = rand() * S, y = rand() * S, r = 0.8 + rand() * 1.6;
      const v = rand() < 0.5 ? 255 : 226;
      aoG.fillStyle = `rgba(${v},${v},${v},0.35)`; aoG.fillRect(x, y, r, r);
      const bv = rand() < 0.5 ? 168 : 102;
      bpG.fillStyle = `rgba(${bv},${bv},${bv},0.32)`; bpG.fillRect(x, y, r, r);
    }
  } else {
    // 春夏秋: 芝・土・落ち葉のやわらかな絵本調粒感と細かな凹凸
    aoG.fillStyle = "#ebebeb"; aoG.fillRect(0, 0, S, S);
    bpG.fillStyle = "#808080"; bpG.fillRect(0, 0, S, S);
    for (let i = 0; i < 140; i++) {
      const x = rand() * S, y = rand() * S, rx = 14 + rand() * 34, ry = 10 + rand() * 26;
      const rot = rand() * Math.PI;
      tileEllipse(aoG, x, y, rx, ry, rot, rand() < 0.55 ? "rgba(202,202,202,0.22)" : "rgba(255,255,255,0.20)");
      tileEllipse(bpG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(156,156,156,0.26)" : "rgba(102,102,102,0.24)");
    }
    for (let i = 0; i < 6500; i++) {
      const x = rand() * S, y = rand() * S, w = 1.2 + rand() * 2.2, h = 1.0 + rand() * 3.4;
      const v = rand() < 0.52 ? 196 : 252;
      aoG.fillStyle = `rgba(${v},${v},${v},0.30)`; aoG.fillRect(x, y, w, h);
      const bv = rand() < 0.5 ? 172 : 94;
      bpG.fillStyle = `rgba(${bv},${bv},${bv},0.30)`; bpG.fillRect(x, y, w, h);
    }
  }
  const setup = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.channel = 1; // groundGeo の uv1 を参照
    tex.anisotropy = maxAniso;
    return tex;
  };
  return { ao: setup(aoC), bump: setup(bpC) };
}
const groundMicro = { normal: makeGroundMicro(false), winter: makeGroundMicro(true) };
const initWinter = landLook() === "winter";
const groundMat = new THREE.MeshLambertMaterial({
  map: groundTex,
  aoMap: (initWinter ? groundMicro.winter : groundMicro.normal).ao,
  aoMapIntensity: initWinter ? 0.34 : 0.44,
  bumpMap: (initWinter ? groundMicro.winter : groundMicro.normal).bump,
  bumpScale: initWinter ? 0.045 : 0.06,
});
const groundWinter = enhanceGround(groundMat, maxAniso, initWinter, land.polys, toXZ, terrain);
const groundMesh = new THREE.Mesh(groundGeo, groundMat);
groundMesh.userData.shadowSet = true;
groundMesh.castShadow = false;
groundMesh.receiveShadow = true;
scene.add(groundMesh);
const snowOnFields = createSports({ scene, terrain: groundGeo, toXZ, surfaceAt });
snowOnFields(initWinter);

// 高精細・立体道路＆歩道リボン（4096全体マップの1px≒1mのにじみを解消し、足元の道・縁石・雪の路肩をくっきり描く）
function makeRoadTex(kind, winter) {
  const S = 512;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  let s = (kind === "paved" ? 3101 : 7309) + (winter ? 500 : 0);
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

  if (kind === "paved") {
    if (winter) {
      // 冬の車道: 除雪された湿り気のあるアスファルト中央＋両脇にふんわり積もった雪の路肩
      g.fillStyle = "#8a9299"; g.fillRect(0, 0, S, S);
      // 轍（わだち）の濃い色味
      for (const cx of [S * 0.33, S * 0.67]) {
        const gr = g.createLinearGradient(cx - 56, 0, cx + 56, 0);
        gr.addColorStop(0, "rgba(72,78,84,0)");
        gr.addColorStop(0.5, "rgba(66,72,78,0.28)");
        gr.addColorStop(1, "rgba(72,78,84,0)");
        g.fillStyle = gr; g.fillRect(cx - 56, 0, 112, S);
      }
      // 細かな雪とアスファルトの粒
      for (let i = 0; i < 6000; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.2;
        const v = rand() < 0.45 ? 218 : 112;
        g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.28)`; g.fillRect(x, y, sz, sz);
      }
      // 両端の圧雪路肩
      for (const side of [0, 1]) {
        const x0 = side ? S * 0.80 : 0, x1 = side ? S : S * 0.20;
        const gr = g.createLinearGradient(side ? x0 : x1, 0, side ? x1 : x0, 0);
        gr.addColorStop(0, "rgba(232,238,244,0)");
        gr.addColorStop(0.4, "rgba(197,211,224,0.76)");
        gr.addColorStop(0.7, "rgba(246,249,251,0.97)");
        gr.addColorStop(1, "rgba(240,244,248,0.98)");
        g.fillStyle = gr; g.fillRect(x0, 0, S * 0.20, S);
        // 除雪の境目を細かな雪の塊で崩す。繰り返しの継ぎ目にも同じ雪を描く。
        for (let i=0;i<380;i++) {
          const y=rand()*S, a=2*Math.PI*y/S;
          const edge=S*(.13+.018*Math.sin(a*3)+.012*Math.sin(a*7))+(rand()-.5)*24;
          g.fillStyle = i%3 ? "#f4f9ff50" : "#95aabe49";
          const w=rand()*7+1, h=w*(.7+rand());
          for (const py of [y-S,y,y+S]) {
            g.beginPath(); g.ellipse(side ? S-edge : edge,py,w,h,a,0,Math.PI*2); g.fill();
          }
        }
      }
    } else {
      // 通常期の車道: 落ち着いたスレートグレーのアスファルト粒感＋タイヤ跡＋くっきりした石の縁石
      g.fillStyle = "#6c7176"; g.fillRect(0, 0, S, S);
      // 穏やかな走行跡の濃淡
      for (const cx of [S * 0.32, S * 0.68]) {
        const gr = g.createLinearGradient(cx - 52, 0, cx + 52, 0);
        gr.addColorStop(0, "rgba(52,56,60,0)");
        gr.addColorStop(0.5, "rgba(48,52,56,0.20)");
        gr.addColorStop(1, "rgba(52,56,60,0)");
        g.fillStyle = gr; g.fillRect(cx - 52, 0, 104, S);
      }
      // アスファルト骨材の細かな粒
      for (let i = 0; i < 9000; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.0;
        const v = rand() < 0.5 ? 142 : 82;
        g.fillStyle = `rgba(${v},${v},${v - 2},0.26)`; g.fillRect(x, y, sz, sz);
      }
      // 左右の縁石（明石＋内側の細い影溝）
      const curbW = 24;
      g.fillStyle = "#d5d0c3"; g.fillRect(0, 0, curbW, S); g.fillRect(S - curbW, 0, curbW, S);
      g.fillStyle = "rgba(46,48,46,0.45)"; g.fillRect(curbW, 0, 7, S); g.fillRect(S - curbW - 7, 0, 7, S);
      // 縁石のブロック目地
      g.fillStyle = "rgba(95,90,82,0.35)";
      for (let y = 0; y < S; y += 64) { g.fillRect(0, y, curbW, 2); g.fillRect(S - curbW, y, curbW, 2); }
    }
  } else {
    // 歩道・園路
    if (winter) {
      g.fillStyle = "#d3dce3"; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 4500; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.2;
        const v = rand() < 0.5 ? 245 : 190;
        g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.32)`; g.fillRect(x, y, sz, sz);
      }
    } else {
      g.fillStyle = "#d6cab0"; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 7500; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.4;
        const v = rand() < 0.5 ? 236 : 168;
        g.fillStyle = `rgba(${v},${v - 8},${v - 22},0.28)`; g.fillRect(x, y, sz, sz);
      }
      // 園路の左右に柔らかな土の縁
      g.fillStyle = "rgba(110,95,70,0.28)"; g.fillRect(0, 0, 16, S); g.fillRect(S - 16, 0, 16, S);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildRoadRibbons(paved) {
  const { positions, uvs, indices } = roadSurface(terrain, osm.roads, ROAD_W, toXZ, paved);
  // 分割線を挟んでも明るさが連続するよう、地面と同じ向きの法線を使う。
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      normals[i + k] = sampleTerrain(terrain, positions[i], positions[i + 2], groundGeo.attributes.normal.array, 3, k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

const roadTextures = {
  paved: { normal: makeRoadTex("paved", false), winter: makeRoadTex("paved", true) },
  path: { normal: makeRoadTex("path", false), winter: makeRoadTex("path", true) },
};
const roadMat = new THREE.MeshLambertMaterial({
  map: initWinter ? roadTextures.paved.winter : roadTextures.paved.normal,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
const pathMat = new THREE.MeshLambertMaterial({
  map: initWinter ? roadTextures.path.winter : roadTextures.path.normal,
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});
const roadMesh = new THREE.Mesh(buildRoadRibbons(true), roadMat);
const pathMesh = new THREE.Mesh(buildRoadRibbons(false), pathMat);
for (const m of [roadMesh, pathMesh]) {
  m.userData.shadowSet = true;
  m.castShadow = false;
  m.receiveShadow = true;
  scene.add(m);
}

// --- 建物 ---
const buildingFootprints = []; // 当たり判定用
const labelSprites = [];
const facadeSigns = [];
function makeLabel(text) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const font = "500 38px system-ui, sans-serif";
  g.font = font;
  const display = placeName(text, "キャンパスの建物");
  const width = Math.ceil(g.measureText(display).width) + 36;
  const height = 62;
  c.width = width * 2;
  c.height = height * 2;
  g.scale(2, 2);
  g.font = font;
  g.fillStyle = "rgba(35, 57, 42, .56)";
  g.beginPath();
  g.roundRect(2, 2, width - 4, height - 4, 11);
  g.fill();
  g.fillStyle = "#f6f7f3";
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.fillText(display, width / 2, height / 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true }));
  s.scale.set(width * 3.8 / height, 3.8, 1);
  s.userData.labelText = text;
  s.renderOrder = 10;
  return s;
}
function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// 大学の敷地（iNaturalist の place の範囲）
const campusPolys = (boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates)
  .map((poly) => poly[0].map(([lon, lat]) => toXZ(lon, lat)));
const inCampus = (x, z) => campusPolys.some((p) => pointInPoly(x, z, p));

// 建物は 1 つのジオメトリにまとめて描く（8000 棟以上あるため）
const buildingGeos = [];
const col = new THREE.Color();
// 建物が「部分」（building:part）に分けて描かれていれば、外形は描かずに部分だけを描く（OSM の 3D 建物の決まり）
// 部分が外形の 9 割以上を覆っているときだけ外形を省く（一部しか描かれていない建物が欠けないように）
const polyArea = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); };
const partCenters = osm.buildings.filter((b) => b.part).map((b) => {
  const pts = b.pts.map(([lon, lat]) => toXZ(lon, lat));
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length, polyArea(pts), b.height || 0];
});
const hasParts = (pts) => {
  const covered = partCenters.filter(([x, z]) => pointInPoly(x, z, pts)).reduce((s, c) => s + c[2], 0);
  return covered >= polyArea(pts) * 0.9;
};
const partsMaxH = (pts) => Math.max(0, ...partCenters.filter(([x, z]) => pointInPoly(x, z, pts)).map((c) => c[3]));
// 大学公式の施設写真をもとに、中央館の連続窓と本館の独立した窓を描き分ける。
// https://www.rakuno.ac.jp/outline/initiatives/facility.html
const landmarkFacades = {
  中央館: { wall: "#cba389", roof: "#ad9282", frame: "#423d39", glass: "#5f7b86", rows: 10, bay: 9.5, width: 0.79, panes: 5 },
  酪農学園本館: { wall: "#a66358", roof: "#785e54", frame: "#d8d1bd", glass: "#64777b", rows: 4, bay: 5.5, width: 0.55, panes: 2 },
};
const facadeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const windowPanels = new Map();
const mainHall = osm.buildings.find((building) => building.name === "酪農学園本館" && !building.part);
const mainHallOutline = mainHall?.pts.map(([lon, lat]) => toXZ(lon, lat));
const CENTRAL_ROOF_OPENING = 3.2;
const facesRoute12 = (nx, nz) => nx < -0.45 && nz < -0.55;

function addCentralEntranceAndSign(front, base, height) {
  const { x, z, width, angle } = front;
  const facade = new THREE.Group();
  facade.name = "中央館 国道側正面";
  facade.position.set(x, base, z);
  facade.rotation.y = angle;
  const parts = [];
  const style = landmarkFacades.中央館;
  function box(x, y, z, w, h, d, color) {
    const geometry = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    const tint = new THREE.Color(color);
    for (let i = 0; i < geometry.attributes.position.count; i++) tint.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  function lettering(text, y, z, w, h, color) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024; canvas.height = 160;
    const context = canvas.getContext("2d");
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const paint = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = 'bold 128px system-ui, "Yu Gothic", sans-serif';
      context.textAlign = "center"; context.textBaseline = "middle";
      context.fillStyle = color;
      context.fillText(t(text), 512, 82, 1000);
      map.needsUpdate = true;
    };
    paint();
    facadeSigns.push(paint);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    sign.name = text;
    sign.position.set(0, y, z);
    facade.add(sign);
  }

  // 写真の屋上は、左右の壁の間を横長の銘板が渡り、その下に空が見える。
  const opening = width * 0.40, pier = (width - opening) / 2;
  for (const side of [-1, 1]) box(side * (opening + pier) / 2, height - CENTRAL_ROOF_OPENING / 2, -0.47, pier, CENTRAL_ROOF_OPENING, 0.94, style.wall);
  box(0, height - 0.69, -0.30, opening, 1.38, 0.60, "#ddc5a2");
  lettering("酪農学園大学", height - 0.69, 0.016, opening * 0.96, 1.18, "#293d55");

  const ground = heightAt(x, z) - base;
  function glazing(cx, y, width, tall, panes, brickSill = false) {
    box(cx, y, 0.042, width, tall, 0.084, "#302d29");
    const pane = width / panes;
    for (let i = 0; i < panes; i++) {
      const px = cx + (i + 0.5) * pane - width / 2;
      const glass = i % 2 ? "#81999f" : "#718c96";
      box(px, y + (brickSill ? tall * 0.14 : 0), 0.082, pane - 0.11, tall * (brickSill ? 0.65 : 0.91), 0.028, glass);
      if (brickSill) box(px, y - tall * 0.36, 0.082, pane - 0.11, tall * 0.24, 0.028, "#ab8774");
    }
  }
  for (let floor = 0; floor < 9; floor++) {
    const y = 5.1 + floor * (height - CENTRAL_ROOF_OPENING - 7.2) / 8;
    glazing(-width * 0.32, y, width * 0.135, 2.05, 2, true);
    glazing(0, y, opening, 2.05, 6, true);
    glazing(width * 0.32, y, width * 0.135, 2.05, 2, true);
  }
  glazing(-width * 0.32, ground + 1.56, width * 0.135, 2.75, 2);
  glazing(width * 0.32, ground + 1.56, width * 0.135, 2.75, 2);
  glazing(0, ground + 1.5, opening, 2.95, 6);
  // ガラス扉の枠と取っ手を手前に寄せ、ひさしを細い2本の支柱で支える。
  const door = opening * 0.46;
  box(0, ground + 1.34, 0.16, door, 2.68, 0.17, "#252725");
  for (const side of [-1, 1]) {
    box(side * door * 0.25, ground + 1.26, 0.256, door * 0.47, 2.40, 0.028, "#597078");
    box(side * 0.15, ground + 1.14, 0.3, 0.05, 0.52, 0.05, "#c4c8c5");
    box(side * opening * 0.35, ground + 1.63, 1.55, 0.19, 3.26, 0.19, "#303233");
  }
  box(0, ground + 3.28, 0.94, opening * 0.88, 0.32, 1.94, "#282b2b");
  lettering("酪農学園大学中央館", ground + 3.28, 1.928, opening * 0.61, 0.27, "#ffffff");
  const details = new THREE.Mesh(mergeGeometries(parts), facadeMaterial);
  facade.add(details);
  parts.forEach((geometry) => geometry.dispose());
  scene.add(facade);
}

function addLandmarkWindows(name, pts, base, height, style) {
  if (!windowPanels.has(name)) windowPanels.set(name, []);
  const panels = windowPanels.get(name);
  let area = 0;
  for (let i = 1; i < pts.length; i++) area += pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1];
  const side = Math.sign(area);
  if (!side) return;
  const rows = Math.min(style.rows, Math.max(1, Math.round(height / 3.5)));
  const floor = height / (rows + 1);
  const frameColor = new THREE.Color(style.frame), glassColor = new THREE.Color(style.glass);
  let frontWidth = 0, frontX = 0, frontZ = 0, frontAngle = 0;
  function panel(x, y, z, width, tall, angle, color) {
    const geometry = new THREE.PlaneGeometry(width, tall);
    geometry.rotateY(angle).translate(x, y, z);
    const colors = new Float32Array(12);
    for (let i = 0; i < 4; i++) color.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    panels.push(geometry);
  }
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 4.6) continue;
    const dx = (bx - ax) / length, dz = (bz - az) / length;
    const nx = dz * side, nz = -dx * side;
    const angle = Math.atan2(nx, nz);
    if (name === "中央館" && facesRoute12(nx, nz)) {
      frontWidth += length;
      frontX += (ax + bx) * 0.5 * length;
      frontZ += (az + bz) * 0.5 * length;
      frontAngle = angle;
      continue;
    }
    const bays = Math.max(1, Math.round(length / style.bay));
    const bayWidth = length / bays;
    const width = bayWidth * style.width, tall = floor * 0.56;
    const paneWidth = width / style.panes;
    for (let row = 0; row < rows; row++) {
      const y = base + floor * (row + 1);
      for (let bay = 0; bay < bays; bay++) {
        const along = (bay + 0.5) * bayWidth;
        panel(ax + dx * along + nx * 0.035, y, az + dz * along + nz * 0.035, width, tall, angle, frameColor);
        for (let pane = 0; pane < style.panes; pane++) {
          const at = along + (pane + 0.5) * paneWidth - width / 2;
          panel(ax + dx * at + nx * 0.045, y, az + dz * at + nz * 0.045, paneWidth - 0.09, tall - 0.14, angle, glassColor);
        }
      }
    }
  }
  if (frontWidth > 0) addCentralEntranceAndSign({
    x: frontX / frontWidth, z: frontZ / frontWidth, width: frontWidth, angle: frontAngle,
  }, base, height + CENTRAL_ROOF_OPENING);
}
for (const b of osm.buildings) {
  const pts = b.pts.map(([lon, lat]) => toXZ(lon, lat));
  if (pts.length < 4) continue;
  // 外形を省く建物も、名前と位置（ラベル・「〇〇付近」・スタート地点）には使う
  if (!b.part && partCenters.length && hasParts(pts)) {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const fp = { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), name: b.name, kind: b.kind, solid: false };
    fp.cx = (fp.minX + fp.maxX) / 2; fp.cz = (fp.minZ + fp.maxZ) / 2;
    fp.campus = inCampus(fp.cx, fp.cz);
    buildingFootprints.push(fp);
    if (b.name && fp.campus) {
      let base = Infinity;
      for (const [x, z] of pts) base = Math.min(base, heightAt(x, z));
      const s = makeLabel(b.name);
      s.position.set(fp.cx, base + (partsMaxH(pts) || b.height || DEFAULT_BUILDING_H) + 5, fp.cz);
      scene.add(s); labelSprites.push(s);
    }
    continue;
  }
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  // 屋根だけの建物（ひさし・車寄せ）は高さ約3.5mの薄い板、渡り廊下などは minHeight の高さから上だけを描く
  const roofOnly = b.kind === "roof";
  const totalHeight = b.height || (roofOnly ? ROOF_H : DEFAULT_BUILDING_H);
  const h = b.name === "中央館" ? totalHeight - CENTRAL_ROOF_OPENING : totalHeight;
  const minH = roofOnly ? Math.max(b.minHeight || 0, h - 0.4) : Math.min(b.minHeight || 0, h - 0.5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - minH + (minH ? 0 : 3.8), bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  let base = Infinity, highest = -Infinity;
  for (const [x, z] of pts) {
    const ground = heightAt(x, z);
    base = Math.min(base, ground);
    highest = Math.max(highest, ground);
  }
  // 坂の上側で渡り廊下の底が通路を塞ぐ場合は、そちらを基準に床下の高さを確保する。
  if (!roofOnly && minH >= PASS_H && base + minH < highest + PASS_H) base = highest;
  geo.translate(0, minH ? base + minH : base - 3.8, 0);
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const fp = { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), name: b.name, kind: b.kind };
  fp.solid = minH < PASS_H; // 下を人が通れる高さがあれば、ぶつからない
  fp.top = base + h;        // 屋上の高さ（カメラが建物に入り込まないようにするため）
  fp.cx = (fp.minX + fp.maxX) / 2; fp.cz = (fp.minZ + fp.maxZ) / 2;
  fp.campus = inCampus(fp.cx, fp.cz);
  buildingFootprints.push(fp);
  // 色: 屋根（group 0）と壁（group 1）。学内の建物は赤レンガ風の屋根にして区別
  const colors = new Float32Array(geo.attributes.position.count * 3);
  const shade = 0.8 + Math.random() * 0.14;
  // 本館は地図上で複数棟に分かれているため、外周内の部位にも同じ外壁を使う。
  const landmarkName = b.part && mainHallOutline && pointInPoly(fp.cx, fp.cz, mainHallOutline)
    ? mainHall.name : b.name;
  const landmark = landmarkFacades[landmarkName];
  for (const g of geo.groups) {
    if (landmark) col.set(g.materialIndex === 0 ? landmark.roof : landmark.wall);
    else if (g.materialIndex === 0) col.set(fp.campus ? "#b4553f" : "#d8d2c4");
    else col.setRGB(shade, shade * 0.96, shade * 0.9);
    for (let i = g.start; i < g.start + g.count; i++) col.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.clearGroups();
  buildingGeos.push(geo);
  if (landmark) addLandmarkWindows(landmarkName, pts, base + minH, h - minH, landmark);
  if (b.name && fp.campus) {
    const s = makeLabel(b.name);
    s.position.set(fp.cx, base + totalHeight + 5, fp.cz);
    scene.add(s); labelSprites.push(s);
  }
}
scene.add(new THREE.Mesh(mergeGeometries(buildingGeos), new THREE.MeshLambertMaterial({ vertexColors: true })));
buildingGeos.forEach((g) => g.dispose());
for (const [name, panels] of windowPanels) {
  if (!panels.length) continue;
  // 窓を1棟1メッシュにまとめ、壁の影は受けるが板自体の影は計算しない。
  const windows = new THREE.Mesh(mergeGeometries(panels), facadeMaterial);
  windows.name = `${name}の窓`;
  windows.userData.shadowSet = true;
  windows.receiveShadow = true;
  scene.add(windows);
  panels.forEach((geometry) => geometry.dispose());
}
windowPanels.clear();

// 当たり判定用に 50m 四方の区画へ振り分け
const CELL = 50, cells = new Map();
const cellKey = (i, j) => i * 100000 + j;
for (const f of buildingFootprints.filter((f) => f.solid))
  for (let i = Math.floor(f.minX / CELL); i <= Math.floor(f.maxX / CELL); i++)
    for (let j = Math.floor(f.minZ / CELL); j <= Math.floor(f.maxZ / CELL); j++) {
      const k = cellKey(i, j);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(f);
    }
// 建物の下をくぐる道（OSM の tunnel=building_passage）に沿った幅 3m ほどは通れる
const passages = osm.roads.filter((r) => r.tunnel === "building_passage").map((r) => r.pts.map(([lon, lat]) => toXZ(lon, lat)));
function nearPassage(x, z) {
  for (const p of passages)
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L));
      if (Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) < 1.6) return true;
    }
  return false;
}
const insideBuilding = (x, z) =>
  (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some(
    (f) => x > f.minX - 0.3 && x < f.maxX + 0.3 && z > f.minZ - 0.3 && z < f.maxZ + 0.3 && pointInPoly(x, z, f.pts)
  ) && !(passages.length && nearPassage(x, z));
// ---- 屋上も地面として扱う ----
const STEP = 0.6; // この高さまでの段差は上れる (m)
const buildingsAt = (x, z) =>
  (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).filter(
    (f) => x > f.minX - 0.3 && x < f.maxX + 0.3 && z > f.minZ - 0.3 && z < f.maxZ + 0.3 && pointInPoly(x, z, f.pts)
  );
// 足元の高さ feetY から見た地面: 標高と、足元より下にある屋上のうち高いほう
function groundAt(x, z, feetY = -Infinity) {
  let g = heightAt(x, z);
  for (const f of buildingsAt(x, z)) if (f.top <= feetY + STEP && f.top > g) g = f.top;
  return g;
}
// 足元が feetY のとき (x, z) へ進めないか（屋上より低い所で建物の壁にぶつかる）
const blockedAt = (x, z, feetY) =>
  buildingsAt(x, z).some((f) => f.top > feetY + STEP) && !(passages.length && nearPassage(x, z));
// 点 (x, y, z) が建物の中か（高さも見る）
const insideBuilding3D = (x, y, z) =>
  (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some(
    (f) => y < f.top + 0.3 && x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ && pointInPoly(x, z, f.pts)
  );

// ---------------------------------------------------------------
// 白樺並木（大学のシンボル）。国道12号側の入口から本館の前へ続く道の両側に植える
// 道の位置は OSM の way 344951870。並木の木は 2025〜2033年に順に植え替えている（2026年にはライラックも植樹）
// ---------------------------------------------------------------
// 白樺並木の道（国道12号側 → 本館側）
const AVENUE = [[141.506867, 43.0763135], [141.5069866, 43.0762162], [141.5091391, 43.0744222]];
const birches = createBirchAvenue({ scene, osm, avenue: AVENUE, roadWidths: ROAD_W, toXZ, heightAt, insideBuilding });
const lamps = createStreetLamps({ scene, osm, avenue: AVENUE, roadWidths: ROAD_W, toXZ, heightAt, inCampus, insideBuilding });
const waters = createWaterSurfaces({ scene, osm, toXZ, heightAt });
{
  // 名前の札（並木の中ほど）
  const mid = birches.mid;
  const label = makeLabel("白樺並木");
  label.position.set(mid[0], heightAt(mid[0], mid[1]) + 19, mid[1]);
  scene.add(label); labelSprites.push(label);

  // 南西の圃場・とわの森三愛高等学校の名前タグ
  for (const [lon, lat, text] of [
    [141.5062, 43.0684, "南西の圃場"],
    [141.50275, 43.07094, "とわの森三愛高等学校"],
  ]) {
    const [lx, lz] = toXZ(lon, lat);
    const sp = makeLabel(text);
    sp.position.set(lx, heightAt(lx, lz) + 22, lz);
    scene.add(sp); labelSprites.push(sp);
  }
}
lamps.update(env.hour);

// 牧草地・畑・デントコーン畑などの作物と草（自分のまわりだけに置く）。地面の色は季節で塗り直す
// 作物や草を置かない所（道とその両側 1m、建物、林、水）。2m 四方のます目に塗っておき、すぐ引けるようにする
const makeBlocked = (woods) => {
  const RES = 2;
  const W = Math.ceil((gx1 - gx0) / RES), H = Math.ceil((gz1 - gz0) / RES);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const path = (pts) => { g.beginPath(); pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"]((x - gx0) / RES, (z - gz0) / RES); }); };
  g.fillStyle = g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round";
  for (const f of [...(woods ? osm.woods : []), ...osm.water, ...osm.buildings, ...grounds, ...parkingLots]) { path(f.pts); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); }
  for (const r of osm.roads) { path(r.pts); g.lineWidth = ((ROAD_W[r.kind] || 2.2) + 2) / RES; g.stroke(); }
  const a = g.getImageData(0, 0, W, H).data;
  return (x, z) => {
    const i = Math.floor((x - gx0) / RES), j = Math.floor((z - gz0) / RES);
    return i < 0 || j < 0 || i >= W || j >= H || a[(j * W + i) * 4 + 3] > 0;
  };
};
const blocked = makeBlocked(true);
// 芝の短い草は、林の中（キャンパスでは木の多い芝生が林として登録されている）にも置く
const blockedLawn = makeBlocked(false);
const canopy = await fetch(withV("data/canopy.json"), { signal: AbortSignal.timeout(8000) })
  .then((r) => r.ok ? r.json() : null).catch(() => null);
// 衛星データを取得できなかったときだけ、仮の混交林を描く。
const coverAt = coniferLookup(canopy, toXZ);
const isConifer = coverAt ?? ((x, z) => Math.sin(x / 23) + Math.cos(z / 31) > 0.6);
const woodland = await createWoodland({
  scene, osm, toXZ, heightAt, pointInPoly, blocked: blockedLawn, touch: TOUCH, inCampus,
  avenue: AVENUE, plantBirches: birches.plantBirches, canopy: coverAt ? canopy : null, fields: land.polys, isConifer,
})
  .catch((error) => { console.warn("森のモデルを読み込めなかったので、従来の木を表示します。", error); return null; });
const forest = createForest({ scene, osm, toXZ, heightAt, pointInPoly, insideBuilding, isConifer, replaced: woodland?.replaces });
const updateBirches = () => {
  forest.update(env.settings.season, env.weather);
  woodland?.update(env.settings.season, env.weather);
  birches.update(env.settings.season, env.weather);
  waters.update(env.settings.season, env.weather);
};
updateBirches();
// 芝の草を置くかどうかと色: 地面の絵を縮めて写し、牧草地・畑など（上の草や作物を置く区画）を黒く塗りつぶしておく。
// 草地（地面のシェーダーと同じ判定。ground.js の grassMask）なら、その色（線形）を返す
let greenPixels = null, greenSize = 0;
function readGreen() {
  greenSize = TOUCH ? 1024 : 2048;
  const c = document.createElement("canvas");
  c.width = c.height = greenSize;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(groundTex.image, 0, 0, greenSize, greenSize);
  // 牧草地・畑など立体の草を植える区画は黒く塗って外す。塗りの縁はぼけて色の比が残り草地に見えるので、
  // 太めの線でも縁取って、区画の縁に芝の草が混ざらないようにする
  g.fillStyle = g.strokeStyle = "#000";
  g.lineWidth = 3;
  for (const f of land.polys) {
    if (!PLANT_KINDS.includes(f.kind)) continue;
    g.beginPath();
    f.pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"](((x - gx0) / (gx1 - gx0)) * greenSize, ((z - gz0) / (gz1 - gz0)) * greenSize); });
    g.closePath(); g.fill(); g.stroke();
  }
  // 道は立体の帯の下にあり、絵では細く塗ってあるので、帯の幅より広く黒く塗って草を置かない
  g.lineCap = g.lineJoin = "round";
  for (const r of osm.roads) {
    g.lineWidth = (((ROAD_W[r.kind] || 2.2) * 1.04 + 0.8) / (gx1 - gx0)) * greenSize;
    g.beginPath();
    r.pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"](((x - gx0) / (gx1 - gx0)) * greenSize, ((z - gz0) / (gz1 - gz0)) * greenSize); });
    g.stroke();
  }
  greenPixels = g.getImageData(0, 0, greenSize, greenSize).data;
}
readGreen();
const srgbToLinear = new Float32Array(256).map((_, v) => ((v / 255) <= 0.04045 ? v / 255 / 12.92 : (((v / 255) + 0.055) / 1.055) ** 2.4));
const greenRgb = [0, 0, 0];
const greenAt = (x, z) => {
  const i = Math.floor(((x - gx0) / (gx1 - gx0)) * greenSize), j = Math.floor(((z - gz0) / (gz1 - gz0)) * greenSize);
  if (i < 0 || j < 0 || i >= greenSize || j >= greenSize) return null;
  const o = (j * greenSize + i) * 4;
  const r = srgbToLinear[greenPixels[o]], g = srgbToLinear[greenPixels[o + 1]], b = srgbToLinear[greenPixels[o + 2]];
  if (grassMask(r, g, b) < 0.5) return null;
  greenRgb[0] = r; greenRgb[1] = g; greenRgb[2] = b;
  return greenRgb;
};
const veg = createVegetation({
  scene, heightAt: surfaceAt, blocked, blockedLawn: (x, z) => blockedLawn(x, z) || woodland?.sasaAt(x, z), greenAt,
  polys: land.polys.map((f) => ({ kind: f.kind, pts: f.pts.map(([lon, lat]) => toXZ(lon, lat)) })),
  // 芝の短い草: スマホは範囲を狭く、間隔を広くして数を減らす
  lawn: TOUCH ? { radius: 18, spacing: 0.42, move: 4 } : { radius: 26, spacing: 0.32, move: 5 },
});
veg.setSeason(landLook());
let prints;
const cullSurfaces = createViewCulling([groundMesh, roadMesh, pathMesh]);
// カメラの行列が確定した後、描画リストを作る前に更新する。撮影時も同じ範囲を使う。
scene.onBeforeRender = (_renderer, scene, camera) => {
  const frustum = cullSurfaces(camera, scene.fog?.far ?? camera.far);
  forest.cull(frustum, sun.target.position, sun.castShadow ? sun.shadow.camera.right * 2 + 40 : 0);
  veg.cull(frustum, camera.position);
};
function updateLand() {
  const season = landLook(), winter = season === "winter";
  groundWinter.value = winter;
  if (!winter) prints?.clear();
  snowOnFields(winter);
  snowOnParking(winter);
  groundTex.image = drawMapCanvas(4096, { season }).canvas;
  groundTex.needsUpdate = true;
  const micro = winter ? groundMicro.winter : groundMicro.normal;
  groundMat.aoMap = micro.ao;
  groundMat.aoMapIntensity = winter ? 0.34 : 0.44;
  groundMat.bumpMap = micro.bump;
  groundMat.bumpScale = winter ? 0.045 : 0.06;
  roadMat.map = winter ? roadTextures.paved.winter : roadTextures.paved.normal;
  pathMat.map = winter ? roadTextures.path.winter : roadTextures.path.normal;
  readGreen();
  veg.setSeason(season);
}

// ---------------------------------------------------------------
// 生き物の目印（markers.js）
// ---------------------------------------------------------------
const markers = createMarkers({
  scene, camera, obsData, GROUPS, groupOf, toXZ, heightAt, insideBuilding, buildingsAt, env, SEASONS, recordSeason: () => recordSeason(),
  showToast: (...a) => showToast(...a), player: () => player, onRebuild: () => minimap.drawBase(),
  bounds: [gx0, gz0, gx1, gz1],
});
const allObs = markers.all, hiddenCount = markers.hiddenCount, rebuildMarkers = markers.rebuild, updatePhotos = markers.updatePhotos, setPhotoMode = markers.setPhotoMode;
const snowOnParking = createParking({
  scene, terrain: groundGeo, toXZ, surfaceAt,
  keepClear: [...lamps.spots, ...allObs.map(o => [o.x, o.z])],
});
snowOnParking(initWinter);

// ---------------------------------------------------------------
// ミニマップ（minimap.js）
// ---------------------------------------------------------------
const minimap = createMinimap({
  canvas: document.getElementById("minimap"), drawMapCanvas, campusPolys, GROUPS, bounds: [gx0, gz0, gx1, gz1],
  visible: () => markers.visible, quests: () => quests, net: () => net, pins: () => allPins(),
  signs: () => mapSigns,
  walkTarget: () => walkStop(),
  walkPath: () => currentWalkCourse()?.path,
});

// ---------------------------------------------------------------
// 操作
// ---------------------------------------------------------------
// スマホ・タブレット（指で操作する端末）はタッチ操作にする。PC でも URL に ?touch=1 を付ければ試せる
// 判定は device.js（タッチ画面つきの PC は PC の操作にする。スタート画面で切り替えられる）
document.body.classList.toggle("touch", TOUCH);
// スタート画面の「操作の方法」。選び直すとページを読み直す
for (const b of document.querySelectorAll("#input-mode button")) {
  b.classList.toggle("on", (b.dataset.mode === "touch") === TOUCH);
  b.onclick = (e) => { e.stopPropagation(); if ((b.dataset.mode === "touch") !== TOUCH) setInputMode(b.dataset.mode); };
}

// 「顔の向き」はカメラと別に持つ（head）。カメラは視点に合わせて、毎フレーム head から位置と向きを決める
const firstWalk = createShioriWalk({
  event: new URLSearchParams(location.search).get("event") === "campus",
  obs: allObs, count: () => quests.bookCount(), known: name => quests.inBook(name), helped: () => quests.doneTotal() > 0,
  preview: () => devProgressPreview,
});
const head = new THREE.Object3D();
const controls = new PointerLockControls(head, document.body);
// 真上・真下ちょうどを向くと左右の向き（コンパス）が決まらなくなるので、少し手前で止める
controls.minPolarAngle = 0.15;
controls.maxPolarAngle = Math.PI - 0.15;
const startEl = document.getElementById("start");
const playBtn = document.getElementById("play");
const bgm = createBgm();
const bgmChoice = document.getElementById("bgm-choice");
const audioResume = document.getElementById("audio-resume");
audioResume.onclick = () => bgm.start();
function checkAudio() {
  const show = bgm.paused && uiPrefs.bgm > 0 && bgmChoice.value !== "off" && startupEl.hidden;
  if (show) {
    const layer = document.querySelector("#shiori-intro[open]") || document.body;
    if (audioResume.parentElement !== layer) layer.append(audioResume);
  }
  if (show === audioResume.hidden) audioResume.hidden = !show;
}
// 音と見え方の設定のつまみ
{
  const TEXT_SIZES = [["小", 0.9], ["標準", 1], ["大", 1.15], ["特大", 1.3]];
  const apply = () => {
    bgm.setLevel(uiPrefs.bgm / 100);
    setSfxVolume(uiPrefs.sfx / 100);
    renderer.toneMappingExposure = 1.05 * (uiPrefs.bright / 100);
    document.documentElement.style.setProperty("--ui-zoom", String(uiPrefs.text));
  };
  for (const [key, id] of [["bgm", "pref-bgm"], ["sfx", "pref-sfx"], ["bright", "pref-bright"]]) {
    const input = document.getElementById(id), out = input.nextElementSibling;
    input.value = uiPrefs[key]; out.textContent = `${uiPrefs[key]}%`;
    input.addEventListener("input", () => { uiPrefs[key] = Number(input.value); out.textContent = `${input.value}%`; apply(); saveUiPrefs(); });
  }
  const textRow = document.getElementById("pref-text");
  for (const [label, v] of TEXT_SIZES) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.dataset.v = v;
    b.onclick = (e) => { e.stopPropagation(); uiPrefs.text = v; apply(); saveUiPrefs(); for (const c of textRow.children) c.classList.toggle("on", Number(c.dataset.v) === v); };
    b.classList.toggle("on", uiPrefs.text === v);
    textRow.append(b);
  }
  apply();
  const gfxRow = document.getElementById("pref-gfx"), gfxNote = document.getElementById("pref-gfx-note");
  // 178: いまの動きの重さの目安。1こまにかかる時間から、なめらか・ふつう・重い に分ける
  const perfLabel = () => {
    let f = null;
    try { f = renderPerformance.frameMs; } catch { /* 起動の途中はまだない */ }
    if (!f) return "";
    return `　いまの動き：${f <= 20 ? "なめらか" : f <= 33 ? "ふつう" : "重い"}（1こま ${Math.round(f)} ミリ秒）`;
  };
  const syncGfx = () => {
    for (const c of gfxRow.children) c.classList.toggle("on", c.dataset.v === uiPrefs.gfx);
    gfxNote.textContent = (uiPrefs.gfx === "auto" ? `重いときは、影や草を自動で減らします（いまは「${GFX_NAMES[gfxLevel]}」）` : "低いほど軽くなります（中：光のにじみなし、低：影と足もとの草もなし）") + perfLabel();
  };
  setInterval(() => { if (gfxNote.offsetParent) syncGfx(); }, 2000);
  for (const [label, v] of [["自動", "auto"], ["高", "high"], ["中", "mid"], ["低", "low"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.dataset.v = v;
    b.onclick = (e) => { e.stopPropagation(); uiPrefs.gfx = v; saveUiPrefs(); setGfxLevel(v === "auto" ? 0 : GFX_KEYS.indexOf(v)); syncGfx(); };
    gfxRow.append(b);
  }
  syncGfx();
  onGfxChange = syncGfx;
}
for (const [track, title] of Object.entries(BGM_TITLES)) bgmChoice.add(new Option(title, track));
try {
  const saved = localStorage.getItem("rakuno-bgm-choice");
  if (Object.hasOwn(BGM_TITLES, saved) || saved === "off") bgmChoice.value = saved;
} catch {}
// BGM のオン・オフのボタン（スマホの「…」の中）。オフにする前の選び方を覚えておき、オンに戻すとそれに戻す
const bgmBtn = document.getElementById("t-bgm");
let bgmBefore = "auto";
try { bgmBefore = localStorage.getItem("rakuno-bgm-before") || "auto"; } catch {}
function showBgmState() {
  const off = bgmChoice.value === "off";
  if (!bgmBtn) return;
  setHTML(bgmBtn, icon(off ? "mute" : "sound"));
  bgmBtn.setAttribute("aria-label", off ? "BGM を鳴らす" : "BGM を止める");
  const label = bgmBtn.parentElement?.querySelector("small");
  if (label) label.textContent = off ? "BGM オフ" : "BGM";
}
function saveBgmChoice() {
  try { localStorage.setItem("rakuno-bgm-choice", bgmChoice.value); } catch {}
  if (bgmChoice.value !== "off") { bgmBefore = bgmChoice.value; try { localStorage.setItem("rakuno-bgm-before", bgmBefore); } catch {} }
  showBgmState();
}
bgmChoice.addEventListener("change", saveBgmChoice);
if (bgmBtn) bgmBtn.onclick = () => {
  bgmChoice.value = bgmChoice.value === "off" ? bgmBefore : "off";
  saveBgmChoice();
  showToast(bgmChoice.value === "off" ? "BGM を止めました" : "BGM を鳴らします", 1600);
};
setTimeout(showBgmState, 0);
let touchPlaying = false;
// Esc をブラウザが先に受け取ってマウスの固定を外した場合も、写真だけを閉じる。
let photoCursor = false;
let photoEscapeAt = -Infinity;
let viewMode = 1, lastGroundView = 1, zoom = 1; // はじめは3人称（自分の姿が見える）。1人称へは視点ボタンで切り替える
let gestureViewBack = null; // 1人称のままジェスチャーを始めたとき、終わったら1人称に戻す
const isBird = () => viewMode === 3;
// 一時停止で開いたときは、戻るボタンを見出しのすぐ下に出す（下まで送らずに押せるように）
function pause() {
  cancelWalkActions();
  photoCursor = ctrlFree = false;
  ctrlHint.hidden = true;
  document.getElementById("keyhelp").hidden = true;
  closeWalkDetail();
  startEl.classList.remove("hidden"); playBtn.textContent = "散歩をつづける";
  startEl.querySelector(".card").scrollTop = 0;
  playBtn.focus({ preventScroll: true });
}
document.getElementById("return-to-title").onclick = () => {
  location.reload();
};
// 171: スタート画面に、前回の続き（引き受けたクエストか、見に行くリスト）を1行出す
const resumeLine = document.getElementById("resume-line");
function updateResumeLine() {
  if (!resumeLine) return;
  let text = "";
  const q = quests.activeList?.()[0];
  if (q) text = t("続き：「{name}」を探して、{who}さんに報告する", { name: q.n, who: q.r });
  else {
    let go = [];
    try { const v = JSON.parse(localStorage.getItem("goList")); go = Array.isArray(v) ? v : []; } catch { /* 無視 */ }
    const g = go.find((x) => !quests.inBook(x.n ?? x));
    if (g) text = t("見に行くリスト：「{name}」", { name: g.n ?? g });
  }
  resumeLine.textContent = text;
  resumeLine.hidden = !text;
}
new MutationObserver(updateResumeLine).observe(startEl, { attributes: true, attributeFilter: ["class"] });
setTimeout(updateResumeLine, 0);
let exhibitNewsChecked = false;
playBtn.onclick = () => {
  bgm.start();
  if (!walkAutoChoice.checked && firstWalk.first && !tutorial.running) {
    startEl.classList.add("hidden");
    intro.start();
    bgm.update(env.settings.season, env.weather, env.hour, true, bgmChoice.value, true);
    return;
  }
  if (TOUCH) { touchPlaying = true; startEl.classList.add("hidden"); }
  else controls.lock();
  // 自分の企画展への反応が増えていたら知らせる（遊び始めて少ししてから、1回だけ）
  if (!exhibitNewsChecked) { exhibitNewsChecked = true; setTimeout(() => exhibition.checkNews().catch(() => {}), 4000); }
  // はじめて遊ぶときは、操作の練習（チュートリアル）を出す
  if (!walkAutoChoice.checked && !tutorial.seen && !tutorial.running && !practice.active && !firstWalk.event && firstWalk.legacy) tutorial.start();
};
controls.addEventListener("lock", () => {
  photoCursor = false;
  ctrlFree = false;
  ctrlHint.hidden = true;
  photoEscapeAt = -Infinity;
  startEl.classList.add("hidden");
});
controls.addEventListener("unlock", () => {
  if (tag?.playing) { tag.leave(); return; }
  if (!tag?.busy && !ctrlFree && !uiFree && startEl.classList.contains("hidden") &&
      ((!detail.hidden && detail.classList.contains("walk-detail")) || performance.now() - photoEscapeAt < 250)) {
    closeWalkDetail();
    photoCursor = true;
    showToast("景色をクリックすると、また見回せます", 1800);
    return;
  }
  if (!tag?.busy && !isBird() && !ctrlFree && !uiFree && !photoCursor) pause();
});
document.addEventListener("pointerlockerror", () => {
  if (photoCursor) showToast("景色をクリックすると、また見回せます", 2100);
  else if (!tag?.busy && !TOUCH && !uiFree && !ctrlFree) pause();
});
const isActive = () => !playBtn.disabled && (controls.isLocked || isBird() || touchPlaying || ctrlFree || uiFree || photoCursor);

// スタート地点: 酪農学園本館の前（無ければ範囲中央に最も近い学内の建物）
const named = buildingFootprints.filter((f) => f.name && f.campus);
const startB = named.find((f) => f.name === "酪農学園本館") ||
  (named.length ? named : buildingFootprints).reduce((a, f) => (Math.hypot(f.cx, f.cz) < Math.hypot(a.cx, a.cz) ? f : a));
// 始めの立ち位置: 白樺並木の前（本館側の入口から 12m 手前）に立ち、並木の奥（国道12号側）を向く。
// その場所が建物の中なら、本館の前にする
const [avW, avE] = [toXZ(...AVENUE[0]), toXZ(...AVENUE[AVENUE.length - 1])];
const avLen = Math.hypot(avE[0] - avW[0], avE[1] - avW[1]);
const avDir = [(avE[0] - avW[0]) / avLen, (avE[1] - avW[1]) / avLen];
const player = new THREE.Vector3(avE[0] + avDir[0] * 12, 0, avE[1] + avDir[1] * 12);
let lookAt = [avW[0], avW[1]];
if (insideBuilding(player.x, player.z)) {
  player.set(startB.cx, 0, startB.maxZ + 8);
  if (insideBuilding(player.x, player.z)) player.z += 15;
  lookAt = [startB.cx, startB.cz];
}
player.y = heightAt(player.x, player.z) + EYE;
const HOME = { x: player.x, z: player.z, look: [...lookAt] }; // 「戻る」で帰る場所（白樺並木の前）と向き
camera.position.copy(player);
camera.lookAt(lookAt[0], player.y, lookAt[1]);
head.quaternion.copy(camera.quaternion);
// ?at=緯度,経度 でその場所から始める（場所を指して確認・共有するため）
const at = new URLSearchParams(location.search).get("at")?.split(",").map(Number);
if (at?.length === 2 && at.every(Number.isFinite)) {
  const [ax, az] = toXZ(at[1], at[0]);
  player.set(ax, heightAt(ax, az) + EYE, az);
}

// 顔の向き: yaw（左右。北が 0 で、反時計回りが正）と、水平の前・右の向き
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const yawOf = () => euler.setFromQuaternion(head.quaternion).y;
const flatFwd = (y) => new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y));
const flatRight = (y) => new THREE.Vector3(Math.cos(y), 0, -Math.sin(y));

// ---- 自分のアバターと牛 ----
// 見た目: 学類のおすすめ（スタート画面か B キー）から選び、「着替える」で服や色を変えられる。選んだものはブラウザに覚えておく
// 値は "junkan" のような学類の名前か、着替えた見た目（"junkan~110000110"。models.js の encodeLook）
const AVATAR_KEYS = Object.keys(AVATAR_STYLES);
const savedStyle = (() => { try { return localStorage.getItem("avatarStyle"); } catch { return null; } })();
// 初めての散歩は白いTシャツと紺のパンツ。学類ごとのおすすめや保存済みの服は変えない。
const firstOutfit = encodeLook(AVATAR_KEYS[0], { outfit: 0, top: 1, pants: 0, hairC: 1 });
let avatar = makePerson(savedStyle || (firstWalk.first ? firstOutfit : AVATAR_KEYS[0]));
scene.add(avatar);
const avatarPickerEl = document.getElementById("avatar-picker");
function updateAvatarChoices(base) {
    for (const button of avatarPickerEl.children) {
      const selected = button.dataset.style === base;
      button.classList.toggle("on", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
}
function setAvatarStyle(id, announce = false) {
  const { base } = decodeLook(id);
  const old = avatar;
  avatar = makePerson(id);
  id = avatar.userData.style;
  avatar.position.copy(old.position); avatar.rotation.copy(old.rotation); avatar.visible = old.visible;
  scene.remove(old);
  old.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  scene.add(avatar);
  try { localStorage.setItem("avatarStyle", id); } catch { /* 保存できなくても続ける */ }
  updateAvatarChoices(base);
  if (announce) showToast(`アバター: ${AVATAR_STYLES[base].name}`);
  net.setProfile(myName(), id); // オンラインの相手にも見た目の変更を知らせる
}
for (const id of AVATAR_KEYS) {
  const st = AVATAR_STYLES[id];
  const b = document.createElement("button");
  b.type = "button"; b.dataset.style = id;
  b.title = `${st.group} ${st.name}（${st.outfit}）`;
  b.innerHTML = `<span class="sw" style="background:${st.swatch}"></span><span>${st.name}<small>${st.outfit}</small></span>`;
  b.onclick = (e) => { e.stopPropagation(); setAvatarStyle(id); };
  avatarPickerEl.append(b);
}
updateAvatarChoices(avatar.userData.base);
const cycleAvatar = () => setAvatarStyle(AVATAR_KEYS[(AVATAR_KEYS.indexOf(avatar.userData.base) + 1) % AVATAR_KEYS.length], true);
let bodyYaw = yawOf(), walkPhase = 0;

// 乗れる動物。相棒（buddy）は 1〜4 キーか画面下のボタンで種類を選べ、口笛で呼べる
const MOUNT_TYPES = {
  cow: { name: "牛", short: "牛", icon: icon("cow"), make: () => makeCow(7), walk: 5, run: 14 },
  horse: { name: "馬", short: "馬", icon: icon("horse"), make: makeHorse, walk: 7, run: 22 },
  bear: { name: "ヒグマ", short: "ヒグマ", icon: icon("bear"), make: makeBear, walk: 5, run: 16 },
  deer: { name: "エゾシカ", short: "シカ", icon: icon("deer"), make: makeDeer, walk: 6, run: 18 },
  // ワシは乗ると空を飛ぶ（遊覧飛行）。walk は巡航、run は Shift を押したときの速さ
  ojiro: { name: "オジロワシ", short: "オジロ", icon: icon("eagle"), make: makeWhiteTailedEagle, walk: 14, run: 40, fly: true },
  oowashi: { name: "オオワシ", short: "オオワシ", icon: icon("eagle"), make: makeStellersSeaEagle, walk: 16, run: 45, fly: true },
  // 自転車: 乗っている間に相棒を呼ぶ操作（Q キー・相棒のボタンを2回）をすると、ベルが鳴る
  bike: { name: "自転車", short: "自転車", icon: icon("bike"), make: makeBicycle, walk: 9, run: 18, bike: true },
};
const FLY_MAX_ALT = 400; // 地面からの高さの上限 (m)
const MOUNT_KEYS = Object.keys(MOUNT_TYPES);
const cows = []; // 乗れる動物すべて（相棒と、牛舎のそばの牛）
function addCow(x, z, yaw, kind = "cow") {
  const mesh = kind === "cow" ? makeCow(cows.length + 7) : MOUNT_TYPES[kind].make();
  scene.add(mesh);
  const c = { kind, mesh, x, y: heightAt(x, z), z, yaw, phase: 0, coming: false, stuck: 0 }; // y は足元の高さ（屋上にいることもある）
  cows.push(c);
  return c;
}
// 牛舎のそばに1頭ずつ、ほかにスタート地点の近くにも1頭置く
const freeSpotNear = (f, skip = 0) => {
  for (const [x, z] of [[f.cx, f.maxZ + 5], [f.cx, f.minZ - 5], [f.maxX + 5, f.cz], [f.minX - 5, f.cz]])
    if (!insideBuilding(x, z) && !insideBuilding(x, z - 1.3) && !insideBuilding(x, z + 1.3) && skip-- <= 0) return [x, z];
  return null;
};
for (const f of buildingFootprints.filter((f) => f.campus && (f.kind === "cowshed" || /牛舎/.test(f.name || ""))).slice(0, 8)) {
  const s = freeSpotNear(f);
  if (s) addCow(s[0], s[1], Math.random() * Math.PI * 2);
}
// 相棒: スタート地点の近くに置く
let buddy;
{
  const y = yawOf(), f = flatFwd(y), r = flatRight(y);
  const x = player.x + f.x * 7 + r.x * 4, z = player.z + f.z * 7 + r.z * 4;
  buddy = addCow(insideBuilding(x, z) ? player.x + r.x * 4 : x, insideBuilding(x, z) ? player.z + r.z * 4 : z, y + Math.PI / 2);
}
let riding = null; // 乗っている動物
const typeOf = (c) => MOUNT_TYPES[c.kind];
const nameOf = (c) => typeOf(c).name;
// 乗ったときの目の高さ: 背中の高さ + 座った人の目まで
const eyeH = () => (riding ? riding.mesh.userData.saddleY + 1.05 : EYE);
const nearestCow = () => {
  let best = null, bd = RIDE_REACH;
  for (const c of cows) { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < bd) { bd = d; best = c; } }
  return best;
};
// 飛んでいる最中か（ワシに乗っていて、地面から離れている）
let landing = false, flySpeed = 0, climbBoost = 0, viewBeforeFlight = null;
let landHeld = false; // 着陸を始めたときに Space を押していたか（押し直すまでは、着陸をやめない）
const flying = () => riding && typeOf(riding).fly;
const feetY = () => player.y - eyeH();
const altitude = () => feetY() - groundAt(player.x, player.z, feetY());
// target: 乗る動物（タップしたとき）。force: 空中でもすぐ降りる（はじめの場所に戻るとき）
function buddyReady() {
  if (firstWalk.buddy) return true;
  showToast("相棒はシオリさんに紹介された人の頼みを一つかなえると呼べるよ");
  return false;
}
function toggleRide(target = null, force = false) {
  if (autoWalk && !force) return;
  // 空中で降りようとしたら、まず着陸する。着陸の途中でもう一度押したら、着陸をやめる（押しまちがえたときに戻せるように）
  if (!force && flying() && altitude() > 1) {
    landing = !landing;
    if (landing) { climbBoost = 0; landHeld = !!keys.Space; } // 押す前の上昇で、すぐ着陸がやめにならないように
    showToast(landing ? `着陸します（もう一度押すか、${TOUCH ? "上昇ボタン" : "Space"}でやめる）` : "着陸をやめました", 2400);
    return;
  }
  if (riding) {
    if (typeOf(riding).fly) {
      riding.mesh.userData.flying = false;
      if (viewBeforeFlight !== null) { viewMode = viewBeforeFlight; viewBeforeFlight = null; }
      env.setWide(false);
    }
    landing = false;
    // 動物の右に降りる（壁があれば左、両方ともだめなら動物のいた所）。屋上にいれば屋上に降りる
    const foot = feetY();
    riding.y = foot;
    const r = flatRight(riding.yaw);
    let x = riding.x + r.x * 1.8, z = riding.z + r.z * 1.8;
    if (blockedAt(x, z, foot)) { x = riding.x - r.x * 1.8; z = riding.z - r.z * 1.8; }
    if (blockedAt(x, z, foot)) { x = riding.x; z = riding.z; }
    riding = null;
    player.set(x, groundAt(x, z, foot) + EYE, z);
  } else {
    const c = target || nearestCow();
    if (!c) return;
    if (c === buddy && !buddyReady()) return;
    riding = c; c.coming = false;
    player.set(c.x, c.y + eyeH(), c.z);
    bodyYaw = c.yaw;
    if (typeOf(c).fly) {
      // 遊覧飛行: 少し浮かせて飛び立つ。景色が見渡せるよう「引き」の視点にし、霧を遠くする
      c.mesh.userData.flying = true;
      player.y += 3; flySpeed = typeOf(c).walk;
      if (viewMode === 0 || viewMode === 1) { viewBeforeFlight = viewMode; viewMode = 2; }
      env.setWide(true);
      showToast(`${nameOf(c)}で遊覧飛行！ ${TOUCH ? "スティック前で加速、上矢印のボタンで上昇" : "W で加速、Space で上昇、C で下降"}`, 3500);
    }
  }
  walkMotion.release();
  vy = 0;
}
// 相棒の種類を変える（乗っているときはその場で乗り換える）
// quiet: 「相棒: 〇〇」を出さない（続けて呼ぶので、呼んだ知らせだけにする）
function setBuddyKind(kind, quiet = false) {
  if (!buddyReady()) return;
  if (buddy.kind === kind) return;
  // 飛んでいる最中は、地上の動物に変えられない
  if (riding === buddy && flying() && !MOUNT_TYPES[kind].fly) { showToast("着陸してから変えてください"); return; }
  const wasFlying = riding === buddy && flying();
  const foot = feetY();
  scene.remove(buddy.mesh);
  buddy.kind = kind;
  buddy.mesh = MOUNT_TYPES[kind].make();
  scene.add(buddy.mesh);
  if (wasFlying) buddy.mesh.userData.flying = true;
  else if (riding === buddy) {
    // 地上で乗ったまま種類を変えた: ワシになったら飛び立つため、いったん降りて乗り直す
    if (MOUNT_TYPES[kind].fly) { buddy.y = foot; riding = null; toggleRide(); }
    else player.y = foot + eyeH();
  }
  updatePicker();
  if (!quiet) showToast(`相棒: ${MOUNT_TYPES[kind].name}${riding === buddy || TOUCH ? "" : "（Q キー、同じ数字キーを2回で呼べます）"}`);
}
// 口笛「ピューイ」: 降りている相棒が走ってくる。遠すぎるときは近くまで来てから走る
let buddyCalls = 0; // 相棒を呼んだ回数（チュートリアルで使う）
function whistle() {
  if (!riding && !buddyReady()) return;
  buddyCalls++;
  playWhistle();
  if (riding && typeOf(riding).bike) { playBell(); showToast("チリンチリン！"); return; } // 自転車ではベル
  if (riding) { showToast("ピューイ！"); return; }
  const d = Math.hypot(buddy.x - player.x, buddy.z - player.z);
  if (d > 150) {
    const f = flatFwd(yawOf());
    buddy.x = player.x - f.x * 60; buddy.z = player.z - f.z * 60;
    if (insideBuilding(buddy.x, buddy.z)) { buddy.x = player.x - f.x * 8; buddy.z = player.z - f.z * 8; }
    buddy.y = heightAt(buddy.x, buddy.z);
  }
  buddy.coming = true; buddy.stuck = 0;
  showToast(`ピューイ！ ${nameOf(buddy)}がやってくる`);
}

// ---- 呼び寄せる動物（キタキツネ・エゾタヌキ・エゾリス） ----
const CRITTER_TYPES = {
  fox: { name: "キタキツネ", make: makeFox, speed: 9, count: 7 },
  tanuki: { name: "エゾタヌキ", make: makeTanuki, speed: 6, count: 5 },
  squirrel: { name: "エゾリス", make: makeSquirrel, speed: 7, count: 6 },
};
const critters = [];
{
  // 大学の敷地の中で、建物のない所にばらまく
  const xs = campusPolys.flat().map((p) => p[0]), zs = campusPolys.flat().map((p) => p[1]);
  const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  for (const [kind, t] of Object.entries(CRITTER_TYPES))
    for (let n = 0, tries = 0; n < t.count && tries < 500; tries++) {
      const x = ax + Math.random() * (bx - ax), z = az + Math.random() * (bz - az);
      if (!inCampus(x, z) || insideBuilding(x, z)) continue;
      const mesh = t.make();
      scene.add(mesh);
      critters.push({ kind, mesh, x, z, hx: x, hz: z, yaw: Math.random() * 6.28, phase: 0, following: false, tx: x, tz: z, wait: Math.random() * 4 });
      n++;
    }
}
// ---- 野生動物（鳥・ネズミ・ウサギ・昆虫・フクロウなど。wildlife.js） ----
const wildlife = (() => {
  const xs = campusPolys.flat().map((p) => p[0]), zs = campusPolys.flat().map((p) => p[1]);
  const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const spot = () => {
    for (let i = 0; i < 300; i++) {
      const x = ax + Math.random() * (bx - ax), z = az + Math.random() * (bz - az);
      if (inCampus(x, z) && !insideBuilding(x, z)) return [x, z];
    }
    return null;
  };
  // 野生のエゾシカ（近づけば乗れる）
  for (let n = 0; n < 4; n++) { const s = spot(); if (s) addCow(s[0], s[1], Math.random() * Math.PI * 2, "deer"); }
  return createWildlife({ scene, heightAt, spot, forceAll: new URLSearchParams(location.search).get("wild") === "all" });
})();
const followers = []; // ついてくる順
let warnedFox = false;
// 「るーるるるる」: 近くの動物が集まって後ろについてくる。ついてきているときにもう一度呼ぶと、解散する
const CALL_RANGE = 60, CALL_MAX = 10; // 「るーるるるる」で来る範囲 (m) と、いちどに来る数の上限
function callCritters() {
  playRururu();
  if (followers.length) {
    for (const c of followers) { c.following = false; c.hx = c.x; c.hz = c.z; }
    followers.length = 0;
    showToast("るーるるるる… みんな森へ帰っていった");
    return;
  }
  // 60m 以内の動物（キツネたちと、野生の鳥・けもの）が、近い順に10匹まで来る。だれもいなければ、近いキツネたちを3匹
  const all = [...critters, ...wildlife.callable(player.x, player.z, CALL_RANGE)]
    .map((c) => ({ c, d: Math.hypot(c.x - player.x, c.z - player.z) })).sort((a, b) => a.d - b.d);
  const coming = all.filter((e) => e.d < CALL_RANGE).slice(0, CALL_MAX);
  const pickUp = coming.length ? coming : all.filter((e) => !e.c.t).slice(0, 3);
  for (const { c } of pickUp) { c.following = true; followers.push(c); }
  const names = [...new Set(followers.map((c) => c.t?.name ?? CRITTER_TYPES[c.kind].name))].join("・");
  showToast(`るーるるるる… ${names}が ${followers.length} 匹ついてくる`);
  if (!warnedFox && followers.some((c) => c.kind === "fox")) {
    warnedFox = true;
    setTimeout(() => showToast("本物のキタキツネには近づかず、えさもあげないでね（エキノコックス症のおそれがあります）", 5000), 2200);
  }
}
// 自分が歩いた跡。ついてくる動物は、この跡をたどって列になる
const trail = [];
function recordTrail() {
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(last[0] - player.x, last[1] - player.z) > 0.25) {
    trail.push([player.x, player.z]);
    if (trail.length > 800) trail.shift();
  }
}
// 跡を、いまの位置から d メートル戻った点
function trailPoint(d) {
  let x = player.x, z = player.z;
  for (let i = trail.length - 1; i >= 0; i--) {
    const [px, pz] = trail[i];
    const s = Math.hypot(px - x, pz - z);
    if (s >= d) { const k = d / s; return [x + (px - x) * k, z + (pz - z) * k]; }
    d -= s; x = px; z = pz;
  }
  return [x, z];
}

// ---- 走りっぱなし（Shift を素早く2回、スマホは「走る」のボタン） ----
const walkActions = { jumps:0, centered:0, homes:0, ran:0, lockRan:0, crept:0, climbed:0, turned:0, accelerated:0, descended:0, double:0 };
let runLock = false, lastShift = 0;
function toggleRunLock() {
  runLock = !runLock;
  document.getElementById("t-run")?.classList.toggle("on", runLock);
  showToast(runLock ? "走りっぱなし ON" : "走りっぱなし OFF");
}

// ---- 時間帯・天気・季節の設定（スタート画面） ----
const clockEl = document.getElementById("clock");
// ゲームの中の月: 今の季節に現実の月が入っていれば現実の月、入っていなければその季節のまん中の月
function gameMonth() {
  const real = new Date(Date.now() + 9 * 3600e3).getUTCMonth() + 1;
  const months = SEASONS[env.season]?.months;
  return !months || months.includes(real) ? real : months[1];
}
function updateClock() {
  const h = env.hour, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const w = WEATHERS[env.weather];
  const curSeason = SEASONS[env.season] ? t(SEASONS[env.season].name) : "";
  const time = `${icon("clock")} ${hh}:${String(mm).padStart(2, "0")}${env.settings.time === "fast" ? t("（早回し）") : ""}　`;
  const rs = recordSeason();
  const season = rs === "all" ? "" : `　${t("{season}の記録", { season: t(SEASONS[rs].name) })}`;
  setHTML(clockEl, `${curSeason ? `${curSeason}　` : ""}${t("{m}月", { m: gameMonth() })}　${time}${icon(w.icon)} ${t(w.name)}${weatherPref === "auto" ? t("（移り変わる）") : ""}${season}`);
  // スマホの左上の短い札: 季節・月・時刻・天気（mobile-ui.js が読む）
  const short = `${t("{m}月", { m: gameMonth() })}|${hh}:${String(mm).padStart(2, "0")}|${w.icon}|${t(w.name)}`;
  if (clockEl.dataset.short !== short) clockEl.dataset.short = short;
  if (clockEl.dataset.season !== curSeason) clockEl.dataset.season = curSeason;
  if (clockEl.dataset.seasonKey !== env.season) clockEl.dataset.seasonKey = env.season || "";
}
const ENV_UI = {
  season: [
    { id: "fast", name: "早回し", items: { "cycle:real": "今の季節から", "cycle:spring": "春から", "cycle:summer": "夏から", "cycle:autumn": "秋から", "cycle:winter": "冬から" } },
    { id: "fixed", name: "固定", items: { random: "おまかせ", real: "現実の季節", spring: "春", summer: "夏", autumn: "秋", winter: "冬" } },
  ],
  time: [
    { id: "fast", name: "早回し", items: { fast: TIME_MODES.fast.name } },
    { id: "fixed", name: "固定", items: Object.fromEntries(Object.entries(TIME_MODES).filter(([k]) => k !== "fast").map(([k, v]) => [k, v.name])) },
  ],
  weather: [
    { id: "auto", name: "移り変わる", items: { auto: "5〜10分ごとに変わる" } },
    { id: "fixed", name: "固定", items: { pick: "おまかせ", ...Object.fromEntries(Object.entries(WEATHERS).map(([k, v]) => [k, `${icon(v.icon)} ${v.name}${k === "snow" ? "（冬だけ）" : ""}`])) } },
  ],
};
// いま選んでいるもの（ボタンの値）
const envValue = (key) => (key === "season" ? (seasonPref === "cycle" ? `cycle:${cycleStart}` : seasonPref) : key === "time" ? env.settings.time : weatherPref);
const envTab = {}; // いま開いているタブ
function saveEnv() {
  try { localStorage.setItem("envSettings", JSON.stringify({ time: env.settings.time, seasonPref, cycleStart, weatherPref, records: recordPref })); } catch { /* 保存できなくても続ける */ }
}
// 季節が変わったときに作り直すもの
const reduceMotionMq = matchMedia("(prefers-reduced-motion: reduce)");
// 季節が変わる瞬間（151）: 新しい季節の色の帯が、画面の手前（下）から奥（上）へ流れる
const SWEEP_COLOR = { spring: "rgba(240, 170, 190, .45)", summer: "rgba(90, 170, 80, .42)", autumn: "rgba(214, 120, 40, .45)", winter: "rgba(235, 242, 250, .6)" };
function seasonSweep(s) {
  if (reduceMotionMq.matches || !SWEEP_COLOR[s]) return;
  const el = Object.assign(document.createElement("div"), { className: "season-sweep" });
  el.style.setProperty("--sw", SWEEP_COLOR[s]);
  document.body.append(el);
  setTimeout(() => el.remove(), 1700);
}
function seasonChanged() { updateLand(); recordsChanged(); seasonSweep(landLook()); }
// 出す記録が変わったら、目印とクエストを作り直す（季節を変えたとき・記録の設定を変えたとき・グループに入ったり抜けたりしたとき）
let shownRecords = null;
function recordsChanged(force = false) {
  const r = recordSeason();
  syncRecordButtons();
  if (r === shownRecords && !force) return;
  shownRecords = r;
  rebuildMarkers(); quests.setSeason(r); updateClock();
}
// 生き物の記録のボタン
const recordRow = document.getElementById("env-records");
for (const [val, label] of [["all", "すべての記録"], ["season", "いまの季節の記録"]]) {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.val = val; b.textContent = label;
  b.onclick = (e) => {
    e.stopPropagation();
    recordPref = val; saveEnv(); recordsChanged();
    if (inGroup() && val === "season") showToast("グループを組んでいる間は、すべての記録を出します", 2600);
  };
  recordRow.append(b);
}
function syncRecordButtons() {
  const g = inGroup();
  for (const b of recordRow.children) { b.classList.toggle("on", b.dataset.val === (g ? "all" : recordPref)); b.classList.toggle("off", g && b.dataset.val === "season"); }
  document.getElementById("env-records-note").hidden = !g;
}
function chooseEnv(key, val) {
  const before = env.settings.season;
  let note = "";
  if (key === "season") {
    if (val.startsWith("cycle:")) {
      // 早回しを、選んだ季節の朝から始める（時間も早回しにする）
      seasonPref = "cycle"; cycleStart = val.slice(6); cycleBase = env.days;
      env.apply({ time: "fast" }); env.setHour(6);
    } else {
      seasonPref = val;
      if (env.settings.time === "fast") { env.apply({ time: "real" }); note = "季節を固定したので、時間を現実の時刻にしました（早回しは季節とセット）"; }
    }
    env.apply({ season: seasonFromPref(seasonPref) });
  } else if (key === "time") {
    env.apply({ time: val });
    if (val === "fast" && seasonPref !== "cycle") { seasonPref = "cycle"; cycleStart = "real"; cycleBase = env.days; note = "季節も早回し（今の季節から）にしました"; }
    if (val !== "fast" && seasonPref === "cycle") { seasonPref = "random"; note = "時間を固定したので、季節を「おまかせ」にしました（早回しは時間とセット）"; }
    env.apply({ season: seasonFromPref(seasonPref) });
  } else {
    if (val === "snow" && env.season !== "winter") { showToast("雪は冬だけ選べます", 2200); return; }
    weatherPref = val;
    env.apply({ weather: weatherFromPref() });
  }
  if (keepSnowInWinter()) note = note || "冬ではないので、雪をやめて季節に合う天気にしました";
  if (env.settings.season !== before) seasonChanged();
  saveEnv(); syncEnvButtons(); updateBirches(); updateClock();
  if (note) showToast(note, 2800);
}
for (const [key, tabs] of Object.entries(ENV_UI)) {
  const row = document.getElementById(`env-${key}`);
  row.classList.add("env-tabbed");
  const head = document.createElement("div");
  head.className = "env-tabs";
  row.append(head);
  envTab[key] = tabs.find((t) => envValue(key) in t.items)?.id || tabs[0].id;
  for (const t of tabs) {
    const tb = document.createElement("button");
    tb.type = "button"; tb.className = "env-tab"; tb.dataset.tab = t.id; tb.textContent = t.name;
    tb.onclick = (e) => { e.stopPropagation(); envTab[key] = t.id; syncEnvButtons(); };
    head.append(tb);
    const box = document.createElement("div");
    box.className = "env-items"; box.dataset.tab = t.id;
    for (const [val, label] of Object.entries(t.items)) {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.val = val; b.innerHTML = label;
      b.onclick = (e) => { e.stopPropagation(); chooseEnv(key, val); };
      box.append(b);
    }
    row.append(box);
  }
}
// ボタンの「選んでいる」表示と、開いているタブを、いまの設定にそろえる
function syncEnvButtons() {
  for (const key of Object.keys(ENV_UI)) {
    const row = document.getElementById(`env-${key}`), v = envValue(key);
    for (const tb of row.querySelectorAll(".env-tab")) {
      tb.classList.toggle("open", tb.dataset.tab === envTab[key]);
      // 選んでいるもののあるタブに印
      tb.classList.toggle("has", !!row.querySelector(`.env-items[data-tab="${tb.dataset.tab}"] [data-val="${v}"]`));
    }
    for (const box of row.querySelectorAll(".env-items")) box.hidden = box.dataset.tab !== envTab[key];
    for (const b of row.querySelectorAll(".env-items button")) {
      b.classList.toggle("on", b.dataset.val === v);
      if (key === "weather" && b.dataset.val === "snow") b.classList.toggle("off", env.season !== "winter");
    }
  }
}
syncEnvButtons();
// 特別な空が出たら知らせる
env.onChange((e) => {
  if (e.type !== "sky") return;
  const text = { rainbow: "空に虹がかかっています！太陽と反対の空を見てみよう", vivid: "空がまっ赤な夕焼けに染まっています", aurora: "北の空にオーロラが！めったに見られない光景です" }[e.sky];
  if (text) showToast(text, 5000);
});
env.onChange(({ type, weather }) => { if (type !== "weather") return; showToast(`天気が${WEATHERS[weather].name}になりました`); updateClock(); updateBirches(); });
updateClock();

// ---- ジェスチャー ----
// 自分のアバターに再生させ、avatar-gesture イベントでも知らせる（将来、複数人で同時につなぐときに相手へ送る）
const gestureEl = document.getElementById("gestures");
const gestureBtn = document.getElementById("t-gesture");
function toggleGestures(open = gestureEl.hidden) {
  if (open && !chatEl.hidden) toggleChat(false);
  gestureEl.hidden = !open;
  gestureBtn?.classList.toggle("on", open);
  if (open) panelOpened(); else panelClosed();
}
function playGesture(id) {
  toggleGestures(false);
  if (riding && id === "lie") { showToast("乗っている間は寝転がれません"); return; }
  // 寝転がっているときにもう一度選ぶと起きる
  if (avatar.userData.gesture?.id === id && GESTURES[id].dur === Infinity) { avatar.userData.stopGesture(); return; }
  const t0 = performance.now() / 1000;
  avatar.userData.playGesture(id, t0);
  if (viewMode === 0) { viewMode = 1; gestureViewBack = 0; } // 1人称では自分の姿が見えないので、その間だけ3人称に
  showToast(GESTURES[id].name);
  dispatchEvent(new CustomEvent("avatar-gesture", { detail: { id, t0 } }));
}
GESTURE_KEYS.forEach((id, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = `${icon(GESTURES[id].icon)}<small>${TOUCH ? "" : i + 1 + " "}${GESTURES[id].name}</small>`;
  b.onclick = (e) => { e.stopPropagation(); playGesture(id); };
  gestureEl.append(b);
});

// ---- パネル（チャット・ジェスチャー）を開いている間は、PC でもマウスで選べるようにする ----
// 読み物は固定を保ったまま照準で選ぶ。地図など通常のマウスを要する窓だけ固定を外す。
let uiFree = false;
function panelOpened(native = false) {
  walkMotion.release();
  closeWalkDetail();
  if (photoCursor) { photoCursor = false; uiFree = true; return; }
  if (TOUCH || !controls.isLocked) return;
  uiFree = true;
  if (native === true) controls.unlock();
  else beginAim();
}
function panelClosed() {
  if (!uiFree) return;
  if (readingPanel()) return;
  uiFree = false;
  stopAim();
  if (!controls.isLocked && startEl.classList.contains("hidden")) controls.lock();
}

// ---- チャット（定型文だけ） ----
const chatEl = document.getElementById("chat");
const chatLogEl = document.getElementById("chatlog");
let chatTab = 0, lastChatAt = 0;
function renderChat() {
  const cat = CHAT_CATEGORIES[chatTab];
  chatEl.innerHTML = `<header><b>${icon("chat")} チャット</b><button type="button" class="chat-close" aria-label="閉じる">×</button></header>
    <div class="tabs">${CHAT_CATEGORIES.map((c, i) => `<button type="button" data-tab="${i}" aria-pressed="${i === chatTab}" class="${i === chatTab ? "on" : ""}">${icon(c.icon)} ${c.name}</button>`).join("")}</div>
    <div class="phrases">${cat.phrases.map(([id, text], i) => `<button type="button" data-id="${id}"><kbd>${i + 1}</kbd>${text}</button>`).join("")}</div>
    <p class="help"><kbd>1</kbd>〜<kbd>${cat.phrases.length}</kbd> で送る　<kbd>←</kbd><kbd>→</kbd> 種類を切り替え　<kbd>Enter</kbd> / <kbd>Esc</kbd> 閉じる</p>`;
}
chatEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const b = e.target.closest("button");
  if (!b) return;
  if (b.classList.contains("chat-close")) toggleChat(false);
  else if (b.dataset.tab) {
    chatTab = Number(b.dataset.tab);
    renderChat();
    chatEl.querySelector(".tabs .on").focus({ preventScroll: true });
  }
  else if (b.dataset.id) sendChat(Number(b.dataset.id));
});
// PC の左下のボタン: 設定（一時停止の画面を開く。Esc と同じ）とチャット（Enter と同じ）
document.getElementById("pc-settings").onclick = (e) => {
  e.stopPropagation();
  if (controls.isLocked) controls.unlock(); // マウスの固定を外すと、一時停止の画面が出る
  else pause();
};
// 左下の iNaturalist の入口: 野帳の「記録してみよう」を開く
document.getElementById("pc-book").onclick = (e) => { e.stopPropagation(); quests.toggleBook(); };
document.getElementById("pc-inat").onclick = (e) => { e.stopPropagation(); quests.openBookAt("join"); };
document.getElementById("pc-home").onclick = (e) => { e.stopPropagation(); goHome(); };
document.getElementById("pc-chat").onclick = (e) => { e.stopPropagation(); toggleChat(true); };
function toggleChat(open = chatEl.hidden) {
  if (open) { toggleGestures(false); renderChat(); }
  chatEl.hidden = !open;
  document.getElementById("t-chat")?.classList.toggle("on", open);
  if (open) panelOpened(); else panelClosed();
}
// スマホ: チャットの記録は、右端の設定ボタン（その下にたたんだチュートリアルがあれば、さらにその下）に出す
function placeChatLog() {
  let bottom = 0;
  for (const id of [TOUCH ? "t-pause" : "minimap", "tutorial"]) {
    const a = document.getElementById(id);
    if (!a || a.hidden || !a.getClientRects().length) continue;
    if (id === "tutorial" && !a.classList.contains("folded")) continue;
    bottom = Math.max(bottom, a.getBoundingClientRect().bottom);
  }
  if (TOUCH) chatLogEl.style.top = bottom ? `${bottom + 8}px` : "";
  // 左上の列（クエスト・オンラインの一覧など）は、左下のボタン（PC は iNaturalist の入口などの列、スマホは相棒のボタン）の上端までに収める
  const side = document.getElementById(TOUCH ? "pick-toggle" : "side-buttons");
  const hudEl = document.getElementById("hud");
  if (side?.getClientRects().length && hudEl) {
    const max = `${Math.max(120, Math.round(side.getBoundingClientRect().top - hudEl.getBoundingClientRect().top - 12))}px`;
    if (document.documentElement.style.getPropertyValue("--hud-max") !== max) document.documentElement.style.setProperty("--hud-max", max);
  }
}
function addChatLog(who, text) {
  const d = document.createElement("div");
  d.textContent = `${who}：${text}`;
  chatLogEl.append(d);
  while (chatLogEl.children.length > 4) chatLogEl.firstChild.remove();
  placeChatLog();
  setTimeout(() => d.classList.add("old"), 8000);
  setTimeout(() => d.remove(), 8700);
}
function sendChat(id) {
  const now = performance.now();
  if (now - lastChatAt < 1500) { showToast("少し待ってから送ってね"); return; }
  lastChatAt = now;
  const text = phraseText(id);
  showBubble(avatar, text);
  addChatLog(myName(), text);
  net.sendChat(id);
  if (!net.online) showToast("オンラインではないので、自分の画面にだけ出ます");
  toggleChat(false);
}
// チャットを開いているときのキー。処理したら true
function chatKey(e) {
  if (chatEl.hidden) return false;
  const cat = CHAT_CATEGORIES[chatTab];
  const n = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"].indexOf(e.code);
  if (n >= 0 && n < cat.phrases.length) sendChat(cat.phrases[n][0]);
  else if (e.code === "ArrowRight" || (e.code === "Tab" && !e.shiftKey)) { chatTab = (chatTab + 1) % CHAT_CATEGORIES.length; renderChat(); }
  else if (e.code === "ArrowLeft" || (e.code === "Tab" && e.shiftKey)) { chatTab = (chatTab + CHAT_CATEGORIES.length - 1) % CHAT_CATEGORIES.length; renderChat(); }
  else if (e.code === "Enter" || e.code === "Escape") toggleChat(false);
  else return true; // ほかのキー（歩くなど）は、開いている間は効かせない
  e.preventDefault();
  return true;
}

// ---- PC の操作説明は keyhelp.js（H キーで toggleKeyHelp） ----
function showKeyHelp() {
  if (TOUCH) return;
  if (toggleKeyHelp()) panelOpened();
  else panelClosed();
}
document.querySelector("#keyhelp button").onclick = showKeyHelp;

// ---- クエストの難しさ（設定画面）と、「かんたん」のときに対象の目印に立てる光の柱 ----
function setupQuestDifficulty() {
  const row = document.getElementById("quest-diff");
  const OPTS = [["auto", "自動（はじめは かんたん）"], ["easy", "かんたん（目印が光る）"], ["normal", "ふつう"], ["hard", "むずかしい（ヒントが少ない）"]];
  for (const [v, label] of OPTS) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.val = v; b.textContent = label;
    b.classList.toggle("on", quests.difficulty === v);
    b.onclick = (e) => { e.stopPropagation(); quests.setDifficulty(v); for (const c of row.children) c.classList.toggle("on", c === b); showToast(`クエストの難しさ：${label}（いまは「${quests.difficultyNow}」）`, 2600); };
    row.append(b);
  }
  // 近づくと音で知らせる（あたたかい・つめたい）の切りかえ
  const beep = document.createElement("button");
  beep.type = "button"; beep.className = "quest-beep";
  const sync = () => { beep.textContent = `近づくと音で知らせる：${quests.beep ? "オン" : "オフ"}`; beep.classList.toggle("on", quests.beep); };
  beep.onclick = (e) => { e.stopPropagation(); quests.setBeep(!quests.beep); sync(); };
  sync(); row.after(beep);
}
const glowBeams = [];
const glowGeo = new THREE.CylinderGeometry(0.35, 0.35, 14, 10, 1, true).translate(0, 7, 0);
let lastGlow = 0;
// ヒントの丸（地図の黄色い円）を、景色の地面にも輪で出す。地面の高さに沿わせる
const hintRings = [];
let hintRingKey = "";
function updateHintRings() {
  const list = quests.targets().filter((a) => a.r >= 12);
  const key = list.map((a) => `${Math.round(a.x)},${Math.round(a.z)},${Math.round(a.r)}`).join("|");
  if (key === hintRingKey) return;
  hintRingKey = key;
  for (const m of hintRings) { scene.remove(m); m.geometry.dispose(); }
  hintRings.length = 0;
  for (const a of list) {
    const pts = [];
    const seg = Math.max(48, Math.round(a.r * 1.2));
    for (let i = 0; i < seg; i++) { const th = (i / seg) * Math.PI * 2, x = a.x + Math.cos(th) * a.r, z = a.z + Math.sin(th) * a.r; pts.push(new THREE.Vector3(x, heightAt(x, z) + 0.6, z)); }
    const m = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.85, fog: false }));
    scene.add(m); hintRings.push(m);
  }
}
function updateQuestGlow(t) {
  if (t - lastGlow > 0.5) {
    lastGlow = t;
    updateHintRings();
    const list = quests.glowTargets();
    while (glowBeams.length < list.length) {
      const m = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      scene.add(m); glowBeams.push(m);
    }
    glowBeams.forEach((m, i) => { const o = list[i]; m.visible = !!o; if (o) m.position.set(o.x, heightAt(o.x, o.z), o.z); });
  }
  for (const m of glowBeams) if (m.visible) m.material.opacity = 0.32 + Math.sin(t * 3) * 0.14;
}
// ---- 集合写真・記念写真（photo.js） ----
// 写真: 写す一瞬だけ、選ばなかったもの（建物の名前・生き物の目印・名前のタグ）を消し、自分の名前のタグを出す
function photoPrepare(o) {
  const undo = [];
  const hide = (obj) => { if (obj && obj.visible) { obj.visible = false; undo.push(() => { obj.visible = true; }); } };
  if (!o.b) labelSprites.forEach(hide);
  if (!o.m) { hide(markers.balls); hide(markers.poles); for (const sp of markers.activePhotos.values()) hide(sp); }
  if (!o.n) scene.traverse((x) => { if (x.userData?.nameTag) hide(x); });
  if (o.s) {
    const tag = nameLabel(myName());
    avatar.add(tag);
    undo.push(() => { avatar.remove(tag); tag.material.map?.dispose(); tag.material.dispose(); });
  }
  return () => undo.forEach((f) => f());
}
const photo = createPhoto({ renderer, scene, camera, net: () => net, avatar: () => avatar, prepare: (o) => photoPrepare(o),
  playGesture: (id) => playGesture(id), showToast: (...a) => showToast(...a), withSan, panelOpened: () => panelOpened(), panelClosed: () => panelClosed() });
// ---- 今日の一枚（45）: 前日の記録を最優先、なければ現実の月・季節に合わせて日替わりで1件選ぶ ----
function pickTodayPhoto(list) {
  const jst = new Date(Date.now() + 9 * 3600e3);
  const todayStr = jst.toISOString().slice(0, 10);
  const yest = new Date(jst.getTime() - 86400e3);
  const yestStr = yest.toISOString().slice(0, 10);
  const curMonth = jst.getUTCMonth() + 1;
  const seasonMonths = SEASONS[seasonOfMonth(curMonth)].months;
  const jpRe = /[ぁ-んァ-ヶ一-龠]/;
  const withPhoto = list.filter((o) => o.photo && o.name);
  if (!withPhoto.length) return null;
  const preferJp = (arr) => { const j = arr.filter((o) => jpRe.test(o.name)); return j.length ? j : arr; };
  let pool = withPhoto.filter((o) => o.date === yestStr || o.added === yestStr);
  let reason = "昨日の観察記録";
  if (!pool.length) {
    pool = withPhoto.filter((o) => Number(o.date?.slice(5, 7)) === curMonth);
    reason = `いまの時期（${curMonth}月）の記録`;
  }
  if (!pool.length) {
    pool = withPhoto.filter((o) => seasonMonths.includes(Number(o.date?.slice(5, 7))));
    reason = "今の季節の記録";
  }
  if (!pool.length) {
    pool = withPhoto;
    reason = "キャンパスの記録";
  }
  pool = preferJp(pool);
  let h = 2166136261;
  for (const ch of todayStr) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  const obs = pool[(h >>> 0) % pool.length];
  return { obs, reason };
}
let todayPick;
// 掲示板・今日の一枚からの一時プレビュー移動（動き回れず、ボタンまたは 10秒後に元の場所へ自動で戻る）
let obsPreview = null;
let previewBarEl = null;
function returnFromPreview() {
  if (!obsPreview) return;
  const p = obsPreview;
  obsPreview = null;
  clearInterval(p.timer);
  player.set(p.x, p.y, p.z);
  camera.position.copy(player);
  head.quaternion.copy(p.quat);
  bodyYaw = p.yaw;
  detail.hidden = true;
  if (previewBarEl) previewBarEl.hidden = true;
  document.body.classList.remove("previewing");
  showToast(`${p.backLabel}に戻りました`, 2000);
}
function warpToObs(o, backLabel = "元の場所") {
  if (!o) return;
  if (obsPreview) returnFromPreview();
  if (riding) toggleRide(null, true);
  setAutoMove(0);
  stopAutoWalk();
  const saved = { x: player.x, y: player.y, z: player.z, quat: head.quaternion.clone(), yaw: bodyYaw, backLabel, left: 30, timer: 0, lastWarn: 0 };
  const offsets = [[2.5, 2.5], [-2.5, 2.5], [2.5, -2.5], [-2.5, -2.5], [0, 3.5], [3.5, 0]];
  let wx = o.x + 2.5, wz = o.z + 2.5;
  for (const [dx, dz] of offsets) {
    if (!insideBuilding(o.x + dx, o.z + dz)) { wx = o.x + dx; wz = o.z + dz; break; }
  }
  player.set(wx, heightAt(wx, wz) + EYE, wz);
  camera.position.copy(player);
  camera.lookAt(o.x, player.y - 0.6, o.z);
  head.quaternion.copy(camera.quaternion);
  bodyYaw = yawOf();
  detail.hidden = true; // 説明は閉じておき、まわりを見渡せるようにする（帯の「説明を見る」で開く）
  if (!previewBarEl) {
    previewBarEl = document.createElement("div");
    previewBarEl.id = "preview-return";
    previewBarEl.hidden = true;
    document.body.append(previewBarEl);
    for (const ev of ["click", "pointerdown", "mousedown", "touchstart"]) previewBarEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
  const spName = speciesName(o, o.name);
  const renderBar = () => {
    previewBarEl.innerHTML = `<span>「${escapeHtml(spName)}」の場所を見ています（あと <b>${saved.left}</b>秒で${escapeHtml(backLabel)}に戻ります）</span>
      <span class="pr-btns"><button type="button" class="pr-info">${icon("search")} 説明を見る</button>
      <button type="button" class="pr-back">${icon("back")} ${escapeHtml(backLabel)}に戻る</button></span>`;
    previewBarEl.querySelector(".pr-back").onclick = (e) => { e.stopPropagation(); returnFromPreview(); };
    previewBarEl.querySelector(".pr-info").onclick = (e) => { e.stopPropagation(); if (detail.hidden || detailObservation !== o) showDetail(o); else detail.hidden = true; };
  };
  renderBar();
  previewBarEl.hidden = false;
  document.body.classList.add("previewing"); // スマホでは、見ているあいだクエストの一覧を隠す（右の帯とぶつからないように）
  saved.timer = setInterval(() => {
    saved.left -= 1;
    if (saved.left <= 0) returnFromPreview();
    else renderBar();
  }, 1000);
  obsPreview = saved;
}
// ---- 生き物クエスト（NPC から話を聞いて、記録された生き物を探す） ----
// 記念カードのスタンプ用: 近くの建物の名前と、時間帯の名前
function nearPlaceName() {
  const b = buildingFootprints.filter((f) => f.name && f.campus)
    .map((f) => ({ f, d: Math.hypot(f.cx - player.x, f.cz - player.z) }))
    .sort((a, c) => a.d - c.d)[0];
  return b && b.d < 80 ? t("{name}付近", { name: placeName(b.f.name) }) : t("キャンパス");
}
function timeOfDayName() {
  const h = env.hour;
  return t(h < 5 ? "夜" : h < 10 ? "朝" : h < 16 ? "昼" : h < 19 ? "夕方" : "夜");
}
const discovery = createDiscovery({
  // 記念カードに出す写真と名前（写真のある記録を優先）
  photoOf: (name, observed) => {
    const o = markers.all.find(x => x.id===observed && x.name===name && x.photo) ||
      markers.all.find(x => x.name===name && x.photo) || markers.all.find(x => x.name===name);
    return o ? { photo: o.photo, label: speciesName(o, name) } : null;
  },
  bookCount: () => { try { return quests.bookCount(); } catch { return 0; } }, // クエストの準備ができる前は 0
});
let avoidGroups = [];
try {
  const saved = JSON.parse(localStorage.getItem("avoidGroups"));
  if (Array.isArray(saved)) avoidGroups = saved;
} catch { /* 保存済みの設定が読めない場合は選択なしで始める */ }
const recommendObservation = (o) => !avoidGroups.includes(o.group);
const fieldGuide = createShioriGuide(allObs, await guideEntries, recommendObservation);
const quests = createQuests({
  scene, makePerson: (style) => (style === "shiori" ? makeShiori() : makePerson(style)), makeDog, seasonalStyle, heightAt, obs: allObs,
  buildings: buildingFootprints.filter((f) => f.name && f.campus),
  // 林・畑・牧草地・池（NPC を建物のまわり以外にも置くため）。大学の敷地の中だけに置く
  areas: {
    forest: osm.woods.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat))),
    field: land.polys.filter((f) => ["field", "corn", "weeds"].includes(f.kind)).map((f) => f.pts.map(([lon, lat]) => toXZ(lon, lat))),
    pasture: land.polys.filter((f) => f.kind === "pasture").map((f) => f.pts.map(([lon, lat]) => toXZ(lon, lat))),
    water: osm.water.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat))),
  },
  inArea: (x, z) => inCampus(x, z),
  // 道沿いに置くための道（線）。anchor（緯度・経度）を NPC の置き場所の目安にする
  roads: osm.roads.filter((r) => !r.tunnel && !["motorway", "motorway_link", "trunk", "steps"].includes(r.kind)).map((r) => r.pts.map(([lon, lat]) => toXZ(lon, lat))),
  toXZ, homeXZ: [HOME.x, HOME.z],
  // NPC は建物の外で、牛などの動物やスタート地点と重ならない所に立たせる
  isFree: (x, z) => !insideBuilding(x, z) && !insideBuilding(x, z - 1.3) && !insideBuilding(x, z + 1.3),
  occupied: [...cows.map((c) => [c.x, c.z]), [player.x, player.z]],
  config: questConfig, dev: DEV,
  inSeason: (o, season) => season === "all" || SEASONS[season].months.includes(Number(o.date?.slice(5, 7))),
  ui: { walk: firstWalk, askShiori: fieldGuide.entry, hour: () => env.hour, guideMark: () => { try { return shiori.guideMark(); } catch { return null; } },
    stampsOwned: () => { try { return DEV || shiori.rewards().stamps; } catch { return DEV; } }, stampsHtml: () => stamps.html(), stampsCount: () => stamps.count(), bookTitle: () => { try { return shiori.rewards().titles.at(-1) || ""; } catch { return ""; } }, playerXZ: () => ({ x: player.x, z: player.z }), get touch() { return TOUCH; },
    inGroup: () => { try { return net.groupSize > 0; } catch { return false; } },
    panelOpen: () => ["quest", "journal", "fieldbook", "exhibit"].some((id) => { const e = document.getElementById(id); return e && !e.hidden; }),
    returningToShiori: () => ["notice","return","shiori"].includes(tutorial.step) && (repeatPractice || firstWalk.seen && !firstWalk.reported),
    openGame: (n) => {
      if (n.def.game === "tag" || n.def.id === "taikai") {
        if (tag.busy || obsPreview || riding || drone.active || autoWalk) showToast("散歩に戻ってから話しかけてね");
        else tag.open(n.def.id === "taikai" ? "hunt" : "tag");
        return;
      }
      if (n.def.game === "guide") {
        if (firstWalk.seen || repeatedPhoto) {
          if (repeatPractice && repeatedPhoto) practice.finishFirst();
          tutorial.stop();
        }
        walkGoal = null;
        refreshShioriPosters();
        shiori.open();
        return;
      }
      if (n.def.game === "quiz") { quiz.open(npcDisplayName(n.def)); return; }
    },
    teamReported: (name) => { if (!devProgressPreview) try { net.addGroupBook(name); } catch { /* net がまだないときは何もしない */ } },
    groupBook: () => {
      try { return { active: net.groupSize > 0, ready: net.groupBookReady, self: net.myId, entries: net.groupBook(), online: new Set(net.groupIds) }; }
      catch { return null; }
    },
    showToast, showBubble, openPanel: panelOpened, closePanel: panelClosed, unlocksAt, showDetail: (o) => showDetail(o), groupName: (o) => GROUPS[o.group]?.[0] || "", showOnMap: (name, recs) => showSpeciesOnMap(name, recs),
    makeSummaryCard: () => openSummaryCard(),
    makeShareCard: (o, name) => openShareCard(o, name),
    // 見つけた瞬間の演出（discover.js）: 記念カードのスタンプと、新しい種が野帳に入った知らせ
    stampNow: () => ({ p: nearPlaceName(), tod: timeOfDayName() }),
    // シオリさんにはまとめて報告するため、成長と写真をその会話の中で見せる。
    onNewSpecies: ev => ev.b.npc === "shiori" ? discovery.syncCount(true) : discovery.celebrate(ev),
    todayPick: () => todayPick,
    bookOwner: () => myName(),
    recommendObservation,
    warpToObs: (o) => warpToObs(o),
    sendTeam: (m) => { try { net.sendTeam(m); } catch { /* net がまだないときは何もしない */ } },
    seasonBulletin: () => SEASON_BULLETINS[env.season] || SEASON_BULLETINS.spring,
    // グループで一緒にクエスト（net はあとで作られるので、使うときに取りに行く）
    // （クエストは net より先に作るので、まだ net がないときは何もしない。net を作ったあとで送り直す）
    questsChanged: (list) => { try { net.setQuests(devProgressPreview ? [] : list); } catch { /* まだ net がない */ } },
    teamQuests: () => { try { return net.teamQuests(); } catch { return []; } },
    sendFound: (n, x, z) => { try { net.sendFound(n, x, z); } catch { /* まだ net がない */ } } },
});
// 画面下の短い知らせの変数。起動の途中（苦手な生き物の反映でクエストが止まるとき）でも知らせが出るので、
// 使われる場所より前に宣言しておく（後ろに置くと、宣言の前に使って起動に失敗する）
const toastEl = document.getElementById("toast");
let toastTimer = 0;
// 203: 知らせが重なったら、大事な順に1つずつ出す。表示の長い知らせ（4秒以上）を大事とみなす。
// 出ている知らせは少なくとも1.2秒は見せ、大事な知らせの間はふつうの知らせを待たせる。待ちは8秒で捨てる
const toastQueue = [];
let toastNow = null; // { text, prio, at }
const toastPrio = (ms) => (ms >= 4000 ? 2 : 1);

// 苦手な生き物（クエストに出さない分類）。スタート画面で選び、ブラウザに覚えておく
const AVOID_GROUPS = [["Insecta", `${icon("bug")} 昆虫`], ["Arachnida", `${icon("spider")} クモ`], ["Reptilia", `${icon("snake")} ヘビ・トカゲ`], ["Amphibia", `${icon("frog")} カエル`], ["Mollusca", `${icon("snail")} カタツムリ・ナメクジ`], ["Fungi", `${icon("mushroom")} きのこ`]];
const avoidButtons = [];
function applyAvoidGroups() {
  todayPick = pickTodayPhoto(allObs.filter(recommendObservation));
  for (const button of avoidButtons) {
    const selected = avoidGroups.includes(button.dataset.group);
    button.classList.toggle("on", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  quests.setAvoid(avoidGroups);
  wildlife.setAvoid(avoidGroups);
}
for (const id of ["avoid-groups", "startup-avoid-groups"]) {
  const row = document.getElementById(id);
  for (const [group, label] of AVOID_GROUPS) {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = label;
    button.dataset.group = group;
    button.onclick = () => {
      avoidGroups = avoidGroups.includes(group) ? avoidGroups.filter((x) => x !== group) : [...avoidGroups, group];
      try { localStorage.setItem("avoidGroups", JSON.stringify(avoidGroups)); } catch { /* 保存できなくても続ける */ }
      applyAvoidGroups();
    };
    row.append(button);
    avoidButtons.push(button);
  }
}
applyAvoidGroups();
// アライグマ（外来種）を出すか
{
  const chk = document.getElementById("wild-raccoon");
  try { chk.checked = localStorage.getItem("wildRaccoon") !== "0"; } catch {}
  wildlife.setFlag("raccoon", chk.checked);
  chk.addEventListener("change", () => {
    wildlife.setFlag("raccoon", chk.checked);
    try { localStorage.setItem("wildRaccoon", chk.checked ? "1" : "0"); } catch {}
  });
}
recordsChanged(true);
setupQuestDifficulty();
// 散歩の準備に移す設定と、開発者用のタブはそれぞれの折りたたみの中だけで切り替える。
const settings = document.querySelector(".set-tabs").closest("details");
wireMenuTabs(settings);
function wireMenuTabs(root) {
  const tabs = root.querySelectorAll(".set-tabs button"), panes = root.querySelectorAll(".set-pane");
  tabs.forEach((b, index) => {
    const pane = root.querySelector(`.set-pane[data-pane="${b.dataset.pane}"]`);
    b.id = `tab-${b.dataset.pane}`;
    pane.id = `panel-${b.dataset.pane}`;
    pane.setAttribute("role", "tabpanel");
    pane.setAttribute("aria-labelledby", b.id);
    b.setAttribute("aria-controls", pane.id);
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(b.classList.contains("on")));
    b.tabIndex = b.classList.contains("on") ? 0 : -1;
    b.addEventListener("keydown", (event) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      const step = event.key === "ArrowLeft" ? -1 : 1;
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + step + tabs.length) % tabs.length;
      tabs[next].focus();
      tabs[next].click();
    });
    b.addEventListener("click", (e) => {
      e.stopPropagation(); e.preventDefault();
      tabs.forEach((x) => {
        x.classList.toggle("on", x === b);
        x.setAttribute("aria-selected", String(x === b));
        x.tabIndex = x === b ? 0 : -1;
      });
      panes.forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.pane; });
    });
  });
}
// 進み具合のリセット。押し間違えないよう、4 秒以内にもう一度押したときだけ消す
const resetBtn = document.getElementById("quest-reset");
let resetArmed = 0;
resetBtn.onclick = (e) => {
  e.stopPropagation();
  if (performance.now() - resetArmed < 4000) {
    quests.reset();
    resetArmed = 0;
    resetBtn.textContent = "リセットしました";
    setTimeout(() => (resetBtn.textContent = "クエストの進み具合をリセット"), 2500);
    return;
  }
  resetArmed = performance.now();
  resetBtn.textContent = "本当に消す？ もう一度押すとリセット";
  setTimeout(() => { if (resetArmed && performance.now() - resetArmed >= 3900) { resetArmed = 0; resetBtn.textContent = "クエストの進み具合をリセット"; } }, 4000);
};
// E キー・話しかけるボタン: そばに NPC や掲示板・解説看板があれば開く。いなければ動物に乗る／降りる
// 企画展（68）の掲示板: 白樺並木の本館側の端の近く、道の脇の芝生。板の面は並木の道と平行にし、表を道に向ける。
// 道路や建物にかからない所まで、道から横にずらして置く
const exhibitSpot = (() => {
  const segDist = (x, z, [ax, az], [bx, bz]) => {
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  const roads = osm.roads.filter((r) => !r.tunnel && r.kind !== "steps").map((r) => ({ hw: (ROAD_W[r.kind] || 2.2) / 2, pts: r.pts.map(([lon, lat]) => toXZ(lon, lat)) }));
  const clear = (x, z) => !insideBuilding(x, z) && roads.every((r) => r.pts.every((a, i) => i === 0 || segDist(x, z, r.pts[i - 1], a) > r.hw + 1.2));
  const side = [-avDir[1], avDir[0]]; // 道に直角な向き
  for (const along of [6, 4, 8, 10, 2, 12]) for (const s of [1, -1]) for (let off = 5; off <= 16; off += 0.5) {
    const x = avE[0] + avDir[0] * along + side[0] * off * s, z = avE[1] + avDir[1] * along + side[1] * off * s;
    // 板の幅（両端 1.5m）も道路と建物にかからないこと
    if (!clear(x, z) || !clear(x + avDir[0] * 1.5, z + avDir[1] * 1.5) || !clear(x - avDir[0] * 1.5, z - avDir[1] * 1.5)) continue;
    let rot = Math.atan2(-avDir[1], avDir[0]); // 板の横（ローカル X）を道に合わせる
    if (Math.sin(rot) * -side[0] * s + Math.cos(rot) * -side[1] * s < 0) rot += Math.PI; // 表（ローカル +Z）を道へ
    return { x, z, rot };
  }
  return null;
})();
const exhibition = createExhibition({
  relay: new URLSearchParams(location.search).get("relay") || "wss://rakuno-campus-relay.parus-exuvia.workers.dev/ws",
  obs: allObs, dev: DEV,
  showDetail: (o) => showDetail(o), myName: () => myName(),
  showToast: (...a) => showToast(...a), panelOpened: () => panelOpened(), panelClosed: () => panelClosed(),
  // 貼れる枚数はシオリさんのお願いでふえる（シオリさんの準備ができる前は上限まで）
  posterLimit: () => { try { return shiori.rewards().posters; } catch { return 3; } },
});
const campusSpots = createCampusSpots({
  exhibitSpot, openExhibition: () => exhibition.open(),
  recommendObservation,
  progressPreview: () => devProgressPreview,
  scene,
  buildings: buildingFootprints.filter((f) => f.name && f.campus),
  waterPolys: osm.water.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat))).filter((pts) => pts.some(([x, z]) => inCampus(x, z))),
  heightAt,
  isFree: (x, z) => !insideBuilding(x, z),
  occupied: quests.npcPositions().map(([x, z]) => [x, z]),
  home: HOME,
  obs: allObs,
  seasonNow: () => env.season,
  photoAttrs,
  showDetail: (o) => showDetail(o),
  warpToObs: (o, backLabel) => warpToObs(o, backLabel),
  showToast: (...a) => showToast(...a),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
});
const mapSigns = campusSpots.list();
const drone = createDrone({
  scene, camera, head,
  central: buildingFootprints.find((f) => f.name === "中央館" && f.campus),
  groundAt, heightAt,
  showToast: (...a) => showToast(...a),
});
// 話しかけられる物（NPC・看板・掲示板・ドローン）の足元に出す輪。近づいたときだけ、ゆっくり光る
const talkRing = (() => {
  const m = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 48), new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 5; m.visible = false; scene.add(m);
  return m;
})();
let talkRingLevel = 0;
function updateTalkRing(t) {
  const busy = riding || drone.active;
  const n = busy ? null : quests.nearby(player.x, player.z) || campusSpots.nearby(player.x, player.z) || drone.nearby(player.x, feetY(), player.z);
  const on = !!n && n.x !== undefined;
  talkRingLevel = Math.max(0, Math.min(1, talkRingLevel + (on ? 0.08 : -0.08)));
  talkRing.visible = talkRingLevel > 0;
  if (!talkRing.visible) return;
  if (on) talkRing.position.set(n.x, (n.y ?? heightAt(n.x, n.z)) + 0.06, n.z);
  const p = 0.5 + 0.5 * Math.sin(t * 3);
  talkRing.material.opacity = 0.85 * talkRingLevel * (0.65 + 0.35 * p);
  talkRing.scale.setScalar(1 + 0.12 * p);
}

// 依頼を報告したそばで相棒を呼んだら、乗る練習の間だけ相棒を優先する。
function boardingBuddy() {
  return practice.mounting && !riding && Math.hypot(buddy.x-player.x,buddy.z-player.z) < RIDE_REACH;
}
function interact() {
  if (drone.active) { drone.stop(); return; }
  if (boardingBuddy()) { toggleRide(buddy); return; }
  if (practice.mounting && buddy.coming && !riding) return;
  const npc = !riding && quests.nearby(player.x, player.z);
  if (npc) { npc.talk(); return; }
  const spot = !riding && campusSpots.nearby(player.x, player.z);
  if (spot) { spot.open(); return; }
  const dr = !riding && drone.nearby(player.x, feetY(), player.z);
  if (dr) { dr.start(); return; }
  toggleRide();
}

// ---- オンライン（他の人が見える） ----
// 中継サーバーのアドレス（server/ を Cloudflare にデプロイしたもの）。手元で試すときは ?relay=ws://localhost:8787/ws
const RELAY_URL = new URLSearchParams(location.search).get("relay") || "wss://rakuno-campus-relay.parus-exuvia.workers.dev/ws";
const onlineChk = document.getElementById("online-on");
const nameInput = document.getElementById("online-name");
const onlineNote = document.getElementById("online-note");
let lastSpeed = 0;
// オンラインの人の一覧・グループ・目印（social.js）。net より先に作り、net はあとで受け取る
const social = createSocial({
  scene, camera, heightAt, buildingFootprints, net: () => net, player: () => player, myName: () => myName(),
  showToast: (...a) => showToast(...a), onPinsChanged: () => bigmap.refresh(),
});
const { whereIs, renderOnlineList, toggleOnlineList, allPins, placePin, updateBeacons } = social;
const net = createNet({
  url: RELAY_URL, scene,
  // 動物に乗っているときは、動物の位置・向き・傾きと種類を送る（相手の画面で動物も出すため）
  getMe: () => tagSaved ? tagSaved.walk : riding
    ? { x: riding.mesh.position.x, y: riding.mesh.position.y, z: riding.mesh.position.z, yaw: riding.mesh.rotation.y, rx: riding.mesh.rotation.x, rz: riding.mesh.rotation.z, sp: lastSpeed, ride: riding.kind, fly: flying() }
    // 歩いているときは自分の足元の位置（アバターは画面の描き直しのたびに動くので、裏のタブでは古いままのことがある）
    : { x: player.x, y: player.y - eyeH(), z: player.z, yaw: bodyYaw, sp: lastSpeed, ride: null },
  makeMount: (kind) => (kind === "cow" ? makeCow(11) : MOUNT_TYPES[kind]?.make()),
  onInvite: (id, name) => { if (!tag?.busy) social.showInvite(id, name); },
  // 「参加する」を押したのに入れなかった（誘いが切れた・誘った人がいない・グループが満員）
  onInviteFailed: (name, full) => showToast(full ? "グループが満員（8人）なので、入れませんでした" : `${name ? withSan(name) : "誘った人"}の誘いが切れていたので、グループに入れませんでした。もう一度誘ってもらってください`, 3200),
  onDecline: (name) => showToast(`${withSan(name)}は、今回は参加しないそうです`, 2400),
  onGroup: (ids) => { social.groupChanged(ids); recordsChanged(); quests.refreshGroupBook(); },
  onMeetings: renderOnlineList,
  onGroups: renderOnlineList, // ほかの人のグループが変わった
  // 開発者モードの端末は、中継サーバーに合言葉を送る（サーバーが確かめたら、一覧に「外す」が出る）
  devPass: () => { try { return DEV ? localStorage.getItem("devMode") : null; } catch { return null; } },
  onKicked: () => { onlineChk.checked = false; showToast("オンラインから外されました。スタート画面の「みんなと一緒に歩く」で、またつなげます", 4000); },
  onGroupBook: () => quests.refreshGroupBook(),
  onTeam: (m, from) => {
    if (tag?.busy) return;
    if (m.t === "cs" || m.t === "cf") quests.onCoop(m, from);
    else if (m.t === "sr" || m.t === "sa") quests.onShowMe(m, from);
    else if (m.t === "gp" || m.t === "gs") photo.onTeam(m, from);
  },
  onTeamFound: (name, x, z, by) => quests.teamFound(name, x, z, by),
  onChat: (name, id, mesh) => { const t = phraseText(id); if (!t) return; showBubble(mesh, t); addChatLog(name, t); },
  onCount: (n) => social.setCount(n),
  onStatus: (st) => {
    onlineNote.textContent = { unavailable: "（準備中）", off: "", connecting: "つないでいます…", retrying: "つなぎ直しています…", online: "つながりました" }[st] || "";
    social.setStatus(st);
  },
});
const savedOnline = (() => { try { return JSON.parse(localStorage.getItem("online")) || {}; } catch { return {}; } })();
nameInput.value = savedOnline.name || "";
const startupName = document.getElementById("startup-name");
startupName.value = nameInput.value;
onlineChk.checked = !!savedOnline.on && !!RELAY_URL;
onlineChk.disabled = !RELAY_URL;
const myName = () => nameInput.value.trim().slice(0, 16) || "ゲスト";
function saveOnline() { try { localStorage.setItem("online", JSON.stringify({ name: nameInput.value.trim().slice(0, 16), on: onlineChk.checked })); } catch { /* 保存できなくても続ける */ } }
onlineChk.onchange = () => { saveOnline(); net.setProfile(myName(), avatar.userData.style); net.setEnabled(onlineChk.checked); };
nameInput.onchange = () => { startupName.value = nameInput.value; saveOnline(); net.setProfile(myName(), avatar.userData.style); };
startupName.oninput = () => { nameInput.value = startupName.value; saveOnline(); net.setProfile(myName(), avatar.userData.style); };
net.setProfile(myName(), avatar.userData.style);
net.setEnabled(onlineChk.checked);
net.setQuests(quests.activeList()); // クエストを作ったときは、まだ net がなかったので、受けているクエストを送り直す
addEventListener("avatar-gesture", (e) => net.sendGesture(e.detail.id));
// しばらく何もしない人は、オフラインにする（開きっぱなしの画面が、ほかの人の一覧に残らないように）。画面にさわったら、つなぎ直す
// 開発者モードの端末は、開きっぱなしにすることが多いので、オフラインにしない
const IDLE_MS = 10 * 60 * 1000;
let lastInput = performance.now(), idleOff = false;
const markInput = () => {
  lastInput = performance.now();
  if (!idleOff) return;
  idleOff = false;
  if (onlineChk.checked) { net.setEnabled(true); showToast("オンラインにつなぎ直しました", 2000); }
};
for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, markInput, { capture: true, passive: true });
setInterval(() => {
  if (DEV || idleOff || !net.enabled || performance.now() - lastInput < IDLE_MS) return;
  idleOff = true;
  net.setEnabled(false);
  showToast("10分操作がなかったので、オフラインにしました。画面にさわると、つなぎ直します", 6000);
}, 30000);

// ---- 全体図（N キー / ミニマップをクリック）と、オンラインの人の一覧（O キー / 人数の表示を押す） ----
const bigmapEl = document.getElementById("bigmap");
// 全体図: MapLibre（bigmap-gl.js）。背景は OpenStreetMap・地理院タイル。建物の名前と、自分・クエストの人・オンラインの人・目印などを重ねる
const toLonLat = (x, z) => [x / MX + LON0, -z / MY + LAT0];
// 野帳の種のページから「地図で記録の場所を見る」: { name, recs }。地図を閉じたら消す
let mapSpecies = null;
const bmSpeciesEl = document.getElementById("bm-species");
const bigmap = createBigMap({
  container: document.getElementById("bigmap-gl"),
  toLonLat, fromLonLat: (lon, lat) => toXZ(lon, lat), mPerDegX: MX, mPerDegY: MY,
  // 「全体」は大学の敷地が収まる範囲
  bounds: (() => {
    const ll = (boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates).flatMap((poly) => poly[0]);
    return [[Math.min(...ll.map((p) => p[0])), Math.min(...ll.map((p) => p[1]))], [Math.max(...ll.map((p) => p[0])), Math.max(...ll.map((p) => p[1]))]];
  })(),
  buildings: osm.buildings.filter((b) => b.name && !b.part && b.pts.length >= 4),
  signs: mapSigns,
  state: () => ({
    player: { x: player.x, z: player.z, yaw: yawOf() },
    npcs: quests.npcPositions(),
    peers: net.positions().map(([x, z, name]) => ({ x, z, name })),
    pins: allPins(),
    targets: quests.targets(),
    species: mapSpecies,
    obs: mapObs(),
    trail: walkTrailOn ? walkTrail : [],
    gps: gpsPos,
  }),
  onPin: (x, z, tol) => placePin(x, z, tol),
  onError: (m) => { showToast(`全体図を開けませんでした（${m}）。通信を確かめてください`, 3500); toggleBigMap(false); },
});
// 全体図に出す生き物の記録（場所と分類の色だけ）。絞り込み（分類・季節・月）が変わったときだけ作り直す
let mapObsFrom = null, mapObsMonth = -1, mapObsList = [];
let bmMonth = 0, bmPlayTimer = 0;
const bmCalPlay = document.getElementById("bm-cal-play");
const bmCalAll = document.getElementById("bm-cal-all");
const bmCalRange = document.getElementById("bm-cal-month");
const bmCalLabel = document.getElementById("bm-cal-label");
function updateCalLabel() {
  if (bmCalLabel) bmCalLabel.textContent = bmMonth ? `${bmMonth}月（${mapObsList.length}件）` : `すべて（${mapObsList.length}件）`;
}
function mapObs() {
  if (mapObsFrom !== markers.visible || mapObsMonth !== bmMonth) {
    mapObsFrom = markers.visible;
    mapObsMonth = bmMonth;
    const src = bmMonth > 0 ? markers.visible.filter((o) => Number(o.date?.slice(5, 7)) === bmMonth) : markers.visible;
    mapObsList = src.map((o) => ({ x: o.x, z: o.z, color: GROUPS[o.group]?.[1] || "#888" }));
    updateCalLabel();
  }
  return mapObsList;
}
function stopCalPlay() {
  if (bmPlayTimer) { clearInterval(bmPlayTimer); bmPlayTimer = 0; }
  if (bmCalPlay) { bmCalPlay.innerHTML = icon("play"); bmCalPlay.classList.remove("on"); bmCalPlay.setAttribute("aria-label", "1年を再生"); }
}
bmCalPlay?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (bmPlayTimer) { stopCalPlay(); return; }
  if (bmMonth <= 0) bmMonth = 1;
  bmCalAll?.classList.remove("on");
  if (bmCalRange) bmCalRange.value = String(bmMonth);
  bigmap.refresh();
  bmCalPlay.innerHTML = icon("stop");
  bmCalPlay.classList.add("on");
  bmCalPlay.setAttribute("aria-label", "再生を止める");
  bmPlayTimer = setInterval(() => {
    bmMonth = (bmMonth % 12) + 1;
    if (bmCalRange) bmCalRange.value = String(bmMonth);
    bigmap.refresh();
  }, 900);
});
bmCalAll?.addEventListener("click", (e) => {
  e.stopPropagation();
  stopCalPlay();
  bmMonth = 0;
  bmCalAll.classList.add("on");
  bigmap.refresh();
});
bmCalRange?.addEventListener("input", (e) => {
  e.stopPropagation();
  stopCalPlay();
  bmMonth = Number(bmCalRange.value) || 1;
  bmCalAll?.classList.remove("on");
  bigmap.refresh();
});
// 凡例や月の操作欄が折り返した分も引く。横向きでは地図だけを横長にする。
function sizeBigMap() {
  const el = document.getElementById("bigmap-gl");
  const width = Math.min(innerWidth - 40, Math.max(480, innerHeight - 180), 900);
  bigmapEl.style.width = `${width + 24}px`;
  el.style.width = "100%";
  el.style.height = "0px";
  const available = innerHeight - bigmapEl.offsetHeight - 32;
  el.style.height = `${Math.max(145, Math.min(width, available))}px`;
}
function toggleBigMap(open = bigmapEl.hidden) {
  if (open && !firstWalk.map) { showToast("近くの写真を一枚開くと、野帳と地図が使えるよ"); return; }
  if (open === !bigmapEl.hidden) return;
  bigmapEl.hidden = !open;
  if (open) {
    mapObs();
    updateCalLabel();
    sizeBigMap();
    panelOpened(true);
    bigmap.open().then((ok) => { if (ok) { if (mapSpecies) bigmap.fit(mapSpecies.recs); else bigmap.showAll(); } });
  } else {
    stopCalPlay();
    bmMonth = 0;
    bmCalAll?.classList.add("on");
    bigmap.cancelPick(); document.getElementById("bm-mode").hidden = true; bigmap.close(); mapSpecies = null; bmSpeciesEl.hidden = true; panelClosed();
    quiz.resumeFromMap();
  }
}
function showSpeciesOnMap(name, recs) {
  mapSpecies = { name, recs };
  bmSpeciesEl.innerHTML = `${icon("here")} ${escapeHtml(t("{name}の記録（{count}件）を緑の点で表示しています", {
    name: speciesName(recs[0], name), count: recs.length,
  }))}`;
  bmSpeciesEl.hidden = false;
  if (bigmapEl.hidden) toggleBigMap(true);
  else { bigmap.refresh(); bigmap.fit(recs); }
}
addEventListener("resize", () => { if (!bigmapEl.hidden) sizeBigMap(); });
document.getElementById("bigmap-close").onclick = (e) => { e.stopPropagation(); toggleBigMap(false); };
document.getElementById("minimap").addEventListener("click", (e) => { e.stopPropagation(); toggleBigMap(true); });
bigmapEl.addEventListener("click", (e) => e.stopPropagation());
// 地図の上での操作が、歩く・見回すの操作に伝わらないようにする
for (const t of ["pointerdown", "mousedown", "wheel"]) bigmapEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
// 拡大縮小・自分の位置・全体のボタン
document.getElementById("bm-in").onclick = (e) => { e.stopPropagation(); bigmap.zoomIn(); };
document.getElementById("bm-out").onclick = (e) => { e.stopPropagation(); bigmap.zoomOut(); };
document.getElementById("bm-me").onclick = (e) => { e.stopPropagation(); bigmap.centerOn(player.x, player.z); walkActions.centered++; };
document.getElementById("bm-all").onclick = (e) => { e.stopPropagation(); bigmap.showAll(); };
// 散歩の足あと（歩いたルート）と野帳まとめカード（第2弾 E）
const walkTrail = [];
let walkDist = 0, walkTrailPoints = 0, walkTrailOn = true;
const walkSpots = [];
function recordWalkTrail() {
  if (startEl.classList.contains("hidden") === false) return;
  const x = player.x, z = player.z;
  let seg = walkTrail[walkTrail.length - 1];
  if (!seg || !seg.length) {
    walkTrail.push([[x, z]]);
    walkTrailPoints++;
    return;
  }
  const [lx, lz] = seg[seg.length - 1];
  const d = Math.hypot(x - lx, z - lz);
  if (d < 6) return;
  if (d >= 120) {
    walkTrail.push([[x, z]]);
  } else {
    seg.push([x, z]);
    walkDist += d;
  }
  walkTrailPoints++;
  while (walkTrailPoints > 1500 && walkTrail.length) {
    const first = walkTrail[0];
    if (first.length > 1) { first.shift(); walkTrailPoints--; }
    else { walkTrailPoints -= first.length; walkTrail.shift(); }
  }
}
const bmTrailBtn = document.getElementById("bm-trail");
bmTrailBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  walkTrailOn = !walkTrailOn;
  bmTrailBtn.classList.toggle("on", walkTrailOn);
  bigmap.refresh();
});
let summaryCardEl = null;
function closeSummaryCard() {
  if (!summaryCardEl || summaryCardEl.hidden) return;
  summaryCardEl.hidden = true;
  panelClosed();
}
// 207: 友だちに教える札。他人の記録を自分の記録に見せないよう、観察した人を本文とクレジットの両方に出す。
// 遊ぶ人の名前は入れない。写真を出せない記録は、なかまの色と名前の札にする
async function openShareCard(o, name) {
  if (!o) return;
  const W = 900, H = 1180, M = 40;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const font = (px, bold = false) => `${bold ? "bold " : ""}${px}px "BIZ UDPGothic", sans-serif`;
  const wrap = (text, x, y, maxW, lh) => {
    let line = "";
    for (const ch of text) { if (g.measureText(line + ch).width > maxW && line) { g.fillText(line, x, y); y += lh; line = ch; } else line += ch; }
    if (line) { g.fillText(line, x, y); y += lh; }
    return y;
  };
  g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#23392a"; g.fillRect(0, 0, W, 84);
  g.fillStyle = "#fff"; g.font = font(28, true); g.fillText("酪農学園大学 いきもの散歩", M, 54);
  // 写真（右下に切れないよう、写真の枠の中に収め、クレジットは写真のすぐ下の別の行に書く）
  const px = M, py = 108, pw = W - M * 2, ph = 560;
  let drawn = false;
  if (o.photo && !o.photoRestricted) {
    try {
      // 前に表示したときの写真は、画像に描けない形でブラウザに残っていることがあるので、取り込み用に取り直す
      const r = await fetch(o.photo.replace(/\/(small|square|thumb)\./, "/medium."), { mode: "cors", cache: "reload" });
      if (!r.ok) throw new Error("photo");
      const blobUrl = URL.createObjectURL(await r.blob());
      const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = blobUrl; });
      setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
      const sc = Math.max(pw / img.width, ph / img.height), dw = img.width * sc, dh = img.height * sc;
      g.save(); g.beginPath(); g.roundRect(px, py, pw, ph, 10); g.clip();
      g.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh); g.restore();
      drawn = true;
    } catch { /* 読めなければ札にする */ }
  }
  if (!drawn) {
    const gr = GROUPS[o.group] || ["生き物", "#55635a"];
    g.fillStyle = "#eef0ea"; g.beginPath(); g.roundRect(px, py, pw, ph, 10); g.fill();
    g.fillStyle = gr[1]; g.beginPath(); g.arc(W / 2, py + ph / 2 - 30, 90, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.font = font(40, true); g.textAlign = "center"; g.fillText(t(gr[0]), W / 2, py + ph / 2 - 16);
    g.fillStyle = "#55635a"; g.font = font(20); g.fillText("写真は撮影者の権利を守るため、iNaturalist でご覧ください", W / 2, py + ph - 40);
    g.textAlign = "left";
  }
  let y = py + ph + 30;
  g.fillStyle = "#3a4a40"; g.font = font(19);
  y = wrap(drawn ? `写真：${o.photoCredit || o.user || "不明"}（iNaturalist）` : `観察：${o.user || "不明"}さん（iNaturalist）`, M, y, W - M * 2, 26);
  y += 24;
  g.fillStyle = "#1c1d1b"; g.font = font(44, true); g.fillText(speciesName(o, name), M, y + 20); y += 56;
  if (o.sci) { g.fillStyle = "#55635a"; g.font = `italic ${font(22)}`; g.fillText(o.sci, M, y + 6); y += 40; }
  g.fillStyle = "#23392a"; g.font = font(26, true);
  y = wrap(`${o.user || "だれか"}さん（iNaturalist）が観察した記録を、野帳に書き込みました`, M, y + 16, W - M * 2, 36);
  const observed = Date.parse(o.date);
  const dateStr = Number.isFinite(observed) ? new Intl.DateTimeFormat("ja", { dateStyle: "long", timeZone: "UTC" }).format(observed) : "不明";
  g.fillStyle = "#3a4a40"; g.font = font(20);
  y += 14; g.fillText(`観察日：${dateStr}　場所：酪農学園大学`, M, y); y += 32;
  g.fillText(`記録：https://www.inaturalist.org/observations/${o.id}`, M, y); y += 32;
  g.fillStyle = "#6b766e"; g.font = font(18);
  g.fillText(`ゲーム：${location.origin}${location.pathname}`, M, H - 30);
  let url;
  try { url = c.toDataURL("image/png"); } catch { showToast("写真を画像にできませんでした。少し待ってからもう一度ためしてね", 3200); return; }
  if (!summaryCardEl) {
    summaryCardEl = document.createElement("div");
    summaryCardEl.id = "summary-card";
    summaryCardEl.setAttribute("role", "dialog");
    document.body.append(summaryCardEl);
    for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) summaryCardEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
  summaryCardEl.setAttribute("aria-label", "友だちに教える札");
  const fileName = `rakuno-${o.id}.png`;
  summaryCardEl.innerHTML = `<div class="sc-head"><b>${icon("photo")} 友だちに教える札</b><button type="button" class="sc-close" aria-label="閉じる">×</button></div>
    <p class="sc-note">観察した人の名前と写真のクレジットが入ります。あなたの名前は入りません。</p>
    <img class="sc-img" src="${url}" alt="${escapeHtml(speciesName(o, name))}の札" />
    <div class="sc-buttons">${navigator.share ? `<button type="button" class="sc-share">${icon("link")} 送る</button>` : ""}<a class="sc-save" href="${url}" download="${fileName}">${icon("check")} 画像を保存</a><button type="button" class="sc-close-btn">閉じる</button></div>`;
  setupImageSave(summaryCardEl.querySelector(".sc-save"));
  summaryCardEl.querySelector(".sc-share")?.addEventListener("click", async (e) => {
    e.stopPropagation();
    const text = `${o.user || "だれか"}さん（iNaturalist）が観察した${speciesName(o, name)}の記録を、いきもの散歩の野帳に書き込みました`;
    const link = `${location.origin}${location.pathname}`;
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, url: link });
      else await navigator.share({ text, url: link });
    } catch { /* 送るのをやめたときも続ける */ }
  });
  summaryCardEl.querySelectorAll(".sc-close, .sc-close-btn").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); closeSummaryCard(); }));
  summaryCardEl.hidden = false;
  panelOpened();
}

function openSummaryCard() {
  const sum = quests.walkSummary();
  const bingo = quests.bingoSummary();
  const W = 900, H = 1040;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  // 野帳の紙の地と表紙の帯
  g.fillStyle = "#f6f7f3"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#23392a"; g.fillRect(0, 0, W, 94);
  g.fillStyle = "#fff";
  g.font = 'bold 30px "BIZ UDPGothic", sans-serif';
  g.fillText("酪農学園大学 いきもの散歩 — 野帳まとめ", 36, 48);
  const d = new Date();
  const dateStr = `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  g.font = '20px "BIZ UDPGothic", sans-serif';
  g.fillStyle = "rgba(255,255,255,.88)";
  g.fillText(`${dateStr} ・ 調査員ランク：${sum.rank}`, 36, 78);

  // 成績カード 4枠
  const stats = [
    ["見つけた種", `${sum.found} / ${sum.total} 種`],
    ["歩いた距離", `${Math.round(walkDist)} m`],
    ["観察ビンゴ", `${bingo.done} / 9 マス（${bingo.lines}列）`],
    ["今回の観察", `${walkSpots.length} か所`],
  ];
  const cardW = (W - 72 - 36) / 4;
  stats.forEach(([k, v], i) => {
    const x = 36 + i * (cardW + 12), y = 114;
    g.fillStyle = "#fff"; g.strokeStyle = "#b9c6bd"; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, cardW, 82, 8); g.fill(); g.stroke();
    g.fillStyle = "#55635a"; g.font = '16px "BIZ UDPGothic", sans-serif'; g.fillText(k, x + 14, y + 30);
    g.fillStyle = "#23392a"; g.font = 'bold 24px "BIZ UDPGothic", sans-serif'; g.fillText(v, x + 14, y + 64);
  });

  // ミニ地図枠（キャンパスの形＋歩いたルート＋観察地点）
  const mx = 36, my = 216, mw = W - 72, mh = 430;
  g.fillStyle = "#eef3ea"; g.strokeStyle = "#b9c6bd"; g.lineWidth = 2;
  g.beginPath(); g.roundRect(mx, my, mw, mh, 10); g.fill(); g.stroke();
  const allPts = campusPolys.flat();
  const minX = Math.min(...allPts.map((p) => p[0])), maxX = Math.max(...allPts.map((p) => p[0]));
  const minZ = Math.min(...allPts.map((p) => p[1])), maxZ = Math.max(...allPts.map((p) => p[1]));
  const spanX = (maxX - minX) || 1, spanZ = (maxZ - minZ) || 1;
  const pad = 22, scale = Math.min((mw - pad * 2) / spanX, (mh - pad * 2) / spanZ);
  const ox = mx + (mw - spanX * scale) / 2, oz = my + (mh - spanZ * scale) / 2;
  const proj = (x, z) => [ox + (x - minX) * scale, oz + (z - minZ) * scale];
  g.save();
  g.beginPath(); g.roundRect(mx, my, mw, mh, 10); g.clip();
  // キャンパス境界
  g.fillStyle = "#dce8d5"; g.strokeStyle = "#9ab390"; g.lineWidth = 2;
  for (const poly of campusPolys) {
    g.beginPath();
    poly.forEach(([x, z], idx) => { const [px, pz] = proj(x, z); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
    g.closePath(); g.fill(); g.stroke();
  }
  // 建物
  g.fillStyle = "rgba(181, 85, 63, .35)";
  for (const b of osm.buildings) {
    if (b.part || b.pts.length < 3) continue;
    g.beginPath();
    b.pts.forEach(([lon, lat], idx) => { const [wx, wz] = toXZ(lon, lat); const [px, pz] = proj(wx, wz); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
    g.closePath(); g.fill();
  }
  // 歩いた足あと
  g.strokeStyle = "#3d6b35"; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round";
  for (const seg of walkTrail) {
    if (seg.length < 2) continue;
    g.beginPath();
    seg.forEach(([x, z], idx) => { const [px, pz] = proj(x, z); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
    g.stroke();
  }
  // 今回観察した地点
  for (const sp of walkSpots) {
    const [px, pz] = proj(sp.x, sp.z);
    g.fillStyle = "#e0b43a"; g.strokeStyle = "#1c1d1b"; g.lineWidth = 2;
    g.beginPath(); g.arc(px, pz, 6, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // 現在地
  const [mpx, mpz] = proj(player.x, player.z);
  g.fillStyle = "#d33"; g.strokeStyle = "#fff"; g.lineWidth = 2.5;
  g.beginPath(); g.arc(mpx, mpz, 7, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();

  // 地図の凡例
  g.fillStyle = "#4a5a50"; g.font = '15px "BIZ UDPGothic", sans-serif';
  g.fillText("緑の線：歩いた足あと ／ 黄色の点：今回観察した場所 ／ 赤の点：現在地", 44, my + mh + 26);

  // 最近見つけた生き物
  g.fillStyle = "#23392a"; g.font = 'bold 20px "BIZ UDPGothic", sans-serif';
  g.fillText("野帳に記録した生き物（最近）", 36, 706);
  const rec = sum.recent;
  if (rec.length) {
    rec.forEach((item, i) => {
      const colIdx = i % 2, rowIdx = Math.floor(i / 2);
      const bx = 36 + colIdx * 420, by = 724 + rowIdx * 58;
      g.fillStyle = "#fff"; g.strokeStyle = "#d0dad2"; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect(bx, by, 408, 48, 6); g.fill(); g.stroke();
      g.fillStyle = "#1c1d1b"; g.font = 'bold 18px "BIZ UDPGothic", sans-serif';
      g.fillText(item.name, bx + 14, by + 30);
      if (item.group) {
        g.fillStyle = "#55635a"; g.font = '14px "BIZ UDPGothic", sans-serif';
        g.textAlign = "right"; g.fillText(item.group, bx + 394, by + 29); g.textAlign = "left";
      }
    });
  } else {
    g.fillStyle = "#55635a"; g.font = '17px "BIZ UDPGothic", sans-serif';
    g.fillText("まだ野帳に見つけた生き物がありません。NPC からクエストを受けて探してみよう。", 36, 756);
  }
  g.fillStyle = "#6b766e"; g.font = '14px "BIZ UDPGothic", sans-serif';
  g.fillText("iNaturalist「酪農学園大学の生き物マップ」の観察記録より", 36, H - 24);

  const url = c.toDataURL("image/png");
  if (!summaryCardEl) {
    summaryCardEl = document.createElement("div");
    summaryCardEl.id = "summary-card";
    summaryCardEl.setAttribute("role", "dialog");
    summaryCardEl.setAttribute("aria-label", "野帳まとめカード");
    document.body.append(summaryCardEl);
    for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) summaryCardEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  summaryCardEl.innerHTML = `<div class="sc-head"><b>${icon("photo")} 野帳まとめカード</b><button type="button" class="sc-close" aria-label="閉じる">×</button></div>
    <p class="sc-note">歩いた足あとと野帳の記録を1枚の画像にしました。</p>
    <img class="sc-img" src="${url}" alt="野帳まとめカード" />
    <div class="sc-buttons"><a class="sc-save" href="${url}" download="rakuno-fieldbook-${stamp}.png">${icon("check")} 画像を保存</a><button type="button" class="sc-close-btn">閉じる</button></div>`;
  setupImageSave(summaryCardEl.querySelector(".sc-save"));
  summaryCardEl.querySelectorAll(".sc-close, .sc-close-btn").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); closeSummaryCard(); }));
  summaryCardEl.hidden = false;
  panelOpened();
}

// ---- 第3弾 G: 現地散歩モード（GPS 連動・任意） ----
const bmGpsBtn = document.getElementById("bm-gps");
let gpsWatchId = null, gpsPos = null, gpsFollow = false, gpsOutsideNotified = false, gpsDialogEl = null;
function stopGps(silent = false) {
  if (gpsWatchId !== null) {
    try { navigator.geolocation?.clearWatch(gpsWatchId); } catch { /* 無視 */ }
    gpsWatchId = null;
  }
  gpsPos = null;
  gpsOutsideNotified = false;
  bmGpsBtn?.classList.remove("on");
  bigmap.refresh();
  if (!silent) showToast("現地散歩モード（GPS）をオフにしました", 2200);
}
// 現地にいるときの「この辺りで見つかっています」（108）: 30m 以内に記録がある種を、1種につき1回、1分に1回まで知らせる
const GPS_HINT = { r: 30, gap: 60000 };
const gpsHinted = new Set();
let gpsHintAt = 0;
function gpsNearbyHint(x, z) {
  if (Date.now() - gpsHintAt < GPS_HINT.gap) return;
  let best = null, bd = GPS_HINT.r;
  for (const o of allObs) {
    if (o.obscured || gpsHinted.has(o.name) || avoidGroups.includes(o.group)) continue;
    const d = Math.hypot(o.x - x, o.z - z);
    if (d < bd) { bd = d; best = o; }
  }
  if (!best) return;
  gpsHinted.add(best.name);
  gpsHintAt = Date.now();
  showToast(`この辺りで${speciesName(best)}が見つかっています。探してみよう（採らない・近づきすぎない）。見つけたら野帳の「見に行く」に記録のしかたがあります`, 6000);
}
function closeGpsDialog() {
  if (!gpsDialogEl || gpsDialogEl.hidden) return;
  gpsDialogEl.hidden = true;
  panelClosed();
}
function startGps(follow) {
  if (!navigator.geolocation) {
    showToast("この端末・ブラウザでは位置情報（GPS）を使えません", 3000);
    return;
  }
  gpsFollow = !!follow;
  gpsOutsideNotified = false;
  bmGpsBtn?.classList.add("on");
  showToast("位置情報を取得しています…", 2200);
  gpsWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const [x, z] = toXZ(pos.coords.longitude, pos.coords.latitude);
      const inside = inCampus(x, z);
      gpsPos = { x, z, inside };
      if (!inside && !gpsOutsideNotified) {
        gpsOutsideNotified = true;
        showToast("現在はキャンパスの外にいるようです（全体図には現在地を表示します）", 3600);
      }
      if (inside) gpsNearbyHint(x, z);
      if (inside && gpsFollow && !tag?.busy && !riding && !autoWalk && !insideBuilding(x, z)) {
        player.set(x, heightAt(x, z) + EYE, z);
      }
      bigmap.refresh();
    },
    () => {
      stopGps(true);
      showToast("位置情報を取得できませんでした（端末の設定で許可されているか確認してください）", 3600);
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
  );
}
function openGpsDialog() {
  if (!gpsDialogEl) {
    gpsDialogEl = document.createElement("div");
    gpsDialogEl.id = "gps-dialog";
    gpsDialogEl.setAttribute("role", "dialog");
    gpsDialogEl.setAttribute("aria-label", "現地散歩モード（GPS）");
    document.body.append(gpsDialogEl);
    for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) gpsDialogEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
  gpsDialogEl.innerHTML = `<div class="gd-head"><b>${icon("target")} 現地散歩モード（GPS）</b><button type="button" class="gd-close" aria-label="閉じる">×</button></div>
    <p class="gd-warn">${icon("info")} 歩きスマホは危険です。必ず立ち止まって安全な場所で画面を見てください。</p>
    <p class="gd-desc">実際のキャンパスを歩きながら、全体図にいまの自分の位置（青い点）を重ねて見られます。</p>
    <label class="gd-opt"><input type="checkbox" id="gps-follow-chk" ${gpsFollow ? "checked" : ""} /> キャンパス内にいるとき、3Dのアバターも現在地に合わせる</label>
    <div class="gd-buttons"><button type="button" class="gd-cancel">やめる</button><button type="button" class="gd-ok">${icon("check")} 位置情報をオンにする</button></div>`;
  gpsDialogEl.querySelectorAll(".gd-close, .gd-cancel").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); closeGpsDialog(); }));
  gpsDialogEl.querySelector(".gd-ok").onclick = (e) => {
    e.stopPropagation();
    const follow = !!gpsDialogEl.querySelector("#gps-follow-chk")?.checked;
    closeGpsDialog();
    startGps(follow);
  };
  gpsDialogEl.hidden = false;
  panelOpened();
}
bmGpsBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (gpsWatchId !== null) stopGps();
  else openGpsDialog();
});

// ---- 生き物クイズ（問野 コトハに話しかけて始める） ----
const quiz = createQuiz({
  progressPreview: () => devProgressPreview,
  obs: allObs,
  groups: GROUPS,
  whereIs,
  showOnMap: (name, recs) => showSpeciesOnMap(name, recs),
  bookNames: () => quests.bookNames(),
  photoAttrs,
  showToast: (...a) => showToast(...a),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
});
// ---- 案内役のシオリさん（白樺並木の前。話しかけると窓が開く） ----
// 思い出す一問: 日付で決めた、自分が見た生き物1つ。答えは記録された場所、ほかの2つは別の種の場所
// 場所の名前。「キャンパスの外れ」のような、どこか分からない名前は使わない
const OUTSKIRT = "キャンパスの外れ";
const shioriPlace = (name) => { for (const o of allObs) if (o.name === name) { const p = whereIs(o.x, o.z).near; if (p && p !== OUTSKIRT) return p; } return ""; };
function shioriRecall() {
  const names = quests.seenNames().filter((n) => shioriPlace(n));
  if (!names.length) return null;
  const d = new Date(), seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  const name = names[seed % names.length], answer = shioriPlace(name);
  const others = [...new Set(allObs.map((o) => whereIs(o.x, o.z).near))].filter((p) => p && p !== answer && p !== OUTSKIRT);
  if (others.length < 2) return null;
  const pick = (k) => others[(seed * 7 + k * 13) % others.length];
  const wrong = [pick(1)]; for (let k = 2; wrong.length < 2; k++) if (pick(k) !== wrong[0]) wrong.push(pick(k));
  const all3 = [answer, ...wrong], r = seed % 3;
  const choices = [...all3.slice(r), ...all3.slice(0, r)]; // 正解の位置を日によって変える
  return { name, answer, choices };
}
function finishCampusEvent() {
  const url = new URL(location.href);
  url.searchParams.delete("event");
  location.replace(url.href);
}
const pondSign = mapSigns.find(s => s.id === "sign-pond");
const centralHall = buildingFootprints.find(f => f.name === "中央館" && f.campus);
const SHIORI_NEAR = { pond: 60, shore: 120, central: 100, forest: 25, swf: 120 };
function matchesWalkSite(o, key) {
  if (key === "central") return centralHall && Math.hypot(o.x - centralHall.cx, o.z - centralHall.cz) < SHIORI_NEAR.central;
  if (!pondSign) return false;
  const d = Math.hypot(o.x - pondSign.x, o.z - pondSign.z);
  return key === "pond" ? d < SHIORI_NEAR.pond :
    key === "shore" && d >= SHIORI_NEAR.pond && d < SHIORI_NEAR.shore;
}
let walkGoal = null;
function walkCandidate(key, rows = markers.visible) {
  if (key === "first") return guidePhoto(rows, player, o => quests.canKeepHunt(o.name) && !avoidGroups.includes(o.group));
  let nearest, distance = Infinity;
  for (const o of rows) {
    if (!o.photo || !o.name || o.moved || o.obscured || avoidGroups.includes(o.group)) continue;
    if ((key === "central" && o.group !== "Aves") || !matchesWalkSite(o, key)) continue;
    const d = (o.x-player.x)**2 + (o.z-player.z)**2;
    if (d < distance) { nearest = o; distance = d; }
  }
  return nearest;
}
const shiori = createShiori({
  walk: firstWalk, photoAttrs, observationLink, month: gameMonth, fieldGuide,
  place: o => whereIs(o.x, o.z).near,
  record: o => quests.recordWithShiori(o, whereIs(o.x, o.z).near),
  addGo: name => quests.addToGoList(name, true),
  nextPerson: () => quests.nearestNpc(true),
  candidate: walkCandidate, alternate: key => walkCandidate(key, allObs),
  guide(target, key) {
    const practice = key === "first" && !firstWalk.seen;
    walkGoal = key ? { key, target, practice } : { npc: target.id, label: target.call };
    if (practice) tutorial.start(false, true);
    showToast(`矢印の先へ。 ${key ? target.name : target.call}`);
  },
  filters() {
    document.body.classList.remove("hud-min");
    const button = document.getElementById("filters-toggle");
    if (!document.body.classList.contains("filters-open")) button.click();
    button.focus();
  },
  replay() { practice.stop(); tutorial.stop(); intro.start(true); },
  desk(mode) {
    const id = mode === "tag" ? "tag_guide" : "taikai";
    const npc = quests.friendOf(id);
    return npc && { id, call:withSan(npc.call) };
  },
  game(mode) { tag.open(mode); },
  exit: finishCampusEvent,
  touch: TOUCH,
  hour: () => env.hour,
  startTutorial: () => practice.openIndex(),
  firstReport: () => practice.firstReport(),
  practiceBook: () => practice.start("book"),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
  openBook: (sec) => quests.openBookAt(sec),
  openBoard: () => exhibition.open(),
  todayPick: () => { const p = quests.todayPick(); return p ? { ...p, where: shioriPlace(p.name) } : null; },
  newSince: (day) => allObs.filter((o) => o.added && o.added > day).length,
  boardLatest: () => exhibition.latest(),
  nextStep: () => quests.nextStep(),
  bookCount: () => quests.bookCount(),
  calendarHtml: (shift) => quests.calendarHtml(shift),
  recall: shioriRecall,
  veteran: () => { if (!firstWalk.legacy) return false; try { return localStorage.getItem("tutorialDone") === "1" || quests.bookCount() > 0; } catch { return false; } },
  tutorialDone: () => { try { return localStorage.getItem("tutorialDone") === "1"; } catch { return true; } },
  reqCtx: () => ({
    bookCount: quests.bookCount(), doneTotal: quests.doneTotal(), stampsAll: stamps.all, badges: quests.badgeLevels(), posters: shioriPosters,
    friends: quests.friends(), friendNeed: quests.friendNeed, friendOf: quests.friendOf, nearestNpc: quests.nearestNpc,
  }),
  onReward: () => refreshShioriPosters(),
});
// スタンプ帳: 名前の付いた場所に行くと押される（お願い1のお礼。持っている人だけ）
const stampSpots = (() => {
  let list = null;
  return () => {
    if (list) return list;
    const bld = (name) => buildingFootprints.find((f) => f.name === name && f.campus);
    const at = (name, ic, f, r) => (f ? { id: name, name, icon: ic, pts: [[f.cx, f.cz]], r } : null);
    const pond = pondSign;
    list = [
      { id: "白樺並木", name: "白樺並木", icon: "tree", pts: [[HOME.x, HOME.z]], r: 18 },
      at("中央館", "here", bld("中央館"), 30),
      pond ? { id: "成池", name: "成池", icon: "rain", pts: [[pond.x, pond.z]], r: 30 } : null,
      at("黒澤記念講堂", "here", bld("黒澤記念講堂"), 28),
      at("希望の塔", "here", bld("希望の塔"), 20),
      at("インテリジェント牛舎", "paw", bld("インテリジェント牛舎"), 32),
      walkCourses.forest ? { id: "森の散策路", name: "森の散策路", icon: "leaf", pts: walkCourses.forest.path.map((p) => [p.x, p.z]), r: 15 } : null,
      { id: "南西の圃場", name: "南西の圃場", icon: "flower", pts: [toXZ(141.5062, 43.0684)], r: 60 },
    ].filter(Boolean);
    return list;
  };
})();
const stamps = createStamps({
  owned: () => { try { return shiori.rewards().stamps; } catch { return false; } },
  spots: stampSpots,
  showToast: (...a) => showToast(...a),
});
// お願い「ポスターを1枚貼る」の判定に使う、自分が貼っている枚数（掲示板を閉じたときと、話しかけたときに数え直す）
let shioriPosters = 0;
function refreshShioriPosters() { exhibition.myCount().then((n) => { shioriPosters = n; }).catch(() => {}); }
setTimeout(refreshShioriPosters, 4000);
// シオリさんのお願いの場所: 成池・中央館・森の散策路・南西の圃場
function shioriPlaces(o) {
  const out = [];
  for (const key of ["pond", "shore", "central"]) if (matchesWalkSite(o, key)) out.push(key);
  if (walkCourses.forest?.path.some((p) => Math.hypot(o.x - p.x, o.z - p.z) < SHIORI_NEAR.forest)) out.push("forest");
  const [sx, sz] = toXZ(141.5062, 43.0684);
  if (Math.hypot(o.x - sx, o.z - sz) < SHIORI_NEAR.swf) out.push("swf");
  return out;
}
// 背景地図の切り替え
const bmBases = document.getElementById("bm-bases");
function syncMapLanguage() {
  for (const button of bmBases.children) {
    // 外部の地図タイルに焼き込まれた日本語は翻訳できないため、日本語以外では航空写真を使う。
    button.hidden = getLanguage() !== "ja" && button.dataset.id !== "gsi-photo";
    button.classList.toggle("on", button.dataset.id === bigmap.basemap);
  }
}
for (const b of BASEMAPS) {
  const btn = document.createElement("button");
  btn.type = "button"; btn.textContent = b.label; btn.dataset.id = b.id;
  btn.classList.toggle("on", b.id === bigmap.basemap);
  btn.onclick = (e) => {
    e.stopPropagation();
    bigmap.setBasemap(b.id);
    for (const c of bmBases.children) c.classList.toggle("on", c === btn);
  };
  bmBases.append(btn);
}
syncMapLanguage();
document.addEventListener("languagechange", syncMapLanguage);
// ---- 全体図で場所を選ぶ（目印を置く・遊覧飛行の行き先）。message を出して、次の1回のタップで cb(x, z, 建物の名前) ----
const bmModeEl = document.getElementById("bm-mode");
function pickOnBigMap(message, cb) {
  if (bigmapEl.hidden) toggleBigMap(true);
  bmModeEl.innerHTML = `${icon("here")} ${escapeHtml(message)}<button type="button" class="bm-mode-cancel">やめる</button>`;
  bmModeEl.hidden = false;
  document.getElementById("bm-pin")?.classList.add("on");
  const done = () => { bmModeEl.hidden = true; document.getElementById("bm-pin")?.classList.remove("on"); };
  bmModeEl.querySelector(".bm-mode-cancel").onclick = (e) => { e.stopPropagation(); bigmap.cancelPick(); done(); };
  bigmap.open().then((ok) => { if (ok) bigmap.pick((x, z, name) => { done(); cb(x, z, name); }); });
}
// 目印のボタン: 押してから、置きたい場所をタップ（もう一度押すとやめる）
document.getElementById("bm-pin").onclick = (e) => {
  e.stopPropagation();
  if (bigmap.picking) { bigmap.cancelPick(); bmModeEl.hidden = true; e.currentTarget.classList.remove("on"); return; }
  pickOnBigMap("目印を置きたい場所をタップしてください（もう一度置くと移動、同じ所で消える）", (x, z) => placePin(x, z, 15));
};
// 全体図を開いているときのキー（＋／− で拡大縮小）。処理したら true
function bigMapKey(e) {
  if (bigmapEl.hidden) return false;
  if (e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+") { bigmap.zoomIn(); return true; }
  if (e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-") { bigmap.zoomOut(); return true; }
  return false;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---- 相棒を選ぶボタン ----
const pickerEl = document.getElementById("picker");
addEventListener("call-buddy", () => whistle()); // 閉じた相棒のボタンをダブルタップしたとき（mobile-ui.js）
MOUNT_KEYS.forEach((k, i) => {
  const b = document.createElement("button");
  b.dataset.kind = k;
  // スマホは短い名前（ワシは絵が同じなので、名前で見分ける）
  b.innerHTML = `${MOUNT_TYPES[k].icon}<small>${TOUCH ? MOUNT_TYPES[k].short : i + 1 + " " + MOUNT_TYPES[k].name}</small>`;
  // 1回押すと、その動物を相棒にして呼ぶ（乗っているときは、相棒を変えるだけ）
  b.onclick = (e) => {
    e.stopPropagation();
    setBuddyKind(k, !riding);
    if (buddy.kind === k && !riding) whistle();
    b.blur();
  };
  pickerEl.append(b);
});
function updatePicker() {
  for (const b of pickerEl.children) b.classList.toggle("on", b.dataset.kind === buddy.kind);
}
updatePicker();

const keys = {};
let vy = 0, onGround = true, smoothCamY = null;
const treeHooks = createTreeHooks(forest, birches, woodland);
const walkMotion = createWalkMotion({
  THREE, scene, player, eye: EYE, buildingFootprints, treeHooks, groundAt, blockedAt,
  inBounds: (x, z) => x >= gx0 + 5 && x <= gx1 - 5 && z >= gz0 + 5 && z <= gz1 - 5,
});
function canMoveOnWalk() {
  return isActive() && startEl.classList.contains("hidden") && !autoWalk && !drone.active &&
    !obsPreview && !tag?.busy && !quests.open && bigmapEl.hidden && !shiori.isOpen && !quiz.isOpen &&
    !campusSpots.isOpen && !photo.panelOpen && !exhibition.isOpen && !intro.open;
}
function jump() {
  if (!canMoveOnWalk()) return;
  if (flying()) { climbBoost = 0.8; return; } // 飛行中は上昇
  const grounded = onGround && Math.abs(altitude()) < .05;
  if (!walkMotion.jump(grounded, riding ? 1 : quests.walkMobility.jumps)) return;
  if (!riding && grounded) walkActions.jumps++;
  if (!grounded && !riding) walkActions.double++;
  vy = riding ? 4 : 5 * quests.walkEffects.jump;
  onGround = false;
}
function castWalkWeb() {
  if (!canMoveOnWalk() || riding || !quests.walkMobility.web || quick.open) return;
  const yaw = yawOf();
  if (!walkMotion.cast(yaw, euler.x)) {
    showToast("近くの木や校舎に向いて糸を掛けよう", 1700);
    return;
  }
  if (!detail.hidden && detail.classList.contains("walk-detail")) dismissDetail();
  vy = 0;
  onGround = false;
}
const viewBtn = document.getElementById("t-view");
function setView(m) {
  if (autoWalk) return;
  viewMode = m;
  gestureViewBack = null;
  if (m !== 3) lastGroundView = m;
  showToast(t("視点: {view}", { view: t(VIEWS[m].name) }));
}
const cycleView = () => setView((viewMode + 1) % VIEWS.length);
const toggleBirdView = () => setView(isBird() ? lastGroundView : 3);
// ---- クイックコマンド（PC）: スペースキーを押したままマウスを動かして選ぶ。軽く押せばジャンプ ----
const QUICK = [
  { label: "手を振る", icon: icon(GESTURES.wave.icon), run: () => playGesture("wave") },
  { label: "喜ぶ", icon: icon(GESTURES.joy.icon), run: () => playGesture("joy") },
  { label: "指を指す", icon: icon(GESTURES.point.icon), run: () => playGesture("point") },
  { label: "一緒に行こう", icon: icon(GESTURES.come.icon), run: () => playGesture("come") },
  { label: "お辞儀", icon: icon(GESTURES.bow.icon), run: () => playGesture("bow") },
  { label: "相棒を呼ぶ", icon: icon("whistle"), run: () => whistle() },
  { label: "るーるる（動物を呼ぶ）", icon: icon("call"), run: () => callCritters() },
  { label: "「こんにちは！」", icon: icon("chat"), run: () => sendChat(0) },
  { label: "写真を撮る", icon: icon("camera"), run: () => photo.openMenu() },
];
const quick = createQuickWheel({
  items: QUICK,
  onTap: () => jump(),
  // メニューを出している間は、マウスで見回さない
  onOpen: () => { controls.pointerSpeed = 0; },
  onClose: () => { controls.pointerSpeed = 1; },
});
document.addEventListener("mousemove", (e) => { if (quick.open) quick.move(e.movementX, e.movementY); });
function cancelWalkActions() { quick.cancel(); walkMotion.release(); }
addEventListener("blur", cancelWalkActions);
document.addEventListener("visibilitychange", () => { if (document.hidden) cancelWalkActions(); });
addEventListener("keydown", (e) => {
  if (tag?.busy) { tag.key(e); return; }
  if (e.code === "Escape") {
    if (e.repeat) { e.preventDefault(); return; }
    if (!detail.hidden) {
      e.preventDefault();
      if (controls.isLocked && detail.classList.contains("walk-detail")) photoEscapeAt = performance.now();
      detail.hidden = true;
      return;
    }
  }
  if (playBtn.disabled || autoWalk || $id("walk-index")?.open) return;
  if (e.target.closest?.("input, textarea, select")) return;
  // 窓の中では、Enter やスペースを押したときに選んだ項目をそのまま操作する。
  if (!startEl.classList.contains("hidden")) return;
  if ((e.key === "Enter" || e.key === " ") && !controls.isLocked &&
      e.target.closest?.("button, summary, a[href]")) return;
  if (!document.getElementById("keyhelp").hidden) {
    if (!e.repeat && ["KeyH", "Escape", "Enter"].includes(e.code)) showKeyHelp();
    return;
  }
  if (summaryCardEl && !summaryCardEl.hidden) {
    if (e.code === "Escape" || e.code === "Enter") { closeSummaryCard(); e.preventDefault(); }
    return;
  }
  if (gpsDialogEl && !gpsDialogEl.hidden) {
    if (e.code === "Escape") { closeGpsDialog(); e.preventDefault(); }
    return;
  }
  if (obsPreview && (e.code === "Escape" || e.code === "Enter")) {
    returnFromPreview();
    e.preventDefault();
    return;
  }
  if (drone.key(e, keys)) return;
  if (campusSpots.key(e)) return;
  if (quiz.key(e)) return;
  if (shiori.key(e)) return;
  if (quests.key(e)) return;
  if (chatKey(e)) return;
  // 「閉じる」のある窓が開いているときの Enter は、その窓を閉じるだけ（チャットは、もう一度 Enter を押したときに開く）
  if (e.code === "Enter" && !e.repeat) {
    if (!detail.hidden) { dismissDetail(); e.preventDefault(); return; }
    const open = DISMISSABLE.find((d) => d.el() !== chatEl && d.open());
    if (open) { open.close(); e.preventDefault(); return; }
  }
  if (e.code === "Enter" && !e.repeat && startEl.classList.contains("hidden")) { toggleChat(true); return; }
  if (e.code === "KeyH" && !e.repeat) { showKeyHelp(); return; }
  if (bigMapKey(e)) return;
  if (e.code === "KeyN" && !e.repeat) { toggleBigMap(); return; }
  if (e.code === "KeyO" && !e.repeat) toggleOnlineList();
  if (e.code === "Escape" && !bigmapEl.hidden) { toggleBigMap(false); return; }
  if (e.code === "Escape" && !gestureEl.hidden) { toggleGestures(false); return; }
  if (e.code === "Escape" && startEl.classList.contains("hidden") && !controls.isLocked) {
    touchPlaying = false;
    pause();
    return;
  }
  keys[e.code] = true;
  // スペースキー: 飛んでいるとき・マウスが固定されていないときは、すぐジャンプ（上昇）。歩いているときは、長押しでクイックコマンド
  if (e.code === "Space" && !e.repeat) { if (TOUCH || flying() || !controls.isLocked) jump(); else quick.press(); }
  if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) castWalkWeb();
  if (e.code === "KeyM") toggleBirdView();
  if (e.code === "KeyV") cycleView();
  if (e.code === "KeyE") interact();
  if (e.code === "KeyQ" && !e.repeat) whistle();
  if (e.code === "KeyL" && !e.repeat) goHome();
  if (e.code === "KeyR" && !e.repeat) callCritters();
  if (e.code === "KeyT" && !e.repeat) toggleTour();
  if (e.code === "KeyB" && !e.repeat) cycleAvatar();
  if (e.code === "KeyP" && !e.repeat) setPhotoMode(!markers.photoMode);
  if (e.code === "KeyG" && !e.repeat) toggleGestures();
  if (e.code === "KeyY" && !e.repeat) { if (controls.isLocked) controls.unlock(); photo.openMenu(); }
  const n = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8"].indexOf(e.code);
  // ジェスチャーの一覧を開いているときは、数字キーでジェスチャーを選ぶ。閉じているときは相棒を選ぶ
  if (n >= 0 && !gestureEl.hidden) playGesture(GESTURE_KEYS[n]);
  else if (n >= 0 && n < MOUNT_KEYS.length && !e.repeat) {
    // 同じ数字キーを素早く2回押すと、その動物を相棒にして呼ぶ
    const now = performance.now();
    const twice = lastDigit.n === n && now - lastDigit.t < 400;
    lastDigit = twice ? { n: -1, t: 0 } : { n, t: now };
    if (!twice) setBuddyKind(MOUNT_KEYS[n]);
    else if (buddy.kind !== MOUNT_KEYS[n]) setBuddyKind(MOUNT_KEYS[n]);
    if (twice) whistle();
  }
  if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) {
    const now = performance.now();
    if (now - lastShift < 350) { toggleRunLock(); lastShift = 0; } else lastShift = now;
  }
});
let lastDigit = { n: -1, t: 0 }; // 相棒を呼ぶ: 最後に押した数字キーと時刻
addEventListener("keyup", (e) => {
  if (tag?.busy) { tag.key(e); return; }
  keys[e.code] = false;
  if (e.code === "Escape" && photoCursor && detail.hidden) resumeAfterDetail();
  if (e.code === "KeyF") walkMotion.release();
  if (e.code === "Space") quick.release();
});
// マウスのホイール: 3人称・引きのカメラの距離を変える。1人称で手前に回すと3人称に、3人称で寄りきると1人称に戻る（スマホのピンチと同じ）
let wheelSwitchAt = 0;
addEventListener("wheel", (e) => {
  if (tag?.busy || e.defaultPrevented || !startEl.classList.contains("hidden")) return;
  if (uiFree || readingPanel() || document.querySelector("dialog[open]")) {
    if (aimed && controls.isLocked) scrollReading(e);
    return;
  }
  if (!controls.isLocked && e.target !== document.body && e.target !== renderer.domElement) return;
  if (drone.active) {
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const pixels = THREE.MathUtils.clamp(e.deltaY * unit, -240, 240);
    drone.zoomBy(Math.exp(-pixels * 0.0018));
    return;
  }
  if (autoWalk || !isActive() || isBird()) return;
  const now = performance.now();
  if (now - wheelSwitchAt < 300) return; // 切り替えた直後は、続けて切り替わらないように少し待つ
  if (viewMode === 0) {
    if (e.deltaY > 0) { bodyYaw = yawOf(); setView(1); zoom = ZOOM_MIN; wheelSwitchAt = now; }
    return;
  }
  if (e.deltaY < 0 && zoom <= ZOOM_MIN + 0.001 && viewMode === 1) { setView(0); wheelSwitchAt = now; return; }
  zoom = Math.max(ZOOM_MIN, Math.min(zoomMax(), zoom * (e.deltaY > 0 ? 1.15 : 0.87)));
}, { passive: true });

// 画面下の短い知らせ
// （知らせの変数は、起動の途中で知らせが出ても使えるように、上の「苦手な生き物」の前で宣言している）
function hideToast() {
  clearTimeout(toastTimer); toastEl.hidden = true; toastNow = null;
  const now = Date.now();
  while (toastQueue.length && now - toastQueue[0].queued > 8000) toastQueue.shift();
  if (toastQueue.length) { const n = toastQueue.shift(); setTimeout(() => { if (!toastNow) putToast(n.text, n.ms); }, 150); }
}
function putToast(text, ms) {
  toastEl.textContent = text; toastEl.hidden = false;
  toastNow = { text, prio: toastPrio(ms), at: Date.now() };
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, ms);
}
function showToast(text, ms = 1800) {
  const tx = t(text), prio = toastPrio(ms);
  if (toastNow?.text === tx || toastQueue.some((q) => q.text === tx)) return;
  const busy = toastNow && !toastEl.hidden && (Date.now() - toastNow.at < 1200 || toastNow.prio > prio);
  if (!busy) { putToast(tx, ms); return; }
  toastQueue.push({ text: tx, ms, prio, queued: Date.now() });
  toastQueue.sort((x, y) => y.prio - x.prio || x.queued - y.queued);
  if (toastQueue.length > 4) toastQueue.pop();
}
// 知らせはタップ・クリック・スワイプですぐ消せる（下の画面の操作には渡さない）
{
  let sx = 0, sy = 0;
  toastEl.addEventListener("pointerdown", (e) => { e.stopPropagation(); sx = e.clientX; sy = e.clientY; });
  toastEl.addEventListener("pointermove", (e) => {
    if (!(e.buttons & 1) && e.pointerType === "mouse") return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    toastEl.style.transform = `translateX(calc(-50% + ${dx}px)) translateY(${Math.min(0, dy)}px)`;
    toastEl.style.opacity = String(Math.max(0.2, 1 - Math.hypot(dx, dy) / 160));
  });
  const end = (e) => { e.stopPropagation(); toastEl.style.transform = ""; toastEl.style.opacity = ""; hideToast(); };
  toastEl.addEventListener("pointerup", end);
  toastEl.addEventListener("pointercancel", () => { toastEl.style.transform = ""; toastEl.style.opacity = ""; });
  toastEl.addEventListener("click", (e) => e.stopPropagation());
}

// ---- タッチ操作 ----
// 左下のスティックで歩く、画面のほかの所をなぞって見回す、軽くタップした目印の詳細を出す
const stick = { x: 0, y: 0, id: null };
const look = { id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0 };
// 自動で進む（スマホ）: 0 止まる → 1 歩き続ける → 2 走り続ける。▶ ボタンで切り替える
// 忍び足: PC は右クリック、スマホは画面の長押しをしている間、ゆっくり進む（キーやスティックと一緒なら、その向きへ）
let sneak = false, sneakTimer = 0;
function setSneak(on) {
  if (sneak === on) return;
  sneak = on;
  if (on) showToast("忍び足", 900);
}
addEventListener("contextmenu", (e) => { if (!e.target.closest?.("input, textarea")) e.preventDefault(); });
addEventListener("mousedown", (e) => { if (!uiFree && !tag?.busy && !TOUCH && e.button === 2 && isActive() && (controls.isLocked || e.target === renderer.domElement)) setSneak(true); });
// 押した後にカーソルがボタンの上に移っても、左右それぞれの解除を受け取る。
addEventListener("mouseup", (e) => {
  if (!TOUCH && tag?.playing) tag.mouse(e);
  else if (e.button === 2) setSneak(false);
}, true);
addEventListener("pointercancel", (e) => { if (!TOUCH && tag?.playing) tag.mouse(e); }, true);
// マウスの固定が外れているとき（窓を開いたあとなど）も、右ボタンを押したまま動かせば見回せる（忍び足の向きを変えられる）
addEventListener("mousemove", (e) => {
  if (TOUCH || controls.isLocked) return;
  if (tag?.busy) {
    if (!tag.playing || !tag.mouse(e)) return;
  } else if (!(e.buttons & 2) || !isActive()) return;
  euler.setFromQuaternion(head.quaternion);
  euler.y -= e.movementX * 0.004;
  euler.x = Math.max(-1.4, Math.min(1.4, euler.x - e.movementY * 0.004));
  head.quaternion.setFromEuler(euler);
});
addEventListener("blur", resetLookInput);
let autoMove = 0;
const AUTO_LABELS = ["play", "walk", "run"];
// 自動で進んでいる間は、「止まる」ボタンを出す
function setAutoMove(n) {
  autoMove = n;
  const b = document.getElementById("t-auto"), stop = document.getElementById("t-stop");
  if (b) {
    setHTML(b, icon(AUTO_LABELS[autoMove]) + '<small class="t-lab" aria-hidden="true">' + ["自動","歩行中","走行中"][autoMove] + '</small>');
    b.classList.toggle("on", autoMove > 0);
    b.setAttribute("aria-label", ["自動で歩く", "自動で走る", "自動移動を止める"][autoMove]);
  }
  if (stop) stop.hidden = autoMove === 0;
  const ride = document.getElementById("t-ride");
  if (ride) ride.hidden = autoMove > 0; // 自動で進んでいる間は、乗るの場所に「止まる」を出す（乗り降りは緑の案内をタップ）
}
// 押すたびに 歩く → 走る → 止まる
const cycleAutoMove = () => setAutoMove((autoMove + 1) % 3);
// ---- はじめの場所（白樺並木の前）に戻る ----
function goHome() {
  if (autoWalk) return;
  walkActions.homes++;
  if (tour) toggleTour();
  if (riding) toggleRide(null, true);
  setAutoMove(0);
  if (runLock) toggleRunLock();
  cancelWalkActions();
  onGround = true;
  vy = 0;
  player.set(HOME.x, heightAt(HOME.x, HOME.z) + EYE, HOME.z);
  camera.position.copy(player);
  camera.lookAt(HOME.look[0], player.y, HOME.look[1]);
  head.quaternion.copy(camera.quaternion);
  bodyYaw = yawOf();
  if (tutorial.step !== "notice" && tutorial.step !== "return" && tutorial.step !== "shiori") {
    showToast("白樺並木の前（はじめの場所）に戻りました", 2200);
  }
}
// ピンチ（2本指）でカメラの距離を変える。広げると寄る、狭めると引く。1人称で引くと3人称に、3人称で寄りきると1人称になる
const ptrs = new Map(); // 画面（3D の部分）に触れている指
let pinch = null;       // { d0: 指の間隔, z0: 始めの距離の倍率, drone: ドローンのピンチか }
function resetLookInput() {
  clearTimeout(sneakTimer);
  look.id = null;
  pinch = null;
  const captured = [...ptrs.keys()];
  ptrs.clear();
  const canvas = renderer.domElement;
  for (const id of captured) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  setSneak(false);
}
const ZOOM_MIN = 0.4, ZOOM_MAX = 3;
// 3人称では、上空まで引ける（距離 5m × 40 = 200m）。引くほど高い所から見下ろす
const ZOOM_SKY = 40;
const zoomMax = () => (viewMode === 1 ? ZOOM_SKY : ZOOM_MAX);
// カメラの高さ（3人称・引き）: 近くでは頭の後ろ上、引くほど真上に近づく
function camLift(v, full) {
  const sky = viewMode === 1 ? Math.min(1, Math.max(0, (zoom - 1.5) / 10)) : 0;
  return v.lift * zoom + full * 1.1 * sky * sky * (3 - 2 * sky);
}
function pinchDistance() {
  const [a, b] = [...ptrs.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function applyPinch() {
  if (tag?.busy) return;
  const d = pinchDistance();
  if (d < 10 || !pinch || Boolean(pinch.drone) !== drone.active) return;
  if (pinch.drone) {
    if (pinch.d0 >= 10) drone.zoomBy(d / pinch.d0);
    pinch.d0 = d;
    return;
  }
  const ratio = pinch.d0 / d; // 1 より大きい = 指を狭めた（引く）
  if (isBird()) return;       // 上空の視点では変えない
  if (viewMode === 0) {
    // 1人称で引いたら、3人称のいちばん近い所から始める
    // 1人称で立ち止まって見回すと、頭だけが回って体は前の向きのまま。体も顔の向きにそろえてから3人称にする
    if (ratio > 1.15) { bodyYaw = yawOf(); setView(1); zoom = ZOOM_MIN; pinch = { d0: d, z0: zoom }; }
    return;
  }
  const z = pinch.z0 * ratio;
  if (z < ZOOM_MIN * 0.8) { setView(0); pinch = { d0: d, z0: ZOOM_MIN }; return; } // 寄りきったら1人称へ
  zoom = Math.max(ZOOM_MIN, Math.min(zoomMax(), z));
}
if (TOUCH) {
  const stickEl = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const R = 50; // スティックが動ける半径 (px)
  const moveStick = (e) => {
    const r = stickEl.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    stick.x = dx / R; stick.y = dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (autoMove && Math.hypot(stick.x, stick.y) > 0.35) setAutoMove(0); // スティックで歩き始めたら、自動で進むのをやめる
  };
  // 指が部品の外に出ても追い続ける（使えない環境では無視して続ける）
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch {} };
  stickEl.addEventListener("pointerdown", (e) => {
    if (stick.id !== null || e.button !== 0) return;
    stick.id = e.pointerId;
    capture(stickEl, e.pointerId);
    moveStick(e);
  });
  stickEl.addEventListener("pointermove", (e) => e.pointerId === stick.id && moveStick(e));
  const releaseStick = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.x = stick.y = 0; knob.style.transform = "";
  };
  stickEl.addEventListener("pointerup", releaseStick);
  stickEl.addEventListener("pointercancel", releaseStick);
  stickEl.addEventListener("lostpointercapture", releaseStick);
  const stopStick = () => {
    if (stick.id !== null) releaseStick({pointerId:stick.id});
  };
  window.addEventListener("blur", stopStick);
  document.addEventListener("visibilitychange", stopStick);

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    // 鬼ごっこはダッシュ中にも向きを変えられる専用操作に任せる。
    if (autoWalk || tag?.busy) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    capture(canvas, e.pointerId);
    // 2本目の指が触れたら、見回すのをやめてピンチにする
    if (ptrs.size === 2) { look.id = null; pinch = { d0: pinchDistance(), z0: zoom, drone: drone.active }; return; }
    if (look.id !== null || pinch) return;
    look.id = e.pointerId; look.x = look.sx = e.clientX; look.y = look.sy = e.clientY; look.t = performance.now();
    // 指をあまり動かさずに押し続けたら、忍び足（指を動かすと、進む向きも変えられる）
    clearTimeout(sneakTimer);
    const id = e.pointerId;
    sneakTimer = setTimeout(() => {
      if (look.id === id && !pinch && Math.hypot(look.x - look.sx, look.y - look.sy) < 12) setSneak(true);
    }, 450);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) { applyPinch(); return; }
    if (e.pointerId !== look.id) return;
    const k = 0.005; // 1px あたりの回転 (rad)
    euler.setFromQuaternion(head.quaternion);
    euler.y -= (e.clientX - look.x) * k;
    euler.x = Math.max(-1.4, Math.min(1.4, euler.x - (e.clientY - look.y) * k));
    head.quaternion.setFromEuler(euler);
    look.x = e.clientX; look.y = e.clientY;
    lastLook = elapsed;
  });
  const endLook = (e) => {
    if (!ptrs.delete(e.pointerId)) return;
    if (e.pointerId === look.id || ptrs.size === 0) { clearTimeout(sneakTimer); if (sneak) { setSneak(false); look.id = null; return; } }
    // ピンチが終わったら（指が1本以下）、残った指では見回さない（指を全部離してから、また見回せる）
    if (pinch) { if (ptrs.size < 2) pinch = null; look.id = null; return; }
    if (e.pointerId !== look.id) return;
    look.id = null;
    const tap = performance.now() - look.t < 300 && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 10;
    if (!tag?.busy && tap && e.type === "pointerup" && !pickAt(e.clientX, e.clientY)) {
      if (!detail.hidden) detail.hidden = true;
      else pickNearbyPhoto();
    }
  };
  canvas.addEventListener("pointerup", endLook);
  canvas.addEventListener("pointercancel", endLook);
  canvas.addEventListener("lostpointercapture", endLook);

  document.getElementById("t-web").onclick = () => {
    if (walkMotion.hooked) walkMotion.release(); else castWalkWeb();
  };
  document.getElementById("t-jump").onclick = jump; // ワシで飛んでいる間だけ出す（上昇）
  document.getElementById("t-hop").onclick = jump;
  document.getElementById("t-stop").onclick = () => setAutoMove(0);
  document.getElementById("t-home").onclick = goHome;
  document.getElementById("t-inat").onclick = () => quests.openBookAt("join");
  document.getElementById("t-photo").onclick = () => photo.openMenu();
  viewBtn.onclick = cycleView;
  document.getElementById("t-ride").onclick = interact;
  document.getElementById("t-call").onclick = callCritters;
  document.getElementById("t-run").onclick = toggleRunLock;
  document.getElementById("t-auto").onclick = cycleAutoMove;
  document.getElementById("t-tour").onclick = toggleTour;
  gestureBtn.onclick = () => toggleGestures();
  document.getElementById("t-chat").onclick = () => toggleChat();
  document.getElementById("t-pause").onclick = () => { stopStick(); resetLookInput(); touchPlaying = false; pause(); };
}

// 画面中央の目印をクリックで詳細
const ray = new THREE.Raycaster();
// 全画面では視点用のマウスを解放せず、中央の点を動かして印を選ぶ。
// 通常ウィンドウや、拡大写真・メニューの操作にはブラウザのカーソルを使う。
let ctrlFree = false;
let ctrlPickCount = 0; // Ctrl+クリックで詳細を開いた回数（チュートリアルで使う）
const ctrlHint = document.getElementById("ctrl-hint");
const reticle = document.getElementById("crosshair");
let aimed = null, panelDrag = null;
// 表示中の読み物は、窓の外にマウスがあっても背景へホイールを渡さない。
function readingPanel() {
  return document.querySelector(":is(#keyhelp,#exhibit,#spot-panel,#shiori,#tour-quiz,#journal,#fieldbook,#quest):not([hidden]):not(.closing)")
    || (!chatEl.hidden && chatEl) || (!gestureEl.hidden && gestureEl) || (!bigmapEl.hidden && bigmapEl) || null;
}
function beginAim() {
  const rect = document.getElementById("photo-zoom").contains(reticle) ? null : readingPanel()?.getBoundingClientRect();
  aimed = {x:rect ? rect.left + rect.width/2 : innerWidth/2, y:rect ? rect.top + rect.height/2 : innerHeight/2};
  reticle.classList.add("choosing");
  moveAim(0, 0);
}
function scrollReading(e) {
  let node = document.elementFromPoint(aimed.x, aimed.y);
  const view = node?.closest(".ex-view, .zoom-stage");
  if (view) {
    view.dispatchEvent(new WheelEvent("wheel", {clientX:aimed.x, clientY:aimed.y, deltaY:e.deltaY, cancelable:true}));
    return;
  }
  const scrollable = el => el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);
  while (node && node !== document.body && !scrollable(node)) node = node.parentElement;
  if (!node || node === document.body) {
    const panel = readingPanel();
    if (!panel) return;
    node = scrollable(panel) ? panel : [...panel.querySelectorAll("*")].find(scrollable);
  }
  if (node) node.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? node.clientHeight : 1);
}
function panelPointer(type) {
  panelDrag.dispatchEvent(new PointerEvent(type, {bubbles:true, pointerId:1, clientX:aimed.x, clientY:aimed.y}));
}
function clickReading() {
  const el = document.elementFromPoint(aimed.x, aimed.y);
  if (!el || el === renderer.domElement || el === document.body) return;
  if (el.closest("input:not([type=checkbox],[type=radio]),textarea,select,.ex-make,.ex-make-grid")) {
    controls.unlock();
    el.focus();
  }
  if (el.closest(".ex-view, .zoom-stage") && !el.closest(".ex-zoom")) {
    panelDrag = el;
    panelPointer("pointerdown");
  } else {
    const action = el.closest("button, a, label, summary, input, [role=button]");
    if (action) action.click();
    else el.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, clientX:aimed.x, clientY:aimed.y}));
  }
}
addEventListener("mouseup", e => {
  if (e.button !== 0 || !panelDrag) return;
  panelPointer("pointerup");
  const target = panelDrag;
  panelDrag = null;
  target.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, clientX:aimed.x, clientY:aimed.y}));
});
function moveAim(dx, dy) {
  aimed.x = THREE.MathUtils.clamp(aimed.x + dx, 0, innerWidth-1);
  aimed.y = THREE.MathUtils.clamp(aimed.y + dy, 0, innerHeight-1);
  reticle.style.transform = `translate(${aimed.x}px,${aimed.y}px)`;
}
function stopAim() {
  if (!aimed) return;
  panelDrag = null;
  aimed = null;
  reticle.classList.remove("choosing");
  reticle.style.removeProperty("transform");
}
function freeCursor() {
  stopAim();
  photoCursor = false;
  ctrlFree = true;
  ctrlHint.hidden = false;
  if (controls.isLocked) controls.unlock();
}
function ctrlPick(x, y) {
  const n = detailShown;
  if (!pickAt(x, y)) detail.hidden = true;
  if (detailShown > n) ctrlPickCount++;
}
function pickWithAim() {
  const {x,y} = aimed;
  const el = document.elementFromPoint(x,y);
  if (!el || el === renderer.domElement || el === document.body) return ctrlPick(x,y);
  const obs = nameTags.get(el.closest(".name-tag")?.obsId)?.o;
  if (obs && markers.visible.includes(obs)) {
    markers.bounce(obs);
    showDetail(obs);
    ctrlPickCount++;
    return;
  }
  const action = el.closest("button, a[href], summary, [role=button], label, #minimap, #hint");
  if (action?.matches("#hint")) interact();
  else action?.click();
}
addEventListener("mousemove", e => {
  if (!aimed) return;
  // 歩行カメラへ同じ移動量を二重に渡さない。
  e.stopPropagation();
  moveAim(e.movementX, e.movementY);
  if (panelDrag) panelPointer("pointermove");
}, true);
function releaseAim() { if (!uiFree) stopAim(); }
addEventListener("keyup", e => { if (!e.ctrlKey) releaseAim(); }, true);
addEventListener("blur", () => { panelDrag = null; releaseAim(); });
document.addEventListener("fullscreenchange", releaseAim);
// 写真は最前面の窓に照準も移す。文字入力や設定の窓には通常のマウスを使う。
document.addEventListener("beforetoggle", e => {
  if (e.newState !== "open" || !(e.target instanceof HTMLDialogElement) || !controls.isLocked) return;
  const restore = !uiFree;
  uiFree = true;
  if (e.target.id === "photo-zoom") {
    e.target.append(reticle);
    beginAim();
    e.target.addEventListener("close", () => {
      document.body.append(reticle);
      if (restore) panelClosed();
    }, { once:true });
    return;
  }
  controls.unlock();
  if (restore) e.target.addEventListener("close", panelClosed, { once:true });
}, true);
controls.addEventListener("unlock", stopAim);
addEventListener("keydown", (e) => {
  if (autoWalk || tag?.busy || e.repeat || quick.open) return;
  if ((e.code === "ControlLeft" || e.code === "ControlRight") && (controls.isLocked || photoCursor)) {
    if (uiFree) return;
    if (controls.isLocked) beginAim();
    else freeCursor();
  }
});
addEventListener("mousedown", (e) => {
  if (TOUCH) return;
  if (tag?.busy) {
    // 固定前の最初のクリックから糸・加速を使える。固定後は固定先がクリックを受け取る。
    if (!tag.playing || !tag.mouse(e, renderer.domElement, document.pointerLockElement)) return;
    if (!controls.isLocked) controls.lock();
    return;
  }
  if (e.button !== 0) return;
  if (aimed && controls.isLocked) { if (uiFree) clickReading(); else pickWithAim(); return; }
  if (controls.isLocked) { clickAction(); return; }
  // チャットなどの一覧を開いている（または閉じた直後でマウスが固定されていない）ときに画面をクリックしたら、一覧を閉じて歩行に戻る
  if (!ctrlFree && e.target === renderer.domElement && startEl.classList.contains("hidden")) {
    if (photoCursor) closeWalkDetail();
    if (!document.getElementById("keyhelp").hidden) { showKeyHelp(); return; }
    if (!chatEl.hidden) toggleChat(false);
    if (!gestureEl.hidden) toggleGestures(false);
    if (quests.open) quests.close();
    if (!bigmapEl.hidden) toggleBigMap(false);
    uiFree = false; controls.lock();
    return;
  }
  if (!ctrlFree || e.target !== renderer.domElement) return;
  if (e.ctrlKey) ctrlPick(e.clientX, e.clientY);
  else { ctrlFree = false; ctrlHint.hidden = true; closeWalkDetail(); controls.lock(); }
});
// 分類や季節で非表示の記録は選ばない。歩きながらでもクリックした瞬間の距離で判定する。
function pickNearbyPhoto() {
  if (autoWalk || drone.active || isBird() || flying() || !isWalkPhoto()) return false;
  let nearest = null, limit = 8 * 8;
  for (const o of markers.visible) {
    const d2 = (o.x-player.x)**2 + (o.z-player.z)**2;
    if (d2 <= limit && o.photo && o.name) { nearest = o; limit = d2; }
  }
  if (!nearest) return false;
  markers.bounce(nearest);
  showDetail(nearest);
  return true;
}
function clickAction() {
  if (!detail.hidden && detail.classList.contains("walk-detail")) { dismissDetail(); return; }
  if (pickAt(innerWidth / 2, innerHeight / 2)) return;
  if (pickNearbyPhoto()) return;
  if (!riding && !drone.active && (quests.nearby(player.x, player.z) || campusSpots.nearby(player.x, player.z) || drone.nearby(player.x, feetY(), player.z))) { interact(); return; }
  if (drone.active) { drone.stop(); return; }
  detail.hidden = true;
}
// 画面上の点 (px) にある目印の詳細を出す。タッチではタップした所、PC では画面中央か Ctrl+クリックした所
const proj = new THREE.Vector3();
const INVITE_NEAR = 15; // 他の人を誘える距離 (m)
function pickAt(px, py) {
  if (autoWalk) return false;
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), camera);
  ray.far = isBird() ? 600 : 150 + (VIEWS[viewMode].dist || 0) * zoom;
  // 人（クエストをくれる NPC）に当たったら、目印より先に話しかける
  if (!riding && quests.pick(ray, player.x, player.z)) return true;
  if (!riding && campusSpots.pick(ray, player.x, player.z)) return true;
  // 動物に当たったら乗る（近すぎなければ、近づくように知らせる）
  if (!riding) {
    const ah = ray.intersectObjects(cows.map((c) => c.mesh), true)[0];
    if (ah) {
      const c = cows.find((c) => { for (let o = ah.object; o; o = o.parent) if (o === c.mesh) return true; return false; });
      if (c) {
        const d = Math.hypot(c.x - player.x, c.z - player.z);
        if (d <= TAP_RIDE) toggleRide(c);
        else showToast(`${nameOf(c)}に乗るには、もう少し近づこう（あと${Math.ceil(d - TAP_RIDE)}m）`, 2000);
        return true;
      }
    }
  }
  // 野生動物: 名前と説明を出す
  {
    const c = wildlife.pick(ray);
    if (c) {
      const T = c.t;
      const tag = T.alien ? "【外来種】" : T.rarity ? `【${T.rarity}】` : "";
      showToast(`${tag}${T.name}（${T.sci}）\n${T.note}`, 7000);
      if (T.legend && !c.seen) { c.seen = true; legendMet(T.name); }
      return true;
    }
  }
  // オンラインの他の人: 近くでタップ（クリック）すると、グループに誘うか選べる
  {
    let best = null, bd = 48;
    for (const [x, z, name, , id, inGroup] of net.positions()) {
      proj.set(x, heightAt(x, z) + 1.0, z).project(camera);
      if (proj.z > 1) continue;
      const d = Math.hypot((proj.x + 1) / 2 * innerWidth - px, (1 - proj.y) / 2 * innerHeight - py);
      if (d < bd) { bd = d; best = { x, z, name, id, inGroup }; }
    }
    if (best) {
      const d = Math.hypot(best.x - player.x, best.z - player.z);
      if (best.inGroup) showToast(`${withSan(best.name)}は、もう同じグループです`, 1800);
      else if (d > INVITE_NEAR) showToast(`${withSan(best.name)}を誘うには、もう少し近づこう（あと${Math.ceil(d - INVITE_NEAR)}m）`, 2000);
      else social.askInvite(best.id, best.name);
      return true;
    }
  }
  const cards = [...markers.activePhotos.values()].filter(sp => sp.visible && sp.material.opacity > 0.2);
  const hit = ray.intersectObjects([markers.balls, ...cards], false)[0];
  if (hit) { const o = hit.object.isSprite ? hit.object.userData.obs : markers.visible[hit.instanceId]; markers.bounce(o); showDetail(o); return true; }
  // 直接押したものを優先。PCでは、写真の下の支点だけでなく四辺にも余白をとる。
  let best = null, bd = TOUCH ? 28 : 42;
  for (const o of markers.visible) {
    proj.set(o.x, o.y + markers.markerTop(o), o.z);
    if (proj.distanceToSquared(camera.position) > ray.far ** 2) continue;
    proj.applyMatrix4(camera.matrixWorldInverse);
    const depth = -proj.z;
    if (depth < camera.near) continue;
    proj.applyMatrix4(camera.projectionMatrix);
    if (Math.abs(proj.z) > 1) continue;
    const dx = px - (proj.x + 1) * innerWidth / 2;
    const dy = (1 - proj.y) * innerHeight / 2 - py;
    let d = Math.hypot(dx, dy);
    const card = markers.activePhotos.get(o.id);
    if (!TOUCH && card?.visible && card.material.opacity > .2) {
      const side = card.scale.x * innerHeight * camera.projectionMatrix.elements[5] / (2 * depth);
      const edge = photoEdgeDistance(dx, dy, side, card.center.y, card.material.rotation);
      if (edge < 22) d = Math.min(d, edge);
    }
    if (d < bd) { bd = d; best = o; }
  }
  if (best) { markers.bounce(best); showDetail(best); return true; }
  return false;
}

// 詳細パネル
const detail = document.getElementById("detail");
function closeWalkDetail() {
  if (detail.classList.contains("walk-detail")) detail.hidden = true;
}
let detailObservation;
function dismissDetail() {
  detail.hidden = true;
  resumeAfterDetail();
}
function resumeAfterDetail() {
  if (!photoCursor || !startEl.classList.contains("hidden") || tag.busy) return;
  // 固定にクリックが必要な環境では pointerlockerror で案内する。
  document.body.requestPointerLock()?.catch(() => {});
}
document.getElementById("close").onclick = dismissDetail;
let detailShown = 0; // 詳細を開いた回数
// 167: 「見た」（写真と名前を見る）と「野帳に書いた」（頼まれて報告する）を言い分ける。はじめの2回だけ知らせる
let seenTips = Number(localStorage.getItem("seenTips")) || 0;
function seenTip(o) {
  const note = document.getElementById("d-note");
  const learning = ["walk", "look", "seek", "photo"].includes(tutorial.step) && !firstWalk.seen;
  if (learning && (!o.photo || !o.name)) {
    note.hidden = false;
    note.textContent = "この記録には写真か名前がないみたい。最初の一枚には、写真と名前のある印を選んでね。";
    return;
  }
  if (learning && Math.hypot(o.x-player.x, o.z-player.z) > NEAR_RADIUS) {
    note.hidden = false;
    note.textContent = `この写真が気になったんだね。${NEAR_RADIUS}m 以内まで近づいて、もう一度開いてみよう。`;
    return;
  }
  if (firstWalk.active && !firstWalk.reported && firstWalk.photo("first")?.id === o.id) {
    note.hidden = false;
    note.textContent = firstWalk.event ? "一枚見つけたね。並木のシオリさんのところで、体験するゲームを選ぼう。" :
      "並木にいるシオリさんに、この写真で気づいたことを話してみよう。";
    return;
  }
  note.hidden = firstWalk.event || seenTips >= 2 || quests.inBook(o.name);
  if (note.hidden) return;
  seenTips++;
  try { localStorage.setItem("seenTips", String(seenTips)); } catch { /* 無視 */ }
  note.textContent = t("「{name}」を見ました。人に頼まれた生き物を見て、その人に報告すると、野帳に書けます", { name: speciesName(o) });
}
// 183: 近づかない・さわらない生き物の注意（data/cautions.json）
let cautions = [];
fetch(withV("data/cautions.json")).then((r) => r.json()).then((d) => { cautions = d.items || []; }).catch(() => {});
function cautionOf(name) {
  return cautions.find((c) => (c.exact ? name === c.match : name?.includes(c.match)));
}
function isWalkPhoto() {
  return !tag.busy && !obsPreview && !quests.open && !exhibition.isOpen && bigmapEl.hidden && !shiori.isOpen;
}
function showDetail(o) {
  walkMotion.release();
  detailObservation = o;
  detailShown++;
  if (isWalkPhoto()) {
    const places = o.moved || o.obscured ? [] : shioriPlaces(o);
    const distance = Math.hypot(o.x - player.x, o.z - player.z);
    if (repeatPractice && tutorial.running && distance <= NEAR_RADIUS && o.photo) repeatedPhoto ||= o;
    firstWalk.observe(o, places, distance, quests.canKeepHunt(o.name));
    if (distance <= NEAR_RADIUS && walkGoal?.key && firstWalk.photo(walkGoal.key)) {
      walkGoal = { npc: "shiori", practice: walkGoal.practice };
    }
    if (!firstWalk.event && (firstWalk.legacy || firstWalk.reported)) shiori.noteSeen({ t: Date.now(), places, group: o.group || "" });
  }
  const cEl = document.getElementById("d-caution"), c = cautionOf(o.name);
  cEl.hidden = !c;
  if (c) cEl.innerHTML = `${icon("info")} <b>${t("注意")}</b> ${escapeHtml(c.text)}${c.status === "draft" ? `<small>${t("この文は仮のものです。あとで確かめて直します")}</small>` : ""}`;
  // 182: 植えたもの・飼っているものの記録
  const capEl = document.getElementById("d-captive");
  capEl.hidden = !o.captive;
  if (o.captive) capEl.textContent = t("この記録は、植えたもの・飼っているものです。本物を記録するときも、iNaturalist で「野生ではない」に印を付けます。");
  seenTip(o);
  // 詳細の写真: すばやく出したいので、中くらい（500px）まで。小さい（240px）よりは細かい
  const dPhoto = document.getElementById("d-photo");
  showDetailPhoto(dPhoto, o.photo, markers.preview(o.id));
  if (o.photo && !o.photoRestricted) warmPhoto(o.photo, "large");
  dPhoto.parentElement.hidden = !o.photo;
  updateDetailLanguage(o);
  document.getElementById("d-link").href = observationLink(o);
  const taxonLink = document.getElementById("d-taxon");
  taxonLink.hidden = !o.taxonId;
  if (o.taxonId) taxonLink.href = `https://www.inaturalist.org/taxa/${o.taxonId}`;
  detail.classList.toggle("walk-detail", !quests.open && !tag.busy && bigmapEl.hidden && !exhibition.isOpen);
  detail.hidden = false;
  // 散歩中の視点操作はそのまま。拡大やリンクの操作は Ctrl でカーソルを出す。
  detail.scrollTop = 0;
  if (!walkSpots.some((s) => Math.hypot(s.x - o.x, s.z - o.z) < 5)) walkSpots.push({ x: o.x, z: o.z, name: o.name });
  if (!firstWalk.event) quests.onDetail(o, player.x, player.z);
}

function observationLink(o) {
  return `https://www.inaturalist.org/observations/${o.id}`;
}

function updateDetailLanguage(o) {
  const { primary, isScientific, japanese, english, scientific } = observationNames(o);
  const ask = document.getElementById("d-guide");
  ask.innerHTML = isWalkPhoto() ? fieldGuide.entry(o, false) : "";
  ask.hidden = !ask.firstElementChild;
  const heading = document.getElementById("d-name");
  heading.textContent = primary;
  heading.classList.toggle("scientific-name", isScientific);
  document.getElementById("d-sci").textContent = isScientific ? "" : scientific;
  document.getElementById("d-name-ja").textContent = japanese || "—";
  document.getElementById("d-name-en").textContent = english || "—";
  document.getElementById("d-credit-label").textContent = o.photo
    ? `${t("写真")} `
    : o.photoRestricted ? t("写真は撮影者の権利保護のため、iNaturalist でご覧ください") : "";
  // 利用条件に関わる撮影者名とライセンスは、提供元の表記をそのまま表示する。
  document.getElementById("d-credit-source").textContent = o.photo ? o.photoCredit || "" : "";
  const grade = { research: "研究用", needs_id: "要同定", casual: "カジュアル" }[o.grade] || o.grade || "不明";
  const observed = Date.parse(o.date);
  const date = Number.isFinite(observed) ? new Intl.DateTimeFormat(getLanguage(), { dateStyle: "medium", timeZone: "UTC" }).format(observed) : t("不明");
  document.getElementById("d-meta").textContent = `${t(GROUPS[o.group][0])} · ${t("観察日")} ${date} · ${o.user} · ${t(grade)}`;
}

// ---------------------------------------------------------------
// ループ
// ---------------------------------------------------------------
const hereEl = document.getElementById("here");
let nearestObs = [];
let lastWarm = 0, lastWalkPhoto = null;
const perfReadout = document.getElementById("perf-readout");
const walkReadoutAnchor = document.getElementById("online-list");
let readoutStart = 0, readoutFrames = 0, readoutInMatch = false;
function updateReadout(now, covered) {
  if (readoutInMatch !== tag.playing) {
    readoutInMatch = tag.playing;
    const anchor = readoutInMatch ? document.querySelector("#tag-hud .tag-score") : walkReadoutAnchor;
    anchor.after(perfReadout);
    readoutStart = 0;
  }
  if (covered || !startupEl.hidden || document.hidden) { readoutStart = 0; return; }
  if (!readoutStart) {
    readoutStart = now;
    readoutFrames = 0;
    return;
  }
  readoutFrames++;
  const elapsed = now - readoutStart;
  if (elapsed < 1000) return;
  const ms = elapsed / readoutFrames;
  const ping = net.samplePing();
  const text = `${Math.round(1000 / ms)} FPS · ${ms.toFixed(1)} ms · Ping ${ping === null ? "—" : ping + " ms"}`;
  if (perfReadout.textContent !== text) perfReadout.textContent = text;
  readoutStart = now;
  readoutFrames = 0;
}
document.addEventListener("visibilitychange", () => { readoutStart = 0; });

let lastHud = 0, lastMap = -Infinity;
let mapX, mapZ, mapYaw;
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3();

// ---- 目印の上の名札: 近づくと、生き物の名前がだんだん浮かび上がる ----
const NAME_TAG = { far: 16, near: 9, max: 4 }; // 見え始める距離・はっきり見える距離 (m)・同時に出す数
const nameTagLayer = Object.assign(document.createElement("div"), { id: "name-tags" });
nameTagLayer.setAttribute("aria-hidden", "true"); // 同じ名前は写真を開いたときの説明で読める
document.body.append(nameTagLayer);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const nameTags = new Map(); // 観察 id → { el, a }
const tagPos = new THREE.Vector3();
const tagObstacles = document.querySelectorAll("#t-buttons button, #stick, #picker, #pick-toggle, #side-buttons button, #keyhint, #minimap, #filters-toggle, #filters, #hud-bar, #t-pause");
let tagExclusions = [];
const tagSizes = new ResizeObserver(entries => {
  for (const { target, borderBoxSize } of entries) {
    const tag = nameTags.get(target.obsId);
    if (!tag) continue;
    const box = borderBoxSize?.[0];
    tag.w = box?.inlineSize ?? target.offsetWidth;
    tag.h = box?.blockSize ?? target.offsetHeight;
  }
});
function updateNameTags(dt) {
  const want = new Map();
  const far = NAME_TAG.far + quests.walkEffects.range;
  if (!isBird()) for (const { o, d } of nearestObs) {
    if (want.size >= NAME_TAG.max || d > far) break;
    want.set(o.id, { o, target: Math.min(1, (far - d) / (NAME_TAG.far - NAME_TAG.near)) });
  }
  for (const [id, { o, target }] of want) {
    if (!nameTags.has(id)) {
      const el = document.createElement("div");
      // まだ野帳にない種（116）: 星の印を付け、名前を一文字ずつ出す（140）
      const fresh = !quests.inBook(o.name);
      el.className = fresh ? "name-tag fresh" : "name-tag";
      const label = speciesName(o);
      const text = fresh ? [...label].map((c, i) => `<span style="animation-delay:${(i * 0.06).toFixed(2)}s">${escapeHtml(c)}</span>`).join("") : escapeHtml(label);
      el.innerHTML = `<i style="background:${GROUPS[o.group][1]}"></i>${fresh ? `<em class="nt-new" title="${escapeHtml(t("まだ野帳にない生き物"))}">${icon("star")}</em>` : ""}<span class="nt-text">${text}</span>`;
      // 名札を押すと、見に行くリストに入れる（129）。画面の操作（歩く・見回す）には伝えない
      el.title = t("押すと、見に行くリストに入れます");
      for (const ev of ["pointerdown", "mousedown", "touchstart"]) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!TOUCH && ctrlFree && e.ctrlKey && !tag.busy && markers.visible.includes(o)) {
          markers.bounce(o); showDetail(o); ctrlPickCount++;
          return;
        }
        if (quests.addToGoList(o.name)) { el.classList.remove("added"); void el.offsetWidth; el.classList.add("added"); }
      });
      nameTagLayer.append(el);
      nameTags.set(id, { el, a: 0, o, w: 0, h: 0 });
      el.obsId = id;
      tagSizes.observe(el);
    }
    nameTags.get(id).target = target;
  }
  const k = reduceMotion.matches ? 1 : Math.min(1, dt * 3); // 1/3 秒ほどで目当ての濃さに近づく（「動きを減らす」ではすぐ）
  // 近い記録から置く。離れたときに消えかけている名札は最後に回す。
  const occupied = tagExclusions.slice();
  for (const id of new Set([...want.keys(), ...nameTags.keys()])) {
    const tag = nameTags.get(id);
    if (!want.has(id)) tag.target = 0;
    tag.a += (tag.target - tag.a) * k;
    if (tag.a < 0.02 && tag.target === 0) { tagSizes.unobserve(tag.el); tag.el.remove(); nameTags.delete(id); continue; }
    // 写真の下端は大きさによらず同じ地点。タブと名札の間に余白を残す。
    const o = tag.o, photo = markers.activePhotos.get(o.id)?.visible;
    tagPos.set(o.x, o.y + markers.markerTop(o) + (photo ? 0 : 0.5), o.z).project(camera);
    const x = (tagPos.x + 1) / 2 * innerWidth;
    const y = (1 - tagPos.y) / 2 * innerHeight + (photo ? 6 : -tag.h / 2);
    const left = x - tag.w / 2, right = left + tag.w, bottom = y + tag.h;
    const show = tag.w > 0 && Math.abs(tagPos.z) < 1 && left >= 4 && right <= innerWidth - 4
      && y >= 4 && bottom <= innerHeight - 4
      && !occupied.some(r => left < r.right + 4 && right > r.left - 4 && y < r.bottom + 4 && bottom > r.top - 4);
    tag.el.style.opacity = show ? tag.a.toFixed(2) : "0";
    tag.el.style.pointerEvents = show && tag.a > 0.2 ? "auto" : "none";
    if (show) {
      tag.el.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
      occupied.push({ left, right, top: y, bottom });
    }
  }
}

// 依頼した道案内と練習中の目的地だけを示す。散歩の進み具合は案内の終了後も残る。
let guideTarget = null, guideLabel = "";
let repeatPractice = false, repeatedPhoto = null;
function firstPhoto() {
  return walkCandidate("first");
}
function distanceToShiori() {
  const p = quests.npcPosById("shiori");
  return p ? Math.hypot(p.x-player.x, p.z-player.z) : Infinity;
}
function pickGuideTarget() {
  guideTarget = null;
  guideLabel = "";
  if (isBird()) return;
  const dest = practice.goal;
  if (dest && Math.hypot(dest.x-player.x,dest.z-player.z)>2.5) {
    guideTarget=dest; guideLabel=dest.call || dest.short || dest.name;
    return;
  }
  if (walkGoal?.target && !markers.visible.includes(walkGoal.target)) walkGoal = null;
  if (walkGoal) {
    const p = walkGoal.npc ? quests.npcPosById(walkGoal.npc) : walkGoal.target;
    if (p && Math.hypot(p.x - player.x, p.z - player.z) > 3) guideTarget = p;
    else if (walkGoal.npc) walkGoal = null;
    if (guideTarget) guideLabel = walkGoal.label || (walkGoal.npc ? "シオリさん" : speciesName(p));
    return;
  }
  const returning = tutorial.step === "shiori" || tutorial.step === "return";
  if (returning || ((tutorial.step === "photo" || tutorial.step === "seek") && (repeatPractice || !firstWalk.seen))) {
    const p = returning ? quests.npcPosById("shiori") : firstPhoto();
    if (p) guideLabel = returning ? "シオリさん" : speciesName(p);
    if (p && Math.hypot(p.x - player.x, p.z - player.z) > 3) guideTarget = p;
  }
}

function updateHud() {
  document.body.classList.toggle("shiori-first", !firstWalk.map);
  document.body.classList.toggle("shiori-no-buddy", !firstWalk.buddy);
  pickGuideTarget();
  tagExclusions = [];
  if (practice.obstacle) tagExclusions.push(practice.obstacle.getBoundingClientRect());
  for (const el of tagObstacles) {
    const rect = el.getBoundingClientRect();
    if (rect.width && rect.height && getComputedStyle(el).visibility === "visible") tagExclusions.push(rect);
  }
  // 近くの5件だけを距離順に残す。遠い観察記録には一時オブジェクトを作らない。
  nearestObs.length = 0;
  for (const o of markers.visible) {
    const dx = o.x-player.x, dz = o.z-player.z, d2 = dx*dx+dz*dz;
    if (!(d2 <= NEAR_RADIUS*NEAR_RADIUS)) continue;
    const d = Math.sqrt(d2);
    let index = nearestObs.length;
    while (index && nearestObs[index-1].d > d) index--;
    if (index === 5) continue;
    nearestObs.splice(index,0,{o,d});
    if (nearestObs.length > 5) nearestObs.pop();
  }
  // 立ち止まる前に詳細の一枚を用意する。高速移動中は通信を増やさない。
  const near = nearestObs.find(a => a.o.photo && !a.o.photoRestricted);
  if (near && near.d < 18 && near.o !== lastWalkPhoto &&
      !isBird() && !riding && !tag.busy && performance.now() - lastWarm > 1250) {
    lastWarm = performance.now(); lastWalkPhoto = near.o;
    warmPhoto(near.o.photo);
  }
  // 近くの生き物の名前は、一覧ではなく目印の上の名札で見せる（updateNameTags）
  discovery.syncCount(false); // 野帳のボタンの数字（139）
  let closest, best = 60*60;
  for (const f of buildingFootprints) {
    if (!f.name || !f.campus) continue;
    const d2 = (f.cx-player.x)**2 + (f.cz-player.z)**2;
    if (d2 < best) { best = d2; closest = f; }
  }
  setHTML(hereEl, closest ? `${icon("here")} ${escapeHtml(t("{name}付近", { name: placeName(closest.name) }))}` : "");
}

// 白樺並木の道の中心を使い、国道に出る手前を終点にする。
const [avenueRoadsideX, avenueRoadsideZ] = toXZ(...AVENUE[1]);
const avenueStops = [
  [1, "本館側の並木入口", "並木の奥を見渡してみましょう。"],
  [0.5, "白樺並木の中ほど", "白樺の幹や、道の両側の草木を見比べてみましょう。"],
  [0.05, "国道側の並木入口"],
].map(([fraction, name, note]) => ({
  x: avenueRoadsideX + (avE[0] - avenueRoadsideX) * fraction,
  z: avenueRoadsideZ + (avE[1] - avenueRoadsideZ) * fraction,
  name, note,
}));
// 地図に描かれた折れ線を道のデータに合わせ、名前のある地点だけを到達判定に使う。
function mappedWalkCourse(name, points) {
  const path = points.map(([lon, lat, name]) => {
    const [x, z] = toXZ(lon, lat);
    return { x, z, name };
  });
  return { name, path, stops: path.filter((point) => point.name) };
}
const walkCourses = {
  birches: { name: "白樺並木コース", path: avenueStops, stops: avenueStops },
  campus: mappedWalkCourse("学内の小径", [
    [141.506530, 43.072586, "案内所そば"],
    [141.507710, 43.073405, "学内道路の分かれ道"],
    [141.508230, 43.073069, "小径の曲がり角"],
    [141.508550, 43.073273],
    [141.508710, 43.073390, "広場沿いの小径"],
    [141.508810, 43.073405],
    [141.508890, 43.073346],
    [141.509390, 43.072893, "建物沿いの通り"],
    [141.509710, 43.073098],
    [141.510190, 43.073376],
    [141.510290, 43.073434, "学内の小径のゴール"],
  ]),
  forest: mappedWalkCourse("森の散策路", [
    [141.510930, 43.072352, "森の入口"],
    [141.511050, 43.072294],
    [141.511330, 43.072294],
    [141.511690, 43.072162],
    [141.511970, 43.072118, "森の南側の小径"],
    [141.512250, 43.072133],
    [141.512610, 43.072191],
    [141.512810, 43.072104],
    [141.512990, 43.071957],
    [141.513210, 43.071855],
    [141.513350, 43.071753, "森の奥の曲がり角"],
    [141.513530, 43.071899],
    [141.513670, 43.071870],
    [141.513830, 43.071899],
    [141.513970, 43.071782],
    [141.514070, 43.071811, "森の東側の小径"],
    [141.514090, 43.071870],
    [141.513930, 43.072089],
    [141.513930, 43.072352],
    [141.513910, 43.072469],
    [141.513710, 43.072732, "グラウンド脇の道"],
    [141.513590, 43.072762],
    [141.513290, 43.072864],
    [141.513010, 43.072922],
    [141.512510, 43.073171],
    [141.512130, 43.073390, "森の北側の曲がり角"],
    [141.512070, 43.073405],
    [141.511610, 43.073332],
    [141.511550, 43.073215],
    [141.511470, 43.072893, "入口へ下る道"],
    [141.511250, 43.072571],
    [141.511110, 43.072469],
    [141.510930, 43.072352, "森の入口に戻る"],
  ]),
};
const walkCourseChoice = document.getElementById("walk-course");
const walkAutoChoice = document.getElementById("walk-auto");
const walkGuide = document.getElementById("walk-guide");
const walkGuideIntro = document.getElementById("walk-guide-intro");
const walkGuideStop = document.getElementById("walk-guide-stop");
const walkGuideDistance = document.getElementById("walk-guide-distance");
let walkIndex = 0;
let autoWalk = null;
const currentWalkCourse = () => walkCourses[walkCourseChoice.value];
const walkStop = () => currentWalkCourse()?.stops[walkIndex];
const walkBeam = new THREE.Group();
// 霧の中や離れた場所からも見えるように、細い芯と半透明の外側を重ねる。
for (const [radius, color, opacity] of [[0.65, "#f4deff", 0.86], [2.4, "#a779ff", 0.32]]) {
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.72, radius, 90, 12, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false }),
  );
  column.position.y = 45;
  walkBeam.add(column);
}
walkBeam.visible = false;
scene.add(walkBeam);

function stopAutoWalk() {
  autoWalk = null;
  document.body.classList.remove("walk-auto-active");
}
walkCourseChoice.addEventListener("change", () => {
  stopAutoWalk();
  walkIndex = 0;
  walkAutoChoice.disabled = !currentWalkCourse();
  if (walkAutoChoice.disabled) walkAutoChoice.checked = false;
});
walkAutoChoice.addEventListener("change", () => {
  if (!walkAutoChoice.checked) stopAutoWalk();
});

function reachWalkStop(course) {
  const reached = course.stops[walkIndex++];
  const next = walkStop();
  showToast(next
    ? (reached.note ? t(reached.note) : t("{name}に到着しました。", { name: t(reached.name) }))
    : t("{name}を巡り終えました。", { name: t(course.name) }), 4200);
  if (!next) {
    walkCourseChoice.value = "";
    walkAutoChoice.checked = false;
    walkAutoChoice.disabled = true;
    walkIndex = 0;
    stopAutoWalk();
    if (tourMode) {
      const pos = quests.npcPosById("quiz_guide");
      showToast(`コース完走！${pos ? `${pos.where}のそばの「${pos.name}」` : "「問野 コトハ」"}に話しかけて、生き物クイズに挑戦しよう`, 4500);
    }
  }
}

// ---- 第3弾 H: 授業・体験会向けのシンプル開始モード ----
const URL_TOUR = new URLSearchParams(location.search).get("mode") === "tour";
const tourModeChk = document.getElementById("tour-mode-chk");
const walkQuizBtn = document.getElementById("walk-quiz-btn");
let tourMode = URL_TOUR || (() => { try { return localStorage.getItem("tourMode") === "1"; } catch { return false; } })();
let tourBannerEl = null;
function applyTourMode(on) {
  tourMode = !!on;
  document.body.classList.toggle("tour-mode", tourMode);
  if (tourModeChk) tourModeChk.checked = tourMode;
  if (walkQuizBtn) walkQuizBtn.hidden = !tourMode;
  if (!tourBannerEl) {
    tourBannerEl = document.createElement("p");
    tourBannerEl.className = "tour-banner";
    tourBannerEl.innerHTML = `${icon("star")} 体験会・シンプルモード（おすすめ散歩＋生き物クイズ）`;
    document.querySelector("#start .card h1")?.after(tourBannerEl);
  }
  tourBannerEl.hidden = !tourMode;
  if (tourMode && !walkCourseChoice.value) {
    walkCourseChoice.value = "birches";
    walkIndex = 0;
    walkAutoChoice.disabled = false;
  }
}
applyTourMode(tourMode);
tourModeChk?.addEventListener("change", () => {
  applyTourMode(tourModeChk.checked);
  try { localStorage.setItem("tourMode", tourModeChk.checked ? "1" : "0"); } catch { /* 無視 */ }
});

walkQuizBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const pos = quests.npcPosById("quiz_guide");
  if (pos) {
    if (bigmapEl.hidden) toggleBigMap(true);
    bigmap.open().then((ok) => { if (ok) bigmap.centerOn(pos.x, pos.z, 17); });
    showToast(`${pos.where}のそばにいる「${pos.name}」に話しかけると、生き物クイズができるよ`, 4200);
  } else {
    showToast("「問野 コトハ」に話しかけると、生き物クイズができるよ", 3500);
  }
});

function updateWalkCourse() {
  const course = currentWalkCourse();
  let stop = walkStop();
  if (stop && !walkAutoChoice.checked && startEl.classList.contains("hidden") &&
      Math.hypot(player.x - stop.x, player.z - stop.z) <= 10 &&
      Math.abs(feetY() - heightAt(player.x, player.z)) < 3) {
    reachWalkStop(course);
    stop = walkStop();
  }
  walkGuide.hidden = !stop && !tourMode;
  walkBeam.visible = !!stop;
  if (!stop) {
    walkGuideIntro.hidden = true;
    const modeLabel = tourMode ? "体験会モード" : "";
    if (walkGuideStop.textContent !== modeLabel) walkGuideStop.textContent = modeLabel;
    if (walkGuideDistance.textContent !== "") walkGuideDistance.textContent = "";
    return;
  }
  walkBeam.position.set(stop.x, heightAt(stop.x, stop.z), stop.z);
  walkGuideIntro.hidden = walkIndex !== 0 || walkAutoChoice.checked;
  const label = `${t(autoWalk ? "自動散歩" : "紫の旗")} ${walkIndex + 1}/${course.stops.length} · ${t(stop.name)}`;
  if (walkGuideStop.textContent !== label) walkGuideStop.textContent = label;
  const distance = `${Math.round(Math.hypot(player.x - stop.x, player.z - stop.z))} m`;
  if (walkGuideDistance.textContent !== distance) walkGuideDistance.textContent = distance;
}

const autoWalkLook = new THREE.Euler(-0.18, 0, 0, "YXZ");
function autoWalkStep(dt) {
  const course = currentWalkCourse();
  if (!autoWalk) {
    if (riding) toggleRide(null, true);
    setAutoMove(0);
    setSneak(false);
    const [start, next] = course.path;
    player.set(start.x, heightAt(start.x, start.z) + EYE, start.z);
    trail.length = 0;
    recordTrail();
  recordWalkTrail();
    vy = 0;
    viewMode = lastGroundView = 1;
    zoom = innerWidth < innerHeight ? 1.35 : 1.15;
    gestureViewBack = null;
    const yaw = Math.atan2(start.x - next.x, start.z - next.z);
    autoWalk = { pointIndex: 1, wait: 1, yaw, cameraY: player.y };
    autoWalkLook.y = bodyYaw = yaw;
    head.quaternion.setFromEuler(autoWalkLook);
    document.body.classList.add("walk-auto-active");
    walkIndex = 0;
    reachWalkStop(course);
    return 0;
  }
  const state = autoWalk;
  const target = course.path[state.pointIndex];
  const dx = target.x - player.x, dz = target.z - player.z;
  const distance = Math.hypot(dx, dz);
  const desiredYaw = Math.atan2(-dx, -dz);
  const turn = desiredYaw - state.yaw;
  state.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-3 * dt));
  autoWalkLook.y = bodyYaw = state.yaw;
  head.quaternion.setFromEuler(autoWalkLook);
  state.cameraY += (player.y - state.cameraY) * (1 - Math.exp(-7 * dt));
  if (state.wait > 0) {
    state.wait -= dt;
    return 0;
  }
  const moved = Math.min(distance, WALK * dt);
  if (distance > 0) {
    const x = player.x + dx * moved / distance, z = player.z + dz * moved / distance;
    const ground = heightAt(x, z);
    if (blockedAt(x, z, ground)) {
      walkAutoChoice.checked = false;
      stopAutoWalk();
      showToast("通れない場所で自動散歩を止めました。次の旗まで手動で進めます。", 4200);
      return 0;
    }
    player.set(x, ground + EYE, z);
  }
  if (distance <= moved) {
    state.pointIndex++;
    if (target === walkStop()) {
      state.wait = 1.4;
      reachWalkStop(course);
    }
  }
  return moved;
}

// ---- 遊覧飛行 ----
// 見ている方向（上下も含む）へ進む。前に倒すと加速、後ろで減速、左右で旋回。上昇は Space/⤒、下降は C
let flapping = false, flyPitch = 0, flyBank = 0;

// ---- 自動遊覧飛行 ----
// 高度 100m まで上がり、大学の建物の上を順番にゆっくり巡る。巡る順は、敷地の中心から見た向きの順（ぐるっと一周）
const TOUR_ALT = 100, TOUR_SPEED = 12, TOUR_TURN = 0.6; // 高さ (m)、速さ (m/s)、曲がる速さ (rad/s)
// 次の建物まで TOUR_ARRIVE (m) 以内に来たら、その次へ向かう。旋回の半径（速さ÷曲がる速さ = 20m）より十分大きくして、
// 建物のまわりを回り続けないようにする
const TOUR_ARRIVE = 60;
const tourStops = (() => {
  const named = buildingFootprints.filter((f) => f.name && f.campus);
  if (!named.length) return [];
  const cx = named.reduce((s, f) => s + f.cx, 0) / named.length, cz = named.reduce((s, f) => s + f.cz, 0) / named.length;
  const out = [];
  for (const { f } of named.map((f) => ({ f, a: Math.atan2(f.cz - cz, f.cx - cx) })).sort((a, b) => a.a - b.a))
    if (!out.some((o) => Math.hypot(o.cx - f.cx, o.cz - f.cz) < 120)) out.push(f); // 近すぎる建物は間引く
  return out;
})();
let tour = null;     // { i: 次に向かう建物の番号, yaw: 進む向き }。行き先を選んだときは { dest: { x, z, name }, yaw }
let lastLook = -10;  // 最後に自分で見回した時刻（しばらく見回さなければ、カメラを進む向きに戻す）
controls.addEventListener("change", () => (lastLook = elapsed));
// 遊覧飛行のボタン（T キー）: 飛んでいれば手動に戻す。飛んでいなければ、行き先を選ぶ一覧を出す
function toggleTour() {
  if (!buddyReady()) return;
  if (autoWalk) return;
  if (tour) { tour = null; showToast("手動の飛行に戻ります"); return; }
  toggleTourMenu();
}
// 行き先を選ぶ一覧: 大学をぐるっと巡る／名前のある建物／地図で選ぶ
const tourMenu = document.createElement("div");
tourMenu.id = "tour-menu"; tourMenu.hidden = true;
tourMenu.setAttribute("role", "dialog"); tourMenu.setAttribute("aria-label", "遊覧飛行の行き先");
document.body.append(tourMenu);
function toggleTourMenu(open = tourMenu.hidden) {
  tourMenu.hidden = !open;
  if (!open) { panelClosed(); return; }
  const stops = [...tourStops].sort((a, b) => a.name.localeCompare(b.name, "ja"));
  tourMenu.innerHTML = `<div class="tm-head"><b>${icon("tour")} 遊覧飛行の行き先</b><button type="button" class="tm-close" aria-label="閉じる">×</button></div>
    <p class="tm-help">ワシに乗って、高さ ${TOUR_ALT}m を飛びます。乗っていなければ、相棒をワシにして乗せます。行き先に着いたら着陸します。</p>
    <div class="tm-main"><button type="button" data-go="loop">${icon("tour")} 大学をぐるっと巡る</button><button type="button" data-go="map">${icon("map")} 地図で行き先を選ぶ</button></div>
    <div class="tm-list">${stops.map((f) => `<button type="button" data-go="${escapeHtml(f.name)}">${escapeHtml(f.name)}</button>`).join("")}</div>`;
  tourMenu.querySelector(".tm-close").onclick = (e) => { e.stopPropagation(); toggleTourMenu(false); };
  tourMenu.querySelectorAll("[data-go]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    const go = b.dataset.go;
    tourMenu.hidden = true;
    if (go === "loop") { panelClosed(); startTour(null); return; }
    if (go === "map") { pickOnBigMap("遊覧飛行の行き先をタップしてください", (x, z, name) => { toggleBigMap(false); const near = whereIs(x, z).near; startTour({ x, z, name: name || (near.endsWith("付近") ? near : "地図で選んだ場所") }); }); return; }
    const f = tourStops.find((s) => s.name === go);
    panelClosed();
    if (f) startTour({ x: f.cx, z: f.cz, name: f.name });
  }));
  panelOpened();
}
for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) tourMenu.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
// 遊覧飛行を始める。dest: 行き先（null なら大学をぐるっと巡る）
function startTour(dest) {
  if (!buddyReady()) return;
  if (!riding || !typeOf(riding).fly) {
    if (riding) toggleRide(null, true);
    // 相棒をワシにして（ワシでなければオジロワシに）、すぐそばに呼んで乗る
    if (!MOUNT_TYPES[buddy.kind].fly) setBuddyKind("ojiro");
    const r = flatRight(yawOf());
    buddy.x = player.x + r.x * 1.5; buddy.z = player.z + r.z * 1.5;
    buddy.y = heightAt(buddy.x, buddy.z); buddy.coming = false;
    buddy.mesh.position.set(buddy.x, buddy.y, buddy.z);
    toggleRide(buddy);
    if (!riding) { showToast("ここでは飛び立てません。少し広い所で試してください", 3000); return; }
  }
  landing = false;
  if (dest) {
    tour = { dest, yaw: bodyYaw };
    showToast(`遊覧飛行: ${dest.name}へ向かいます（着いたら着陸。${TOUCH ? "飛行機のボタン" : "T"} でやめる）`, 3500);
  } else {
    let best = 0;
    tourStops.forEach((f, i) => { if (Math.hypot(f.cx - player.x, f.cz - player.z) < Math.hypot(tourStops[best].cx - player.x, tourStops[best].cz - player.z)) best = i; });
    tour = { i: best, yaw: bodyYaw };
    showToast(`遊覧飛行: 高さ ${TOUR_ALT}m で大学を巡ります（${TOUCH ? "飛行機のボタン" : "T"} でやめる）`, 3500);
  }
}

function flyStep(dt) {
  const t = typeOf(riding);
  const running = runLock || keys.ShiftLeft || keys.ShiftRight;
  let thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  let turn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (Math.hypot(stick.x, stick.y) > 0.15) { thr = -stick.y; turn = stick.x; }
  // 自分で操作したら、自動遊覧はやめる
  if (tour && (thr > 0.2 || thr < -0.2 || turn || landing || (!tour.dest && !tourStops.length))) { tour = null; showToast("手動の飛行に戻ります"); }
  climbBoost -= dt;
  const foot = feetY();
  let vx, vz, vyy, climb = 0;

  if (tour) {
    // 次の建物へ向きを少しずつ変え、高度 100m を保つ
    const f = tour.dest ? { cx: tour.dest.x, cz: tour.dest.z, name: tour.dest.name } : tourStops[tour.i];
    const dx = f.cx - player.x, dz = f.cz - player.z;
    if (Math.hypot(dx, dz) < (tour.dest ? 25 : TOUR_ARRIVE)) {
      if (tour.dest) { showToast(`${f.name}に着きました。着陸します`, 2600); tour = null; landing = true; return flyStep(dt); }
      showToast(`${f.name} の上空`); tour.i = (tour.i + 1) % tourStops.length;
    }
    let d = Math.atan2(-dx, -dz) - tour.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    tour.yaw += Math.max(-TOUR_TURN * dt, Math.min(TOUR_TURN * dt, d));
    const target = sneak ? TOUR_SPEED * SNEAK_SPEED_FACTOR : TOUR_SPEED;
    flySpeed += (target - flySpeed) * Math.min(1, dt);
    const fw = flatFwd(tour.yaw);
    vx = fw.x * flySpeed; vz = fw.z * flySpeed;
    vyy = Math.max(-5, Math.min(6, (heightAt(player.x, player.z) + TOUR_ALT - foot) * 0.4));
    turn = Math.sign(-d) * Math.min(1, Math.abs(d)); // 旋回の傾きに使う
    // しばらく見回していなければ、カメラを進む向きと少し見下ろす向きへ戻す
    if (elapsed - lastLook > 2) {
      euler.setFromQuaternion(head.quaternion);
      let dy = tour.yaw - euler.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      euler.y += dy * Math.min(1, dt * 1.2);
      euler.x += (-0.3 - euler.x) * Math.min(1, dt * 1.2);
      head.quaternion.setFromEuler(euler);
    }
  } else {
    if (turn) {
      euler.setFromQuaternion(head.quaternion);
      euler.y -= turn * 1.1 * dt;
      head.quaternion.setFromEuler(euler);
    }
    const fast = running ? t.run : t.walk * 2;
    const manualSpeed = thr > 0 ? t.walk + (fast - t.walk) * thr : thr < 0 ? Math.max(3, t.walk * (1 + thr * 0.8)) : running ? t.run : t.walk;
    const target = landing ? 6 : sneak ? Math.min(manualSpeed, t.walk * SNEAK_SPEED_FACTOR) : manualSpeed;
    flySpeed += (target - flySpeed) * Math.min(1, dt * 1.5);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(head.quaternion);
    // 着陸中に上昇しようとしたら、着陸をやめる（遊覧飛行で着いたときの着陸も）
    if (!keys.Space) landHeld = false;
    if (landing && ((keys.Space && !landHeld) || climbBoost > 0)) { landing = false; showToast("着陸をやめました", 1800); }
    // 着陸中は水平に進みながら、秒速 12m で降りる
    if (landing) { dir.y = 0; dir.normalize(); }
    climb = !landing && (keys.Space || climbBoost > 0) ? 8 : 0;
    const sink = landing ? 12 : keys.KeyC ? 8 : 0;
    vx = dir.x * flySpeed; vz = dir.z * flySpeed;
    vyy = dir.y * flySpeed + climb - sink;
    if (!landing) {
      if (climb>0 && vyy>0) walkActions.climbed += dt;
      if (turn) walkActions.turned += Math.abs(turn)*dt;
      if (thr>0) walkActions.accelerated += dt;
      if (vyy<0 && (sink>0 || TOUCH)) walkActions.descended += dt;
    }
  }

  // 建物の壁にはぶつかり、屋上より高ければ上を飛べる。屋上にも降りられる
  const ox = player.x, oz = player.z;
  let ny = player.y + vyy * dt;
  const newFoot = ny - eyeH();
  const nx = player.x + vx * dt, nz = player.z + vz * dt;
  if (!blockedAt(nx, nz, newFoot)) { player.x = nx; player.z = nz; }
  else if (!blockedAt(nx, player.z, newFoot)) player.x = nx;
  else if (!blockedAt(player.x, nz, newFoot)) player.z = nz;
  player.x = Math.max(gx0 + 5, Math.min(gx1 - 5, player.x));
  player.z = Math.max(gz0 + 5, Math.min(gz1 - 5, player.z));
  const ground = groundAt(player.x, player.z, Math.max(newFoot, foot)) + eyeH();
  ny = Math.min(ny, ground + FLY_MAX_ALT);
  if (ny <= ground) {
    ny = ground;
    if (landing) { player.y = ny; landing = false; toggleRide(); showToast("着陸しました"); return 0; }
  }
  player.y = ny; vy = 0;
  bodyYaw = tour ? tour.yaw : yawOf();
  flapping = climb > 0 || vyy > 1.5 || thr > 0.2 || flySpeed < t.walk * 0.8;
  flyPitch = Math.atan2(vyy, Math.hypot(vx, vz) || 1) * 0.8;
  flyBank += (-turn * 0.45 - flyBank) * Math.min(1, dt * 4);
  return Math.hypot(player.x - ox, player.z - oz);
}

const hintEl = document.getElementById("hint");
const rideBtn = document.getElementById("t-ride");
const camTarget = new THREE.Vector3(), camDir = new THREE.Vector3(), seatLocal = new THREE.Vector3();
const flyCamDir = new THREE.Vector3(0, -0.2, -1).normalize(); // 飛行中のカメラの向き（なめらかに追う）
let elapsed = 0;

let lastClock = 0, lastShadowScan = -1e9;
// 建物などの名前の札: 遠いものほど薄くし、ある距離より先は出さない（建物に隠れずに見える札なので、遠くまで出ると邪魔になる）
function updateLabels() {
  const far = isBird() ? 700 : flying() ? 400 : 150, near = far * 0.7;
  const cp = camera.position;
  const walking = !isBird() && !riding && !drone.active && !tag.busy;
  for (const s of labelSprites) {
    const d = Math.hypot(s.position.x - cp.x, s.position.z - cp.z);
    let a = d <= near ? 1 : d >= far ? 0 : 1 - (d - near) / (far - near);
    // 糸で屋上に上がると札と目線が並ぶ。すぐそばの大きな札だけを薄くする。
    if (walking && d < 48) {
      a *= Math.max(THREE.MathUtils.smoothstep(d, 26, 48),
        THREE.MathUtils.smoothstep(Math.abs(s.position.y - player.y), 5, 11));
    }
    s.visible = a > 0.01;
    s.material.opacity = a;
  }
}
// ---- 画面の端の矢印: グループの人（青）と、報告しに行く依頼者（緑）の方向 ----
const edgeEl = document.createElement("div");
edgeEl.id = "edge-arrows";
document.body.append(edgeEl);
const edgeItems = new Map();
const edgeV = new THREE.Vector3();
function walkTargets() {
  const list = [];
  // 近くの名札を読めるときは、同じ名前の矢印を上に重ねない。
  const visibleTag = guideTarget && nameTags.get(guideTarget.id);
  if (guideLabel && guideTarget && !shiori.isOpen && detail.hidden &&
      !(visibleTag?.el.style.pointerEvents === "auto" && Math.hypot(guideTarget.x-player.x, guideTarget.z-player.z) <= 8)) {
    list.push({ key:"shiori", x:guideTarget.x, z:guideTarget.z, label:guideLabel, kind:"shiori" });
  }
  if (net.groupSize) for (const [x, z, name, , id, inGroup] of net.positions()) if (inGroup && social.arrowOn(id)) list.push({ key: "p" + id, x, z, label: name, kind: "team" });
  for (const g of quests.reportTargets()) list.push({ key: "q" + g.name, x: g.x, z: g.z, label: `報告：${g.name}`, kind: "report" });
  for (const c of wildlife.legends()) if (!c.seen) list.push({ key: "w" + c.kind, x: c.x, z: c.z, label: c.t.name, kind: "legend" });
  return list;
}
const guideDistance = d => d < 1000 ? Math.round(d) + "m" : (d / 1000).toFixed(1) + "km";
function updateEdgeArrows(list, match = false) {
  if (!list.length && !edgeItems.size) return;
  const keep = new Set();
  const W = innerWidth, H = innerHeight;
  const layer = match ? document.getElementById("tag-hud") : edgeEl;
  const avoid = [];
  let bounds;
  if (match && list.length) {
    bounds = layer.getBoundingClientRect();
    // 同じ画面でも飛行、鬼の交代、お題の表示で空いている位置が変わる。
    for (const el of layer.querySelectorAll(".tag-score,#perf-readout,.tag-readout > div,.tag-map,.tag-map span,.tag-exit,.tag-skills button,.tag-stamina.overhead")) {
      const box = el.getBoundingClientRect();
      if (box.width) avoid.push(box);
    }
    // 近づいて写真と名前を読むときは、その場所も空けておく。
    const card = list.find(t => t.kind === "prize");
    if (card) {
      const d = Math.hypot(card.x - player.x, card.z - player.z);
      edgeV.set(card.x, card.y + 2.85, card.z).project(camera);
      if (d < 39 && edgeV.z < 1) {
        const x = (1 + edgeV.x) * W / 2, y = (1 - edgeV.y) * H / 2;
        const w = photoWidth(d, W, H);
        avoid.push({left:x - w / 2, right:x + w / 2, top:y - w * (TOUCH ? .5 : 1) - 20, bottom:y + (TOUCH ? w / 2 : 0), photo:true});
      }
    }
  }
  // 円の中心: 自分のアバター（1人称のときは、画面の中央の少し下）
  let cx = W / 2, cy = H * 0.62;
  if (viewMode !== 0) {
    edgeV.set(player.x, player.y - 0.6, player.z).project(camera);
    if (edgeV.z < 1) { cx = (edgeV.x + 1) / 2 * W; cy = (1 - edgeV.y) / 2 * H; }
  }
  // カメラの右・前（水平）に対する向き。画面の上 = カメラの前
  const cyaw = Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]);
  const R = Math.min(90, Math.max(64, Math.min(W, H) * 0.16));
  for (const t of list) {
    const dx = t.x - player.x, dz = t.z - player.z, dist = Math.hypot(dx, dz);
    if (!match && dist < (t.kind === "shiori" ? 3 : 6)) continue; // 試合は近距離でも案内を続ける
    const fwd = dx * Math.sin(cyaw) + dz * Math.cos(cyaw);
    const right = dz * Math.sin(cyaw) - dx * Math.cos(cyaw);
    const ang = Math.atan2(-fwd, right); // 画面の上が前
    let e = edgeItems.get(t.key);
    if (!e) {
      e = document.createElement("div");
      e.className = `edge-arrow ${t.kind}`;
      e.innerHTML = '<svg viewBox="0 0 20 20"><path d="M3 4l14 6l-14 6l4-6z"/></svg><span></span>';
      layer.append(e); edgeItems.set(t.key, e);
    }
    keep.add(t.key);
    const ax = cx + Math.cos(ang) * R, ay = cy + Math.sin(ang) * R;
    e.firstChild.style.transform = `rotate(${ang}rad)`;
    const text = `${t.label} ${guideDistance(dist)}`;
    if (e.lastChild.textContent !== text) e.lastChild.textContent = text;
    if (match) {
      const box = guideBox(bounds, avoid, cx, cy, ang, e.offsetWidth, e.offsetHeight, e.classList.contains("left"));
      e.classList.toggle("left", box.reverse);
      e.style.transform = `translate(${box.left}px, ${box.top}px)`;
      avoid.push(box);
      continue;
    }
    const left = Math.cos(ang) < 0; // 円の左側では、名前を矢印の左に出す
    e.classList.toggle("left", left);
    const w = e.offsetWidth, h2 = e.firstChild.getBoundingClientRect().height / 2 || 13;
    const x0 = Math.max(4, Math.min(W - w - 4, left ? ax - w + h2 : ax - h2));
    const y0 = Math.max(4, Math.min(H - 30, ay - h2));
    e.style.transform = `translate(${x0}px, ${y0}px)`;
  }
  for (const [k, e] of edgeItems) if (!keep.has(k)) { e.remove(); edgeItems.delete(k); }
}
// ---- 伝説の動物（シマフクロウ）: 出たら大きく知らせ、方向の矢印を出す ----
let wildSeason = null, legendAnnounced = false;
const legendEl = document.createElement("div");
legendEl.id = "legend-banner"; legendEl.hidden = true;
document.body.append(legendEl);
function legendMet(name) {
  showToast(`${name}に会えた！とても貴重な出会いです。驚かさないよう、そっと見守ろう`, 6000);
}
function checkLegend() {
  const ls = wildlife.legends();
  if (!ls.length || !startEl.classList.contains("hidden")) return;
  for (const c of ls) if (!c.seen && Math.hypot(c.x - player.x, c.z - player.z) < 12) { c.seen = true; legendMet(c.t.name); }
  if (legendAnnounced) return;
  legendAnnounced = true;
  const c = ls[0];
  legendEl.innerHTML = `<small>めったに出会えない鳥が現れました</small><b>${escapeHtml(c.t.name)}</b><span>${escapeHtml(whereIs(c.x, c.z).near)}のあたり。金色の矢印の先を探そう</span>`;
  legendEl.hidden = false;
  playWhistle();
  setTimeout(() => { legendEl.hidden = true; }, 7000);
  legendEl.onclick = () => { legendEl.hidden = true; };
}
// 鬼ごっこ中の移動は試合の部屋だけに伝える。散歩側の仲間には受付前の位置で待つ。
function clearTagInput() {
  walkMotion.release();
  resetLookInput();
  for (const code in keys) keys[code] = false;
  stick.id = null;
  stick.x = stick.y = 0;
  document.getElementById("knob").style.transform = "";
  quick.cancel();
  setAutoMove(0);
}
tag = createTag({
  scene, camera, player, eye: EYE, stick, groundAt, blockedAt, buildingFootprints,
  treeHooks,
  terrain: minimap.terrain,
  cardColor: record => GROUPS[groupOf(record.iconic)][1],
  mapColors: [GROUPS.Aves[1], GROUPS.Insecta[1], GROUPS.Plantae[1]],
  canvas: renderer.domElement,
  turn(dx, dy) {
    // 短辺の約7割のスワイプで振り返れる。走る向きがぶれにくいよう上下は緩やかに。
    const k = THREE.MathUtils.clamp(4.5 / Math.min(innerWidth, innerHeight), .007, .013);
    euler.setFromQuaternion(head.quaternion);
    euler.y -= dx * k;
    euler.x = THREE.MathUtils.clamp(euler.x - dy * .0035, -.95, .52);
    head.quaternion.setFromEuler(euler);
    lastLook = elapsed;
  },
  records: allObs, avoid: () => avoidGroups, touch: TOUCH, relay: RELAY_URL, myName,
  training: mode => practice.training(mode),
  prepareFinds: finds => {
    for (const f of finds.slice(0,3)) warmPhoto(f.record.photo,"small",true);
  },
  entry: mode => ({ access: firstWalk.access(mode), remaining: WALK_GOALS[mode] - quests.bookCount() }),
  finishEvent: finishCampusEvent,
  inBook: quests.inBook, canKeepHunt: quests.canKeepHunt,
  huntVisit: {
    place: o => whereIs(o.x, o.z).near,
    has: quests.onGoList,
    add: name => quests.addToGoList(name, true),
  },
  recordHunt: o => quests.recordHunt(o.name, whereIs(o.x, o.z).near),
  groupName: o => GROUPS[o.group]?.[0] || "その他", observationLink,
  panel() {
    clearTagInput();
    detail.hidden = true;
    document.body.classList.add("tag-active");
    document.body.classList.remove("tag-playing");
    panelOpened(true);
  },
  close() {
    document.body.classList.remove("tag-active", "tag-playing");
    clearTagInput();
    if (controls.isLocked) uiFree = false;
    else panelClosed();
  },
  enter(spawn) {
    tagSaved = {
      position: player.clone(), look: head.quaternion.clone(), zoom, viewMode: gestureViewBack ?? viewMode,
      vy, onGround, walk: { x: player.x, y: feetY(), z: player.z, yaw: bodyYaw, sp: 0, ride: null },
      showLabels: photoPrepare({}),
      hidden: [talkRing, walkBeam, ...glowBeams,
        ...scene.children.filter(obj => obj.userData.npcIndex != null)].filter(obj => obj.visible),
    };
    for (const obj of tagSaved.hidden) obj.visible = false;
    avatar.userData.stopGesture?.();
    gestureViewBack = null;
    player.set(spawn.x, spawn.y + EYE, spawn.z);
    bodyYaw = spawn.yaw;
    head.rotation.set(-0.15, bodyYaw, 0, "YXZ");
    viewMode = 1;
    zoom = 1.2;
    smoothCamY = null;
    vy = 0;
    onGround = true;
    document.body.classList.add("tag-playing");
  },
  restore() {
    raceFlight = 0;
    player.copy(tagSaved.position);
    head.quaternion.copy(tagSaved.look);
    bodyYaw = tagSaved.walk.yaw;
    ({ viewMode, zoom, vy, onGround } = tagSaved);
    smoothCamY = null;
    lastHud = 0;
    tagSaved.showLabels();
    for (const obj of tagSaved.hidden) obj.visible = true;
    tagSaved = null;
  },
});

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!startupEl.hidden && startupAvoid.hidden) {
    titleTour.render(dt, !startupNext.hidden);
    checkStartupFrame();
    requestAnimationFrame(tick);
    return;
  }
  checkAudio();
  if (intro.open) {
    treeSight.value = 0;
    elapsed += dt;
    bgm.update(env.settings.season, env.weather, env.hour, true, bgmChoice.value, intro.firstMeeting);
    intro.render(dt);
    requestAnimationFrame(tick);
    return;
  }
  elapsed += dt;
  let moved = 0, swoopPose = 0;
  const lastX = player.x, lastZ = player.z;
  const walkingAutomatically = walkAutoChoice.checked && currentWalkCourse();
  if (walkMotion.hooked && (riding || !quests.walkMobility.web || !canMoveOnWalk())) walkMotion.release();
  if (tag.playing) {
    const state = tag.step(dt, yawOf(), euler.x);
    if (state) {
      moved = Math.hypot(player.x - lastX, player.z - lastZ);
      swoopPose = state.swoopPose;
      onGround = state.grounded;
      vy = state.vy;
      if (moved > .001) bodyYaw = Math.atan2(lastX - player.x, lastZ - player.z);
    }
  } else if (tag.busy || drone.active) {
    moved = 0;
  } else if (obsPreview) {
    moved = 0;
    const tryingMove = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight || Math.hypot(stick.x, stick.y) > 0.25;
    if (tryingMove && performance.now() - obsPreview.lastWarn > 2500) {
      obsPreview.lastWarn = performance.now();
      showToast("ワープ後は操作がロックされています（元の場所に戻ると動けます）", 2200);
    }
  } else if (walkingAutomatically) {
    if (startEl.classList.contains("hidden") && isActive()) moved = autoWalkStep(dt);
  } else if (isActive() && flying()) moved = flyStep(dt);
  else if (walkMotion.hooked) {
    walkMotion.step(dt, yawOf());
    moved = Math.hypot(player.x - lastX, player.z - lastZ);
    if (moved > .001) bodyYaw = Math.atan2(lastX - player.x, lastZ - player.z);
  } else if (isActive()) {
    const yaw = yawOf();
    const [walk, run] = riding ? [typeOf(riding).walk, typeOf(riding).run] : [WALK, RUN * quests.walkEffects.speed];
    const running = runLock || keys.ShiftLeft || keys.ShiftRight;
    let speed = running ? run : walk;
    fwd.copy(flatFwd(yaw)); right.copy(flatRight(yaw));
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    // スティック: 倒した量で速さが変わり、いちばん端まで倒すと走る
    const sMag = Math.min(1, Math.hypot(stick.x, stick.y));
    if (sMag > 0.15) {
      mx = stick.x; mz = -stick.y;
      speed = runLock ? run * sMag : sMag > 0.95 ? run : walk * sMag;
    } else if (autoMove && !mx && !mz) {
      // 自動で進む: スティックやキーを触っていないときは、向いている方向へ歩き続ける・走り続ける
      mz = 1;
      speed = autoMove === 2 ? run : walk;
    }
    // 忍び足: キーやスティックを触っていないときは、アバターが向いている向きへ進む（3人称・引きの視点。1人称は見ている向き）
    let sneakBody = false;
    if (sneak) { if (!mx && !mz) { mz = 1; sneakBody = viewMode !== 0; } speed = walk * SNEAK_SPEED_FACTOR; }
    if (sneakBody) { fwd.copy(flatFwd(bodyYaw)); right.copy(flatRight(bodyYaw)); }
    const step = fwd.clone().multiplyScalar(mz).addScaledVector(right, mx);
    if (step.lengthSq() > 0) {
      step.normalize().multiplyScalar(speed * dt);
      const x0 = player.x, z0 = player.z, ft = feetY();
      // 建物にぶつかったら、通れる方向だけ進む（壁ずり）。屋上にいるときは、その建物にはぶつからない
      if (!blockedAt(player.x + step.x, player.z + step.z, ft)) { player.x += step.x; player.z += step.z; }
      else if (!blockedAt(player.x + step.x, player.z, ft)) player.x += step.x;
      else if (!blockedAt(player.x, player.z + step.z, ft)) player.z += step.z;
      player.x = Math.max(gx0 + 5, Math.min(gx1 - 5, player.x));
      player.z = Math.max(gz0 + 5, Math.min(gz1 - 5, player.z));
      moved = Math.hypot(player.x - x0, player.z - z0);
      if (!riding) {
        if (sneak) walkActions.crept += moved;
        else if (runLock && !keys.ShiftLeft && !keys.ShiftRight) walkActions.lockRan += moved;
        else if (TOUCH ? sMag>.95 : keys.ShiftLeft || keys.ShiftRight) walkActions.ran += moved;
      }
      // 体は進む向きへ少しずつ回す
      const target = Math.atan2(-step.x, -step.z);
      let d = target - bodyYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      bodyYaw += d * Math.min(1, dt * 10);
    }
    // 屋上の端から出たら下の地面まで落ちる。下り坂（高低差 0.75m 以内）では地面に吸い付かせて跳ね・画面酔いを防ぐ
    const ground = groundAt(player.x, player.z, feetY()) + eyeH();
    if (onGround && vy <= 0 && player.y - ground <= 0.75) {
      player.y = ground; vy = 0; onGround = true;
    } else {
      vy -= 14 * dt * (!riding && vy < 0 ? quests.walkEffects.gravity : 1); player.y += vy * dt;
      if (player.y <= ground) { player.y = ground; vy = 0; onGround = true; }
      else onGround = false;
    }
    if (onGround) walkMotion.land();
  }
  const yaw = yawOf();

  // アバターと牛の位置・動き
  const footY = player.y - eyeH();
  const speedNow = moved / Math.max(dt, 1e-4);
  if (groundWinter.value) {
    const grounded = onGround && !riding && !drone.active && !obsPreview && Math.abs(footY - surfaceAt(player.x, player.z)) < 0.08;
    if (grounded && moved > 0) prints ??= createSnowprints(scene, surfaceAt, {
      roads: osm.roads, widths: ROAD_W, excluded: [...osm.water, ...parkingLots], toXZ, inside: pointInPoly,
    });
    prints?.update(dt, env.weather === "snow", lastX, lastZ, player.x, player.z, speedNow > WALK + 0.1, grounded);
  }
  lastSpeed = speedNow;
  if (riding) {
    riding.x = player.x; riding.y = footY; riding.z = player.z; riding.yaw = bodyYaw;
    riding.phase += flying() ? dt * (flapping ? 9 : 2.5) : moved * 1.6;
  }
  if (!tag.playing) {
    recordTrail();
    recordWalkTrail();
  }
  for (const c of cows) {
    let amp = c === riding ? (flying() ? (flapping ? 0.45 : 0.05) : Math.min(0.5, speedNow * 0.06)) : 0;
    // 口笛で呼ばれた相棒は、自分のそばまで走ってくる
    if (!tag.playing && c.coming && c !== riding) {
      const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz);
      if (d < 3) c.coming = false;
      else {
        const s = Math.min(typeOf(c).run, d * 2) * dt;
        const sx = (dx / d) * s, sz = (dz / d) * s;
        const ox = c.x, oz = c.z;
        if (!blockedAt(c.x + sx, c.z + sz, c.y)) { c.x += sx; c.z += sz; }
        else if (!blockedAt(c.x + sx, c.z, c.y)) c.x += sx;
        else if (!blockedAt(c.x, c.z + sz, c.y)) c.z += sz;
        c.y = groundAt(c.x, c.z, c.y); // 屋上から出たら地面へ
        const m = Math.hypot(c.x - ox, c.z - oz);
        // 建物に引っかかって 1 秒進めなければ、自分の後ろまで来たことにする
        c.stuck = m < s * 0.2 ? c.stuck + dt : 0;
        if (c.stuck > 1) {
          const f = flatFwd(bodyYaw);
          c.x = player.x - f.x * 4; c.z = player.z - f.z * 4; c.stuck = 0;
          c.y = groundAt(c.x, c.z, feetY());
        }
        c.yaw = Math.atan2(-dx, -dz);
        c.phase += m * 1.6;
        amp = Math.min(0.5, (m / Math.max(dt, 1e-4)) * 0.06);
      }
    }
    c.mesh.position.set(c.x, c === riding ? footY : c.y, c.z);
    // 飛んでいるワシは、上り下りで機首を上下し、旋回で傾く
    const air = c === riding && flying();
    c.mesh.rotation.set(air ? flyPitch : 0, c.yaw, air ? flyBank : 0, "YXZ");
    if (typeOf(c).fly) c.mesh.userData.flying = air || c.coming;
    c.mesh.userData.animate(c.phase, amp, elapsed);
  }
  // 呼び寄せた動物は列になってついてくる。それ以外は、すみかのまわりをうろうろする
  const gap = riding ? 2.2 : 1.4;
  followers.forEach((c, i) => { [c.tx, c.tz] = trailPoint(gap * (i + 1) + (riding ? 1 : 0)); });
  for (const c of critters) {
    if (Math.abs(c.x - player.x) > 400 || Math.abs(c.z - player.z) > 400) continue; // 遠くの動物は止めておく
    if (!c.following) {
      c.wait -= dt;
      if (c.wait < 0) {
        c.wait = 3 + Math.random() * 6;
        c.tx = c.hx + (Math.random() - 0.5) * 16; c.tz = c.hz + (Math.random() - 0.5) * 16;
        if (insideBuilding(c.tx, c.tz)) { c.tx = c.x; c.tz = c.z; }
      }
    }
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    let m = 0;
    if (d > 0.05) {
      const max = c.following ? CRITTER_TYPES[c.kind].speed * (d > 6 ? 1.6 : 1) : 1.2;
      m = Math.min(d, Math.min(max, c.following ? d * 4 : max) * dt);
      c.x += (dx / d) * m; c.z += (dz / d) * m;
      if (m > 0.002) {
        let a = Math.atan2(-dx, -dz) - c.yaw;
        c.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8);
      }
    }
    c.phase += m * (c.kind === "squirrel" ? 9 : 5);
    c.mesh.position.set(c.x, heightAt(c.x, c.z), c.z);
    c.mesh.rotation.y = c.yaw;
    c.mesh.userData.animate(c.phase, Math.min(0.6, (m / Math.max(dt, 1e-4)) * 0.15), elapsed);
  }
  wildlife.update(dt, player.x, player.z, elapsed);
  walkPhase += moved * (speedNow > 5.5 ? 1.55 : 1.95);
  avatar.visible = viewMode !== 0;
  const mount = tag.playing ? tag.mount : riding?.mesh;
  raceFlight = THREE.MathUtils.damp(raceFlight, tag.mount ? 1 : 0, 6, dt);
  if (mount) {
    // 乗っている動物の背中の上に、動物と同じ傾きで座る
    mount.updateMatrixWorld();
    avatar.position.copy(mount.localToWorld(seatLocal.set(0, mount.userData.saddleY - avatar.userData.seatOffset + 0.05, 0)));
    avatar.rotation.copy(mount.rotation);
    avatar.userData.animate(0, 0, mount.userData.halfWidth);
  } else {
    avatar.rotation.set(0, bodyYaw, 0);
    avatar.position.set(player.x, footY, player.z);
    if (speedNow > 0.8 && avatar.userData.gesture) avatar.userData.stopGesture(); // 歩き出したらやめる
    const groundNow = groundAt(player.x, player.z, footY);
    const isAir = !onGround && (footY > groundNow + 0.25 || vy > 0.4);
    avatar.userData.animate(walkPhase, Math.min(0.7, speedNow * 0.12), 0, { air: isAir, vy, swoopPose });
  }
  if (gestureViewBack !== null && !avatar.userData.gestureActive()) { viewMode = gestureViewBack; gestureViewBack = null; }

  // カメラ（傾斜での細かな上下揺れを smoothCamY で吸収し、画面酔いを防ぐ）
  if (drone.active) {
    drone.update(dt, keys, stick, yawOf, elapsed);
  } else if (viewMode === 0) {
    if (smoothCamY === null || Math.abs(player.y - smoothCamY) > 6) smoothCamY = player.y;
    else smoothCamY = THREE.MathUtils.damp(smoothCamY, player.y, 16, dt);
    camera.position.set(player.x, smoothCamY, player.z);
    camera.quaternion.copy(head.quaternion);
  } else if (isBird()) {
    const f = flatFwd(yaw);
    camera.position.set(player.x - f.x * 120, player.y + 160, player.z - f.z * 120);
    camera.lookAt(player.x, player.y, player.z);
  } else {
    // 3人称・引き: 頭の後ろ上から、顔の向きと同じ方向を見る
    const v = VIEWS[viewMode];
    const wantCamY = autoWalk ? autoWalk.cameraY - EYE + 1.5 : footY + (mount ? mount.userData.saddleY + 0.9 : 1.5);
    if (smoothCamY === null || Math.abs(wantCamY - smoothCamY) > 6) smoothCamY = wantCamY;
    else smoothCamY = THREE.MathUtils.damp(smoothCamY, wantCamY, 14, dt);
    camTarget.set(player.x, smoothCamY, player.z);
    camDir.set(0, 0, -1).applyQuaternion(head.quaternion);
    if (flying()) {
      // 飛んでいるときは、機首を上げてもカメラがワシの下に回り込まないよう、いつも少し上から見下ろす。
      // 向きの急な変化は、なめらかに追う（画面が大きく揺れないように）
      const y = yawOf(), p = Math.min(euler.setFromQuaternion(head.quaternion).x, -0.2);
      flyCamDir.lerp(new THREE.Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), Math.min(1, dt * 3)).normalize();
      camDir.copy(flyCamDir);
    } else flyCamDir.copy(camDir);
    // 自分からカメラの位置へ 0.5m ずつ確かめ、建物に入る手前で止める
    // ワシの両翼と着地先が見えるよう、離陸時だけ少し引いて上から追う。
    const full = v.dist * zoom + 5 * raceFlight, lift = camLift(v, full) + 2.7 * raceFlight;
    const step = full > 40 ? 2 : 0.5;
    let d = 0.5;
    for (; d <= full; d += step) {
      const k = d / full;
      if (insideBuilding3D(camTarget.x - camDir.x * d, camTarget.y - camDir.y * d + lift * k, camTarget.z - camDir.z * d)) break;
    }
    d = Math.max(0.8, Math.min(full, d - 0.6));
    camera.position.copy(camTarget).addScaledVector(camDir, -d);
    camera.position.y += lift * (d / full);
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(camTarget);
  }

  const now = performance.now();
  if (!tag.playing && now - lastHud > 250) {
    bgm.update(env.settings.season, env.weather, env.hour, quests.offeringQuest, bgmChoice.value);
    updateHud(); updateWalkCourse(); updatePhotos(); placeChatLog(); campusSpots.update(player.x, player.z);
    if (!firstWalk.event) stamps.check(player.x, player.z);
    lastHud = now;
    // 季節の早回し: 早回しの日付が変わったら、次の季節へ
    if (seasonPref === "cycle" && cycleSeason() !== env.settings.season) {
      env.apply({ season: cycleSeason() });
      if (weatherPref === "pick") env.apply({ weather: weatherFromPref() }); // おまかせの固定は、新しい季節に合う天気に選び直す
      keepSnowInWinter();
      seasonChanged(); syncEnvButtons(); updateBirches(); updateClock();
      showToast(`季節が${SEASONS[env.settings.season].name}になりました`, 2600);
    }
    if (env.season !== wildSeason) { wildSeason = env.season; wildlife.setSeason(wildSeason); quests.setWear(wildSeason); }
    checkLegend();
    // 牛に乗る・降りる・話しかける・掲示板を読む・ドローンを飛ばすの案内
    const board = boardingBuddy() && !drone.active;
    const canTalk = !board && !riding && !drone.active && !(practice.mounting && buddy.coming);
    const npc = canTalk && quests.nearby(player.x, player.z);
    const spot = canTalk && !npc && campusSpots.nearby(player.x, player.z);
    const dr = canTalk && !npc && !spot && drone.nearby(player.x, feetY(), player.z);
    const near = board ? buddy : canTalk && !npc && !spot && !dr && nearestCow();
    rideBtn.classList.toggle("hidden-soft", !riding && !near && !npc && !spot && !dr);
    const mobility = quests.walkMobility;
    const onFoot = !riding && !drone.active && !autoWalk && !obsPreview && !tag.busy;
    if (TOUCH) {
      const f = !!flying();
      document.getElementById("t-jump").hidden = !f;
      document.getElementById("t-chat").hidden = f;
      const effects = quests.walkEffects;
      const hop = document.getElementById("t-hop"), web = document.getElementById("t-web");
      hop.hidden = !onFoot || (mobility.jumps === 1 && effects.jump === 1 && effects.gravity === 1);
      hop.parentElement.classList.toggle("multi-jump", onFoot && mobility.jumps > 1);
      web.hidden = !onFoot || !mobility.web;
      if (walkMotion.hooked !== (web.getAttribute("aria-pressed") === "true")) {
        web.classList.toggle("on", walkMotion.hooked);
        web.setAttribute("aria-pressed", String(walkMotion.hooked));
      }
    } else {
      const jumpLabel = document.getElementById("walk-jump-label");
      const name = t(onFoot ? mobility.jumpLabel : "ジャンプ");
      if (jumpLabel.textContent !== name) jumpLabel.textContent = name;
      document.getElementById("walk-web-key").hidden = !onFoot || !mobility.web;
    }
    setHTML(rideBtn, riding ? icon("land") : npc ? icon("talk") : spot ? icon("book") : dr ? icon("tour") : near ? typeOf(near).icon : icon("cow"));
    setHTML(hintEl, npc ? `${TOUCH ? icon("talk") : "E"} · ${escapeHtml(t("{name}に話しかける", { name: getLanguage() === "ja" ? npc.call || withSan(npc.name) : npc.name }))}`
      : spot ? `${TOUCH ? icon("book") : "E"} · ${escapeHtml(spot.name)}を読む`
      : dr ? `${TOUCH ? icon("tour") : "E"} · ${escapeHtml(dr.name)}`
      : riding && TOUCH && !(flying() && altitude() > 1) ? "" // スマホで地上を乗っているときは、降りるボタンだけにする
      : riding
      ? `${TOUCH ? icon("land") : "E"} · ${escapeHtml(flying() && altitude() > 1
        ? t(landing ? "着陸をやめる（高さ {height}m）" : "着陸する（高さ {height}m）", { height: Math.round(altitude()) })
        : t("{name}から降りる", { name: t(nameOf(riding)) }))}`
      : near ? `${TOUCH ? typeOf(near).icon : "E"} · ${escapeHtml(t("{name}に乗る", { name: t(nameOf(near)) }))}` : "");
  }
  // コンパス: 顔の左右の向き（yaw）だけで決める。上や下を向いても、上空視点でもずれない
  // 窓の裏でも時計・通信・移動は続ける。画面を閉じた最初のフレームは必ず描く。
  const covered = startupEl.hidden && !tag.playing &&
    (!startEl.classList.contains("hidden") || quests.open || !bigmapEl.hidden ||
      tag.busy || quiz?.isOpen || campusSpots?.isOpen);
  if (!tag.playing && !covered) {
    // 静止中も仲間や目印を更新。移動中は方位の変化に追従する。
    const moving = mapX !== player.x || mapZ !== player.z || mapYaw !== yaw;
    if (now-lastMap >= (moving ? 1000/30 - 1 : 200)) {
      minimap.draw(player.x, player.z, yaw);
      lastMap=now; mapX=player.x; mapZ=player.z; mapYaw=yaw;
    }
  } else lastMap = -Infinity;
  env.update(dt);
  lamps.update(env.hour);
  followSun(player.x, heightAt(player.x, player.z), player.z, viewMode === 3 || !!flying());
  nearGlow.position.set(player.x, heightAt(player.x, player.z) + 2.6, player.z);
  nearGlow.intensity = 2.2 * env.night;
  if (now - lastShadowScan > 2000) { updateShadows(); lastShadowScan = now; }
  if (!tag.playing) {
    updateLabels();
    updateBeacons();
    updateEdgeArrows(walkTargets());
    updateQuestGlow(elapsed);
  }
  if (gfxLevel < 2) veg.update(player.x, player.z, camera.position);
  woodland?.updateView(player.x, player.z, gfxLevel);
  updateLook(elapsed);
  if (!tag.playing) {
    markers.pulse(player.x, player.z, now / 1000, !isBird() && !drone.active);
    updateTalkRing(performance.now() / 1000);
    quests.update(dt, player.x, player.z, performance.now() / 1000);
    updateNameTags(dt);
  }
  net.update(dt, !tag.playing);
  if (!drone.active) drone.update(dt, keys, stick, yawOf, elapsed);
  veg.setVisible(!isBird() && gfxLevel < 2);
  if (now - lastClock > 1000) { updateClock(); renderOnlineList(); lastClock = now; }
  treeSight.value = !drone.active && (viewMode === 1 || viewMode === 2) ? camera.position.distanceTo(camTarget) : 0;
  if (composer && gfxLevel === 0) composer.render(); else renderer.render(scene, camera);
  if (tag.playing && !TOUCH) tag.placeMeter(camera, avatar.position);
  if (tag.playing) updateEdgeArrows(tag.guideTargets, true);
  // 窓の開閉による負荷は散歩の解像度の自動調整に混ぜない。
  updateReadout(now, covered);
  if (covered) renderSampleStart = renderSampleFrames = 0;
  else updateRenderPerformance();
  window.__dbg?.onFrame?.(dt);
  requestAnimationFrame(tick);
}

// 光のにじみ（PC だけ）: 太陽や明るい空・灯りのまわりを、ふわっとにじませる。スマホは重いので使わない
const composer = TOUCH ? null : (() => {
  const c = new EffectComposer(renderer);
  c.addPass(new RenderPass(scene, camera));
  c.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.22, 0.35, 1.3));
  c.addPass(new OutputPass());
  return c;
})();
function resizeComposer() {
  if (!composer) return;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
}
resizeComposer();
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  setRenderResolution();
  renderer.setSize(innerWidth, innerHeight);
  resizeComposer();
});

let renderSampleStart = 0, renderSampleFrames = 0;
let slowSamples = 0, fastSamples = 0, justRaised = false, resolutionCeiling = 1;
const renderPerformance = { frameMs: null, pixelRatio: renderer.getPixelRatio(), calls: 0, triangles: 0 };
// 別のタブから戻ったときは数え直し、細かさの上限も忘れる（一時的な重さで上限が下がったままにならないように）
document.addEventListener("visibilitychange", () => { renderSampleStart = renderSampleFrames = 0; slowSamples = fastSamples = 0; resolutionCeiling = 1; });
function updateRenderPerformance() {
  // 裏のタブや開始前のシェーダー準備を計測に混ぜず、連続して重いときだけ解像度を落とす。
  if (document.hidden || startupProgress.value < startupProgress.max) return;
  const now = performance.now();
  if (!renderSampleStart) {
    renderSampleStart = now;
    return;
  }
  renderSampleFrames++;
  const duration = now - renderSampleStart;
  if (duration < 2000) return;
  const frameMs = duration / renderSampleFrames;
  const { calls, triangles } = renderer.info.render;
  Object.assign(renderPerformance, { frameMs, pixelRatio: renderer.getPixelRatio(), calls, triangles });
  renderSampleStart = now;
  renderSampleFrames = 0;
  // 一度だけの重さ（読み込み直後のシェーダー準備など）では下げず、2回続けて重いときだけ下げる。
  // 60Hz の画面では1コマが 16.7ms より短くならないので、追いついている（18ms 未満）状態が3回続いたら戻す。
  // 上げた直後に重くなった細かさは上限として覚え、行ったり来たりしないようにする
  slowSamples = frameMs > 25 ? slowSamples + 1 : 0;
  fastSamples = frameMs < 18 ? fastSamples + 1 : 0;
  if (frameMs > 25 && slowSamples < 2) return;
  if (frameMs > 25 && justRaised) resolutionCeiling = Math.min(resolutionCeiling, resolutionScale / 1.08 + 1e-6);
  justRaised = false;
  if (frameMs > 25 && resolutionScale <= 0.5 && uiPrefs.gfx === "auto" && gfxLevel < 2) {
    // 画素を粗くしきっても重いときは、影や草を1段ずつ減らす（120）。ちらつかないよう、自動では戻さない
    setGfxLevel(gfxLevel + 1);
    showToast(`重いので、画質を「${GFX_NAMES[gfxLevel]}」にして軽くしました（設定の「画質」で変えられます）`, 4000);
  } else if (frameMs > 25 && resolutionScale > 0.5) {
    resolutionScale = Math.max(0.5, resolutionScale * 0.82);
    setRenderResolution();
  } else if (fastSamples >= 3 && resolutionScale < resolutionCeiling) {
    // 余裕がある状態が続いたら、少しずつ細かさを戻す
    resolutionScale = Math.min(resolutionCeiling, resolutionScale * 1.08);
    fastSamples = 0; justRaised = true;
    setRenderResolution();
  }
}

// 動作確認用: URL に ?debug=1 を付けたときだけ、中の値をブラウザのコンソールから触れるようにする
if (new URLSearchParams(location.search).has("debug"))
  window.__dbg = { showToast, checkTextSizes, quests, quiz, quick, tag, wildlife, warpToObs, allObs, exhibition, exhibitSpot, get viewModeNow() { return viewMode; }, get zoomNow() { return zoom; },
    shioriPlaces, shiori, stamps, mapSigns, player, head, stick, keys, camera, renderer, scene, sun, net, toXZ, heightAt, groundAt, buildingFootprints, feetY, altitude, yawOf, flying,
    renderPerformance, veg, greenAt, surfaceAt, blocked, land, osm, walkMotion,
    env, setView, toggleRide, setBuddyKind, whistle, callCritters, toggleTour, showDetail,
    get riding() { return riding; }, get tour() { return tour; }, get buddy() { return buddy; }, get cows() { return cows; },
    get followers() { return followers; }, get visibleObs() { return markers.visible; }, get viewMode() { return viewMode; },
    critters, tourStops, // 呼び寄せる動物と、自動遊覧で巡る建物（録画の台本で中身を入れ替える）
    onFrame: null, // 毎フレームの描画のあとに呼ぶ（録画用）
  };

rebuildMarkers();
// 操作の練習（チュートリアル）
// ---- 下の緑の案内（「〇〇に乗る」「降りる」「話しかける」）: タップすると、そのとおりにする ----
// 緑の案内: 動いている間は文が変わる（高さなど）ので、押した瞬間に反応させる
hintEl.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (hintEl.textContent) interact(); });
hintEl.addEventListener("click", (e) => e.stopPropagation());

// ---- 開いた一覧は、関係ない所をタップ（クリック）すると閉じる ----
// el: 一覧、open(): 開いているか、close(): 閉じる、keep: 押しても閉じない所（開け閉めのボタンなど）
const $id = (id) => document.getElementById(id);
const DISMISSABLE = [
  { el: () => $id("exhibit"), open: () => exhibition.isOpen, close: () => exhibition.close(), keep: "#exhibit, #detail" },
  { el: () => $id("photo-panel"), open: () => photo.panelOpen, close: () => photo.close(), keep: "#photo-panel, #t-photo" },
  { el: () => chatEl, open: () => !chatEl.hidden, close: () => toggleChat(false), keep: "#t-chat, #pc-chat" },
  { el: () => gestureEl, open: () => !gestureEl.hidden, close: () => toggleGestures(false), keep: "#t-gesture, #t-more-menu" },
  { el: () => $id("picker"), open: () => document.body.classList.contains("pick-open"), close: () => document.body.classList.remove("pick-open"), keep: "#pick-toggle" },
  { el: () => $id("t-more-menu"), open: () => $id("t-more-menu") && !$id("t-more-menu").hidden, close: () => $id("t-more").click(), keep: "#t-more" },
  { el: () => social.listEl, open: () => !social.listEl.hidden, close: () => toggleOnlineList(false), keep: "#online" },
  { el: () => $id("tour-menu"), open: () => !$id("tour-menu").hidden, close: () => toggleTourMenu(false), keep: "#t-tour, #t-more-menu" },
  { el: () => $id("licenses"), open: () => !$id("licenses").hidden, close: () => { $id("licenses").hidden = true; }, keep: "#credits-btn" },
  { el: () => $id("bigmap"), open: () => !bigmapEl.hidden, close: () => toggleBigMap(false), keep: "#minimap, #fieldbook, #gps-dialog" },
  { el: () => $id("gps-dialog"), open: () => gpsDialogEl && !gpsDialogEl.hidden, close: () => closeGpsDialog(), keep: "#gps-dialog, #bm-gps" },
  { el: () => $id("shiori"), open: () => shiori.isOpen, close: () => shiori.close(), keep: "#shiori, #tutorial" },
  { el: () => $id("tour-quiz"), open: () => quiz.isOpen, close: () => quiz.close(), keep: "#tour-quiz, #quiz-zoom, #walk-quiz-btn" },
  { el: () => $id("spot-panel"), open: () => campusSpots.isOpen, close: () => campusSpots.close(), keep: "#spot-panel" },
  { el: () => $id("quest"), open: () => !$id("quest").hidden, close: () => quests.close(), keep: "#questlog, #detail" },
  { el: () => $id("journal"), open: () => !$id("journal").hidden, close: () => quests.close(), keep: "#questlog, #detail" },
  { el: () => $id("summary-card"), open: () => summaryCardEl && !summaryCardEl.hidden, close: () => closeSummaryCard(), keep: "#summary-card" },
  { el: () => $id("fieldbook"), open: () => !$id("fieldbook").hidden, close: () => quests.close(), keep: "#questlog, #detail, #bigmap, #summary-card" },
];
document.addEventListener("pointerdown", (e) => {
  const t = e.target;
  if (!(t instanceof Element) || controls.isLocked) return;
  // 着替え・チュートリアル・誘いの知らせの中は、どの一覧も閉じない
  if (t.closest("#wardrobe, #tutorial, #walk-coach, #walk-index, #invite, #start, #photo-zoom, #shiori-guide")) return;
  for (const d of DISMISSABLE) {
    const el = d.el();
    if (!el || !d.open() || el.contains(t) || t.closest(d.keep)) continue;
    d.close();
  }
}, true);

// ---- 着替え（avatar-editor.js）。スタート画面の「着替える」で開く ----
const wardrobe = createAvatarEditor({
  getStyle: () => avatar.userData.style,
  setStyle: (st) => setAvatarStyle(st),
  badgeLevels: () => quests.badgeLevels(),
  badgeName: (t, l) => quests.badgeName(t, l),
  showToast: (...a) => showToast(...a),
  dev: DEV,
});
// 204: 開発者用の点検。窓の中の文字が、窓の外にはみ出していないか・隠れて切れていないかを数える
function overflowsIn(root) {
  const found = [];
  for (const el of root.querySelectorAll("*")) {
    // 文字を直接持つものだけを見る（写真の枠などは数えない）
    if (!el.offsetParent || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    // 横にずらして見る欄の中は数えない。いちばん近い「はみ出しを隠す枠」を探す
    let sc = el.parentElement, clip = root, skip = false;
    while (sc && sc !== root) {
      const ox = getComputedStyle(sc).overflowX;
      if ((ox === "auto" || ox === "scroll") && sc.scrollWidth > sc.clientWidth + 1 && sc.scrollHeight <= sc.clientHeight + 4) { skip = true; break; } // 横にずらして見る欄（選んでいないタブを少し下げる見た目の数 px は、縦のはみ出しに数えない）
      if (ox !== "visible" && sc.scrollWidth > sc.clientWidth * 1.5) { skip = true; break; } // 何枚も横に並べてめくる枠
      if (ox !== "visible" && clip === root) clip = sc;
      sc = sc.parentElement;
    }
    if (skip) continue;
    const r = el.getBoundingClientRect(), b = clip.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.right <= b.left || r.left >= b.right) continue; // まるごと隠れているもの（めくる前のスライドなど）
    const cut = r.right > b.right + 4 || r.left < b.left - 4;
    const ellipsis = el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 4; // 文字が自分の枠からあふれている
    if (cut || ellipsis) found.push(`${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : ""}「${el.textContent.trim().slice(0, 14)}」`);
  }
  return found;
}
async function checkTextSizes() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const sizes = [["小", 0.9], ["標準", 1], ["大", 1.15], ["特大", 1.3]], rows = [];
  for (const [label, v] of sizes) {
    document.documentElement.style.setProperty("--ui-zoom", String(v));
    for (const sec of ["cover", "zukan", "bingo", "new", "go", "rank", "stamp", "join"]) {
      quests.openBookAt(sec); await wait(250);
      const book = document.getElementById("fieldbook");
      const f = overflowsIn(book);
      if (f.length) rows.push(`${label}・野帳「${sec}」：${f.length}か所（${f.slice(0, 3).join("、")}）`);
    }
    quests.toggleBook();
    exhibition.open(); await wait(400);
    const ex = document.getElementById("exhibit");
    for (const id of [...ex.querySelectorAll("[data-board]")].map((b) => b.dataset.board)) {
      const tab = ex.querySelector(`[data-board="${id}"]`); if (!tab) continue;
      const name = tab.textContent.trim();
      tab.click(); await wait(500);
      const f = overflowsIn(ex);
      if (f.length) rows.push(`${label}・掲示板「${name}」：${f.length}か所（${f.slice(0, 3).join("、")}）`);
    }
    exhibition.close();
  }
  return `${rows.length ? `<ul>${rows.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : "<p>はみ出し・切れは見つかりませんでした。</p>"}
    <small>野帳の8つのページと掲示板の各タブを、小・標準・大・特大で調べました。横にずらして見る欄の中は数えていません。</small>`;
}
// 開発者用の結果の窓（点検の結果・バッジの段階の表など）
function showDevReport(title, html) {
  document.querySelector(".dev-report")?.remove();
  const out = document.createElement("dialog");
  out.className = "sheet dev-report";
  out.setAttribute("aria-labelledby", "dev-report-title");
  out.innerHTML = `<header><h2 id="dev-report-title">${escapeHtml(title)}</h2>
    <button type="button" class="dev-report-close" aria-label="閉じる">${icon("close")}</button></header>
    <div class="dev-report-body">${html}</div>`;
  const close = () => closeSheet(out, () => { out.close(); out.remove(); });
  out.querySelector(".dev-report-close").onclick = close;
  out.oncancel = (ev) => { ev.preventDefault(); close(); };
  swipeToClose(out, "header", close);
  document.body.append(out);
  out.showModal();
}

// 散歩の再開をいちばん上に残し、開発者向けの操作は一つの目次に収める。
if (DEV) {
  const box = document.createElement("details");
  box.id = "dev-menu";
  box.className = "fold";
  const devBlds = (() => {
    const list = buildingFootprints.filter((f) => f.name && f.campus).sort((a, b) => a.name.localeCompare(b.name, "ja"));
    const counts = {};
    for (const f of list) counts[f.name] = (counts[f.name] || 0) + 1;
    const seen = {};
    return list.map((f, i) => {
      let label = f.name;
      if (counts[f.name] > 1) {
        seen[f.name] = (seen[f.name] || 0) + 1;
        const dir = `${f.cz < HOME.z - 80 ? "北" : f.cz > HOME.z + 80 ? "南" : ""}${f.cx < HOME.x - 80 ? "西" : f.cx > HOME.x + 80 ? "東" : ""}` || "中央";
        label = `${f.name}（${dir}・${seen[f.name]}）`;
      }
      return { i, f, label };
    });
  })();
  const devAreas = [
    { id: "swf", label: "南西の圃場", lon: 141.5062, lat: 43.0684 },
    { id: "sanai", label: "とわの森三愛高等学校", lon: 141.50275, lat: 43.07035 },
  ];
  const groups = [["move", "移動"], ["nature", "自然"], ["people", "交流"], ["book", "野帳"], ["check", "点検"]];
  const guides = [
    ["shiori", "shiori", "シオリさん", "案内", "compass"],
    ["quiz", "quiz_guide", "問野 コトハ", "クイズ", "quest"],
    ["tag", "tag_guide", "カケル", "鬼ごっこ", "run"],
    ["race", "taikai", "競野 ハヤト", "争奪戦", "leaf"],
  ];
  const npcs = quests.devNpcs();
  const moveLabel = `${quests.walkMobility.jumpLabel}・糸`;
  box.innerHTML = `<summary>${icon("telescope")}開発者メニュー<small id="dev-status">${moveLabel}</small></summary>
    <div class="set-tabs" role="tablist" aria-label="開発者メニュー">
      ${groups.map(([id, label], index) => `<button type="button" data-pane="dev-${id}" class="${index ? "" : "on"}">${label}</button>`).join("")}
    </div>
    <div class="dev-pages">
      <div class="set-pane" data-pane="dev-move">
        <label class="dev-title" for="dev-warp-place">行き先を選ぶ</label>
        <div class="dev-choice"><select id="dev-warp-place">
          <optgroup label="エリア・施設">${devAreas.map((a) => `<option value="area:${a.id}">${escapeHtml(a.label)}</option>`).join("")}</optgroup>
          <optgroup label="掲示板・解説看板">${campusSpots.list().map((s) => `<option value="spot:${escapeHtml(s.id)}">${escapeHtml(s.short)}</option>`).join("")}</optgroup>
          <optgroup label="案内・ゲーム係">${guides.map(([, id, name, role]) => `<option value="npc:${id}">${name}（${role}）</option>`).join("")}</optgroup>
          <optgroup label="クエストの依頼人">${npcs.map(([id, n]) => `<option value="npc:${escapeHtml(id)}">${escapeHtml(n)}</option>`).join("")}</optgroup>
          <optgroup label="キャンパスの建物">${devBlds.map((b) => `<option value="bld:${b.i}">${escapeHtml(b.label)}</option>`).join("")}</optgroup>
        </select><button type="button" id="dev-warp-go">ワープ</button></div>
        <h2 class="dev-title">すぐに移動</h2>
        <div class="dev-places">
          ${guides.map(([key, id, name, role, symbol]) => `<button type="button" id="dev-warp-${key}" data-npc="${id}">${icon(symbol)}<span>${name}<small>${role}</small></span></button>`).join("")}
          <button type="button" id="dev-warp-drone">${icon("tour")}中央館の屋上<small>ドローン</small></button>
        </div>
      </div>
      <div class="set-pane" data-pane="dev-nature" hidden>
        <label class="dev-title" for="dev-wild">野生動物を呼ぶ</label>
        <div class="dev-choice"><select id="dev-wild">${Object.entries(WILD_TYPES).map(([k, t]) => `<option value="${k}">${escapeHtml(t.name)}${t.rarity ? `（${escapeHtml(t.rarity)}）` : ""}</option>`).join("")}</select><button type="button" id="dev-wild-go">そばに呼ぶ</button></div>
        <h2 class="dev-title">特別な空</h2>
        ${[["rainbow", "虹", "昼", "rainbow"], ["vivid", "真っ赤な夕焼け", "夕方", "sun"], ["aurora", "オーロラ", "冬の夜", "snow"]].map(([k, name, time, symbol]) => `<button type="button" data-sky="${k}">${icon(symbol)}${name}<small>${time}</small></button>`).join("")}
      </div>
      <div class="set-pane" data-pane="dev-people" hidden>
        <label class="dev-title" for="dev-npc">親しくなったときの会話</label>
        <div class="dev-choice dev-friend">
          <select id="dev-npc">${npcs.map(([id, n]) => `<option value="${escapeHtml(id)}">${escapeHtml(n)}</option>`).join("")}</select>
          <select id="dev-tier" aria-label="親しさの段階">${quests.devFriendTiers.map(([k, n]) => `<option value="${k}">${escapeHtml(n)}</option>`).join("")}</select>
          <button type="button" id="dev-friend-go">見る</button>
        </div>
        <button type="button" id="dev-showme">${icon("photo")}「見せて」の窓を試す</button>
        <button type="button" id="dev-gifts">${icon("gift")}おみやげを全部もらう</button>
        <p id="dev-people-result" role="status"></p>
      </div>
      <div class="set-pane" data-pane="dev-book" hidden>
        <h2 class="dev-title">進み具合</h2>
        <button type="button" id="dev-progress" aria-pressed="false">${icon("medal")}全達成プレビュー</button>
        <p>この回だけ全達成の状態を試せます。オフにすると元の記録に戻ります。</p>
        <h2 class="dev-title">スタンプ帳 <span id="dev-stamp-count" role="status"></span></h2>
        <div class="dev-stamps">
          <button type="button" data-stamps="1">${icon("check")}全部押す</button>
          <button type="button" data-stamps="0">${icon("minus")}全部消す</button>
        </div>
      </div>
      <div class="set-pane" data-pane="dev-check" hidden>
        <h2 class="dev-title">画面の点検</h2>
        <button type="button" id="dev-textcheck">${icon("search")}文字のはみ出しを調べる<small>4段階</small></button>
        <button type="button" id="dev-fewtabs" aria-pressed="${quests.fewTabs}">${icon("book")}野帳のタブを減らす</button>
        <button type="button" id="dev-badges">${icon("medal")}バッジの段階を見る</button>
        <p id="dev-bingo-note" hidden>ビンゴは野帳の「ランク」から開けます。</p>
        <p>開発者モードを終了するには、アドレスの末尾に <code>?dev=off</code> を付けて開きます。</p>
      </div>
    </div>`;
  wireMenuTabs(box);
  document.getElementById("loading").after(box);
  // 一時停止中は散歩の通知が隠れるので、結果は操作した行のそばに出す。
  const peopleResult = box.querySelector("#dev-people-result");
  const stampCount = box.querySelector("#dev-stamp-count");
  const statusLabel = box.querySelector("#dev-status");
  function refreshDevMenu() {
    peopleResult.textContent = "";
    stampCount.textContent = stamps.count();
    statusLabel.textContent = devProgressPreview ? "全達成プレビュー中" : moveLabel;
    box.querySelector("#dev-bingo-note").hidden = !quests.fewTabs;
  }
  box.addEventListener("toggle", refreshDevMenu);
  playBtn.addEventListener("click", () => { box.open = false; });
  // 開発者用: 指定した座標（または NPC・看板・建物）の手前へ移動（?at=npc:ID も開発者モード時だけ有効）
  const prepareDevWarp = () => {
    if (riding) toggleRide(null, true);
    setAutoMove(0);
    stopAutoWalk();
    cancelWalkActions();
    onGround = true;
    vy = 0;
  };
  const warpToPoint = (x, z, dist = 3, label = "", npcId = "") => {
    prepareDevWarp();
    let tx = x, tz = z + dist;
    for (const [dx, dz] of [[0, dist], [0, -dist], [dist, 0], [-dist, 0], [dist, dist], [-dist, dist]]) {
      if (!insideBuilding(x + dx, z + dz)) { tx = x + dx; tz = z + dz; break; }
    }
    player.set(tx, heightAt(tx, tz) + EYE, tz);
    camera.position.copy(player);
    camera.lookAt(x, player.y - 0.3, z);
    // 三人称では相手が背中に隠れないように横から見る。カケルさんのそばは掲示板を避ける。
    if (npcId && viewMode === 1) camera.rotateY(npcId === "tag_guide" ? -0.4 : 0.4);
    head.quaternion.copy(camera.quaternion);
    bodyYaw = yawOf();
    if (label) showToast(`「${label}」のそばへワープしました`, 2400);
    return true;
  };
  const warpToNpc = (id) => {
    const pos = quests.npcPosById(id);
    return pos ? warpToPoint(pos.x, pos.z, 2.2, pos.name, id) : false;
  };
  const devAt = new URLSearchParams(location.search).get("at") || "";
  if (devAt.startsWith("npc:")) warpToNpc(devAt.slice(4));
  box.querySelector("#dev-warp-go").onclick = (e) => {
    e.stopPropagation();
    if (playBtn.disabled) return;
    const val = box.querySelector("#dev-warp-place").value;
    if (val.startsWith("area:")) {
      const a = devAreas.find((x) => x.id === val.slice(5));
      if (a) { const [ax, az] = toXZ(a.lon, a.lat); warpToPoint(ax, az, 2, a.label); playBtn.click(); }
    } else if (val.startsWith("spot:")) {
      const s = campusSpots.list().find((x) => x.id === val.slice(5));
      if (s) { warpToPoint(s.x, s.z, 3, s.short); playBtn.click(); }
    } else if (val.startsWith("npc:")) {
      if (warpToNpc(val.slice(4))) playBtn.click();
    } else if (val.startsWith("bld:")) {
      const b = devBlds[Number(val.slice(4))];
      if (b) { warpToPoint(b.f.cx, b.f.maxZ + 4, 2, b.label); playBtn.click(); }
    }
  };
  box.querySelectorAll("[data-stamps]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    stamps.devFill(b.dataset.stamps === "1");
    stampCount.textContent = stamps.count();
  }));
  for (const shortcut of box.querySelectorAll("[data-npc]")) {
    shortcut.onclick = (e) => {
      e.stopPropagation();
      if (!playBtn.disabled && warpToNpc(shortcut.dataset.npc)) playBtn.click();
    };
  }
  box.querySelector("#dev-warp-drone").onclick = (e) => {
    e.stopPropagation();
    if (playBtn.disabled) return;
    const rp = drone.roofPos();
    if (!rp) return;
    prepareDevWarp();
    player.set(rp.x, rp.y + EYE, rp.z + 3);
    camera.position.copy(player);
    camera.lookAt(rp.x, rp.y + 0.5, rp.z);
    head.quaternion.copy(camera.quaternion);
    bodyYaw = yawOf();
    showToast("中央館の屋上（ドローン発着台）へワープしました", 2600);
    playBtn.click();
  };
  box.querySelector("#dev-wild-go").onclick = (e) => {
    e.stopPropagation();
    if (playBtn.disabled) return;
    const kind = box.querySelector("#dev-wild").value;
    const f = flatFwd(yawOf());
    const c = wildlife.summon(kind, player.x + f.x * 4, player.z + f.z * 4);
    if (c) showToast(`${c.t.name}を呼び出しました（目の前 4m）`, 2000);
    playBtn.click();
  };
  // 特別な空: 見やすい時刻・天気にしてから出す（虹は昼、夕焼けは夕方、オーロラは冬の夜）
  box.querySelectorAll("[data-sky]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    if (playBtn.disabled) return;
    const k = b.dataset.sky;
    if (k === "aurora") chooseEnv("season", "winter");
    chooseEnv("time", k === "rainbow" ? "fixed" : k === "vivid" ? "evening" : "night");
    chooseEnv("weather", "clear");
    env.showSky(k);
    playBtn.click();
  }));
  box.querySelector("#dev-friend-go").onclick = (e) => {
    e.stopPropagation();
    if (playBtn.disabled) return;
    playBtn.click();
    quests.devFriendUp(box.querySelector("#dev-npc").value, Number(box.querySelector("#dev-tier").value));
  };
  box.querySelector("#dev-showme").onclick = (e) => {
    e.stopPropagation();
    const c = quests.devShowMe();
    peopleResult.textContent = `再開時に窓が開きます（今日の登録 ${c}/3）`;
  };
  box.querySelector("#dev-gifts").onclick = (e) => {
    e.stopPropagation();
    const c = quests.devGiftAll();
    peopleResult.textContent = `野帳の「ランク」におみやげを${c}個追加しました。`;
  };
  // 210: 野帳のタブを減らした画面を試す（押すたびに切り替え）
  box.querySelector("#dev-fewtabs").onclick = (e) => {
    e.stopPropagation(); quests.setFewTabs(!quests.fewTabs);
    e.currentTarget.setAttribute("aria-pressed", String(quests.fewTabs));
    refreshDevMenu();
  };
  // 204: 文字の大きさを4段階に変えながら、野帳の各タブと掲示板の各タブで、文字がはみ出す・切れる所を数える
  box.querySelector("#dev-textcheck").onclick = async (e) => {
    e.stopPropagation();
    const button = e.currentTarget, note = button.querySelector("small");
    button.disabled = true;
    note.textContent = "点検中";
    let result;
    try { result = await checkTextSizes(); }
    finally {
      document.documentElement.style.setProperty("--ui-zoom", String(uiPrefs.text));
      button.disabled = false;
      note.textContent = "4段階";
    }
    // 結果の窓を閉じたときに元のボタンへ戻れるようにする。
    button.focus({ preventScroll: true });
    showDevReport("文字の大きさの点検", result);
  };
  box.querySelector("#dev-badges").onclick = (e) => { e.stopPropagation(); showDevReport("バッジの段階（必要な種の数）", quests.devBadgeTable()); };
  box.querySelector("#dev-progress").onclick = (e) => {
    e.stopPropagation();
    devProgressPreview = !devProgressPreview;
    quests.setDevProgressPreview(devProgressPreview);
    campusSpots.setDevProgressPreview(devProgressPreview);
    e.currentTarget.setAttribute("aria-pressed", String(devProgressPreview));
    refreshDevMenu();
  };
}
document.getElementById("wardrobe-btn").onclick = (e) => { e.stopPropagation(); wardrobe.open(); };
const tutorial = createTutorial({
  progressPreview: () => devProgressPreview,
  touch: TOUCH,
  pos: () => [player.x, player.z],
  yaw: () => yawOf(),
  pitch: () => euler.setFromQuaternion(head.quaternion).x,
  paused: () => !startEl.classList.contains("hidden") || tag.busy || shiori.isOpen,
  sneaking: () => sneak,
  detailOpen: () => !detail.hidden,
  ctrlPicks: () => ctrlPickCount,
  running: () => (TOUCH ? autoMove > 0 : runLock || keys.ShiftLeft || keys.ShiftRight),
  autoMove: () => autoMove,
  calls: () => buddyCalls,
  riding: () => !!riding,
  shioriTalks: () => shiori.talks,
  savePractice: () => !firstWalk.event,
  firstStep: i => practice.rememberFirst(i),
  endPractice() {
    repeatPractice=false; repeatedPhoto=null;
    if (walkGoal?.practice) walkGoal = null;
    pickGuideTarget();
  },
  canRide: () => firstWalk.buddy,
  sawPhoto: () => repeatPractice ? !!repeatedPhoto : firstWalk.seen,
  closePhoto: dismissDetail,
  hasGuide: () => !!firstPhoto(),
  nearPhoto() {
    const o = firstPhoto();
    return o && Math.hypot(o.x-player.x,o.z-player.z) <= 8;
  },
  atHome: () => distanceToShiori() <= 6,
  distanceHome() {
    const d = distanceToShiori();
    return Number.isFinite(d) ? `あと約${guideDistance(d)}。` : "";
  },
  photoStory() {
    const first = repeatedPhoto || firstWalk.photo("first");
    if (!first) return "どこが気になったか、あとで聞かせてね。";
    const month = Number(first.date?.slice(5,7));
    const when = month ? `${month}月に` : "";
    return `「${speciesName(first)}」は${when}学内で見つかったんだよ。` +
      (month && month !== gameMonth() ? `今の散歩は${gameMonth()}月。写真と今の景色、どこか違うかな？` :
        "また探すとしたら、何を目印にする？　写真の中にヒントがあるかも。");
  },
  photoName() {
    const first = repeatedPhoto || firstWalk.photo("first");
    return first ? speciesName(first) : "最初の一枚";
  },
  photoHint(seeking) {
    const o = firstPhoto();
    if (!o) return "近くに印がないね。「分類で絞りこむ」を見直すか、並木の入口でわたしに相談してね。";
    const d = Math.hypot(o.x - player.x, o.z - player.z);
    const action = TOUCH ? "タップ" : "クリック";
    if (d <= 8) return `もう届くよ。景色を${action}してみて。`;
    const hint = seeking ? "黄色い矢印をたどって、写真のそばまで行ってみよう。" : `気になる写真を${action}してね。`;
    return `${hint} 「${speciesName(o)}」まで約${guideDistance(d)}。`;
  },
  returnHint: () => (!firstWalk.seen ? "どの写真を探すか、並木の入口で相談しよう。" :
    firstWalk.event ? "並木に戻ったら、遊びたいゲームを教えてね。" :
    "並木の入口で待ってるね。きみの一枚、わたしにも見せて！") +
    (TOUCH ? " 近くで「シオリさんに話しかける」を押してね。" : " 近くで E キーを押してね。"),
  nearest: () => nearestObs[0] ? { name: speciesName(nearestObs[0].o), d: Math.max(1, Math.round(nearestObs[0].d)) } : null,
});
const intro = createShioriIntro({
  scene, renderer, home: HOME, avenue: avDir, heightAt, light: nearGlow, toXZ,
  winter: () => env.season === "winter",
  lightScene(position, sky, dt) {
    camera.position.copy(position);
    env.update(dt);
    if (sky) {
      scene.fog.near = Math.max(280, scene.fog.near);
      scene.fog.far = Math.max(900, scene.fog.far);
    }
    followSun(position.x, heightAt(position.x, position.z), position.z, sky);
    if (!sky && gfxLevel < 2) veg.update(position.x, position.z, position);
    updateLook(elapsed);
  },
  mode: TOUCH ? "touch" : "pc",
  name: () => nameInput.value,
  rename(value) {
    startupName.value = value;
    startupName.oninput();
  },
  style: () => avatar.userData.style,
  outfit: () => OUTFITS[decodeLook(avatar.userData.style).look.outfit].name,
  dress: () => wardrobe.open(),
  useControls(mode) {
    if ((mode === "touch") === TOUCH) return true;
    try { sessionStorage.setItem("resumeAfterControlChoice", "shiori-" + mode); } catch { /* 読み直したら冒頭から */ }
    setInputMode(mode);
    return false;
  },
  moveSettings(slot) {
    settingsWasOpen = settings.open;
    slot.append(avoidField, onlineRow, settings);
    settings.open = true;
  },
  restoreSettings() {
    avoidHome.insertBefore(avoidField, avoidAnchor);
    restoreStartupControls();
  },
  clearInput() { clearTagInput(); runLock = false; },
  prepare() {
    const restore = photoPrepare({});
    const savedPosition = camera.position.clone();
    const hidden = [];
    scene.traverseVisible(obj => {
      if (obj.isSprite || obj.userData.rig || obj === talkRing) {
        hidden.push(obj);
        obj.visible = false;
      }
    });
    return () => { camera.position.copy(savedPosition); for (const o of hidden) o.visible = true; restore(); };
  },
  finish(accept, replay) {
    bgm.update(env.settings.season, env.weather, env.hour, false, bgmChoice.value);
    if (!replay) {
      firstWalk.begin(accept);
      if (!savedStyle && !firstWalk.event) {
        try { localStorage.setItem("avatarStyle", avatar.userData.style); } catch { /* この散歩では続ける */ }
      }
    }
    if (TOUCH) touchPlaying = true;
    else { uiFree = false; controls.lock(); }
    if (!replay && accept) tutorial.start(false, true);
  },
});
const tutorialAgain = document.getElementById("tut-again");
// 練習は本編の移動・会話・登録を読み取る。練習の達成で報酬を増やさない。
const practice = createWalkGuide({
  touch: TOUCH,
  available: () => ({
    reported:firstWalk.reported, legacy:firstWalk.legacy || devProgressPreview, event:firstWalk.event,
    count:quests.bookCount(), buddy:firstWalk.buddy, tag:["full","event"].includes(firstWalk.access("tag")),
    hunt:["full","event"].includes(firstWalk.access("hunt")), multi:quests.walkMobility.jumps>1, web:quests.walkMobility.web
  }),
  persist: () => !firstWalk.event && !devProgressPreview,
  busy: () => !startEl.classList.contains("hidden") || intro.open || tutorial.running || shiori.isOpen ||
    autoWalk || drone.active || obsPreview || wardrobe.isOpen || document.hidden || discovery.pending,
  panel: () => quests.open || !bigmapEl.hidden || campusSpots.isOpen || exhibition.isOpen || tag.busy ||
    !$id("keyhelp").hidden || !tourMenu.hidden || quiz.isOpen || photo.panelOpen || !!document.querySelector("dialog[open]"),
  paused: () => !startEl.classList.contains("hidden"),
  openPanel:()=>panelOpened(true), closePanel:panelClosed, play:()=>playBtn.click(),
  first(step) {
    repeatPractice = firstWalk.legacy || firstWalk.reported;
    repeatedPhoto = null;
    if (repeatPractice || (!firstWalk.seen && !firstPhoto())) goHome();
    if (!repeatPractice) firstWalk.begin(true);
    tutorial.start(false,true,step);
  },
  stopFirst: () => { tutorial.stop(); walkGoal=null; },
  read() {
    const field = $id("fieldbook");
    const species = !field.hidden && !!field.querySelector(".fb-back");
    const controls = tag.busy && !!document.querySelector("#tag-panel .tag-guide");
    return {
      ...walkActions, x:player.x, z:player.z, view:viewMode, lock:runLock, auto:autoMove,
      calls:buddyCalls, coming:buddy.coming, closeBuddy:boardingBuddy(), kind:buddy.kind, eagle:!!typeOf(buddy).fly, flying:!!flying(),
      riding:!!riding, onBuddy:riding===buddy, hooked:walkMotion.hooked,
      hudOpen:!document.body.classList.contains('hud-min'), month:bmMonth, quick:quick.open,
      gestures:!gestureEl.hidden, portrait:photo.panelOpen, help:!$id('keyhelp').hidden,
      tourMenu:!tourMenu.hidden, touring:!!tour, followers:followers.length,
      map:!bigmapEl.hidden, filters:document.body.classList.contains("filters-open"),
      book: field.hidden ? "" : species ? "zukan" : (field.querySelector(".fb-sec.on")?.dataset.sec || "cover"),
      species,
      count:quests.bookCount(), done:quests.doneTotal(), journal:!$id("journal").hidden, offering:quests.offeringQuest,
      detail:!detail.hidden, zoom:$id("photo-zoom").open, ask:$id("shiori-guide").open,
      spot:exhibition.isOpen ? "board-exhibit" : campusSpots.reading,
      controls, ...tag.practiceStatus
    };
  },
  job: id=>quests.practiceJob(id),
  target(goal,job) {
    if (goal==="job") return !job?.found && job;
    if (goal==="tag" || goal==="hunt") return quests.npcPosById(goal==="tag" ? "tag_guide" : "taikai");
    if (goal==="buddy") return { x:buddy.x,z:buddy.z,name:nameOf(buddy) };
    if (goal==="photo") return nearestObs.find(a=>a.o.photo)?.o || firstPhoto();
    return mapSigns.find(p=>p.id===goal);
  }
});
tutorialAgain.onclick = () => practice.openIndex();
const loadingEl = document.getElementById("loading");
const startupEl = document.getElementById("startup");
const startupNext = document.getElementById("startup-next");
const startupAvoid = document.getElementById("startup-avoid");
const titleTour = createTitleTour({
  camera, scene, renderer, env, lamps, followSun, heightAt, toXZ, updateLook,
  hideLabels: () => photoPrepare({}),
  button: document.getElementById("title-motion"), icon, t,
});
const onlineRow = onlineChk.closest(".online-row");
const avoidField = document.getElementById("startup-avoid-groups").closest("fieldset");
const avoidHome = avoidField.parentElement;
const avoidAnchor = avoidField.nextSibling;
// 準備画面に移す前に、再開ボタンの下に設定の入口を置く。
document.getElementById("outfit-fold").before(settings);
for (const fold of startEl.querySelectorAll("details.fold")) {
  fold.name = "pause-menu";
  fold.addEventListener("toggle", () => {
    if (fold.open && startEl.contains(fold) && !startEl.classList.contains("hidden")) {
      const alignTop = fold.id === "dev-menu" && fold.getBoundingClientRect().bottom > fold.parentElement.getBoundingClientRect().bottom;
      fold.scrollIntoView({ block: alignTop ? "start" : "nearest" });
    }
  });
}
const onlineHome = onlineRow.parentElement;
const settingsHome = settings.parentElement;
const onlineAnchor = onlineRow.nextSibling;
const settingsAnchor = settings.nextSibling;
const startupBack = document.getElementById("startup-back");
const startupContinue = document.getElementById("startup-continue");
let startupStep = 0;
let settingsWasOpen = false;
function showStartupStep(step) {
  if (step === 1) wardrobe.showExamples(document.getElementById("startup-outfits"), document.getElementById("startup-outfits-motion"));
  startupStep = step;
  for (const panel of startupAvoid.querySelectorAll("[data-startup-step]")) panel.hidden = Number(panel.dataset.startupStep) !== step;
  const title = document.getElementById("startup-step-title");
  title.textContent = ["散歩の準備", "着替え", "ゲーム設定"][step];
  document.getElementById("prep-page").textContent = `0${step + 1} / 03`;
  startupEl.setAttribute("aria-labelledby", title.id);
  title.tabIndex = -1;
  startupBack.hidden = step === 0;
  startupContinue.textContent = step === 2 ? "散歩をはじめる" : "次へ";
  startupEl.scrollTop = 0;
  title.focus();
}
function openStartupSetup(step = 0) {
  titleTour.stop();
  for (const child of startupAvoid.parentElement.children) child.hidden = child !== startupAvoid;
  settingsWasOpen = settings.open;
  document.getElementById("startup-settings-slot").append(settings);
  document.getElementById("startup-online-slot").append(onlineRow);
  settings.open = true;
  showStartupStep(step);
}
startupAvoid.elements.controls.value = TOUCH ? "touch" : "pc";
document.getElementById("startup-wardrobe").onclick = () => wardrobe.open();
startupNext.onclick = () => {
  bgm.start();
  if (!firstWalk.first) return openStartupSetup();
  titleTour.stop();
  leaveTitle();
  playBtn.click();
};
startupBack.onclick = () => showStartupStep(startupStep - 1);
startupAvoid.onsubmit = (event) => {
  event.preventDefault();
  const mode = startupAvoid.elements.controls.value;
  if (startupStep === 0 && (mode === "touch") !== TOUCH) {
    try { sessionStorage.setItem("resumeAfterControlChoice", mode); } catch { /* 再読み込み後に再確認する */ }
    setInputMode(mode);
    return;
  }
  if (startupStep < 2) { showStartupStep(startupStep + 1); return; }
  finishStartup();
};
function restoreStartupControls() {
  settingsHome.insertBefore(settings, settingsAnchor);
  onlineHome.insertBefore(onlineRow, onlineAnchor);
  settings.open = settingsWasOpen;
}
function finishStartup() {
  restoreStartupControls();
  leaveTitle();
  playBtn.click();
}
function leaveTitle() {
  startupNext.hidden = true;
  startupEl.hidden = true;
  startEl.inert = false;
  playBtn.disabled = tutorialAgain.disabled = false;
  const fullscreenStart = document.getElementById("fs-start");
  if (fullscreenStart) fullscreenStart.disabled = false;
  startEl.classList.add("hidden");
}

let startupFrame = 0, startupSince = 0, stableFrames = 0;
let reducedStartupResolution = false;
function checkStartupFrame() {
  if (startupProgress.value === startupProgress.max) return;
  const now = performance.now();
  if (!startupSince) startupSince = now;
  stableFrames = startupFrame && now - startupFrame <= 50 ? stableFrames + 1 : 0;
  startupFrame = now;
  // 複数フレームを実際に描き、初回のシェーダーやテクスチャの準備が落ち着くまで待つ。
  if (stableFrames < 8) {
    if (now - startupSince < 2000) return;
    // 高解像度の画面で描画が重いときは、開始前に一度だけ描画解像度を下げて試す。
    if (!reducedStartupResolution && renderer.getPixelRatio() > 1) {
      resolutionScale = 1 / renderer.getPixelRatio();
      setRenderResolution();
      reducedStartupResolution = true;
      startupSince = now;
      return;
    }
  }
  updateObservationCount();
  startupProgress.value = startupProgress.max;
  let resume;
  try {
    resume = sessionStorage.getItem("resumeAfterControlChoice");
    sessionStorage.removeItem("resumeAfterControlChoice");
  } catch { /* 通常の開始画面を使う */ }
  const mode = TOUCH ? "touch" : "pc";
  if (resume === "shiori-" + mode && firstWalk.first) {
    titleTour.stop();
    leaveTitle();
    // 操作方法を選んだ直後の再読み込みでは、最初の入力で音を再開する。
    document.addEventListener("pointerdown", () => bgm.start(), { once:true });
    document.addEventListener("keydown", () => bgm.start(), { once:true });
    intro.start(false, true);
    return;
  }
  if (resume === mode) { openStartupSetup(1); return; }
  startupNext.hidden = false;
  document.getElementById("title-motion").hidden = false;
}

function updateObservationCount() {
  loadingEl.textContent = t("観察 {shown} 件を表示（位置が非公開・ぼかし済みの {hidden} 件は除外）", {
    shown: allObs.length, hidden: hiddenCount,
  });
}
document.addEventListener("languagechange", () => {
  if (startupProgress.value === startupProgress.max) updateObservationCount();
  if (detailObservation && !detail.hidden) updateDetailLanguage(detailObservation);
  for (const sprite of labelSprites) {
    const next = makeLabel(sprite.userData.labelText);
    sprite.material.map.dispose();
    sprite.material.map = next.material.map;
    sprite.scale.copy(next.scale);
    next.material.dispose();
  }
  facadeSigns.forEach((paint) => paint());
  updateClock();
});

startupProgress.value = 2;
updatePhotos();
// 外部の観察写真やフォントの応答が遅い場合も、スタート画面で待ち続けない。
const firstImage = !firstWalk.seen && !firstWalk.legacy ? firstPhoto() : null;
const openingPhotos = [quests.prepareCover()];
if (firstImage && !firstImage.photoRestricted) {
  openingPhotos.push(warmPhoto(firstImage.photo, "medium", true));
  warmPhoto(firstImage.photo, "large");
}
let assetTimeout;
await Promise.all([
  iconsReady.then(() => startupEl.classList.add("icons-ready")),
  speciesNamesReady,
  Promise.race([
    Promise.all([...openingPhotos, markers.initialPhotosReady(), document.fonts?.ready]),
    new Promise((resolve) => { assetTimeout = setTimeout(resolve, 5000); }),
  ]).finally(() => clearTimeout(assetTimeout)),
]);
startupProgress.value = 3;
requestAnimationFrame(tick);

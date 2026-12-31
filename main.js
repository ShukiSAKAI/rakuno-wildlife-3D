import {saveWarnings, writeProgress} from "./src/progress/write.js";
import { readPreferences, setupReadingSettings } from "./src/ui/reading-settings.js";
import { motionPreference } from "./src/ui/motion.js";
import { createWalkView, WALK_STICK_LIMIT, walkPoint, drawTakeoff } from "./src/walk/steady-view.js";
import { createLookDrag } from "./src/walk/look-drag.js";
import { createPassageCamera } from "./src/walk/passage-camera.js";
import { bindMiniMapPress } from "./src/map/mini-press.js";
import { createCampusStride } from "./src/characters/campus-stride.js";
import { askConfirm, confirming } from "./src/ui/confirm.js";
import { confirmCopy } from "./src/ui/confirm-copy.js";
import { buildingMaterials, createBuildingFinish } from "./src/world/building-finish.js";
import { barnFrame } from "./src/world/farm-roof.js";
import { grade } from "./src/world/campus/grade.js";
import { campusLayout, prepareRoofs, addCampusScenery } from "./src/world/campus/build.js";
import { lightCampus } from "./src/world/campus/shade.js";
import { createWalkLandmark } from "./src/map/landmark-name.js";
import { addGroundLight } from "./src/world/ground-light.js";
import { addFootShade } from "./src/world/foot-shade.js";
import { createWayside } from "./src/world/wayside.js";
import { createSurfaces } from "./src/world/surfaces.js";
import { TOUCH, NO_POINTER_LOCK, setInputMode } from "./src/ui/device.js";
import { createTitleTour } from "./src/ui/title-tour.js";
import { getLanguage, monthName, observationNames, placeName, setTaxonNames, speciesName, t } from "./src/locale/i18n.js";
import * as THREE from "three";
import { installRimLight, addLeafSway, updateLook, treeSight, preparePhotoTrees } from "./src/world/look.js";
import { createShioriGuide, loadGuideEntries } from "./src/shiori/shiori-guide-ui.js";
installRimLight();
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { makeCow, makeHorse, makeBear, makeDeer, makeDog, makePerson, makeShiori, AVATAR_STYLES, decodeLook, encodeLook, OUTFITS, makeWhiteTailedEagle, makeStellersSeaEagle, makeBicycle, seatRider } from "./src/characters/models.js";
import { disposeModel } from "./src/characters/model-resources.js";
import { prepareOutfit, outfitArrived } from "./src/characters/models.js";
import { enableGameAudio, activateAudio, audioPaused, playWhistle, playRururu, setSfxVolume, playBell, playShiori } from "./src/audio/sounds.js";
import { setupMusicPicker } from "./src/ui/music-picker.js";
import { validChoice } from "./src/audio/music-library.js";
import { createBgm } from "./src/audio/bgm.js";
import { grassMask } from "./src/world/ground.js";
import { createSnowprints } from "./src/world/snowprints.js";
import { createWalkAmbience } from "./src/audio/ambience.js";
import { getSfxOutput } from "./src/audio/sounds.js";
import { winterSky, walkWeather, minutesFromClock, minuteLabel } from "./src/world/walk-weather.js";
import { createEnvironment, SEASONS, TIME_MODES, WEATHERS, seasonOfMonth, isAutoWeather, randomWeatherFor } from "./src/world/environment.js";
import { createVegetation, classifyFields, PLANT_KINDS } from "./src/world/vegetation.js";
import { createForest, createBirchAvenue, createStreetLamps } from "./src/world/trees.js";
import { birchWalk as AVENUE, roadClearance, seatRows } from "./src/world/approach.js";
import { createWaterSurfaces } from "./src/world/water.js";
import { createWoodland, loadWoodlandModels } from "./src/world/woodland.js";
import { loadCampusLandmarks, loadHalls, placeHalls, placeGallery, placeLandmarks, windowLight } from "./src/world/landmarks.js";
import { campusStructure } from "./src/world/campus-halls.js";
import { createViewCulling, createViewFrustum } from "./src/world/view-culling.js";
import { createGraphics, limitScenery, readingFrames } from "./src/world/graphics.js";
import { setupGraphicsControls } from "./src/ui/graphics-controls.js";
import { coniferLookup, trunkSpacing } from "./src/world/campus-trees.js";
import { grounds } from "./src/world/sports-grounds.js";
import { createTerrain } from "./src/world/terrain.js";
import { ROAD_W, roadWidth, DITCH_WIDTH, openDitch } from "./src/world/road-surface.js";
import { parkingLots } from "./src/world/parking-lots.js";
import { createParking } from "./src/world/parking.js";
import { GESTURES, GESTURE_KEYS } from "./src/characters/gestures.js";
import { DEFAULT_BUILDING_H, CENTRAL_ROOF_OPENING, pointInPoly, buildingParts, buildingSpace, clearCameraWall, cameraReach } from "./src/world/building-space.js";
import { createNet, nameLabel } from "./src/community/net.js";
import { createStitching } from "./src/characters/embroidery.js";
import { phraseText, showBubble } from "./src/community/chat.js";
import { createChatPanel } from "./src/community/chat-panel.js";
import { createQuests, npcDisplayName, photoAttrs, withSan } from "./src/observations/quests.js";
import { createConversationView } from "./src/characters/conversation-view.js";
import { usePhotoSources, openPhotoZoom } from "./src/observations/photo-zoom.js";
import { warmPhoto, showDetailPhoto } from "./src/walk/walk-photos.js";
import { createWalkGuide } from "./src/walk/walk-guide.js";
import { createTutorial } from "./src/walk/tutorial.js";
import { createWildlife, WILD_TYPES } from "./src/observations/wildlife.js";
import { wildlifeSites } from "./src/observations/wildlife-sites.js";
import { branchPairs } from "./src/observations/birch-perches.js";
import { addPerchBranches } from "./src/world/avenue-birch.js";
import { guideBox } from "./src/games/tag/tag-guides.js";
import { photoWidth } from "./src/games/hunt/hunt-photos.js";
import { createTreeHooks } from "./src/games/tag/tag-motion.js";
import { createWalkMotion } from "./src/walk/walk-motion.js";
import { walkJumpSpeed,walkFall,scanDirection } from "./src/walk/air-tricks.js";
import { createPhoto } from "./src/observations/photo.js";
import { QUEST_EXCLUSIONS, firstQuestHint } from "./src/observations/quest-limit.js";
import { fieldPrint, walkCard, speciesCard } from "./src/observations/field-print.js";
import { createQuiz } from "./src/observations/quiz.js";
import { createShiori } from "./src/shiori/shiori.js";
import { createBirchSky } from "./src/shiori/birch-sky.js";
import { createShioriIntro } from "./src/shiori/shiori-intro.js";
import { createShioriWalk, guidePhoto, NEAR_RADIUS, recallQuestion } from "./src/shiori/shiori-walk.js";
import { createStamps } from "./src/observations/stamps.js";
import { createCampusSpots, SEASON_BULLETINS } from "./src/map/campus-spots.js";
import { createRoofLabels } from "./src/map/roof-labels.js";
import { campusWeek, dailyPhoto } from "./src/community/campus-week.js";
import { createExhibition } from "./src/community/exhibition.js";
import { createDrone } from "./src/map/drone.js";
import { illustration } from "./src/ui/field-art.js";
import { poseArt } from "./src/ui/pose-art.js";
import { choiceKey } from "./src/ui/choice-focus.js";
import { openWalkSave } from "./src/ui/save-panel.js";
import { icon, iconsReady } from "./src/ui/icons.js";
import { BASEMAPS } from "./src/map/bigmap-gl.js";
import {walkMap} from "./src/map/walk-map.js";
import {precisePin,distribution,mapReveal,canApplyAtlasFilter,atlasPauseMessage} from "./src/map/survey.js";
import {chooseMini,district} from "./src/map/districts.js";
import {trailRoute} from "./src/map/trail-route.js";
import {atlasNotes} from "./src/map/atlas-notes.js";
import { locationWatch } from "./src/map/location-watch.js";
import { setupMapKey } from "./src/map/map-key.js";
import { createMarkers } from "./src/observations/markers.js";
import { binoculars, LENS_UNLOCK } from "./src/walk/binoculars.js";
import { photoSource } from "./src/exploration/elements.js";
import { pictureRights } from "./src/exploration/records.js";
import { markerNameRect, markerRank, describePins } from "./src/observations/marker-plan.js";
import { photoEdgeDistance, pickNearbyMarker } from "./src/observations/marker-photo.js";
import { createBundleSheet } from "./src/observations/bundle-sheet.js";
import { createMinimap } from "./src/map/minimap.js";
import { createSpectator } from "./src/community/spectator.js";
import { createSocial } from "./src/community/social.js";
import "./src/ui/keyhelp.js";
import {createWalkDesk} from "./src/ui/walk-desk.js";
import {nextAdvice, guidanceModes} from "./src/ui/walk-information.js";
import { chooseCourse, seasonPrint, scenePrint } from "./src/ui/trail-guide.js";
import { installPaperFeedback } from "./src/ui/paper-feedback.js";
import { guideConfirm } from "./src/walk/guide-confirm.js";
import { createQuickWheel } from "./src/ui/quickwheel.js";
import { createAvatarEditor, unlocksAt } from "./src/characters/avatar-editor.js";
import { product } from "./src/progress/keepsakes.js";
import { clothingArt } from "./src/characters/fitting.js";
import { initDevMode } from "./src/ui/devmode.js";
import { createDevChecks } from "./src/ui/dev-checks.js";
import { createPanelPointer } from "./src/ui/panel-pointer.js";
import { createFeatureMenu } from "./src/ui/feature-menu.js";
import { walkRelay } from "./src/community/relay-url.js";
import { createStudy } from "./src/study/page.js";
import { photoAdviceHTML } from "./src/advice/photo-advice.js";
import { installWalkShortcuts } from "./src/ui/walk-shortcuts.js";
import { createPets } from "./src/pets/index.js";
import { createDiscovery } from "./src/observations/discover.js";
import { loadTrivia } from "./src/observations/trivia.js";
loadTrivia(); // 豆知識（読めなくてもゲームは続ける）
// 開発者モード（devmode.js）: 合言葉の URL を開いた端末だけ、鍵付きのものをすべて使える
const $id = (id) => document.getElementById(id);
const DEV = await initDevMode();
const savedStyle = (() => { try { return localStorage.getItem("avatarStyle"); } catch { return null; } })();
if(savedStyle)prepareOutfit(savedStyle); // 地図を読んでいる間に、前回着た服を用意する。
let devProgressPreview = false;
// ---- 音と見え方の設定（BGM・効果音の音量、画面の明るさ、文字の大きさ）。この端末に覚えておく ----
const uiPrefs = readPreferences(TOUCH);
let graphics = createGraphics(uiPrefs.gfx, uiPrefs.customGraphics, TOUCH);

const saveUiPrefs = () => writeProgress({uiPrefs:JSON.stringify(uiPrefs)});
function guideSetting({guidance,hideWalkInfo}) {
  if(Object.hasOwn(guidanceModes,guidance)) uiPrefs.guidance=guidance;
  if(typeof hideWalkInfo==="boolean") uiPrefs.hideWalkInfo=hideWalkInfo;
  document.documentElement.dataset.guidance=uiPrefs.guidance;
  document.documentElement.toggleAttribute("data-info-away",uiPrefs.hideWalkInfo);
  saveUiPrefs();
}
// 中身が変わったときだけ書き換える（毎回書き換えると、押している最中のボタンが反応しにくくなるため）
const setHTML = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };

// ---------------------------------------------------------------
// 設定
// ---------------------------------------------------------------
const EYE = 1.6;              // 目の高さ (m)
let tag = null, tagSaved = null, raceFlight = 0;
const WALK = 4.5, RUN = 12;   // 速さ (m/s)
const SNEAK_SPEED_FACTOR = 0.35;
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
// 位置の計算を待たずに、独立したデータと木のモデルの転送を進める。
const optionalData = (name, fallback) => fetch(withV("data/" + name + ".json"), { signal: AbortSignal.timeout(8000) })
  .then(r => r.ok ? r.json() : fallback).catch(() => fallback);
// 対戦の受付は地形と森を描く間に読み込む。入力や通信の初期化までにそろえる。
const tagReady = import("./src/games/tag/tag.js").catch(error => ({error}));
let forestAssets = loadWoodlandModels().catch(error => ({error}));
let campusModels = loadCampusLandmarks(withV("./assets/models/landmarks.glb"));
let hallModels = loadHalls(withV("./assets/models/halls.glb"));
const canopyReady = optionalData("canopy", null);
import {loadGroundMap} from "./src/world/campus-map.js";
const campusData=Promise.all([
  loadRequiredData("data/observations.json","生き物の観察データ"),
  loadGroundMap(withV("data/campus-grid.bin"),async()=>{
    const [osm,dem]=await Promise.all([loadRequiredData("data/osm.json","地図データ"),loadRequiredData("data/dem.json","標高データ")]);
    return {osm,dem};
  }),
  loadRequiredData("data/boundary.json","キャンパスの境界データ"),
  optionalData("landcover",{polys:[]}),optionalData("quests",{npcs:[]}),
]);
// 表示に必要なデータが届く間に、3Dの描画環境を準備する。
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !TOUCH || graphics.mode === "high" });
} catch (cause) {
  campusData.catch(() => {});
  throw Object.assign(new Error("WebGL 2", { cause }), {
    startupMessage: "3D描画を開始できませんでした。WebGL 2に対応したブラウザで開き直してください。",
  });
}
const [obsData,{osm,dem},boundary,hints,questConfig]=await campusData;
// 区画の形は OSM の土地利用に合わせ、種類だけを空中写真でなぞった区画から決める
const land = { polys: classifyFields(osm.fields, hints.polys) };
const startupProgress = document.getElementById("startup-progress");
// 読み込みが速い端末でも、重い工程の合間に画面と入力を更新できるようにする。
function nextStage(value, label) {
  startupProgress.value = value;
  document.getElementById("startup-phase").textContent = label;
  return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}
// 表紙で使わない紙面のスタイルは、地図データが届いてから地形づくりと並行で読む。
for (const link of document.querySelectorAll("link[data-walk-sheet]")) link.disabled = false;
await nextStage(1, "道と建物を描いています");

// 経緯度 → ローカル座標 (m)。x=東, z=南（three.js では -z が北）
const bbox = obsData.bbox;
const LON0 = (bbox.west + bbox.east) / 2, LAT0 = (bbox.south + bbox.north) / 2;
const MY = 111320, MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const toXZ = (lon, lat) => [(lon - LON0) * MX, -(lat - LAT0) * MY];

// ---------------------------------------------------------------
// シーン
// ---------------------------------------------------------------
let composer = null, composerRatio = 0, readingTarget = null;
let scenePass, outputPass;
const needsBloom = () => !TOUCH && graphics.settings.bloom;
const readingRatio = full => Math.min(full, Math.sqrt(480000 / (innerWidth*innerHeight)));
let resolutionPending = false, resizePending = false, readingBackground = false;
function setRenderResolution() {
  const full = graphics.pixelRatio(innerWidth, innerHeight, devicePixelRatio, TOUCH);
  // にじみを使う環境では、解像度を落とすのは画面転送前の景色だけ。
  const ratio = readingBackground && !needsBloom() ? readingRatio(full) : full;
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  if (composer && needsBloom() && composerRatio !== full) {
    composer.setPixelRatio(full);
    composerRatio = full;
  }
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
  sun.castShadow = graphics.settings.shadows;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 1400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  // 大きくずらすと、人の脚のような細い物の影が消える。影の1マス（約7cm）の2倍ほどにする
  sun.shadow.normalBias = 0.12;
  // 影の縁は材質側で補間する。曇天や木陰でも地面の色を残す。
  sun.shadow.intensity = .83;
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
const savedTime = typeof savedEnv.time === "string" && Object.hasOwn(TIME_MODES, savedEnv.time) ? savedEnv.time : "fast";
if ((savedTime === "fast") !== (seasonPref === "cycle")) seasonPref = savedTime === "fast" ? "cycle" : seasonPref === "cycle" ? "random" : seasonPref;
// 天気の選び方: auto（移り変わる）/ pick（おまかせで固定）/ 天気の名前（その天気で固定）
let weatherPref = savedEnv.weatherPref === "pick" || savedEnv.weatherPref === "auto" || (typeof savedEnv.weatherPref === "string" && Object.hasOwn(WEATHERS,savedEnv.weatherPref)) ? savedEnv.weatherPref : "auto";
const weatherFromPref = () => (weatherPref === "auto" ? "auto" : weatherPref === "pick" ? randomWeatherFor(env.season) : weatherPref);
env.apply({ season: seasonFromPref(seasonPref), time: savedTime, minuteOfDay: minutesFromClock(savedEnv.clockTime) });
env.apply({ weather: weatherFromPref() });
// 雪は冬だけ: 冬でないのに雪で固定していたら、「おまかせ」（季節に合う天気）に切り替える
function keepSnowInWinter() {
  if (!winterSky(env.sky) || env.season === "winter") return false;
  if (weatherPref !== "auto") weatherPref = "pick";
  env.apply({ weather: weatherFromPref() });
  return true;
}
keepSnowInWinter();

// --- 地面: 地形メッシュ + OSM と傾斜陰影（Hillshade）を描いたテクスチャ ---
const terrain = createTerrain({ dem, toXZ, inside: pointInPoly, roads: osm.roads, widths: ROAD_W, water: osm.water });
const campusGrade = grade(terrain,osm,toXZ);
const { x0: gx0, z0: gz0, x1: gx1, z1: gz1, heightAt } = terrain;
const originalHeightAt = campusGrade?.heightAt ?? heightAt;
const surfaceAt = heightAt;
const landLook = () => (env.settings.season === "all" ? "summer" : env.settings.season);
const surfaces = createSurfaces({ terrain, scene, renderer, toXZ, land, osm, landLook, small: TOUCH });
const { groundGeo, groundTex, groundWinter, groundMesh, roadMesh, pathMesh, drawMapCanvas } = surfaces;

// 地面の絵を縮め、芝を置かない区画だけ透明にする。縁の半透明の部分も葉の色はそのまま。
// 草地（地面のシェーダーと同じ判定。ground.js の grassMask）なら、その色（線形）を返す
let greenPixels = null, greenSize = 0;
function readGreen() {
  greenSize = TOUCH ? 1024 : 2048;
  const c = document.createElement("canvas");
  c.width = c.height = greenSize;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(groundTex.image, 0, 0, greenSize, greenSize);
  // 塗りの境目まで黒くすると、縁の草だけ黒ずんで一列に並んで見える。
  g.globalCompositeOperation = "destination-out";
  g.lineWidth = 3;
  for (const f of land.polys) {
    if (!PLANT_KINDS.includes(f.kind)) continue;
    g.beginPath();
    f.pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"](((x - gx0) / (gx1 - gx0)) * greenSize, ((z - gz0) / (gz1 - gz0)) * greenSize); });
    g.closePath(); g.fill(); g.stroke();
  }
  // 地面と別に描く道は、草がはみ出さないように帯より広く除く。
  g.lineCap = g.lineJoin = "round";
  for (const r of osm.roads) {
    g.lineWidth = ((roadWidth(r) * 1.04 + 0.8) / (gx1 - gx0)) * greenSize;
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
  if (greenPixels[o + 3] < 128) return null;
  const r = srgbToLinear[greenPixels[o]], g = srgbToLinear[greenPixels[o + 1]], b = srgbToLinear[greenPixels[o + 2]];
  if (grassMask(r, g, b) < 0.5) return null;
  greenRgb[0] = r; greenRgb[1] = g; greenRgb[2] = b;
  return greenRgb;
};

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
// 大学の敷地（iNaturalist の place の範囲）
const campusPolys = (boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates)
  .map((poly) => poly[0].map(([lon, lat]) => toXZ(lon, lat)));
const inCampus = (x, z) => campusPolys.some((p) => pointInPoly(x, z, p));

// 建物は 1 つのジオメトリにまとめて描く（8000 棟以上あるため）
const nearRoad = roadClearance(osm.roads, ROAD_W, toXZ);
let finish = createBuildingFinish(heightAt, osm.buildings, nearRoad, toXZ);
finish.railings(osm.roads);
const architecture = buildingMaterials(env.skyLight);
campusModels = await campusModels;
hallModels = await hallModels;
const {roofScreens, roofEye, roofPoint} = prepareRoofs(architecture);
let onRoofLine = false;
let layout = campusLayout(osm,toXZ,heightAt,hallModels,campusGrade);
let halls = layout.halls;
const {roofHeight, parts:surveyParts} = layout;
const courtShrubs=placeHalls(scene,hallModels,architecture.landmarks,layout.existing,heightAt);
const {hasParts,partsMaxH}=buildingParts(osm,toXZ);
// 大学公式の施設写真をもとに、中央館の連続窓と本館の独立した窓を描き分ける。
// https://www.rakuno.ac.jp/outline/initiatives/facility.html
const landmarkFacades = {
  中央館: { wall: "#cba389", roof: "#6f9888", frame: "#423d39", glass: "#5f7b86", rows: 10, bay: 9.5, width: 0.79, panes: 5 },
  酪農学園本館: { wall: "#bd8678", roof: "#9e8178", frame: "#e1ded1", glass: "#64777b", rows: 4, bay: 5.5, width: 0.55, panes: 2, porch: true },
};
const facadeMaterial = architecture.landmarks;
const windowPanels = new Map();
const mainHall = osm.buildings.find((building) => building.name === "酪農学園本館" && !building.part);
const mainHallOutline = mainHall?.pts.map(([lon, lat]) => toXZ(lon, lat));
const facesRoute12 = (nx, nz) => nx < -0.45 && nz < -0.55;

function addCentralEntranceAndSign(front, base, height) {
  const { x, z, width, angle } = front;
  const facade = new THREE.Group();
  facade.name = "中央館 国道側正面";
  facade.position.set(x, base, z);
  facade.rotation.y = angle;
  const parts = [];
  const style = landmarkFacades.中央館;
  function box(x, y, z, w, h, d, color, roomX) {
    const geometry = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    const tint = new THREE.Color(color);
    for (let i = 0; i < geometry.attributes.position.count; i++) tint.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    windowLight(geometry, roomX != null, roomX ?? x, y, z);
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
      box(px, y + (brickSill ? tall * 0.14 : 0), 0.082, pane - 0.11, tall * (brickSill ? 0.65 : 0.91), 0.028, glass, cx);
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
    box(side * door * 0.25, ground + 1.26, 0.256, door * 0.47, 2.40, 0.028, "#597078", 0);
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
  function panel(x, y, z, width, tall, angle, color, offset = 0) {
    const geometry = new THREE.PlaneGeometry(width, tall);
    geometry.rotateY(angle).translate(x, y, z);
    const colors = new Float32Array(12);
    for (let i = 0; i < 4; i++) color.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    windowLight(geometry,color === glassColor,x-offset*Math.cos(angle),y,z+offset*Math.sin(angle));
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
    const tower = name === "中央館";
    const width = bayWidth * style.width, tall = tower ? 2.05 : floor * 0.56;
    const paneWidth = width / style.panes;
    for (let bay = 0; bay < bays; bay++) {
      const along = (bay + 0.5) * bayWidth;
      const x=ax + dx*along, z=az + dz*along;
      // 上り坂の側面では、左右の端が地中に入る窓を省く。階高は正面とそろえる。
      const threshold = Math.max(heightAt(x,z),heightAt(x-dx*width/2,z-dz*width/2),
        heightAt(x+dx*width/2,z+dz*width/2)) + tall*.5 + .15;
      for (let row = 0; row < rows; row++) {
        const y = base + (tower ? 1.525 + (height-7.2)/8 * row : floor * (row + 1));
        if (y < threshold) continue;
        panel(x + nx * 0.035, y, z + nz * 0.035, width, tall, angle, frameColor);
        for (let pane = 0; pane < style.panes; pane++) {
          const at = along + (pane + 0.5) * paneWidth - width / 2;
          panel(ax + dx * at + nx * 0.045, y, az + dz * at + nz * 0.045, paneWidth - 0.09, tall - 0.14, angle, glassColor, side*(along-at));
        }
      }
    }
  }
  if (frontWidth > 0) addCentralEntranceAndSign({
    x: frontX / frontWidth, z: frontZ / frontWidth, width: frontWidth, angle: frontAngle,
  }, base, height + CENTRAL_ROOF_OPENING);
}
for (const [buildingIndex,b] of osm.buildings.entries()) {
  const pts = b.pts.map(([lon, lat]) => toXZ(lon, lat));
  if (pts.length < 4) continue;
  const hall = halls.custom.get(b);
  // 外形を省く建物も、名前と位置（ラベル・「〇〇付近」・スタート地点）には使う
  if (!b.part && hasParts(pts)) {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const fp = { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), name: b.name, kind: b.kind, solid: false };
    fp.cx = (fp.minX + fp.maxX) / 2; fp.cz = (fp.minZ + fp.maxZ) / 2;
    fp.campus = inCampus(fp.cx, fp.cz);
    buildingFootprints.push(fp);
    if (b.name && fp.campus) {
      let base = Infinity;
      for (const [x, z] of pts) base = Math.min(base, heightAt(x, z));
      const s = makeLabel(b.name);
      s.position.set(fp.cx, (hall?.labelY ?? (halls.floors.get(b) ?? base) + (partsMaxH(pts) || b.height || DEFAULT_BUILDING_H)) + 5, fp.cz);
      scene.add(s); labelSprites.push(s);
    }
    continue;
  }
  const shape=campusStructure(b,pts,halls,inCampus,originalHeightAt);
  const {fp,low,base,highest,totalHeight,h,minH}=shape;
  const surveyReplace=layout.register(buildingIndex,b,pts,shape);
  buildingFootprints.push(fp);
  // 本館は地図上で複数棟に分かれているため、外周内の部位にも同じ外壁を使う。
  const landmarkName = b.part && mainHallOutline && pointInPoly(fp.cx, fp.cz, mainHallOutline)
    ? mainHall.name : b.name;
  const landmark = landmarkFacades[landmarkName];
  // 門、塔、建設中の棟は地図の輪郭と判定を保ち、外見だけ専用モデルで描く。
  const gallery = !surveyReplace && b.gallery && placeGallery(scene,hallModels?.galleryBay,architecture.landmarks,pts,base+minH,finish.supports);
  if (!surveyReplace && !gallery && !hall?.top && (!campusModels || (b.kind !== "gatepost" && b.name !== "希望の塔" && !barnFrame(fp)))) {
    finish.paint(fp, base, highest, minH, landmark, halls.areas.get(b), low);
    if (fp.solid && !hall && !b.part && !landmark) roofScreens.add(fp);
  }
  if (!surveyReplace && landmark) addLandmarkWindows(landmarkName, pts, base + minH, h - minH, landmark);
  if (b.name && fp.campus) {
    const s = makeLabel(b.name);
    s.position.set(fp.cx, (hall?.labelY ?? base + totalHeight) + 5, fp.cz);
    scene.add(s); labelSprites.push(s);
  }
}
buildingFootprints.push(...halls.caps);
const roofLabels = TOUCH ? createRoofLabels(labelSprites) : null;
hallModels = null;
halls = null;
const buildingMesh = new THREE.Mesh(mergeGeometries([finish.geometry(),finish.trim()].filter(Boolean)), architecture.walls);
finish = null;
scene.add(buildingMesh);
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

const {insideBuilding,buildingsAt,nearPassage,cellAt}=buildingSpace(osm,toXZ,buildingFootprints);
// ---- 屋上も地面として扱う ----
let siteSurvey = null;
const STEP = 0.6; // この高さまでの段差は上れる (m)
// 足元の高さ feetY から見た地面: 標高と、足元より下にある屋上のうち高いほう
function groundAt(x, z, feetY = -Infinity) {
  let g = heightAt(x, z);
  for (const f of buildingsAt(x, z)) {
    const roof = roofHeight(f, x, z);
    if (roof <= feetY + STEP && roof > g) g = roof;
  }
  return siteSurvey ? siteSurvey.surface(x,z,feetY,g) : g;
}
// 足元が feetY のとき (x, z) へ進めないか（屋上より低い所で建物の壁にぶつかる）
const blockedAt = (x, z, feetY) =>
  (buildingsAt(x, z).some((f) => roofHeight(f, x, z) > feetY + STEP) && !nearPassage(x, z)) ||
  !!siteSurvey?.blocked(x,z,feetY);
// 点 (x, y, z) が建物の中か（高さも見る）
const insideBuilding3D = (x, y, z) =>
  cellAt(x,z).some(
    (f) => x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ && y < roofHeight(f,x,z) + 0.3 && pointInPoly(x, z, f.pts)
  );

// ---------------------------------------------------------------
// 白樺並木（大学のシンボル）。国道12号側の入口から本館の前へ続く道の両側に植える
// 道の位置は OSM の way 344951870。並木の木は 2025〜2033年に順に植え替えている（2026年にはライラックも植樹）
// ---------------------------------------------------------------
// 白樺並木の道（国道12号側 → 本館側）
const {birches, lamps} = (() => {
  const common = {scene,avenue:AVENUE,nearRoad,toXZ,heightAt,insideBuilding};
  const birches = createBirchAvenue({...common, models:campusModels});
  const trees = [...birches.spots,...birches.saplings,...birches.planes,...birches.lilacs];
  const lamps = createStreetLamps({...common,osm,roadWidths:ROAD_W,inCampus,trees,survey:!!campusGrade});
  return {birches, lamps};
})();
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
const makeBlocked = () => {
  const RES = 2;
  const W = Math.ceil((gx1 - gx0) / RES), H = Math.ceil((gz1 - gz0) / RES);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  const path = (pts) => { g.beginPath(); pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"]((x - gx0) / RES, (z - gz0) / RES); }); };
  g.fillStyle = g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round";
  const fill = f => { path(f.pts); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); };
  for (const f of [...osm.water, ...osm.buildings, ...grounds, ...parkingLots]) fill(f);
  for (const f of osm.seats ?? []) fill(f);
  for (const f of osm.waterways) if (openDitch(f)) {
    path(f.pts);
    g.lineWidth=DITCH_WIDTH/RES;
    g.stroke();
  }
  for (const r of osm.roads) {
    if (r.plaza) { fill(r); continue; }
    path(r.pts); g.lineWidth = (roadWidth(r) + 2) / RES; g.stroke();
  }
  // 道や建物は一度だけ描く。1画素に「常に除外」「林だけ除外」の2種類の判定を収める。
  const cells = new Uint8Array(W * H);
  function mark(mask) {
    const rgba = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < cells.length; ++i) if (rgba[i * 4 + 3]) cells[i] |= mask;
  }
  mark(1);
  for (const wood of osm.woods) fill(wood);
  mark(2);
  c.width = c.height = 1;
  return mask => (x, z) => {
    const i = Math.floor((x - gx0) / RES), j = Math.floor((z - gz0) / RES);
    return i < 0 || j < 0 || i >= W || j >= H || (cells[j * W + i] & mask) !== 0;
  };
};
// 芝の短い草だけは林の中にも置く。
const blockedMask = makeBlocked();
const blocked = blockedMask(2), blockedLawn = blockedMask(1);
const chapelSeats = campusModels?.stoneSeat ? seatRows(osm.seats,toXZ) : [];
placeLandmarks({
  scene, models: campusModels, toXZ, heightAt, material: facadeMaterial,
  seats: chapelSeats,
  tower: buildingFootprints.find(fp => fp.name === "希望の塔"),
  barn: buildingFootprints.find(barnFrame),
  hasGate: buildingFootprints.filter(fp => fp.kind === "gatepost").length === 2,
  clear: (x,z) => greenAt(x,z) && !insideBuilding(x,z),
});
campusModels = null;
await nextStage(2, "木や草を植えています");
const canopy = await canopyReady;
// 衛星データを取得できなかったときだけ、仮の混交林を描く。
const coverAt = coniferLookup(canopy, toXZ);
const isConifer = coverAt ?? ((x, z) => Math.sin(x / 23) + Math.cos(z / 31) > 0.6);
const woodland = await createWoodland({
  forestAssets,
  scene, osm, toXZ, heightAt, pointInPoly, blocked: blockedLawn, touch: TOUCH, inCampus,
  avenue: AVENUE, plantBirches: birches.plantBirches, canopy: coverAt ? canopy : null, fields: land.polys, isConifer,
})
  .catch((error) => { console.warn("森のモデルを読み込めなかったので、従来の木を表示します。", error); return null; });
// モデルから木の部品を取り出したので、読み込みに使った元のシーンは手放す。
forestAssets = null;
const forest = createForest({ scene, osm, toXZ, heightAt, pointInPoly, insideBuilding, isConifer, replaced: woodland?.replaces });
const groundLight = addGroundLight({
  seats: chapelSeats, shrubs:courtShrubs,
  surfaces, campus: campusPolys, footprints: buildingFootprints, forest, birches, woodland, lamps, small: TOUCH,
});
const {decks:deckInfo,survey:builtCampus}=addCampusScenery({
  sunShadow:sun.shadow,
  scene,osm,toXZ,heightAt,birches,lamps,architecture,terrain,landLook,roadMesh,pathMesh,groundMesh,groundLight,woodland,
},layout);
siteSurvey=builtCampus;
layout=null;
const waters = createWaterSurfaces({ scene, terrain, osm, toXZ, inCampus, groundLight, sky: env.skyLight });
const updateBirches = () => {
  forest.update(env.settings.season, env.weather);
  woodland?.update(env.settings.season, env.weather);
  birches.update(env.settings.season, env.weather);
  waters.update(env.settings.season, env.weather);
};
updateBirches();
const veg = createVegetation({
  scene, heightAt: surfaceAt, blocked, blockedLawn: (x, z) => blockedLawn(x, z) || woodland?.sasaAt(x, z) || deckInfo.underDeck(x,z), greenAt,
  polys: land.polys.map((f) => ({ kind: f.kind, pts: f.pts.map(([lon, lat]) => toXZ(lon, lat)) })),
  // 芝の短い草: スマホは範囲を狭く、間隔を広くして数を減らす
  lawn: TOUCH ? { radius: 16, spacing: 0.52, move: 4 } : { radius: 23, spacing: 0.39, move: 5 },
});
veg.setSeason(landLook());
veg.setVisible(graphics.settings.grass);
const wayside = createWayside({
  scene, heightAt, greenAt, meadowAt: veg.meadowAt, blocked: (x,z)=>blockedLawn(x,z)||deckInfo.underDeck(x,z), small: TOUCH, trees: groundLight.underLeaves,
});
let prints;
const cullSurfaces = createViewCulling([groundMesh, roadMesh, pathMesh, buildingMesh]);
// 同じ素材を使う草木は代表の一つで十分。compile の走査にだけ使い、親や形は変えない。
function prepareScenery(actors = false) {
  const sample = new THREE.Group(), materials = new Set();
  scene.traverseVisible(object => {
    if (!object.isMesh && !(actors && (object.isSprite || object.isPoints || object.isLine))) return;
    if (!object.material || materials.has(object.material)) return;
    materials.add(object.material);
    sample.children.push(object);
  });
  renderer.compile(sample, camera, scene);
}
// 人物や写真を用意する間に、表紙から見える地面・建物・樹木の描画プログラムを並列で用意する。
const parallelShaders = renderer.extensions.has("KHR_parallel_shader_compile");
if (parallelShaders) prepareScenery();
const tagModule = await tagReady;
if (tagModule.error) throw tagModule.error;
const { createTag } = tagModule;
await nextStage(3, "散歩の支度をしています");
const npcView = createViewFrustum();
const shadowReach = () => sun.castShadow ? sun.shadow.camera.right * 2 + 40 : 0;
const footShade = addFootShade(scene, heightAt, groundAt);
// カメラの行列が確定した後、描画リストを作る前に更新する。撮影時も同じ範囲を使う。
const walkLens = camera;
scene.onBeforeRender = (_renderer, scene, camera) => {
  siteSurvey?.updateDistance(camera);
  const walking = treeSight.value>9 && camera===walkLens && !scenery && !drone.active && !photo.panelOpen &&
    !conversation.active && !tag.playing && !lens.active && !isBird() && !riding && avatar.visible;
  roofEye.value.w = 0;
  if (walking && onRoofLine && viewMode===1) {
    roofPoint.set(player.x,feetY()+1.04,player.z).applyMatrix4(camera.matrixWorldInverse);
    if (roofPoint.z < -5) roofEye.value.set(roofPoint.x,roofPoint.y,roofPoint.z,1);
  }
  siteSurvey?.deckCover?.trail(camera,player,walking?feetY():0,walking?treeSight.value:0);
  const eye = camera.position;
  env.setElevation(eye.y - heightAt(eye.x, eye.z));
  architecture.update(env.night, landLook() === "winter");
  groundLight.update(sun, landLook() === "winter", env.rain, env.night, env.skyLight.uTime.value);
  wayside(camera, landLook(), !graphics.settings.grass);
  footShade(camera, sun);
  surfaces.setFlatCrops(!graphics.settings.grass);
  const shadowRadius = shadowReach();
  const frustum = cullSurfaces(camera, scene.fog?.far ?? camera.far, sun.target.position, shadowRadius);
  // 双眼鏡や空撮では、視界内と太陽から見た影の範囲が大きく異なる。
  if (shadowRadius) sun.shadow.updateMatrices(sun);
  const lightView = shadowRadius ? sun.shadow.getFrustum() : null;
  forest.cull(frustum, camera, lightView);
  birches.cull(frustum, camera, lightView);
  woodland?.cull(frustum, camera, lightView);
  veg.cull(frustum, camera.position, graphics.mode==="auto" && graphics.scale<=70 && camera===walkLens &&
    !tag?.busy && !photo.panelOpen && !lens?.active && !drone.active && !scenery);
};
function updateLand() {
  const season = landLook(), winter = season === "winter";
  surfaces.setSeason(season);
  siteSurvey?.update(season);
  if (!winter) prints?.clear();
  readGreen();
  veg.setSeason(season);
}

// ---------------------------------------------------------------
// 生き物の目印（markers.js）
// ---------------------------------------------------------------
const markers = createMarkers({
  touch: TOUCH,
  scene, camera, obsData, GROUPS, groupOf, toXZ, heightAt, insideBuilding, buildingsAt, env, SEASONS, recordSeason: () => recordSeason(),
  openFilters:openWalkPanel, closeFilters:panelClosed,
  showToast: (...a) => showToast(...a), player: () => player, onRebuild: () => minimap.drawBase(),
  bounds: [gx0, gz0, gx1, gz1],
});
const allObs = markers.all, hiddenCount = markers.hiddenCount, rebuildMarkers = markers.rebuild, updatePhotos = markers.updatePhotos, setPhotoMode = markers.setPhotoMode;
usePhotoSources(allObs, o => photoSource(o, t("写真")));
createParking({
  scene, terrain: groundGeo, toXZ, surfaceAt,
  shadeParking: groundLight.shadeParking,
  keepClear: [...lamps.spots, ...allObs.map(o => [o.x, o.z])],
});

// ---------------------------------------------------------------
// ミニマップ（minimap.js）
// ---------------------------------------------------------------
const minimap = createMinimap({
  canvas: document.getElementById("minimap"), drawMapCanvas, campusPolys, GROUPS, bounds: [gx0, gz0, gx1, gz1],
  visible: () => markers.visible, quests: () => quests, net: () => net, pins: () => allPins(),
  state:markers.state,ranges:()=>mapDistribution().ranges,
  signs: () => mapSigns,
  walkTarget: () => walkStop(),
  walkPath: () => roadGuide.current?.remaining||currentWalkCourse()?.path,
});

// ---------------------------------------------------------------
// 操作
// ---------------------------------------------------------------
// スマホ・タブレット（指で操作する端末）はタッチ操作にする。PC でも URL に ?touch=1 を付ければ試せる
// 判定は device.js（タッチ画面つきの PC は PC の操作にする。スタート画面で切り替えられる）
document.body.classList.toggle("touch", TOUCH);

// 「顔の向き」はカメラと別に持つ（head）。カメラは視点に合わせて、毎フレーム head から位置と向きを決める
const firstWalk = createShioriWalk({
  event: new URLSearchParams(location.search).get("event") === "campus",
  classroom: new URLSearchParams(location.search).get("class") === "1",
  obs: allObs, count: () => quests.bookCount(), known: name => quests.inBook(name), helped: () => quests.doneTotal() > 0,
  preview: () => devProgressPreview,
});
const head = new THREE.Object3D();
const controls = new PointerLockControls(head, document.body);
const walkView = createWalkView(uiPrefs, TOUCH, () => motionPreference.matches);
const useWalkView = () => !tag?.busy && !drone.active && !obsPreview;
const freeWalkPointer = () => NO_POINTER_LOCK || uiPrefs.cameraInput !== "lock";
// 真上・真下ちょうどを向くと左右の向き（コンパス）が決まらなくなるので、少し手前で止める
controls.minPolarAngle = 0.15;
controls.maxPolarAngle = Math.PI - 0.15;
const startEl = document.getElementById("start");
const playBtn = document.getElementById("play");
const bgm = createBgm();
const musicPicker = setupMusicPicker(saveBgmChoice);
let personalMusic = false, soundStarted = false;
try { personalMusic = localStorage.getItem("walk-audio-mode")==="personal"; } catch {}
const audioModes = [...document.querySelectorAll(".audio-mode")];
function syncAudioMode() {
  for (const box of audioModes) {
    for (const b of box.querySelectorAll("button")) {
      b.setAttribute("aria-pressed",String((b.value==="personal")===personalMusic));
    }
    box.querySelector("small").textContent=personalMusic?"BGMはオフ。効果音は設定で調整できます":"BGMと効果音は設定どおり";
  }
  musicPicker.disable(personalMusic);
  document.getElementById("pref-bgm").disabled=personalMusic;
}
function startSound() {
  soundStarted=true;
  bgm.setEnabled(!personalMusic);
  enableGameAudio(true, personalMusic);
  if (!personalMusic) bgm.start();
  else {
    try { activateAudio(); } catch { /* 音を出せない端末でも散歩は続ける */ }
  }
}
function chooseSound(own) {
  personalMusic=own;
  writeProgress({"walk-audio-mode":own?"personal":"game"});
  if(soundStarted)startSound();
  syncAudioMode();
  showBgmState();
}
for(const box of audioModes){
  box.innerHTML=`<div><button type="button" value="game">${icon("sound")}<span>ゲームの音</span></button>
    <button type="button" value="personal">${icon("whistle")}<span>自分の音楽</span></button></div><small></small>`;
  for(const b of box.querySelectorAll("button")) b.onclick=()=>chooseSound(b.value==="personal");
}
syncAudioMode();
const audioResume = document.getElementById("audio-resume");
audioResume.onclick = startSound;
function checkAudio() {
  const audible = uiPrefs.sfx > 0 || (!personalMusic && uiPrefs.bgm > 0 && musicPicker.value !== "off");
  const show = soundStarted && audible && audioPaused() && startupEl.hidden;
  if (show) {
    const layer = document.querySelector("#shiori-intro[open]") || document.body;
    if (audioResume.parentElement !== layer) layer.append(audioResume);
  }
  if (show === audioResume.hidden) audioResume.hidden = !show;
}
const syncMiniSize = setupReadingSettings(uiPrefs, {
  noPointerLock: NO_POINTER_LOCK,
  save: saveUiPrefs,
  miniSizeChanged(size) {
    if (TOUCH && size!=="off" && quests.atlas.data.mini==="off") quests.atlas.set({mini:"auto"});
  },
  sound() {
    bgm.setLevel(uiPrefs.bgm / 100);
    setSfxVolume(uiPrefs.sfx / 100);
    renderer.toneMappingExposure = 1.05 * (uiPrefs.bright / 100);
  },
  resetGraphics() {
    graphics = createGraphics("auto", null, TOUCH);
    applyGraphics();
  },
});
// BGM のオン・オフのボタン（スマホの「…」の中）。オフにする前の選び方を覚えておき、オンに戻すとそれに戻す
const bgmBtn = document.getElementById("t-bgm");
let bgmBefore = "auto";
try { bgmBefore = validChoice(localStorage.getItem("rakuno-bgm-before")); } catch {}
if (bgmBefore === "off") bgmBefore = "auto";
function showBgmState() {
  const off = personalMusic || musicPicker.value === "off";
  if (!bgmBtn) return;
  bgmBtn.disabled=personalMusic;
  setHTML(bgmBtn, icon(off ? "mute" : "sound"));
  bgmBtn.setAttribute("aria-label", off ? "BGM を鳴らす" : "BGM を止める");
  const label = bgmBtn.parentElement?.querySelector("small");
  if (label) label.textContent = off ? "BGM オフ" : "BGM";
}
function saveBgmChoice() {
  const choice = {"rakuno-bgm-choice":musicPicker.value};
  if (musicPicker.value !== "off") choice["rakuno-bgm-before"] = bgmBefore = musicPicker.value;
  writeProgress(choice);

  showBgmState();
}
if (bgmBtn) bgmBtn.onclick = () => {
  musicPicker.select(musicPicker.value === "off" ? bgmBefore : "off");
  saveBgmChoice();
  showToast(musicPicker.value === "off" ? "BGM を止めました" : "BGM を鳴らします", 1600);
};
setTimeout(showBgmState, 0);
let touchPlaying = false;
// Esc をブラウザが先に受け取ってマウスの固定を外した場合も、写真だけを閉じる。
let photoCursor = false;
let photoEscapeAt = -Infinity, talkEscapeAt = -Infinity;
// 全画面の散歩中だけ短い Esc をゲームで扱う。窓ごとの再固定を避ける。
let escapeRequested = false;
function syncWalkEscape() {
  // ブラウザが固定を外した間も、開いた窓にはゲームと同じ形のカーソルを出す。
  document.body.classList.toggle("free-pointer", !TOUCH && !document.pointerLockElement);
  if (TOUCH || !navigator.keyboard?.lock) return;
  const wanted = !!document.fullscreenElement && !!document.pointerLockElement;
  if (wanted === escapeRequested) return;
  escapeRequested = wanted;
  if (wanted) navigator.keyboard.lock(["Escape"]).catch(() => { escapeRequested = false; });
  else navigator.keyboard.unlock();
}
document.addEventListener("fullscreenchange", syncWalkEscape);
document.addEventListener("pointerlockchange", syncWalkEscape);
let viewMode = 1, lastGroundView = 1, zoom = 1; // はじめは3人称（自分の姿が見える）。1人称へは視点ボタンで切り替える
let lens=null;
let gestureViewBack = null; // 1人称のままジェスチャーを始めたとき、終わったら1人称に戻す
const isBird = () => viewMode === 3;
// 一時停止で開いたときは、戻るボタンを見出しのすぐ下に出す（下まで送らずに押せるように）
let pauseOrigin = null;
let isolatedFold = null;
function clearPauseDetail() {
  if (!isolatedFold) return;
  isolatedFold.open = false;
  isolatedFold.classList.remove("pause-current");
  delete startEl.dataset.detail;
  isolatedFold = null;
}
// 散歩メニューからは選んだ設定へ直行する。入力欄は一時停止・散歩の準備と共有。
function openPauseDetail(kind, back) {
  pause();
  pauseOrigin = back;
  isolatedFold = kind === "online" ? onlineHome : settings;
  startEl.dataset.detail = kind;
  startEl.querySelector("#pause-heading").textContent = kind === "online" ? "オンライン設定" : "ゲーム設定";
  isolatedFold.classList.add("pause-current");
  isolatedFold.open = true;
  const focus = kind === "online" ? onlineChk.disabled ? nameInput : onlineChk :
    settings.querySelector('[role="tab"][aria-selected="true"]');
  focus?.focus({preventScroll:true});
  startEl.querySelector(".card").scrollTop = 0;
}
function pause() {
  if (TOUCH) touchPlaying = false;
  if (autoMove) setAutoMove(0);
  pauseLegend();
  lens?.close();
  pauseOrigin=null;
  clearWalkLock();
  if (useWalkView() && !autoWalk && !flying()) clearPanelInput();
  else cancelWalkActions();
  photoCursor = ctrlFree = false;
  ctrlHint.hidden = true;
  closeWalkDetail();
  clearPauseDetail();
  startEl.querySelector("#pause-heading").textContent = "一時停止";
  startEl.classList.add("paused");
  startEl.classList.remove("hidden"); playBtn.textContent = "散歩をつづける";
  updateSignposts();
  startEl.querySelector(".card").scrollTop = 0;
  // unlock の通知中は controls.isLocked がまだ true。固定が残るときだけ丸いカーソルを使う。
  if (document.pointerLockElement === document.body) panelOpened();
  playBtn.focus({ preventScroll: true });
}
document.getElementById("return-to-title").onclick = async () => {
  if (await askConfirm(confirmCopy("returnToTitle"))) location.reload();
};
// 準備の案内と一時停止の近道を同じ進捗から作る。
const resumeLine = document.getElementById("resume-line");
function updateResumeLine() {
  const job = quests.resumeJob();
  resumeLine.hidden = !job;
  if (!job) return;
  resumeLine.dataset.place = job.place;
  resumeLine.innerHTML = `${illustration(job.place==="journal"?"quest":"boot")}
    <span><b>${job.place==="journal"?"クエストの続き":"見に行くリスト"}</b><span></span></span>
    <i aria-hidden="true">›</i>`;
  resumeLine.querySelector("span span").textContent = job.what || job.text;
}
new MutationObserver(updateResumeLine).observe(startEl, { attributes: true, attributeFilter: ["class"] });
setTimeout(updateResumeLine, 0);
// 固定の失敗は、端末によってイベント、Promise の拒否、応答なしのいずれにもなる。
// 散歩を開始したつもりで視点だけが止まらないように、次のクリックで再試行する。
let lockTimer = null;
let windowAway = false;
const walkInBackground = () => windowAway || document.hidden || !document.hasFocus();
function releaseWalkLock() {
  clearWalkLock();
  if (document.pointerLockElement === document.body) document.exitPointerLock();
}
const lockHelp = "景色をクリックするか、移動キーを押して視点を固定してください";
function clearWalkLock() {
  clearTimeout(lockTimer);
  lockTimer = null;
}
function walkLockFailed() {
  clearWalkLock();
  if (TOUCH || document.pointerLockElement || tag.busy || uiFree || ctrlFree || isBird()) return;
  startEl.classList.add("hidden");
  photoCursor = true;
  putToast(lockHelp, 4800);
}
function requestWalkLock() {
  if (TOUCH || document.pointerLockElement || lockTimer !== null) return;
  // PCの初期値はマウス固定。固定しない設定と自動試遊ではブラウザに固定を求めない。
  if (freeWalkPointer()) {
    startEl.classList.add("hidden");
    photoCursor = !uiFree && !ctrlFree;
    syncWalkEscape();
    return;
  }
  if (walkInBackground()) return;
  const attempt = lockTimer = setTimeout(walkLockFailed, 1500);
  const failed = () => { if (lockTimer === attempt) walkLockFailed(); };
  try {
    // 固定が成功すると、視点操作側が pointerlockchange を受け取る。
    document.body.requestPointerLock()?.catch(failed);
  } catch { failed(); }
}
let exhibitNewsChecked = false, startedOnline = false;
function previousPause(){
  const back=pauseOrigin;
  if(!back)return playBtn.click();
  pauseOrigin=null;
  startEl.classList.add("hidden");
  clearPauseDetail();
  if(TOUCH)touchPlaying=true;
  back();
}
startEl.querySelector(".paper-prev").onclick=()=>helpFold.open ? foldConfirm.ask(()=>{
  helpFold.open=false;
  previousPause();
},"help") : previousPause();
startEl.querySelector("h1 [aria-label]").onclick=()=>playBtn.click();
playBtn.onclick = () => {
  clearPauseDetail();
  pauseOrigin=null;
  startSound();
  if (!walkAutoChoice.checked && firstWalk.first && !startedOnline && !tutorial.running) {
    startEl.classList.add("hidden");
    intro.start();
    bgm.update(env.settings.season, env.weather, env.hour, true, musicPicker.value, true);
    return;
  }
  if (TOUCH) { touchPlaying = true; startEl.classList.add("hidden"); }
  else if (controls.isLocked) { startEl.classList.add("hidden"); panelClosed(); }
  else requestWalkLock();
  // 自分の企画展への反応が増えていたら知らせる（遊び始めて少ししてから、1回だけ）
  if (!exhibitNewsChecked) { exhibitNewsChecked = true; setTimeout(() => exhibition.checkNews().catch(() => {}), 4000); }
  // はじめて遊ぶときは、操作の練習（チュートリアル）を出す
  if (!walkAutoChoice.checked && !tutorial.seen && !tutorial.running && !practice.active && !firstWalk.classMode &&
      firstWalk.legacy && !["free","known"].includes(uiPrefs.guidance)) tutorial.start();
};
controls.addEventListener("lock", () => {
  // 固定の要求と、ブラウザからの許可の間に別のアプリへ移った場合。
  if (walkInBackground() || freeWalkPointer()) { releaseWalkLock(); return; }
  clearWalkLock();
  if (toastNow?.text === lockHelp) hideToast();
  photoCursor = false;
  ctrlFree = false;
  ctrlHint.hidden = true;
  photoEscapeAt = -Infinity;
  startEl.classList.add("hidden");
  // 再開時は一時停止の操作を終え、固定を待つ間に開いた会話にはカーソルを戻す。
  if (!TOUCH) {
    uiFree = !!readingPanel();
    if (!uiFree) stopAim();
    else if (!pointer.position) beginAim();
  }
});
addEventListener("blur", () => { windowAway = true; });
addEventListener("focus", () => { windowAway = false; });
controls.addEventListener("unlock", () => {
  clearWalkLock();
  // Esc がゲームに届く前にブラウザが視点の固定を外した場合も、一覧だけ閉じる。
  if (featureMenu?.active && !windowAway && document.hasFocus()) {
    uiFree = false;
    photoCursor = true;
    featureMenu.close();
    return;
  }
  if(lens?.close()) {
    photoCursor=true;
    showToast("景色をクリックすると、また見回せます",1800);
    return;
  }
  if (tag?.playing) {
    // ウィンドウの切り替えを試合の退出操作として扱わない。
    if (windowAway || document.hidden || !document.hasFocus()) return;
    // 会話中の Esc を退出操作と兼ねない。ブラウザによって固定解除とキーの到着順が違う。
    if (tag.typing) {
      talkEscapeAt = performance.now();
      tag.closeTalk();
      return;
    }
    if (performance.now() - talkEscapeAt < 250) return;
    // ブラウザが Esc で固定を解除しても、まだ試合は終えない。
    if (!confirming()) tag.quit();
    return;
  }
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
  if (freeWalkPointer() || walkInBackground()) return;
  if (lockTimer !== null) walkLockFailed();
  else if (photoCursor) return;
  else if (!tag?.busy && !TOUCH && !uiFree && !ctrlFree) pause();
});
const isActive = () => !playBtn.disabled && startEl.classList.contains("hidden") && (controls.isLocked || isBird() || touchPlaying || ctrlFree || uiFree || photoCursor);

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
// 初めての散歩は白いTシャツと紺のパンツ。学類ごとのおすすめや保存済みの服は変えない。
const firstOutfit = encodeLook(AVATAR_KEYS[0], { outfit: 0, top: 1, pants: 0, hairC: 1 });
let avatar = makePerson(savedStyle || (firstWalk.first ? firstOutfit : AVATAR_KEYS[0]));
scene.add(avatar);
function replaceAvatar(id) {
  const old = avatar;
  avatar = makePerson(id);
  avatar.position.copy(old.position); avatar.rotation.copy(old.rotation); avatar.visible = old.visible;
  avatar.userData.gesture=old.userData.gesture;
  scene.remove(old);
  disposeModel(old);
  scene.add(avatar);
}
function setAvatarStyle(id, announce = false) {
  const previous=avatar.userData.style;
  replaceAvatar(id);
  const { base } = avatar.userData;
  id = avatar.userData.style;
  writeProgress({["avatarStyle"]:id});
  if(id!==previous)quests.stampAction("outfit");
  if (announce) showToast(`アバター: ${AVATAR_STYLES[base].name}`);
  net.setProfile(myName(), id); // オンラインの相手にも見た目の変更を知らせる
}
const cycleAvatar = () => setAvatarStyle(AVATAR_KEYS[(AVATAR_KEYS.indexOf(avatar.userData.base) + 1) % AVATAR_KEYS.length], true);
let bodyYaw = yawOf(), walkPhase = 0;
// 車道は地面より12mm、小道は6mm高く描く。段板や屋上には重ねない。
function walkingCover(x, z, y) {
  if (Math.abs(heightAt(x, z) - y) > .001) return 0;
  return nearRoad(x, z, 0, 0, true) ? .012 : nearRoad(x, z) ? .006 : 0;
}
const campusStride = createCampusStride(groundAt, walkingCover);

// 乗れる動物。相棒（buddy）は 1〜4 キーか画面下のボタンで種類を選べ、口笛で呼べる
const MOUNT_TYPES = {
  cow: { name: "牛", icon: icon("cow"), make: () => makeCow(7), walk: 5, run: 14 },
  horse: { name: "馬", icon: icon("horse"), make: makeHorse, walk: 7, run: 22 },
  bear: { name: "ヒグマ", icon: icon("bear"), make: makeBear, walk: 5, run: 16 },
  deer: { name: "エゾシカ", icon: icon("deer"), make: makeDeer, walk: 6, run: 18 },
  // ワシは乗ると空を飛ぶ（遊覧飛行）。walk は巡航、run は Shift を押したときの速さ
  ojiro: { name: "オジロワシ", icon: icon("eagle"), make: makeWhiteTailedEagle, walk: 16, run: 45, fly: true },
  oowashi: { name: "オオワシ", icon: icon("eagle"), make: makeStellersSeaEagle, walk: 16, run: 45, fly: true },
  // 自転車: 乗っている間に相棒を呼ぶ操作（Q キー・相棒のボタンを2回）をすると、ベルが鳴る
  bike: { name: "自転車", icon: icon("bike"), make: makeBicycle, walk: 9, run: 18, bike: true },
};
const FLY_MAX_ALT = 400; // 地面からの高さの上限 (m)
const MOUNT_KEYS = Object.keys(MOUNT_TYPES);
const cows = []; // 乗れる動物すべて（相棒と、牛舎のそばの牛）
function placeAnimal(c) {
  if(c.mesh)return;
  c.mesh=c.kind==="cow"?makeCow(c.seed):MOUNT_TYPES[c.kind].make();
  c.mesh.position.set(c.x,c.y,c.z);
  c.mesh.rotation.y=c.yaw;
  scene.add(c.mesh);
}
function addCow(x, z, yaw, kind = "cow") {
  const c = { kind, mesh:null, seed:cows.length+7, x, y: heightAt(x, z), z, yaw, phase: 0, coming: false, stuck: 0 };
  if((x-player.x)**2+(z-player.z)**2<150**2)placeAnimal(c);
  cows.push(c);
  return c;
}
const campusPools = osm.water
  .map(w => ({ pts:w.pts.map(p=>toXZ(...p)), level:terrain.waterLevels.get(w) }))
  .filter(w => w.pts.some(p=>inCampus(...p)))
  .sort((a,b)=>b.pts.length-a.pts.length);
const campusWater = campusPools.map(w=>w.pts), campusPond = campusPools[0];
// 牛の体長や掲示板の端まで平らな地面に収め、車道、低い枝、水面から離す。
const {openSite,clearPath,trunkAt} = (() => {
  const posts = trunkSpacing(3.2);
  forest.forEachTree(posts.remember);
  woodland?.forEachTree(posts.remember);
  for (const group of [birches.spots,birches.saplings,birches.planes,birches.lilacs,lamps.spots]) {
    for (const [x,z] of group) posts.remember(x,z);
  }
  function openSite(x,z,ux=1,uz=0) {
    if (!inCampus(x,z) || nearRoad(x,z,1.55) || posts.near(x,z)) return false;
    const y = heightAt(x,z);
    for (const d of [0,-1.25,1.25]) {
      const u = x+d*ux, v = z+d*uz;
      if (insideBuilding(u,v) || Math.abs(heightAt(u,v)-y) > .15 ||
          campusWater.some(w => pointInPoly(u,v,w))) return false;
    }
    return true;
  }
  const clearPath = (x,z)=>!nearRoad(x,z,.65,.95,true) && !posts.near(x,z,1.1);
  return {openSite,clearPath,trunkAt:(x,z)=>posts.near(x,z,.48)};
})();
function freeSpotNear(f) {
  for (const [x,z] of [[f.cx,f.maxZ+5], [f.cx,f.minZ-5], [f.maxX+5,f.cz], [f.minX-5,f.cz]]) {
    for (let d=0;d<=7;d+=2) for (let i=0; i<(d?8:1); i++) {
      const u=x+d*Math.cos(i*Math.PI/4), v=z+d*Math.sin(i*Math.PI/4);
      if (openSite(u,v) && openSite(u,v,0,1) && !cows.some(c=>Math.hypot(c.x-u,c.z-v)<4)) return [u,v];
    }
  }
  return null;
}
for (const f of buildingFootprints.filter((f) => f.campus && !barnFrame(f) && (f.kind === "cowshed" || /牛舎/.test(f.name || ""))).slice(0, 8)) {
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
let takeoffAt = -Infinity;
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
    flightNote(landing ? (TOUCH ? "着陸します。「取消」か「上昇」で中止" : "着陸します。E か Space で中止") : "着陸をやめました",2400);
    return;
  }
  if (riding) {
    if (typeOf(riding).fly) {
      if (tour) setTour(null);
      dismissToast("flight");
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
    placeAnimal(c);
    riding = c; c.coming = false;
    if(c===buddy)quests.stampAction("buddy");
    player.set(c.x, c.y + eyeH(), c.z);
    bodyYaw = c.yaw;
    if (typeOf(c).fly) {
      // 遊覧飛行: 少し浮かせて飛び立つ。景色が見渡せるよう「引き」の視点にし、霧を遠くする
      c.mesh.userData.flying = true;
      player.y += 3; flySpeed = typeOf(c).walk;
      takeoffAt = elapsed;
      if (viewMode === 0 || viewMode === 1) { viewBeforeFlight = viewMode; viewMode = 2; }
      env.setWide(true);
      if (!practice.training("flight")) flightNote(TOUCH ? "前に倒して加速。「上昇」で高く飛ぶ" : "W で加速、Space で上昇、C で下降",3500);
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
  disposeModel(buddy.mesh);
  buddy.kind = kind;
  if(net.online && net.fields.look)net.publish();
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

// ---- 野生動物（鳥・ネズミ・ウサギ・昆虫・フクロウなど。wildlife.js） ----
const wildlifeSpot = (() => {
  const xs = campusPolys.flat().map((p) => p[0]), zs = campusPolys.flat().map((p) => p[1]);
  const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return (clear = null) => {
    for (let i = 0; i < 300; i++) {
      const x = ax + Math.random() * (bx - ax), z = az + Math.random() * (bz - az);
      if (inCampus(x, z) && !insideBuilding(x, z) && (!clear || clear(x,z))) return [x, z];
    }
    return null;
  };
})();
const wildlife = (() => {
  const perches = branchPairs(birches.seats, HOME, avDir);
  addPerchBranches(scene, perches);
  const waterLevel = campusPond?.level;
  const site = wildlifeSites({
    pond:campusPond?.pts,inside:pointInPoly,toXZ,home:HOME,avenue:avDir,
    onWater: waterLevel == null ? null : (x,z) => Math.abs(heightAt(x,z)-waterLevel)<.01,
    grass:(x,z)=>veg.meadowAt(x,z)||greenAt(x,z),
    clear:(x,z)=>inCampus(x,z)&&!blockedLawn(x,z)&&!insideBuilding(x,z),
  });
  return createWildlife({ scene, heightAt, insideBuilding, spot:wildlifeSpot, site, branchPairs:perches,
    forceAll: new URLSearchParams(location.search).get("wild") === "all" });
})();
env.attachWeather({
  renderer, lamps, player, wildlife, heightAt, insideBuilding, nearRoad, underLeaves:groundLight.underLeaves,
  groundMesh, roadMesh, pathMesh, touch:TOUCH, graphics:()=>graphics,
  conditions:()=>walkWeather(env.season,gameMonth(),env.sky,uiPrefs,!!tag?.playing),
});
const walkAmbience = createWalkAmbience({
  player, head, wildlife, nearRoad, greenAt, prefs:uiPrefs,
  output:()=>soundStarted && startupEl.hidden && !tag.busy ? getSfxOutput() : null,
});
const critters = wildlife.list.filter(c=>c.t.callSpeed);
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
  const all = wildlife.callable(player.x, player.z, Infinity)
    .map((c) => ({ c, d: Math.hypot(c.x - player.x, c.z - player.z) })).sort((a, b) => a.d - b.d);
  const coming = all.filter((e) => e.d < CALL_RANGE).slice(0, CALL_MAX);
  const pickUp = coming.length ? coming : all.filter(e=>e.c.t.callSpeed).slice(0,3);
  if (!pickUp.length) return showToast("近くに呼べる動物がいないみたい。");
  for (const { c } of pickUp) { c.following = true; followers.push(c); }
  const names = [...new Set(followers.map(c=>c.t.name))].join("・");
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
  const h = env.hour, hh = Math.floor(h), mm = env.settings.time === "custom" ? env.settings.minuteOfDay % 60 : Math.floor((h - hh) * 60);
  const w = WEATHERS[env.sky];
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
    { id: "fixed", name: "固定", items: { pick: "おまかせ", ...Object.fromEntries(Object.entries(WEATHERS).map(([k, v]) => [k, `${icon(v.icon)} ${v.name}`])) } },
  ],
};
// いま選んでいるもの（ボタンの値）
const envValue = (key) => (key === "season" ? (seasonPref === "cycle" ? `cycle:${cycleStart}` : seasonPref) : key === "time" ? env.settings.time : weatherPref);
const envTab = {}; // いま開いているタブ
function saveEnv() {
  writeProgress({envSettings:JSON.stringify({ time: env.settings.time, clockTime: minuteLabel(env.settings.minuteOfDay), seasonPref, cycleStart, weatherPref, records: recordPref })});
}
// 季節が変わったときに作り直すもの
const reduceMotionMq = motionPreference;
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
  quests.setSeason(r); rebuildMarkers(); updateClock();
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
  for (const b of recordRow.children) {
    const selected = b.dataset.val === (g ? "all" : recordPref);
    b.classList.toggle("on", selected);
    b.setAttribute("aria-pressed", String(selected));
    b.classList.toggle("off", g && b.dataset.val === "season");
  }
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
    if (winterSky(val) && env.season !== "winter") { showToast(t("雪とみぞれ、吹雪は冬に選べます"), 2200); return; }
    weatherPref = val;
    env.apply({ weather: weatherFromPref() });
  }
  if (keepSnowInWinter()) note = note || t("季節に合う天気に変えました");
  if (env.settings.season !== before) seasonChanged();
  saveEnv(); syncEnvButtons(); updateBirches(); updateClock();
  if (note) showToast(note, 2800);
}
const clockTime = document.getElementById("env-clock-time");
clockTime.value = minuteLabel(env.settings.minuteOfDay);
clockTime.onchange = () => {
  if (!clockTime.value) { clockTime.value = minuteLabel(env.settings.minuteOfDay); return; }
  env.apply({ minuteOfDay: minutesFromClock(clockTime.value) });
  updateClock(); saveEnv();
};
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
      b.type = "button"; b.dataset.val = val;
      const card = key === "season" ? seasonPrint(val) :
        key === "time" && ["morning","fixed","evening","night"].includes(val) ? illustration("hour_"+val) : "";
      b.innerHTML = card ? card + "<span>" + label + "</span>" : label;
      b.onclick = (e) => { e.stopPropagation(); chooseEnv(key, val); };
      box.append(b);
    }
    row.append(box);
  }
}
// ボタンの「選んでいる」表示と、開いているタブを、いまの設定にそろえる
function syncEnvButtons() {
  clockTime.parentElement.hidden = envTab.time !== "fixed" || env.settings.time !== "custom";
  for (const key of Object.keys(ENV_UI)) {
    const row = document.getElementById(`env-${key}`), v = envValue(key);
    for (const tb of row.querySelectorAll(".env-tab")) {
      tb.classList.toggle("open", tb.dataset.tab === envTab[key]);
      tb.setAttribute("aria-pressed", String(tb.dataset.tab === envTab[key]));
      // 選んでいるもののあるタブに印
      tb.classList.toggle("has", !!row.querySelector(`.env-items[data-tab="${tb.dataset.tab}"] [data-val="${v}"]`));
    }
    for (const box of row.querySelectorAll(".env-items")) box.hidden = box.dataset.tab !== envTab[key];
    for (const b of row.querySelectorAll(".env-items button")) {
      b.classList.toggle("on", b.dataset.val === v);
      b.setAttribute("aria-pressed", String(b.dataset.val === v));
      if (key === "weather" && winterSky(b.dataset.val)) {
        b.classList.toggle("off", env.season !== "winter");
        b.setAttribute("aria-disabled",String(env.season !== "winter"));
      }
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
env.onChange(({ type, weather }) => { if (type !== "weather") return; showToast(t("天気が{weather}になりました", { weather:t(WEATHERS[weather].name) })); updateClock(); updateBirches(); });
updateClock();

// ---- ジェスチャー ----
// 自分のアバターに再生させ、avatar-gesture イベントでも知らせる（将来、複数人で同時につなぐときに相手へ送る）
const gestureEl = document.getElementById("gestures");
const gestureBtn = document.getElementById("t-gesture");
const canListen=()=>quests.notebook.earned(GESTURES.listen.gift);
let gestureBack=null;
const gestureCards=document.createElement("div");
gestureCards.className="pose-choices";
gestureEl.setAttribute("role","dialog");
gestureEl.innerHTML=`<div class="pose-head"><button type="button" class="paper-prev">${icon("back")} 戻る</button>
  <b>${illustration("glove")} しぐさ</b>
  <button type="button" class="pose-x" aria-label="閉じる">${icon("close")}</button></div>`;
gestureEl.append(gestureCards);
function toggleGestures(open=gestureEl.hidden,back=null) {
  if(open===!gestureEl.hidden)return;
  if(open&&!chatEl.hidden)toggleChat(false);
  gestureBack=open&&typeof back==="function"?back:null;
  gestureEl.hidden=!open;
  gestureBtn?.classList.toggle("on",open);
  gestureBtn?.setAttribute("aria-expanded",String(open));
  if(!open){panelClosed();return;}
  gestureCards.querySelector("[data-gesture=listen]").hidden=!canListen();
  const lie=gestureCards.querySelector("[data-gesture=lie]");
  const resting=avatar?.userData.gesture?.id==="lie";
  lie.querySelector("small").textContent=resting?"起きる":GESTURES.lie.name;
  lie.disabled=!!riding;
  gestureEl.querySelector(".paper-prev").hidden=!gestureBack;
  gestureEl.scrollTop=0;
  panelOpened();
  gestureCards.querySelector("button:enabled")?.focus({preventScroll:true});
}
function leaveGestures() {
  const back=gestureBack;
  toggleGestures(false);
  back?.();
}
gestureEl.querySelector(".paper-prev").onclick=leaveGestures;
gestureEl.querySelector(".pose-x").onclick=()=>toggleGestures(false);
function gestureKey(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  choiceKey(gestureEl,e);
  if(e.code==="Escape"||e.code==="Backspace"){
    e.preventDefault();
    if(!e.repeat)leaveGestures();
  }else if(e.code==="KeyG"&&!e.repeat)toggleGestures(false);
  else if(/^Digit[1-9]$/.test(e.code)&&!e.repeat){
    const b=gestureCards.children[Number(e.code.slice(-1))-1];
    if(b&&!b.hidden){
      if(b.disabled)showToast("乗っている間は寝転がれません");
      else b.click();
    }
  }
}
function playGesture(id,announce=true) {
  toggleGestures(false);
  if (riding && id === "lie") { showToast("乗っている間は寝転がれません"); return; }
  // 寝転がっているときにもう一度選ぶと起きる
  if (avatar.userData.gesture?.id === id && GESTURES[id].dur === Infinity) { avatar.userData.stopGesture(); return; }
  const t0 = performance.now() / 1000;
  avatar.userData.playGesture(id, t0);
  if (viewMode === 0) { viewMode = 1; gestureViewBack = 0; } // 1人称では自分の姿が見えないので、その間だけ3人称に
  if(announce)showToast(GESTURES[id].name);
  dispatchEvent(new CustomEvent("avatar-gesture", { detail: { id, t0 } }));
}
GESTURE_KEYS.forEach((id, i) => {
  const b = document.createElement("button");
  b.dataset.gesture=id;
  b.hidden=!!GESTURES[id].gift;
  b.type = "button";
  if(!TOUCH)b.setAttribute("aria-keyshortcuts",String(i+1));
  b.innerHTML=`${poseArt(id)}<small>${GESTURES[id].name}</small>${TOUCH?"":`<kbd>${i+1}</kbd>`}`;
  b.onclick = (e) => { e.stopPropagation(); playGesture(id); };
  gestureCards.append(b);
});

// ---- パネル（チャット・ジェスチャー）を開いている間は、PC でもマウスで選べるようにする ----
// 読み物は固定を保ったまま照準で選ぶ。地図など通常のマウスを要する窓だけ固定を外す。
let uiFree = false;
let featureMenu;
let walkPets;
const npcDogs=[];
// 便りやスタンプは、操作や招待の返事が終わってから改めて読めるようにする。
function pauseWalkNotice() {
  if (toastNow?.slot === "walk-note" && Date.now()-toastNow.at < 1500) deferWalkNotice(toastNow.text,toastNow.ms);
  dismissToast("walk-note");
}
function panelOpened() {
  pauseLegend();
  social.deferInvite();
  pauseWalkNotice();
  discovery.interrupt();
  if (useWalkView() && !autoWalk && !flying()) clearPanelInput();
  else walkMotion.release();
  closeWalkDetail();
  if (photoCursor) { photoCursor = false; uiFree = true; }
  if (TOUCH || !controls.isLocked) return;
  uiFree = true;
  beginAim();
}
function panelClosed() {
  walkResetAt = performance.now();
  if (!uiFree || readingPanel()) return;
  // 「戻る」や窓から窓へ移る時、呼び出し元は close の直後に前の画面を復元する。
  // 自由なマウスをその隙間で散歩に取り戻すと、次の窓の選択ができなくなる。
  if (!controls.isLocked) {
    queueMicrotask(() => {
      if (!uiFree || controls.isLocked || readingPanel()) return;
      uiFree = false;
      stopAim();
      if (startEl.classList.contains("hidden")) requestWalkLock();
    });
    return;
  }
  uiFree = false;
  stopAim();
}

// ---- 班の会話と、全員へのあいさつ ----
const chatEl = document.getElementById("chat");
const chatLogEl = document.getElementById("chatlog");
let lastChatAt = -Infinity;
const chat = createChatPanel({
  el: chatEl, net: () => net, sendPublic: sendChat,
  openTeam: back => quests.from(back,()=>quests.notebook.show("team")),
  opened() { toggleGestures(false); panelOpened(); },
  closed: panelClosed,
});
const toggleChat = chat.toggle;
// PC の左下のボタン: 設定（一時停止の画面を開く。Esc と同じ）とチャット（Enter と同じ）
document.getElementById("pc-settings").onclick = (e) => {
  e.stopPropagation();
  pause();
};
// 散歩中の近道。野帳は自分の記録、会話は班に合わせて開く。
document.getElementById("pc-book").onclick = (e) => { e.stopPropagation(); quests.toggleBook(); };
document.getElementById("pc-home").onclick = (e) => { e.stopPropagation(); goHome(); };
document.getElementById("pc-chat").onclick = (e) => { e.stopPropagation(); toggleChat(true); };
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
// H キーと設定から同じ案内へ。PC とタッチの手順は自由に見比べられる。
function showKeyHelp() { if (!TOUCH) walkDesk.open("help"); }

// ---- クエストの難しさ（設定画面）と、「かんたん」のときに対象の目印に立てる光の柱 ----
function setupQuestDifficulty() {
  const row = document.getElementById("quest-diff");
  const OPTS = [["auto","自動（報告数に合わせる）"],["first","はじめて　光の柱"],["easy","やさしい　写真と名前"],["normal","ふつう　環境と時期"],["hard","むずかしい　分類から"],["expert","調査員向け　写真の一部など"]];
  for (const [v, label] of OPTS) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.val = v; b.textContent = label;
    b.classList.toggle("on", quests.difficulty === v);
    b.setAttribute("aria-pressed", String(quests.difficulty === v));
    b.onclick = e => {
      e.stopPropagation();
      quests.setDifficulty(v);
      for (const other of row.children) {
        other.classList.toggle("on", other === b);
        other.setAttribute("aria-pressed", String(other === b));
      }
      showToast(`クエストの難しさ：${label}（いまは「${quests.difficultyNow}」）`, 2600);
    };
    row.append(b);
  }
  // 近づくと音で知らせる（あたたかい・つめたい）の切りかえ
  const beep = document.createElement("button");
  beep.type = "button"; beep.className = "quest-beep";
  const sync = () => {
    beep.setAttribute("aria-pressed", String(quests.beep));
    beep.innerHTML = icon(quests.beep ? "sound" : "mute") + "<span>近づくと音で知らせる</span>" +
      `<b>${quests.beep ? "オン" : "オフ"}</b>`;
  };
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
      // 同じ目印に重なる写真の色を変えない。奥の写真（-1）、表の写真（0）より先に描く。
      m.renderOrder = -2;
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
  if(o.a===false) hide(avatar);
  if(o.p===false) hide(buddy?.mesh);
  walkPets?.forPhoto(hide,o);
  if(o.h===false || o.ids) net.hidePeople(hide,o.h?o.ids:null);
  if(o.w===false) for(const animal of wildlife.list) {hide(animal.mesh);hide(animal.perch);}
  if(o.u===false || o.k===false) for(const obj of scene.children){
    if(o.u===false && obj.userData.npcIndex!=null || o.k===false && obj.userData.spotIndex!=null)hide(obj);
  }
  if(o.q===false){hide(talkRing);hide(walkBeam);glowBeams.forEach(hide);}
  if (!o.b) labelSprites.forEach(hide);
  if (!o.m) { hide(markers.balls); hide(markers.poles); for (const sp of markers.activePhotos.values()) hide(sp); for (const sp of markers.backs) hide(sp); }
  if(o.scenery) {
    net.hideLabels(hide);
    hide(avatar.userData.chatBubble?.sprite);
    for(const label of scenerySigns)hide(label);
  } else if (!o.n) scene.traverse((x) => { if (x.userData?.nameTag) hide(x); });
  if(o.ids){
    for(const [i,id] of o.ids.entries()){
      const model=id===net.myId ? avatar : net.portraitBody(id);
      if(!model)continue;
      for(const child of model.children)if(child.userData.nameTag)hide(child);
      // 自動整列時の名札は写真の切り抜き後に重なりを避けて配置する。
      if(o.line || (i===0 ? !o.s : !o.n))continue;
      const tag=nameLabel(net.nameOf(id));
      model.add(tag);
      undo.push(()=>{tag.removeFromParent();disposeModel(tag);});
    }
  }else if (o.s && o.a!==false) {
    const tag = nameLabel(myName(),quests.notebook.outfit.title());
    avatar.add(tag);
    undo.push(() => { avatar.remove(tag); tag.material.map?.dispose(); tag.material.dispose(); });
  }
  if (o.n && o.u !== false && !o.scenery) undo.push(quests.npcNameplates.forPhoto());
  if (o.soloPhoto && treeSight.value>0) undo.push(preparePhotoTrees(avatar.visible ? avatar.position : null));
  return () => undo.forEach((f) => f());
}
let scenery=false;
const scenerySigns=[];
const sceneReturn=document.getElementById("scene-return");
if (!TOUCH) {
  const shortcut=document.createElement("kbd");
  shortcut.textContent="0";
  sceneReturn.append(shortcut);
  sceneReturn.setAttribute("aria-keyshortcuts","0 Escape");
}
function setScenery(value) {
  if (value && (!canMoveOnWalk() || !detail.hidden || practice.active || tour)) {
    showToast("今の操作を終えてから景色を見よう。");
    return;
  }
  scenery=value;
  scenerySigns.length=0;
  if(value)scene.traverse(obj=>{
    if(obj.isSprite && obj.userData.spotIndex!=null)scenerySigns.push(obj);
  });
  sceneReturn.hidden=!value;
  document.body.classList.toggle("walk-scenery",value);
  if (value) {
    if (autoMove) setAutoMove(0);
    quick.cancel();
    walkMotion.release();
  }
}
sceneReturn.onclick=()=>setScenery(false);
document.getElementById("t-scenery").onclick=()=>setScenery(true);
const walkLandmarkAt = createWalkLandmark(avE, toXZ(...AVENUE[1]),surveyParts.get(737),pointInPoly);
const walkLandmark = () => getLanguage()==="ja" ? walkLandmarkAt(player) : "";
const photo = createPhoto({ renderer, scene, camera, heightAt,
  invited(){
    social.renderOnlineBtn();renderOnlineList();
    return !!social.listEl.querySelector(".ol-camera-call")?.getClientRects().length;
  },
  place:(pos,local)=>(local && walkLandmark()) || whereIs(pos.x,pos.z).near, net: () => net, avatar: () => avatar,
  prepare: o => photoPrepare({...o,soloPhoto:!o.ids}),
  taken:()=>quests.stampAction("camera"),
  otherPanel:()=>readingPanel()||tag?.busy||lens.active||drone.active||scenery||!startEl.classList.contains("hidden"),
    extraPoses:()=>canListen()?[...shiori.rewards().gestures,3]:shiori.rewards().gestures,
  playGesture: (id) => playGesture(id,false), showToast: (...a) => showToast(...a), withSan, panelOpened: () => panelOpened(), panelClosed: () => panelClosed() });
// 野帳を開いたときに日付と表示する分類を確認する。
let dailyId, dailyPick;
function todayPick() {
  const key=Math.floor((Date.now()+32400000)/86400000)+"-"+avoidGroups.join(".");
  if (key!==dailyId) {
    dailyPick=dailyPhoto(allObs,recommendObservation);
    dailyId=key;
  }
  return dailyPick;
}
// 掲示板・今日の一枚からの一時プレビュー移動（動き回れず、ボタンまたは 30秒後に元の場所へ自動で戻る）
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
  previewBarEl.innerHTML = `<span class="pr-caption"><strong>${escapeHtml(spName)}</strong>
    <span>あと <b>${saved.left}</b> 秒で${escapeHtml(backLabel)}に戻ります</span>
    <small class="pc-only">Ctrl を押しながら選択</small></span>
    <span class="pr-btns"><button type="button" class="pr-info">${icon("search")} 説明を見る</button>
    <button type="button" class="pr-back">${icon("back")} ${escapeHtml(backLabel)}に戻る</button></span>`;
  const seconds=previewBarEl.querySelector(".pr-caption b");
  previewBarEl.querySelector(".pr-back").onclick = (e) => { e.stopPropagation(); returnFromPreview(); };
  previewBarEl.querySelector(".pr-info").onclick = (e) => { e.stopPropagation(); if (detail.hidden || detailObservation !== o) showDetail(o); else detail.hidden = true; };
  previewBarEl.hidden = false;
  document.body.classList.add("previewing"); // スマホでは、見ているあいだクエストの一覧を隠す（右の帯とぶつからないように）
  saved.timer = setInterval(() => {
    saved.left -= 1;
    if (saved.left <= 0) returnFromPreview();
    // 残り秒数だけ変更し、押している途中のボタンやフォーカスを維持する。
    else seconds.textContent=String(saved.left);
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
  prefs:uiPrefs,
  holdToast,
  progress:()=>({collection:quests.collectionProgress()}),
  photoOf: (name,id) => quests.registrationPhoto(name,id),
  bookCount: () => { try { return quests.bookCount(); } catch { return 0; } }, // クエストの準備ができる前は 0
});
let avoidGroups = [];
try {
  const saved = JSON.parse(localStorage.getItem("avoidGroups"));
  if (Array.isArray(saved)) avoidGroups = saved;
} catch { /* 保存済みの設定が読めない場合は選択なしで始める */ }
const recommendObservation = (o) => !avoidGroups.includes(o.group);
let lastBulletin, bulletinId, hiddenForWeek;
function weeklyRecords() {
  const hidden=hiddenForWeek?.()||new Set();
  const key=Math.floor((Date.now()+32400000)/86400000)+"-"+avoidGroups.join(".")+"-"+[...hidden].join(".");
  if (bulletinId!==key) {
    lastBulletin=campusWeek(allObs,o=>recommendObservation(o)&&!hidden.has(o.name),Date.now(),obsData.fetched);
    bulletinId=key;
  }
  return lastBulletin;
}
const fieldGuide = createShioriGuide(allObs, await guideEntries, recommendObservation);
const conversation = createConversationView({ renderer, world: scene, player, getAvatar: () => avatar, insideBuilding, markers });
let chosenThread=null, profileTitle="";
const stitching=createStitching();
let study;
// 写真の相談、班、対戦は同じ中継サーバーを使う。
const RELAY_URL = walkRelay(location, document.querySelector('meta[name="walk-room-port"]')?.content,
  "wss://rakuno-campus-relay.parus-exuvia.workers.dev/ws");
const quests = createQuests({
  siteSurvey, playerFeetY: () => feetY(),
  scene, makePerson: (style) => (style === "shiori" ? makeShiori() : makePerson(style)),
  makeDog:breed=>{const dog=makeDog(breed);npcDogs.push(dog);return dog;}, initialSeason: env.season, heightAt, blocked, obs: allObs, fetched:obsData.fetched,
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
  clearPath,
  occupied: [...cows.map((c) => [c.x, c.z]), [player.x, player.z]],
  config: questConfig, dev: DEV,
  inSeason: (o, season) => season === "all" || SEASONS[season].months.includes(Number(o.date?.slice(5, 7))),
  ui: { walk: firstWalk, askShiori: fieldGuide.entry, weather: () => env.weather, hour: () => env.hour, guideMark: () => { try { return shiori.guideMark(); } catch { return null; } },
    bindGuide: fieldGuide.bind,
    studyCounts: () => study?.summary(),
    studyHasPhoto: o => !!study?.hasPhoto(o),
    openInvestigation: (back, o) => study && quests.localProgress ? study.open(back, o) : false,
    priorGift:key=>{
      try{return shiori.rewards().items.includes(key==="shiori.pond"?"boots":"match");}
      catch{return false;}
    },
    stampsOwned: () => { try { return DEV || shiori.rewards().stamps; } catch { return DEV; } }, stampsHtml: () => stamps.html(), stampsCount: () => stamps.count(), bookTitle: () => { try { return shiori.rewards().titles.at(-1) || ""; } catch { return ""; } }, playerXZ: () => ({ x: player.x, z: player.z }), get touch() { return TOUCH; },
    inGroup: () => { try { return net.groupSize > 0; } catch { return false; } },
    panelOpen: () => ["quest", "journal", "fieldbook", "exhibit"].some((id) => { const e = document.getElementById(id); return e && !e.hidden; }),
    returningToShiori: () => ["notice","return","shiori"].includes(tutorial.step) && (repeatPractice || firstWalk.seen && !firstWalk.reported),
    firstCover: () => practice.training("book") && firstWalk.photo("first"),
    how:screen=>walkDesk.open("how",screen),
    walkAdvice:()=>walkInformation().advice,
    followAdvice:infoDestination,
    leaveBookPractice:()=>{if(practice.training("book"))practice.stop();},
    conversation,
    openGame: (n, back) => {
      if (n.def.game === "tag" || n.def.id === "taikai") {
        if (tag.busy || obsPreview || riding || drone.active || autoWalk) showToast("散歩に戻ってから話しかけてね");
        else tag.open(n.def.id === "taikai" ? "hunt" : "tag", back);
        return;
      }
      if (n.def.game === "guide") return speakWithShiori(back);
      if (n.def.game === "quiz") { quiz.open(npcDisplayName(n.def),back); return; }
    },
    net:()=>net, place:(x,z)=>whereIs(x,z), position:()=>player,season:()=>env.season,
    product, fitting:options=>wardrobe.open(options),
    withBuddy:()=>firstWalk.buddy && !!buddy && (riding===buddy || Math.hypot(player.x-buddy.x,player.z-buddy.z)<=12),
    setStitch:(thread,title,preview)=>{
      chosenThread=thread;
      if (!preview && title!==profileTitle){
        profileTitle=title;net.setProfile(myName(),avatar.userData.style,title);
      }
    },
    canShowWalk:()=>isWalkPhoto() && !firstWalk.event && !tutorial.running && startEl.classList.contains("hidden"),
    refreshTitle:()=>net.publish(),
    refreshPins:()=>bigmap.refresh(),
    openShiori: speakWithShiori,
    requestThanks:()=>shiori.received(),
    showQuestArea,
    journalGoal: () => walkGoal?.fromJournal ? walkGoal.npc : null,
    guidePerson(id, label) {
      if (practice.goal || walkGoal?.practice) {
        showToast("今は練習の矢印をたどろう。");
        return;
      }
      const p = quests.npcPosById(id);
      if (!p) return;
      if (walkGoal?.npc === id && walkGoal.fromJournal) {
        walkGoal = null;
        return showToast("道案内を終えました");
      }
      if (Math.hypot(p.x-player.x, p.z-player.z) <= 3) {
        walkGoal = null;
        return showToast(t("すぐそばだよ。{name}",{name:label}));
      }
      beginGuidance({npc:id,label,fromJournal:true});
    },
    openBoard: () => exhibition.open(),
    openGroupChat: back => toggleChat(true,back),
    openOnlineSettings:back=>openPauseDetail("online",back),
    browseMap(kind,month,back){
      toggleBigMap(true,back,{overview:true});
      if(bigmapEl.hidden)return;
      if(kind==="time"){
        bmCalRange.value=month;bmCalRange.dispatchEvent(new Event("input"));
      }else openAtlas("districts");
    },
    startCourse(id){
      if(!Object.hasOwn(walkCourses,id))return;
      if(manualGoal())roadGuide.stop();
      walkAutoChoice.checked=false;
      walkCourseChoice.value=id;
      walkCourseChoice.dispatchEvent(new Event("change"));
      showToast(walkCourses[id].name+"を選びました。旗の立つ場所から始めよう。");
    },
    openMap:(range,back)=>toggleBigMap(true,back,{range}),
    pickFlag:(cb,back)=>pickOnBigMap("班で集まる所を選んでください",(x,z)=>{cb(x,z); closeMapToOrigin();},back),
    teamReported: (name) => { if (!devProgressPreview) try { net.addGroupBook(name); } catch { /* net がまだないときは何もしない */ } },
    canAnswerPhoto:visible=>!!(canMoveOnWalk() && !readingPanel() && !scenery && detail.hidden &&
      (visible||toastEl.hidden&&!toastHeld&&!toastQueue.length) && !document.querySelector("#invite:not([hidden])")),
    updatePhotoNotice(){social.renderOnlineBtn();renderOnlineList();},
    groupBook: () => {
      try { return { active: net.groupSize > 0, ready: net.groupBookReady, self: net.myId, entries: net.groupBook(), online: new Set(net.groupIds) }; }
      catch { return null; }
    },
    showToast, dismissToast, showBubble, openPanel: panelOpened, closePanel: panelClosed, unlocksAt, showDetail: (o, history) => showDetail(o, history), groupName: (o) => GROUPS[o.group]?.[0] || "", showOnMap: showSpeciesOnMap,
    makeSummaryCard: () => openSummaryCard(),
    makeShareCard: (o, name) => openShareCard(o, name),
    // 見つけた瞬間の演出（discover.js）: 記念カードのスタンプと、新しい種が野帳に入った知らせ
    stampNow: () => ({ p: nearPlaceName(), tod: timeOfDayName() }),
    // シオリさんにはまとめて報告するため、成長と写真をその会話の中で見せる。
    onNewSpecies: ev => ev.firstReport ? discovery.syncCount(true) : discovery.celebrate(ev),
    onExtraPhoto: extra=>discovery.celebrate({name:extra.o.name,b:{o:extra.o.id,t:extra.t},extra}),
    todayPick,
    alwaysCover: () => uiPrefs.alwaysCover,
    bookOwner: () => myName(),
    ownerPicture:canvas=>social.drawOwner(canvas,avatar.userData.style),
    observerCard:back=>toggleOnlineList(true,0,"card:self",back),
    recommendObservation,
    warpToObs: (o) => warpToObs(o),
    sendTeam: (m) => { try { net.sendTeam(m); } catch { /* net がまだないときは何もしない */ } },
    weeklyRecords,
    seasonBulletin: () => SEASON_BULLETINS[weeklyRecords().season],
    // グループで一緒にクエスト（net はあとで作られるので、使うときに取りに行く）
    // （クエストは net より先に作るので、まだ net がないときは何もしない。net を作ったあとで送り直す）
    questsChanged: (list) => { try { net.setQuests(devProgressPreview ? [] : list); } catch { /* まだ net がない */ } },
    teamQuests: () => { try { return net.teamQuests(); } catch { return []; } },
    sendFound: (n, x, z) => { try { net.sendFound(n, x, z); } catch { /* まだ net がない */ } } },
});
hiddenForWeek=quests.maskedNames;
firstWalk.setVisibility(quests.shioriRecords);
// 画面下の短い知らせの変数。起動の途中（苦手な生き物の反映でクエストが止まるとき）でも知らせが出るので、
// 使われる場所より前に宣言しておく（後ろに置くと、宣言の前に使って起動に失敗する）
const toastEl = document.getElementById("toast");
const legendEl = document.getElementById("legend-banner");
let toastTimer = 0;
// 203: 知らせが重なったら、大事な順に1つずつ出す。表示の長い知らせ（4秒以上）を大事とみなす。
// 出ている知らせは少なくとも1.2秒は見せ、大事な知らせの間はふつうの知らせを待たせる。待ちは8秒で捨てる
const toastQueue = [];
let toastNow = null, toastHeld = false;
const walkNotices = new Map();
function deferWalkNotice(text,ms){
  walkNotices.set(text, ms);
  if (walkNotices.size>5) walkNotices.delete(walkNotices.keys().next().value);
}
const toastPrio = (ms) => (ms >= 4000 ? 2 : 1);

// 苦手な生き物（クエストに出さない分類）。スタート画面で選び、ブラウザに覚えておく
const avoidButtons = [];
function applyAvoidGroups() {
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
  for (const [group, label, glyph] of QUEST_EXCLUSIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `${icon(glyph)} ${label}`;
    button.dataset.group = group;
    button.onclick = () => {
      avoidGroups = avoidGroups.includes(group) ? avoidGroups.filter((x) => x !== group) : [...avoidGroups, group];
      writeProgress({avoidGroups:JSON.stringify(avoidGroups)});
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
    writeProgress({wildRaccoon:chk.checked ? "1" : "0"});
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
      if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
      const columns = vertical ? [...tabs].filter(tab => tab.offsetTop === tabs[0].offsetTop).length : 1;
      if (vertical && columns === tabs.length) return;
      event.preventDefault();
      event.stopPropagation();
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -columns : columns;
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
// 進み具合のリセット。野帳も消えて戻せないので、確認の窓で選んでもらってから消す
const resetBtn = document.getElementById("quest-reset");
resetBtn.onclick = async (e) => {
  e.stopPropagation();
  if (!await askConfirm(confirmCopy("resetQuests"))) return;
  quests.reset();
  const label=resetBtn.querySelector("span");
  label.textContent = "リセットしました";
  setTimeout(() => { label.textContent = "野帳の収集記録とクエストを消す"; }, 2500);
};
// E キー・話しかけるボタン: そばに NPC や掲示板・解説看板があれば開く。いなければ動物に乗る／降りる
// 企画展の掲示板は白樺並木の本館側の端に置き、表を道に向ける。
const exhibitSpot = (() => {
  const side = [-avDir[1], avDir[0]]; // 道に直角な向き
  for (const along of [6, 4, 8, 10, 2, 12]) for (const s of [1, -1]) for (let off = 5; off <= 16; off += 0.5) {
    const x = avE[0] + avDir[0] * along + side[0] * off * s, z = avE[1] + avDir[1] * along + side[1] * off * s;
    if (!openSite(x,z,avDir[0],avDir[1])) continue;
    let rot = Math.atan2(-avDir[1], avDir[0]); // 板の横（ローカル X）を道に合わせる
    if (Math.sin(rot) * -side[0] * s + Math.cos(rot) * -side[1] * s < 0) rot += Math.PI; // 表（ローカル +Z）を道へ
    return { x, z, rot };
  }
  return null;
})();
const exhibition = createExhibition({
  deferWalkNotice,
  leaves:()=>quests.leaves,
  openClubs:back=>quests.from(back,()=>quests.notebook.show("clubs")),
  openEvent:back=>quests.from(back,()=>quests.notebook.show("bingo/new/event")),
  weeklyRecords,
  openRecent:(back,period)=>quests.from(back,()=>quests.openBookAt("new",null,period)),
  openBook:back=>quests.from(back,()=>quests.toggleBook()),
  openQuiz:back=>quiz.open("問野 コトハ",back),
  relay: RELAY_URL,
  obs: allObs, dev: DEV,
  showDetail: (o) => showDetail(o,true), myName: () => myName(),
  showToast: (...a) => showToast(...a), panelOpened: () => panelOpened(), panelClosed: () => panelClosed(),
  // 貼れる枚数はシオリさんのお願いでふえる（シオリさんの準備ができる前は上限まで）
  posterLimit: () => { try { return shiori.rewards().posters; } catch { return 3; } },
});
const meetingPlaces = quests.meetingPlaces();
const campusSpots = createCampusSpots({
  walkGate: { entry:avE, axis:avDir, room:openSite },
  farmRoad: toXZ(141.5098613,43.0759507),
  exhibitSpot, openExhibition: () => exhibition.open(),
  recommendObservation, hiddenNames: () => quests.maskedNames(),
  progressPreview: () => devProgressPreview,
  scene,
  buildings: buildingFootprints.filter((f) => f.name && f.campus),
  waterPolys: campusWater,
  heightAt,
  insideBuilding,
  isFree: (x,z) => openSite(x,z) && !cows.some(c => c !== buddy && Math.hypot(c.x-x,c.z-z)<3.6),
  occupied: meetingPlaces,
  home: HOME,
  obs: allObs,
  seasonNow: realSeason,
  photoAttrs,
  showDetail: (o) => showDetail(o),
  warpToObs: (o, backLabel) => warpToObs(o, backLabel),
  showToast: (...a) => showToast(...a),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
});
const mapSigns = campusSpots.list();
// 起動のたびに出会う場所が変わるエゾシカは、待ち合わせ先をすべて決めてから置く。
{
  const clear = (x,z) => openSite(x,z) && openSite(x,z,0,1)
    && !meetingPlaces.some(([u,v])=>Math.hypot(x-u,z-v)<5)
    && !mapSigns.some(s=>Math.hypot(x-s.x,z-s.z)<5)
    && !cows.some(c=>Math.hypot(x-c.x,z-c.z)<5);
  for (let n=0;n<4;n++) {
    const s = wildlifeSpot(clear);
    if (s) addCow(s[0],s[1],Math.random()*Math.PI*2,"deer");
  }
}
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
  if (autoMove) setAutoMove(0);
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
const onlineChk = document.getElementById("online-on");
const nameInput = document.getElementById("online-name");
const onlineNote = document.getElementById("online-note");
let lastSpeed = 0;
// オンラインの人の一覧・グループ・目印（social.js）。net より先に作り、net はあとで受け取る
const renderSpectator=createSpectator({scene,renderer,heightAt,blockedAt,prepare:photoPrepare,
  field:{groundAt,records:allObs,avoid:()=>avoidGroups,touch:TOUCH,cardColor:o=>GROUPS[groupOf(o.iconic)][1]}});
const social = createSocial({
  renderer, terrain:minimap.terrain,
  beforeInvite:pauseWalkNotice,
  panelOpened(){dismissToast("friend");dismissToast("offers");panelOpened();}, panelClosed, mood:()=>quests.notebook.mood,
  resumeWatch() {
    if (TOUCH || document.pointerLockElement) return;
    uiFree = true;
    requestWalkLock();
  },
  photoNotice:quests.photoNotice, replyRecord:quests.replyRecord,
  photo:back=>photo.openMenu(back), photoInvite:()=>photo.invitation, replyPhoto:answer=>photo.reply(answer), game:(mode,returnTo)=>tag.open(mode,returnTo),
  book:quests,guide:fieldGuide,gesture:playGesture,allowed:recommendObservation,
  buddy:()=>firstWalk.buddy && buddy?MOUNT_KEYS.indexOf(buddy.kind):undefined,
  buddies:MOUNT_KEYS.map(k=>MOUNT_TYPES[k].name),
  relay:RELAY_URL,records:allObs,access:mode=>firstWalk.access(mode),
  busy:()=>tag.busy || readingPanel() && social.listEl.hidden || !startEl.classList.contains("hidden"),
  train:(config,bird)=>tag.train(config,bird),
  stopTraining:()=>{if(tag.training)tag.leave();},
  enterRoom:data=>tag.enterRoom(data),
  setMood:value=>quests.notebook.setMood(value),
  offline:()=>{onlineChk.checked=false;onlineChk.onchange();},
  enable:()=>{if(!onlineChk.disabled){onlineChk.checked=true;onlineChk.onchange();}},
  canConnect:()=>!onlineChk.disabled,
  displayName:()=>nameInput.value.trim(),
  rename(value){ nameInput.value=value.trim(); nameInput.onchange(); },
  touch:TOUCH,
  groupChat:back=>toggleChat(true,back),
  meetingFlag:()=>quests.notebook.flag,
  groupPage:(path="team",back)=>quests.from(back,()=>quests.notebook.show(path)),
  scene, camera, heightAt, buildingFootprints, net: () => net, player: () => player, myName: () => myName(),
  showToast: (...a) => showToast(...a), onPinsChanged: () => bigmap.refresh(),
});
const { whereIs, renderOnlineList, toggleOnlineList, allPins, placePin, updateBeacons } = social;
const gameDesks=quests.gameDesks();
const net = createNet({
  profileExtras:social.extras,awardLabel:social.awardLabel,
  onFields:social.fieldsChanged,
  hideTitle:()=>!quests.localProgress||quests.honours.data.hide,
  showNames:()=>uiPrefs.showNames,
  onNotice(text,slot){
    // 一覧には人数と相手の名前を直接表示。直前の別の人の通知を重ねない。
    if (slot==="friend" && !social.listEl.hidden) return;
    showToast(text,3000,slot);
  },
  crowded:(x,z)=>gameDesks.some(([a,b])=>Math.hypot(player.x-a,player.z-b)<7 && Math.hypot(x-a,z-b)<3.2),
  onWalk:m=>quests.notebook.receive(m), mood:()=>quests.notebook.mood,
  url: RELAY_URL, scene,
  // 動物に乗っているときは、動物の位置・向き・傾きと種類を送る（相手の画面で動物も出すため）
  getMe: () => tagSaved ? tagSaved.walk : riding
    ? { x: riding.mesh.position.x, y: riding.mesh.position.y, z: riding.mesh.position.z, yaw: riding.mesh.rotation.y, rx: riding.mesh.rotation.x, rz: riding.mesh.rotation.z, sp: lastSpeed, ride: riding.kind, fly: flying() }
    // 歩いているときは自分の足元の位置（アバターは画面の描き直しのたびに動くので、裏のタブでは古いままのことがある）
    : { x: player.x, y: player.y - eyeH(), z: player.z, yaw: bodyYaw, sp: lastSpeed, ride: null },
  makeMount: (kind) => (kind === "cow" ? makeCow(11) : MOUNT_TYPES[kind]?.make()),
  onInvite: (...args) => { if (!tag?.busy) social.showInvite(...args); },
  // 「参加する」を押したのに入れなかった（誘いが切れた・誘った人がいない・グループが満員）
  onInviteSent:(id,kind)=>social.inviteSent(id,kind),
  onInviteFailed: (name, full, busy) => showToast(busy ? "今はお誘いを受けられないようです" : full ? "この班は満員です。ほかの班を選んでください" : `${name ? withSan(name) : "誘った人"}の誘いが切れていたので、グループに入れませんでした。もう一度誘ってもらってください`, 3200),
  onDecline: (name) => showToast(`${withSan(name)}は、今回は参加しないそうです`, 2400),
  onGroup: (ids) => { photo.groupChanged(ids); chat.changed(); social.groupChanged(ids); recordsChanged(); quests.refreshGroupBook(); },
  onGroupChat: chat.receive,
  onMeetings: renderOnlineList,
  onGroups: social.updatePeople, // 班や気分札が変わったら届いている招待も確かめる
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
    onlineNote.parentElement.dataset.status=st;
    onlineNote.textContent = { unavailable: "準備中", off: "オフライン", connecting: "つないでいます…", retrying: "つなぎ直しています…", online: "つながりました" }[st] || "";
    social.setStatus(st);
  },
});
const savedOnline = (() => { try { return JSON.parse(localStorage.getItem("online")) || {}; } catch { return {}; } })();
nameInput.value = savedOnline.name || "";
const startupName = document.getElementById("startup-name");
startupName.value = nameInput.value;
// 前回の希望と今の接続を分ける。タイトルの表示やフォーカスだけでは接続しない。
let resumeOnline = savedOnline.on === true && !!RELAY_URL;
onlineChk.checked = false;
onlineChk.disabled = !RELAY_URL;
const myName = () => nameInput.value.trim().slice(0, 16) || "ゲスト";
function saveOnline() { try { localStorage.setItem("online", JSON.stringify({ name: nameInput.value.trim().slice(0, 16), on: onlineChk.checked })); } catch { /* 保存できなくても続ける */ } }
onlineChk.onchange = () => { resumeOnline = onlineChk.checked; saveOnline(); net.setProfile(myName(), avatar.userData.style); net.setEnabled(onlineChk.checked); };
nameInput.onchange = () => {
  startupName.value = nameInput.value;
  saveOnline();
  net.setProfile(myName(), avatar.userData.style);
  social.hall.syncName();
};
// 変換中の文字や、書き直す途中の空欄をほかの人に送らない。
function applyStartupName() {
  if (nameInput.value === startupName.value) return;
  nameInput.value = startupName.value;
  nameInput.onchange();
}
startupName.onchange = applyStartupName;
net.setProfile(myName(), avatar.userData.style);
quests.notebook.outfit.apply();
social.init();
net.setEnabled(false);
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
let searchRange=null;
let chosenDistrict=null;
const bigmap = walkMap({
  container:$id("bm-remote"),canvas:$id("bm-chart"),popup:$id("bm-place"),
  campus:campusPolys,land:land.polys,osm,footprints:buildingFootprints,avenue:AVENUE.map(p=>toXZ(...p)),
  water:campusWater,roadWidths:ROAD_W,toXZ,drawPinMark:minimap.drawPinMark,
  area:id=>id?openAtlas("district",id):openAtlas("districts"),
  observation:id=>openAtlas("record",id),
  person:personOnMap,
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
    targets: mapSpecies?.questOnly ? mapSpecies.areas :
      [...(searchRange?[searchRange]:[]),...quests.targets(),...(mapSpecies?.areas||[])],
    species: mapSpecies,
    route:roadGuide.current?.line,
    obs: mapObs(),
    distribution:mapDistribution(bmMonth),
    visits:quests.atlas.data.visits,filtered:pinFiltering||bmMonth>0,
    selected:chosenDistrict,
    trail: walkTrailOn ? walkTrail : [],
    gps: gpsPos,
  }),
  onPin: (x, z, tol) => placePin(x, z, tol),
  onError: () => {
    mapStatus.hidden=false;
    mapStatus.firstElementChild.textContent="地図を読み込めませんでした。「絵本」なら通信なしで開けます。";
    mapStatus.lastElementChild.hidden=false;
  },
});
const mapKey = setupMapKey(bigmapEl,bigmap,{
  current:()=>bmMonth, byMonth:()=>mapDistribution().months, stop:stopCalPlay, choose:setMapMonth,
});
const {open:openAtlas,back:priorAtlas,clear:clearAtlas,active:atlasOpen,setPause:setAtlasPause}=atlasNotes({
  root:bigmapEl,survey:()=>quests.survey(),state:markers.state,
  changed:applySurvey,
  miniChanged(mode) { if (TOUCH) syncMiniSize(mode==="off"); },
  focus(id){
    const d=district(id);
    if(d){chosenDistrict=id;bigmap.centerOn(d.x,d.z,16);}
  },
  route:id=>{
    const d=district(id),o=allObs.find(r=>r.id===Number(id));
    if(d)guideFromMap(d,d.short);
    else if(o&&precisePin(o,markers.state(o),recommendObservation(o)))guideFromMap(o,o.name);
  },
});
function applySurvey(filter=false){
  if(filter){
    stopCalPlay();bmMonth=0;
    bmCalAll?.classList.add("on");mapKey.showRecords();
    if(recordPref!=="all"&&quests.atlas.active){recordPref="all";saveEnv();recordsChanged();}
    markers.resetGroups();
  }
  syncPins();mapObs();bigmap.refresh();
}
function guideFromMap(dest,label){
  if(!dest)return;
  if(practice.goal||walkGoal?.practice){showToast("いまは練習の矢印をたどろう。");return;}
  toggleBigMap(false);
  beginGuidance({destination:dest,label});
}
// 全体図に出す生き物の記録（場所と分類の色だけ）。絞り込み（分類・季節・月）が変わったときだけ作り直す
let mapObsFrom = null, mapObsMonth = -1, mapObsList = [];
let distributionCache=null,distributionSource=null,distributionRev=-1,distributionMonth=-1;
function mapDistribution(month=0) {
  const atlas=quests.atlas;
  if(distributionSource!==markers.visible||distributionRev!==atlas.revision||distributionMonth!==month){
    distributionSource=markers.visible;distributionRev=atlas.revision;distributionMonth=month;
    const rows=month?markers.visible.filter(o=>+o.date?.slice(5,7)===month):markers.visible;
    distributionCache=distribution(rows,markers.state,atlas,GROUPS);
  }
  return distributionCache;
}
let bmMonth = 0, bmPlayTimer = 0;
const bmCalPlay = document.getElementById("bm-cal-play");
const bmCalAll = document.getElementById("bm-cal-all");
const bmCalRange = document.getElementById("bm-cal-month");
const bmCalLabel = document.getElementById("bm-cal-label");
function mapMonthCount(month) {
  return Object.values(mapDistribution(month).counts).reduce((n,x)=>n+x,0);
}
function updateCalLabel() {
  bmCalAll?.setAttribute("aria-pressed",String(!bmMonth));
  bmCalRange?.setAttribute("aria-valuetext",bmMonth?bmMonth+"月":"すべての月");
  if (bmCalLabel) {
    const when=bmMonth ? bmMonth+"月" : "通年", count=mapMonthCount(bmMonth)+"件";
    bmCalLabel.querySelector("span").textContent=when;
    bmCalLabel.querySelector("small").textContent=count;
    bmCalLabel.setAttribute("aria-label",`月を一覧から選ぶ。${when}、${count}`);
  }
}
function mapObs() {
  if (mapObsFrom !== markers.visible || mapObsMonth !== bmMonth) {
    mapObsFrom = markers.visible;
    mapObsMonth = bmMonth;
    const src = bmMonth > 0 ? markers.visible.filter((o) => Number(o.date?.slice(5, 7)) === bmMonth) : markers.visible;
    mapObsList = src.filter(o=>precisePin(o,markers.state(o),recommendObservation(o)))
      .map((o) => ({ x: o.x, z: o.z, color: GROUPS[o.group]?.[1] || "#888",id:o.id }));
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
  mapKey.showRecords();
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
function setMapMonth(month) {
  mapKey.showRecords();
  stopCalPlay();
  bmMonth=month;
  if (month) bmCalRange.value=String(month);
  bmCalAll.classList.toggle("on",!month);
  bigmap.refresh();
}
bmCalAll?.addEventListener("click", e => {
  e.stopPropagation();
  setMapMonth(0);
});
function chooseMapMonth(e) {
  e.stopPropagation();
  setMapMonth(Number(bmCalRange.value)||1);
}
bmCalRange?.addEventListener("input",chooseMapMonth);
// 通年に戻してもつまみは最後の月に残る。同じ位置を選ぶと input が出ない。
function chooseUnchangedMonth(e) {
  if (!bmMonth || bmPlayTimer) chooseMapMonth(e);
}
bmCalRange?.addEventListener("click",chooseUnchangedMonth);
// タッチ式のつまみでは、同じ月に触れて離すと click も発生しない。
// 縦スクロールや割り込みに変わるときの pointercancel には反応しない。
bmCalRange?.addEventListener("pointerup",e=>{
  if (e.isPrimary && e.pointerType!=="mouse" && e.button===0) chooseUnchangedMonth(e);
});
bmCalRange?.addEventListener("keydown",e=>{
  if ((bmMonth && !bmPlayTimer) || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  const first=bmCalRange.value===bmCalRange.min && ["Home","ArrowLeft","ArrowDown","PageDown"].includes(e.key);
  const last=bmCalRange.value===bmCalRange.max && ["End","ArrowRight","ArrowUp","PageUp"].includes(e.key);
  if (first || last || e.key==="Enter") {
    e.preventDefault();
    chooseMapMonth(e);
  }
});
// 操作欄を横に置くときは、地図の高さを画面に合わせて保つ。
function sizeBigMap() {
  const el = document.getElementById("bigmap-gl");
  if (getComputedStyle(bigmapEl).getPropertyValue("--map-side").trim()==="1") {
    bigmapEl.style.width="";
    el.style.width="100%";
    el.style.height="100%";
    return;
  }
  const width = Math.min(innerWidth - 40, Math.max(480, innerHeight - 180), 900);
  bigmapEl.style.width = `${width + 24}px`;
  el.style.width = "100%";
  el.style.height = "0px";
  const available = innerHeight - bigmapEl.offsetHeight - 32;
  el.style.height = `${Math.max(145, Math.min(width * (TOUCH ? 1.22 : 1), available))}px`;
}
let mapOrigin=null;
// 普段の地図だけを、このページを開いている間だけ覚える。読み込み中は前回の表示を使う。
let walkMapView=null, mapVisit=null;
function currentMapView(){
  const p=mapStatus.hidden ? bigmap.position() : null;
  if (p && (p.all || (p.scale>0 && [p.x,p.z,p.scale,p.angle].every(Number.isFinite)))) return p;
  return mapVisit?.position ?? null;
}
function setMapVisit(next){
  if(mapVisit?.walk) walkMapView=currentMapView() ?? walkMapView;
  mapVisit=next;
  searchRange=next?.range ?? null;
  mapSpecies=next?.species ?? null;
  bmSpeciesEl.textContent=next?.label ?? "";
  bmSpeciesEl.hidden=!mapSpecies;
}
function frameMapVisit(){
  const {position,center,route}=mapVisit;
  if (position) bigmap.restore(position);
  else if (center) bigmap.centerOn(center.x,center.z,17);
  else if (searchRange) {
    const {x,z,r}=searchRange;
    if (Number.isFinite(r) && r>0) bigmap.fit([{x:x-r,z:z-r},{x:x+r,z:z+r}]);
    else bigmap.centerOn(x,z,16);
  } else if (mapSpecies?.bounds.length) bigmap.fit(mapSpecies.bounds);
  else if (route?.length) bigmap.fit(route);
  else bigmap.showAll();
}
const mapStatus=$id("bm-state");
$id("bm-offline").onclick=()=>bmBases.querySelector('[data-id="campus"]').click();
function loadMap(next) {
  mapStatus.hidden=false;
  mapStatus.firstElementChild.textContent="学内の地図を開いています…";
  mapStatus.lastElementChild.hidden=true;
  $id("bm-retry").onclick=()=>loadMap(next);
  bigmap.open().then(ok=>{
    if (!ok || bigmapEl.hidden) return;
    mapStatus.hidden=true;
    next();
  });
}
function closeMapToOrigin(){
  const back=mapOrigin;
  toggleBigMap(false);
  back?.();
}
// 選んだ人から地図を開き直しても、それぞれの縮尺と月、ひとつ前の画面を保つ。
function personOnMap(id) {
  if (bigmapEl.hidden || bigmap.picking || !bmModeEl.hidden || atlasOpen()) return false;
  const visit = { ...mapVisit, position:currentMapView() };
  const from = mapOrigin, month = bmMonth, district = chosenDistrict;
  toggleBigMap(false);
  quests.person(id,()=>{
    bmMonth=month;
    bmCalAll?.classList.toggle("on",!month);
    if (month && bmCalRange) bmCalRange.value=String(month);
    chosenDistrict=district;
    toggleBigMap(true,from,visit);
  });
  return true;
}
function previousMap(){
  if (bmStyle.getAttribute("aria-expanded")==="true") return showStyles(false,true);
  if(!$id("bm-notes").hidden)return priorAtlas();
  if (mapKey.active) return mapKey.close();
  if (bigmap.closePopup()) return;
  if (!bmModeEl.hidden && !mapOrigin) return bmModeEl.querySelector(".bm-mode-cancel").click();
  closeMapToOrigin();
}
function toggleBigMap(open = bigmapEl.hidden, from = null, visit = null) {
  if (open && !firstWalk.map) { showToast("近くの写真を一枚開くと、野帳と地図が使えるよ"); from?.();return; }
  if (open === !bigmapEl.hidden) {
    if(open && visit){
      if(from)mapOrigin=from;
      setMapVisit(visit);
      bigmap.refresh();
      if(mapStatus.hidden)frameMapVisit();
    }
    return;
  }
  if(open && !visit){
    const route=roadGuide.current?.remaining;
    visit=route?.length ? {route} : {walk:true,position:walkMapView};
  }
  setMapVisit(open ? visit : null);
  bigmapEl.hidden = !open;
  mapOrigin = open ? from : null;
  if (open) {
    syncPins();
    mapObs();
    updateCalLabel();
    sizeBigMap();
    panelOpened();
    loadMap(frameMapVisit);
  } else {
    chosenDistrict=null;clearAtlas();
    mapStatus.hidden=true;
    $id("bm-retry").onclick=null;
    pinMode(false);
    showStyles(false);
    mapKey.close();
    stopCalPlay();
    bmMonth = 0;
    bmCalAll?.classList.add("on");
    bigmap.cancelPick(); document.getElementById("bm-mode").hidden = true; bigmap.close(); panelClosed();
  }
}
function showSpeciesOnMap(name, recs, back) {
  syncPins();
  const snap=quests.survey();
  const points=mapReveal(recs,snap.atlas,markers.state,snap.allowed);
  const label=recs[0]?.name===name ? speciesName(recs[0],name) : name;
  const explanation=[
    points.recs.length?"緑の点は発見した写真 "+points.recs.length+"件":"",
    points.areas.length?"黄色い円は別の記録のおおよその範囲":"",
  ].filter(Boolean).join("。");
  openSurveyMap(label,points,explanation||"散歩で写真を開くと、見つけた場所に点がつきます。",back);
}
function showQuestArea(label,area,back) {
  const {x,z,r}=area;
  const bounds=[player,{x:x-r,z:z-r},{x:x+r,z:z+r}];
  openSurveyMap(label,{questOnly:true,areas:[area],recs:[],bounds},"黄色い円の中で、写真の目印を探そう。",back);
}
function openSurveyMap(label,points,explanation,back) {
  toggleBigMap(true, back, { species:{name:label, ...points}, label:label+"　"+explanation });
}
addEventListener("resize", () => { if (!bigmapEl.hidden) sizeBigMap(); });
$id("bm-prev").onclick = previousMap;
document.getElementById("bigmap-close").onclick = (e) => { e.stopPropagation(); toggleBigMap(false); };
const smallMap = document.getElementById("minimap");
if (TOUCH && quests.atlas.data.mini==="off") syncMiniSize(true);
bindMiniMapPress(smallMap, {
  touch: TOUCH,
  open: () => toggleBigMap(true),
  withStick: id => (id === undefined || (stick.id !== null && id !== stick.id)) &&
    useWalkView() && isActive() && !autoWalk && !flying() && !readingPanel() && bigmapEl.hidden,
  change() {
    const modes=["auto","walk","search","tasks","group"];
    const i=(modes.indexOf(quests.atlas.data.mini)+1)%modes.length;
    quests.atlas.set({mini:modes[i]});
    showToast("地図を「"+["自動","散歩","生き物さがし","クエスト","仲間"][i]+"」に切り替えました",1500);
  }
});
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
  bmTrailBtn.setAttribute("aria-pressed",String(walkTrailOn));
  bigmap.refresh();
});
const printView=fieldPrint({panelOpened,panelClosed});
const summaryCardEl=printView.panel;
function closeSummaryCard(){printView.close();}

function openShareCard(o, label) {
  if(!o)return;
  const game=location.origin+location.pathname,name=speciesName(o,label);
  const by=o.user ? withSan(o.user) : "観察者不明";
  const group=t(GROUPS[o.group]?.[0]||"生き物");
  const rights=pictureRights(o);
  printView.open({
    title:"友だちに教える札",alt:name+"の札",filename:`rakuno-${o.id}.png`,
    note:"観察した人の名前と出典が入ります。あなたの名前は入りません。",
    share:{text:`${by}（iNaturalist）が観察した${name}の記録を、いきもの散歩の野帳で見ています`,url:game},
    draw:signal=>speciesCard({o,name,group,by,rights,game},signal)
  });
}

function openSummaryCard() {
  const d=new Date();
  const stamp=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`;
  const source={sum:quests.walkSummary(),bingo:quests.bingoSummary(),walkDist,walkSpots,walkTrail,
    player:player.clone(),campusPolys,osm,toXZ,day:`${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`};
  printView.open({
    title:"野帳まとめカード",alt:"野帳の登録数と最近の生き物、学内の地図",
    note:"今回の散歩と野帳の記録を、一枚の画像にします。",route:true,
    filename:`rakuno-fieldbook-${stamp}.png`,draw:(_,markers)=>walkCard(source,markers)
  });
}

// ---- 第3弾 G: 現地散歩モード（GPS 連動・任意） ----
const bmGpsBtn = document.getElementById("bm-gps");
const gpsWatcher=locationWatch();
const gpsStop=document.createElement("button");
gpsStop.type="button";gpsStop.id="gps-stop";gpsStop.hidden=true;
gpsStop.onclick=e=>{e.stopPropagation();stopGps();};
$id("hud").append(gpsStop);
function gpsStatus(state=""){
  const text=state==="search"?"測位中":state?"GPS 入":"GPS";
  bmGpsBtn.classList.toggle("on",!!state);
  bmGpsBtn.setAttribute("aria-pressed",String(!!state));
  bmGpsBtn.setAttribute("aria-label",state?text+"、位置情報をオフにする":"現地の位置情報（GPS）");
  bmGpsBtn.querySelector("span").textContent=text;
  gpsStop.hidden=!state;
  if (state) gpsStop.innerHTML=`${icon("target")}${state==="search"?"測位中":"GPS"}を停止`;
}
let gpsPos = null, gpsFollow = false, gpsOutsideNotified = false, gpsDialogEl = null;
function stopGps(silent = false) {
  gpsWatcher.stop();
  gpsPos = null;
  gpsOutsideNotified = false;
  gpsStatus();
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
  showToast(`この辺りで${speciesName(best)}の記録があります。近づきすぎずに探してね。記録のしかたはシオリさんの「相談」へ。`, 6000);
}
function closeGpsDialog() {
  if (!gpsDialogEl || gpsDialogEl.hidden) return;
  gpsDialogEl.hidden = true;
  bigmapEl.inert=false;
  bmGpsBtn.focus({preventScroll:true});
  panelClosed();
}
function startGps(follow) {
  if (!navigator.geolocation) {
    showToast("この端末・ブラウザでは位置情報（GPS）を使えません", 3000);
    return;
  }
  gpsFollow = !!follow;
  gpsOutsideNotified = false;
  gpsStatus("search");
  gpsWatcher.start(navigator.geolocation,
    (pos) => {
      const [x, z] = toXZ(pos.coords.longitude, pos.coords.latitude);
      const inside = inCampus(x, z);
      if(!gpsPos)gpsStatus("active");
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
  gpsDialogEl.innerHTML = `<div class="gd-head"><b>${illustration("compass")} 現地散歩モード（GPS）</b><button type="button" class="gd-close" aria-label="閉じる">×</button></div>
    <p class="gd-warn">${icon("info")} 歩きスマホは危険です。必ず立ち止まって安全な場所で画面を見てください。</p>
    <p class="gd-desc">地図に今いる場所を青い点で表示します。地図を閉じた後も「GPSを停止」を押すまで、位置情報を使います。</p>
    <label class="gd-opt"><input type="checkbox" id="gps-follow-chk" ${gpsFollow ? "checked" : ""} /> <span>学内でアバターも現在地に合わせる<small>オンにすると、オンライン中はほかの人にもアバターの位置が見えます。</small></span></label>
    <div class="gd-buttons"><button type="button" class="gd-cancel">やめる</button><button type="button" class="gd-ok">${icon("check")} 位置情報をオンにする</button></div>`;
  gpsDialogEl.querySelectorAll(".gd-close, .gd-cancel").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); closeGpsDialog(); }));
  gpsDialogEl.querySelector(".gd-ok").onclick = (e) => {
    e.stopPropagation();
    const follow = !!gpsDialogEl.querySelector("#gps-follow-chk")?.checked;
    closeGpsDialog();
    startGps(follow);
  };
  bigmapEl.inert=true;
  gpsDialogEl.hidden = false;
  gpsDialogEl.setAttribute("aria-modal","true");
  gpsDialogEl.scrollTop=0;
  gpsDialogEl.querySelector(".gd-cancel").focus({preventScroll:true});
  panelOpened();
}
bmGpsBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (gpsWatcher.active) stopGps();
  else openGpsDialog();
});

// ---- 生き物クイズ（問野 コトハに話しかけて始める） ----
const quiz = createQuiz({
  onRecognize:o=>quests.notebook.study.correct(o),
  progressPreview: () => devProgressPreview,
  records: quests.quizRecords,hiddenNames:quests.maskedNames,
  collected: quests.hasPhoto,
  groups: GROUPS,
  whereIs,
  showOnMap: showSpeciesOnMap,
  photoAttrs,
  showToast: (...a) => showToast(...a),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
});
// ---- 案内役のシオリさん（白樺並木の前。話しかけると窓が開く） ----
const OUTSKIRT = "キャンパスの外れ";
function shioriRecall(day) {
  const visible=quests.quizRecords();
  return recallQuestion(quests.observerPhotos(),visible,o=>{
    const near=whereIs(o.x,o.z).near;
    return near===OUTSKIRT ? "" : near;
  },day);
}
function finishCampusEvent() {
  const url = new URL(location.href);
  url.searchParams.delete("event");
  location.replace(url.href);
}
// 看板を水際から安全な陸側へ移しても、従来のお願いと訪問判定の範囲は変えない。
const pondAnchor = campusPond?.pts[0];
const pondCenter = pondAnchor && {x:pondAnchor[0]+3,z:pondAnchor[1]+3};
const centralHall = buildingFootprints.find(f => f.name === "中央館" && f.campus);
const SHIORI_NEAR = { pond: 60, shore: 120, central: 100, forest: 25, swf: 120 };
function matchesWalkSite(o, key) {
  if (key === "central") return centralHall && Math.hypot(o.x - centralHall.cx, o.z - centralHall.cz) < SHIORI_NEAR.central;
  if (!pondCenter) return false;
  const d = Math.hypot(o.x - pondCenter.x, o.z - pondCenter.z);
  return key === "pond" ? d < SHIORI_NEAR.pond :
    key === "shore" && d >= SHIORI_NEAR.pond && d < SHIORI_NEAR.shore;
}
let walkGoal = null;
const manualGoal=()=>walkGoal?.fromJournal||walkGoal?.destination?walkGoal:null;
const roadGuide=trailRoute(()=>({
  roads:osm.roads,toXZ,inside:insideBuilding,water:osm.water.map(p=>p.pts.map(q=>toXZ(...q))),campus:campusPolys,
}),{
  ribbon:$id("bm-route"),notice:showToast,
  arrived:()=>quests.stampAction("route"),
  clear:goal=>{if(goal===walkGoal)walkGoal=null;},
  update:()=>pickGuideTarget(true),
  size:()=>{if(!bigmapEl.hidden)sizeBigMap();},
  refresh:()=>bigmap.refresh(),
});
function beginGuidance(goal) {
  if(currentWalkCourse()){
    walkCourseChoice.value="";
    walkCourseChoice.dispatchEvent(new Event("change"));
  }
  walkGoal=goal;
  pickGuideTarget(true);
  if(walkGoal===goal)showToast(t("{name}へ案内します。地図で切り替え・一時停止ができます。",{name:goal.label}),3300);
}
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
const birchSky = createBirchSky({ scene, renderer, home: HOME, avenue: avDir, heightAt, env, birches });
// 白樺並木の中ほどから本館の方を見る。散歩中のカメラとプレイヤーは動かさない。
const shioriHome = { style:"shiori", mesh:{ position:new THREE.Vector3() } };
const shiori = createShiori({
  honours:()=>quests.honours,clothingArt,
  canShow:o=>quests.shioriRecords()(o) && (quests.visibleRecord(o)||quests.firstNoteEntry()?.o===o),
  userName:()=>myName(),
  atBirches:()=>quests.canTalk("shiori",player.x,player.z),
  readInvitation:()=>quests.readInvitation(),
  tryLook:(key,back)=>key?.startsWith("paper.")||key==="paper"?
    quests.bindery({key,returnTo:back}):wardrobe.open({shop:true,key,returnTo:back}),
  startHome() {
    const [x, z] = toXZ(141.50736, 43.075905);
    shioriHome.mesh.position.set(x, heightAt(x,z), z);
    conversation.show(shioriHome, { home:true, pair:false, beat:"hello", familiar:true });
  },
  reactHome: () => conversation.reactHome(),
  endHome: () => conversation.end(shioriHome),
  birchStory: quests.birchStory, onGoList: quests.onGoList, lookUp: birchSky.start,
  walk: firstWalk, photoAttrs, observationLink, month: gameMonth, fieldGuide,
  place: o => whereIs(o.x, o.z).near,
  record: (o,firstPage) => quests.recordWithShiori(o, whereIs(o.x, o.z).near, firstPage),
  addGo: name => quests.addToGoList(name, true),
  nextPerson: () => quests.nearestNpc(true),
  candidate: key => key==="first" && !firstWalk.seen ? practicePhoto() : walkCandidate(key),
  alternate: key => walkCandidate(key, allObs),
  guide(target, key) {
    const practice = key === "first" && !firstWalk.seen;
    walkGoal = key ? { key, target, practice } : { npc: target.id, label: target.call };
    if (practice) tutorial.start(false, true);
    showToast(t("矢印の先へ。 {name}",{name:key ? speciesName(target) : target.call}));
  },
  filters() {
    if (TOUCH && document.body.classList.contains("hud-min")) $id("hud-toggle")?.click();
    $id("filters-toggle").click();
  },
  replay() { practice.stop(); tutorial.stop(); intro.start(true); },
  desk(mode) {
    const id = mode === "tag" ? "tag_guide" : "taikai";
    const npc = quests.friendOf(id);
    return npc && { id, call:withSan(npc.call) };
  },
  game(mode,back) { tag.open(mode,back); },
  exit: finishCampusEvent,
  touch: TOUCH,
  hour: () => env.hour,
  startTutorial: back => practice.openIndex({returnTo:back,leave(){}}),
  firstReport: report => !firstWalk.classMode && practice.firstReport(report),
  panelOpened: () => panelOpened(),
  panelClosed: () => panelClosed(),
  openBook: (sec,back) => quests.from(back,()=>quests.openBookAt(sec)),
  openStudy: (path,back) => quests.from(back,()=>quests.notebook.show(path)),
  seasonLetter:()=>quests.notebook.seasons.allowed()?quests.notebook.seasons.info():"",
  local:()=>quests.localProgress,
  openPeople:(back,tab)=>quests.people(back,tab),
  person:quests.friendOf,
  showPerson:quests.person,
  showPlace(id,back){
    toggleBigMap(true,back,{overview:true});
    if(!bigmapEl.hidden&&id)openAtlas("district",id);
  },
  letters:()=>quests.unreadLetters,
  openLetter:back=>quests.from(back,()=>quests.notebook.show("letters")),
  openBoard: back=>exhibition.open(back),
  todayPick: () => quests.todayPick(),
  newSince: (day) => allObs.filter((o) => o.added && o.added > day).length,
  boardLatest: () => exhibition.latest(),
  nextStep(id) {
    const step=quests.nextStep(id);
    if(id||step.journal&&step.person)return step;
    const tip=walkInformation(step).advice;
    if(tip.key==="first")return {text:tip.note,leaf:true};
    if(tip.key==="resume")return {text:tip.note,resume:true};
    if(tip.key==="journal"&&!step.person)return {text:step.journal?step.text:tip.note,journal:true};
    return step;
  },
  firstLeaf:back=>quests.openFirstLeaf(back),
  continueLesson:()=>infoDestination("resume"),
  openJournal: quests.openJournal,
  bookCount: () => quests.bookCount(),
  calendarHtml: (shift) => quests.calendarHtml(shift),
  recall: shioriRecall,
  veteran: () => { if (!firstWalk.legacy) return false; try { return localStorage.getItem("tutorialDone") === "1" || quests.bookCount() > 0; } catch { return false; } },
  tutorialDone: () => { try { return localStorage.getItem("tutorialDone") === "1"; } catch { return true; } },
  reqCtx: () => ({
    bookCount: quests.bookCount(), doneTotal: quests.doneTotal(), stampsAll: stamps.all, stamps:stamps.got,
    badges:quests.badgeLevels(),posters:shioriPosters,letters:quests.lettersRead,stats:quests.honours.data.stats,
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
    const pond = pondCenter;
    const barn = campusSpots.list().find(s => s.id === "sign-barn");
    list = [
      { id: "白樺並木", name: "白樺並木", icon: "tree", pts: [[HOME.x, HOME.z]], r: 18 },
      at("中央館", "here", bld("中央館"), 30),
      pond ? { id: "成池", name: "成池", icon: "rain", pts: [[pond.x, pond.z]], r: 30 } : null,
      at("黒澤記念講堂", "here", bld("黒澤記念講堂"), 28),
      at("希望の塔", "here", bld("希望の塔"), 20),
      // 場所と表示名を更新しても、これまでに押したスタンプのキーは変えない。
      barn ? { id:"インテリジェント牛舎", name:"牛舎と牧草地", icon:"paw", pts:[[barn.x,barn.z]], r:24 } : null,
      walkCourses.forest ? { id: "森の散策路", name: "森の散策路", icon: "leaf", pts: walkCourses.forest.path.map((p) => [p.x, p.z]), r: 15 } : null,
      { id: "南西の圃場", name: "南西の圃場", icon: "flower", pts: [toXZ(141.5062, 43.0684)], r: 60 },
    ].filter(Boolean);
    return list;
  };
})();
const stamps = createStamps({
  owned: () => { try { return shiori.rewards().stamps; } catch { return false; } },
  spots: stampSpots,
  showToast: deferWalkNotice,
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
const bmStyle = $id("bm-style");
function showStyles(open,focus=false) {
  bmStyle.setAttribute("aria-expanded",String(open));
  if (focus) (open ? bmBases.querySelector("button.on:not([hidden])") || bmBases.querySelector("button:not([hidden])") : bmStyle)?.focus({preventScroll:true});
}
bmStyle.onclick=e=>showStyles(bmStyle.getAttribute("aria-expanded")!=="true",!e.detail);
bigmapEl.addEventListener("click",e=>{
  if(!bmStyle.contains(e.target) && !bmBases.contains(e.target))showStyles(false);
},true);
function markBasemap(button,active) {
  button.classList.toggle("on",active);
  button.setAttribute("aria-pressed",String(active));
  if(active){
    bmStyle.querySelector("span").textContent=button.textContent;
    bmStyle.setAttribute("aria-label",t("背景の地図を選ぶ。現在は{name}",{name:t(button.textContent)}));
  }
}
function syncMapLanguage() {
  for (const button of bmBases.children) {
    // 外部の地図タイルに焼き込まれた日本語は翻訳できないため、日本語以外では航空写真を使う。
    button.hidden = getLanguage() !== "ja" && !["gsi-photo","campus"].includes(button.dataset.id);
    markBasemap(button,button.dataset.id === bigmap.basemap);
  }
}
for (const b of [{id:"campus",label:"絵本"},...BASEMAPS]) {
  const btn = document.createElement("button");
  btn.type = "button"; btn.textContent = b.label; btn.dataset.id = b.id;
  btn.classList.toggle("on", b.id === bigmap.basemap);
  btn.onclick = (e) => {
    e.stopPropagation();
    const pos = currentMapView();
    if (mapVisit && bigmap.setBasemap(b.id)) {
      mapVisit.position = pos;
      loadMap(frameMapVisit);
    }
    for (const c of bmBases.children) markBasemap(c,c===btn);
    showStyles(false,bmStyle.offsetWidth>0);
  };
  bmBases.append(btn);
}
syncMapLanguage();
document.addEventListener("languagechange", syncMapLanguage);
// ---- 全体図で場所を選ぶ（目印を置く・遊覧飛行の行き先）。message を出して、次の1回のタップで cb(x, z, 建物の名前) ----
const bmModeEl = document.getElementById("bm-mode");
function pinMode(enabled){
  $id("bm-pin").classList.toggle("on",enabled);
  $id("bm-pin").setAttribute("aria-pressed",String(enabled));
}
function pickOnBigMap(message, cb, from) {
  if (bigmapEl.hidden) toggleBigMap(true,from,{overview:true});
  if (bigmapEl.hidden) return;
  bmModeEl.innerHTML = `${icon("here")} ${escapeHtml(message)}<button type="button" class="bm-mode-cancel">やめる</button>`;
  bmModeEl.hidden = false;
  pinMode(true);
  const done = () => { bmModeEl.hidden = true; pinMode(false); };
  bmModeEl.querySelector(".bm-mode-cancel").onclick = (e) => {
    e.stopPropagation();
    bigmap.cancelPick(); done();
    if(from)closeMapToOrigin();
  };
  // 読み込み中でも、地図を二重に開かず場所の選択を引き継ぐ。
  bigmap.pick((x,z,name)=>{done();cb(x,z,name);});
}
// 目印のボタン: 押してから、置きたい場所をタップ（もう一度押すとやめる）
document.getElementById("bm-pin").onclick = (e) => {
  e.stopPropagation();
  if (!bmModeEl.hidden) return bmModeEl.querySelector(".bm-mode-cancel").click();
  pickOnBigMap("目印を置く場所を選ぼう。同じ所で消せます。", (x, z) => placePin(x, z, 15));
};
// 全体図を開いているときのキー（＋／− で拡大縮小）。処理したら true
function bigMapKey(e) {
  if (bigmapEl.hidden) return false;
  if (bmStyle.getAttribute("aria-expanded")==="true" && e.code==="Escape"){
    showStyles(false,true);e.preventDefault();return true;
  }
  if(atlasOpen()){
    if(e.code==="Escape"||e.code==="Backspace"||e.code==="KeyN"){
      e.preventDefault();if(!e.repeat)priorAtlas();
    }
    return true;
  }

  if (e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+") { bigmap.zoomIn(); return true; }
  if (e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-") { bigmap.zoomOut(); return true; }
  return false;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const { checkTextSizes, showDevReport } = createDevChecks({ quests, exhibition, escapeHtml });

// ---- 相棒を選ぶボタン ----
const pickerEl = document.getElementById("picker");
// 7枚をまとめて読む。写真の準備ができるまでは元の絵で選べる。
const buddyFaces = new Image();
buddyFaces.onload = () => document.body.classList.add("buddy-faces");
buddyFaces.src = "assets/models/companions/faces.webp";
addEventListener("call-buddy", () => whistle()); // 閉じた相棒のボタンをダブルタップしたとき（mobile-ui.js）
MOUNT_KEYS.forEach((k, i) => {
  const b = document.createElement("button");
  b.dataset.kind = k;
  const { name, icon } = MOUNT_TYPES[k];
  const shortcut = TOUCH ? "" : `<kbd>${i + 1}</kbd>`;
  b.innerHTML = `<span class="buddy-face" data-face="${k}" aria-hidden="true">${icon}</span>${shortcut}<small>${name}</small>`;
  if (!TOUCH) b.setAttribute("aria-keyshortcuts", String(i + 1));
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
  for (const b of pickerEl.children) {
    const active = b.dataset.kind === buddy.kind;
    b.classList.toggle("on", active);
    b.setAttribute("aria-pressed", String(active));
  }
}
updatePicker();

const keys = {};
let vy = 0, onGround = true, smoothCamY = null, ridePull = 0;
const treeHooks = createTreeHooks(forest, birches, woodland);
const walkMotion = createWalkMotion({
  THREE, scene, player, eye: EYE, buildingFootprints, treeHooks, groundAt, blockedAt,
  inBounds: (x, z) => x >= gx0 + 5 && x <= gx1 - 5 && z >= gz0 + 5 && z <= gz1 - 5,
});
function canMoveOnWalk() {
  return !featureMenu?.active && !lens?.active && isActive() && startEl.classList.contains("hidden") && !autoWalk && !drone.active &&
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
  vy = riding ? 4 : walkJumpSpeed(quests.walkMobility.air, quests.walkEffects.jump);
  onGround = false;
}
function castWalkWeb() {
  if (!canMoveOnWalk() || riding || !quests.walkMobility.web || quick.open) return;
  const yaw = yawOf();
  if (!walkMotion.cast(yaw, euler.x,quests.walkMobility.air)) {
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
const birdReturn=document.createElement("button");
birdReturn.type="button";birdReturn.id="bird-return";birdReturn.hidden=true;
birdReturn.innerHTML=`${icon("back")} 地上に戻る${TOUCH?"":"<kbd>M</kbd>"}`;
birdReturn.onclick=e=>{
  e.stopPropagation();
  if(!isBird())return;
  toggleBirdView();
  if(!TOUCH&&!controls.isLocked&&!ctrlFree)requestWalkLock();
};
$id("hud").append(birdReturn);
// ---- クイックコマンド（PC）: スペースキーを押したままマウスを動かして選ぶ。軽く押せばジャンプ ----
const QUICK = [
  { label: "手を振る", icon: poseArt("wave"), run: () => playGesture("wave") },
  { label: "喜ぶ", icon: poseArt("joy"), run: () => playGesture("joy") },
  { label: "指を指す", icon: poseArt("point"), run: () => playGesture("point") },
  { label: "一緒に行こう", icon: poseArt("come"), run: () => playGesture("come") },
  { label: "お辞儀", icon: poseArt("bow"), run: () => playGesture("bow") },
  { label: "相棒を呼ぶ", icon: illustration("whistle"), run: () => whistle() },
  { label: "動物を呼ぶ", icon: illustration("songbird"), run: () => callCritters() },
  { label: "こんにちは！", icon: illustration("talk"), run: () => sendChat(0) },
  { label: "写真を撮る", icon: illustration("camera"), run: () => photo.openMenu() },
];
const quick = createQuickWheel({
  items: QUICK,
  onTap: () => jump(),
  // メニューを出している間は、マウスで見回さない
  onOpen: () => { controls.pointerSpeed = 0; pauseLegend(); },
  onClose: () => { controls.pointerSpeed = 1; },
});
document.addEventListener("mousemove", (e) => { if (quick.open) quick.move(e.movementX, e.movementY); });
function cancelWalkActions() { quick.cancel(); walkMotion.release(); }
lens=binoculars({
  camera,head,controls,touch:TOUCH,toast:showToast,
  search:()=>scanDirection(markers.visible,markers.state,player),
  prepare(){
    if(!canMoveOnWalk()||readingPanel()||ctrlFree||uiFree||pointer.position||!detail.hidden||quick.open)return;
    if(!onGround||riding||tour||walkMotion.hooked){
      showToast("地面に立ってから、双眼鏡をのぞこう");return;
    }
    const previous={viewMode,bodyYaw,gestureViewBack,labels:photoPrepare({m:true})};
    clearPanelInput();
    viewMode=0; gestureViewBack=null;
    markers.setLens(true);
    quests.stampAction("lens");
    return previous;
  },
  restore(pose){
    ({viewMode,bodyYaw,gestureViewBack}=pose);
    pose.labels();
    resetLookInput();
    markers.setLens(false);
    wheelSwitchAt=performance.now();
  }
});
function leaveWalkWindow() {
  releaseWalkLock();
  // 別のアプリで離したキーの keyup は届かない。走り続ける設定は保持する。
  if (useWalkView()) {
    walkView.stop();
    resetLookInput();
    if (autoMove) setAutoMove(0);
  }
  cancelWalkActions();
  for (const code in keys) keys[code] = false;
  lastShift = -Infinity;
  if (ctrlFree) {
    ctrlFree = false;
    ctrlHint.hidden = true;
    photoCursor = !controls.isLocked && !uiFree;
  }
}
addEventListener("blur", leaveWalkWindow);
addEventListener("pagehide", leaveWalkWindow);
document.addEventListener("visibilitychange", () => { if (document.hidden) leaveWalkWindow(); });
addEventListener("keydown", (e) => {
  if (quick.handle(e)) return;
  if (scenery) {
    if (["Escape","Digit0"].includes(e.code)) {
      if(!e.repeat)setScenery(false);
      e.preventDefault(); return;
    }
    if (!["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight","Space","KeyC","KeyV"].includes(e.code)) return;
  }
  if(lens.handle(e)||stackPanel.handle(e))return;
  if (tag?.busy) {
    if (tag.playing && !tag.typing && !confirming() && !e.repeat && !e.isComposing &&
        !e.ctrlKey && !e.metaKey && !e.altKey && /^(Key[WASD]|Arrow(Up|Left|Down|Right))$/.test(e.code)) requestWalkLock();
    if (e.code === "Escape" && tag.playing && !e.repeat && !e.isComposing) {
      if (tag.typing && controls.isLocked) talkEscapeAt = performance.now();
      else if (!controls.isLocked && performance.now() - talkEscapeAt < 250) return;
    }
    tag.key(e);
    return;
  }
  if (!social.listEl.hidden && !social.listEl.classList.contains("closing")) { social.key(e); return; }
  if(e.code==="Escape"&&!e.repeat&&photo.cancelShot()){e.preventDefault();return;}
  if(!gestureEl.hidden){gestureKey(e);return;}
  if (photo.panelOpen) {
    if(e.code==="Escape"){e.preventDefault();if(!e.repeat)photo.previous();}
    return;
  }
  if (!bigmapEl.hidden && (!gpsDialogEl || gpsDialogEl.hidden) && detail.hidden) {
    if (mapKey.handle(e)) return;
    if (e.target===bmCalRange && (e.code==="Escape" || e.code==="KeyN")) {
      e.preventDefault();
      if (!e.repeat) previousMap();
      return;
    }
  }
  if (e.code === "Backspace" && !e.altKey && !e.ctrlKey && !e.metaKey &&
      !e.target.closest?.("input,textarea,select,[contenteditable]") && startEl.classList.contains("hidden")) {
    if (!detail.hidden || quests.open) {
      e.preventDefault();
      if (!e.repeat) {
        if (!detail.hidden) previousDetail();
        else quests.key({code:"Escape", preventDefault() {}});
      }
    }
    return;
  }
  if (e.code === "Escape") {
    if (e.repeat) { e.preventDefault(); return; }
    if (!detail.hidden) {
      e.preventDefault();
      if (controls.isLocked && detail.classList.contains("walk-detail")) photoEscapeAt = performance.now();
      previousDetail();
      return;
    }
  }
  if (playBtn.disabled || autoWalk || $id("walk-index")?.open) return;
  if (exhibition.isOpen && readingPanel()?.id==="exhibit") {
    exhibition.key(e);
    return;
  }
  if (e.target.closest?.("input, textarea, select")) return;
  // 窓の中では、Enter やスペースを押したときに選んだ項目をそのまま操作する。
  if (!startEl.classList.contains("hidden")) {
    if (e.code === "Escape" && !e.repeat && (controls.isLocked || startEl.classList.contains("paused")) && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      startEl.querySelector(".paper-prev").click();
    }
    return;
  }
  if ((e.key === "Enter" || e.key === " ") && !controls.isLocked &&
      e.target.closest?.("button, summary, a[href]")) return;
  if (!detail.hidden && detail.classList.contains("reading-detail") && readingPanel() === detail) {
    if (e.code === "Tab") {
      const buttons=[...detail.querySelectorAll("button:enabled,a[href],summary,[tabindex='0']")]
        .filter(el=>el.getClientRects().length && getComputedStyle(el).visibility!=="hidden");
      const index=buttons.indexOf(document.activeElement);
      if (buttons.length && (index<0 || (e.shiftKey ? !index : index===buttons.length-1))) {
        e.preventDefault();
        buttons.at(e.shiftKey ? -1 : 0).focus();
      }
    }
    return;
  }
  if (walkDesk.active) return;
  if (summaryCardEl.open) return;
  if (gpsDialogEl && !gpsDialogEl.hidden) {
    if (e.code === "Escape") { closeGpsDialog(); e.preventDefault(); }
    if (e.code==="Tab") {
      const buttons=[...gpsDialogEl.querySelectorAll("button,input")];
      const i=buttons.indexOf(document.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
      e.preventDefault();
    }
    return;
  }
  if (obsPreview && e.code === "Enter" && previewBarEl.contains(e.target)) return;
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
  if (chat.key(e)) return;
  if (!tourMenu.hidden) {
    const entries=[...tourMenu.querySelectorAll("button")];
    const active=entries.indexOf(document.activeElement);
    if (["Escape","Backspace","KeyT"].includes(e.code)) {
      if(!e.repeat)leaveTourList(true);
    } else if (e.code==="Tab"||e.code.startsWith("Arrow")||e.code==="Home"||e.code==="End") {
      const delta=e.shiftKey||e.code==="ArrowUp"||e.code==="ArrowLeft"?-1:1;
      const index=e.code==="Home"?2:e.code==="End"?entries.length-1:(active+delta+entries.length)%entries.length;
      entries[index]?.focus();
    } else if (e.code==="Enter"||e.code==="NumpadEnter"||e.code==="Space") {
      if(!e.repeat)entries[active]?.click();
    } else return;
    e.preventDefault();
    return;
  }
  // 「閉じる」のある窓が開いているときの Enter は、その窓を閉じるだけ（チャットは、もう一度 Enter を押したときに開く）
  if (e.code === "Enter" && !e.repeat) {
    if (!detail.hidden) { dismissDetail(); e.preventDefault(); return; }
    const open = DISMISSABLE.find((d) => d.el() !== chatEl && d.open());
    if (open) { open.close(); e.preventDefault(); return; }
  }
  if (e.code === "Enter" && !e.repeat && startEl.classList.contains("hidden")) { e.preventDefault(); toggleChat(true); return; }
  if (e.code === "KeyI" && !TOUCH && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey &&
      !e.isComposing && !e.defaultPrevented && !e.target.isContentEditable && canOpenWalkMenu()) {
    e.preventDefault();
    walkDesk.open("info");
    return;
  }
  if (e.code === "KeyH" && !e.repeat) { showKeyHelp(); return; }
  if (bigMapKey(e)) return;
  if (e.code === "KeyN" && !e.repeat) { if(bigmapEl.hidden) toggleBigMap(true);else closeMapToOrigin();return; }
  if (e.code === "KeyO" && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !readingPanel()) { e.preventDefault(); toggleOnlineList(true); return; }
  if (e.code === "Escape" && !bigmapEl.hidden) { previousMap(); return; }
  if (e.code === "Escape" && controls.isLocked && escapeRequested && !uiFree) {
    e.preventDefault();
    pause();
    return;
  }
  if (e.code === "Escape" && startEl.classList.contains("hidden") && !controls.isLocked) {
    touchPlaying = false;
    pause();
    return;
  }
  if (e.repeat || blockWalkStart(e)) return;
  if (photoCursor && !e.repeat && !e.ctrlKey && !e.metaKey && /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) requestWalkLock();
  if (autoMove && /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) setAutoMove(0);
  keys[e.code] = true;
  // マウス固定を使わなくても、短押しのジャンプと長押しの操作の輪を使える。
  if (e.code === "Space") {
    if (TOUCH || scenery || flying()) jump();
    else { e.preventDefault(); quick.press(); }
  }
  if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) castWalkWeb();
  if (e.code === "KeyM") toggleBirdView();
  if (e.code === "KeyV") cycleView();
  if (e.code === "KeyE") interact();
  if (e.code === "KeyQ" && !e.repeat) whistle();
  if (e.code === "KeyL" && !e.repeat) goHome();
  if (e.code === "KeyR" && !e.repeat) callCritters();
  if (e.code === "KeyT" && !e.repeat) toggleTour();
  if (e.code === "KeyB" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) lens.open();
  if (e.code === "KeyU" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) cycleAvatar();
  if (e.code === "KeyP" && !e.repeat) setPhotoMode(!markers.photoMode);
  if (e.code === "KeyG" && !e.repeat) toggleGestures();
  if (e.code === "Digit0" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) setScenery(true);
  if (e.code === "KeyY" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) photo.openMenu();
  const n = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8"].indexOf(e.code);
  // しぐさの一覧を閉じているときは相棒を選ぶ。
  if (n >= 0 && n < MOUNT_KEYS.length && !e.repeat) {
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
  if (!e.ctrlKey && ctrlFree && freeWalkPointer()) {
    ctrlFree = false;
    ctrlHint.hidden = true;
    photoCursor = !uiFree;
  }
  if (e.code === "Escape" && photoCursor && detail.hidden) resumeAfterDetail();
  if (e.code === "KeyF") walkMotion.release();
  if (e.code === "Space") quick.release();
});
// マウスのホイール: 3人称・引きのカメラの距離を変える。1人称で手前に回すと3人称に、3人称で寄りきると1人称に戻る（スマホのピンチと同じ）
let wheelSwitchAt = 0;
addEventListener("wheel", (e) => {
  if(lens.wheel(e)||stackPanel.wheel(e))return;
  // Ctrl＋ホイールはページ倍率だけを止め、ゲーム内の操作には渡す。
  if (e.defaultPrevented && !e.ctrlKey) return;
  if (uiFree && pointer.position && controls.isLocked) {
    // ブラウザが固定前の位置を動かすと、照準を合わせた場所と二か所が同時に動く。
    if (e.cancelable) e.preventDefault();
    return scrollReading(e);
  }
  if (tag?.busy || !startEl.classList.contains("hidden")) return;
  if (uiFree || readingPanel() || document.querySelector("dialog[open]")) {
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
}, { passive: false });

// 画面下の短い知らせ
// （知らせの変数は、起動の途中で知らせが出ても使えるように、上の「苦手な生き物」の前で宣言している）
// 登録票にほかの知らせを重ねない。途中の知らせは読めなかった分だけ後で見せる。
function holdToast(on) {
  toastHeld = on;
  if(on && toastNow){
    const {text,slot,prio,ms,at}=toastNow;
    const remaining=ms-(Date.now()-at);
    if(remaining>380)queueToast(text, Math.max(1000,remaining), slot, prio);
  }
  hideToast();
}
function hideToast() {
  clearTimeout(toastTimer); toastEl.hidden = true; toastNow = null;
  if(toastHeld)return;
  const now = Date.now();
  for(let i=toastQueue.length-1;i>=0;i--)if(now-toastQueue[i].queued>8000)toastQueue.splice(i,1);
  if (toastQueue.length) setTimeout(() => {
    if (toastHeld || toastNow || !toastQueue.length) return;
    const n = toastQueue.shift();
    putToast(n.text, n.ms, n.slot, n.prio);
  }, 150);
}
function dismissToast(slot) {
  if (!slot) return;
  const pending = toastQueue.findIndex(n => n.slot===slot);
  if (pending>=0) toastQueue.splice(pending,1);
  if (toastNow?.slot===slot) hideToast();
}
function putToast(text, ms, slot, prio=toastPrio(ms)) {
  if (!legendEl.hidden) pauseLegend();
  toastEl.classList.toggle("brief",prio===1);
  toastEl.classList.toggle("quest-note",prio===1 && typeof slot==="string" && slot.startsWith("quest-"));
  toastEl.textContent = text; toastEl.hidden = false;
  toastNow = { text, ms, prio, at: Date.now(), slot };
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, ms);
}
saveWarnings.addEventListener("failure",()=>showToast("保存できていません。メニューの「データ管理」から書き出してください。",6000,"save"));
function showToast(text, ms = 1800, slot) {
  const tx = t(text), prio = toastPrio(ms);
  // 招待直後に数人が合流しても、前の人数を順番に読み上げない。
  if (slot) {
    const pending = toastQueue.findIndex(n => n.slot === slot);
    if (pending >= 0) toastQueue.splice(pending, 1);
    if (toastNow?.slot === slot) { putToast(tx, ms, slot); return; }
  }
  if (toastNow?.text === tx || toastQueue.some((q) => q.text === tx)) return;
  const busy = toastNow && !toastEl.hidden && (Date.now() - toastNow.at < 1200 || toastNow.prio > prio);
  if (!busy && !toastHeld) { putToast(tx, ms, slot); return; }
  queueToast(tx,ms,slot,prio);
}
function queueToast(text,ms,slot,prio) {
  toastQueue.push({ text, ms, prio, slot, queued: Date.now() });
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
function resetWalkStick() {
  walkView.stop();
  const id = stick.id;
  stick.id = null;
  stick.x = stick.y = 0;
  if (!TOUCH) return;
  const el = document.getElementById("stick");
  document.getElementById("knob").style.transform = "";
  el.classList.remove("scenery-stick");
  el.style.left = el.style.top = "";
  if (id !== null && el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
}
const look = { id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0 };
// 自動で進む（スマホ）: 0 止まる → 1 歩き続ける → 2 走り続ける。▶ ボタンで切り替える
// 忍び足: PC は右ボタン、スマホは景色を長押ししている間、ゆっくり進む（キーやスティックと一緒なら、その向きへ）
let sneak = false, sneakTimer = 0;
function setSneak(on) {
  if (sneak === on) return;
  sneak = on;
  if (on) showToast("忍び足", 900);
}
addEventListener("contextmenu", (e) => { if (!e.target.closest?.("input, textarea")) e.preventDefault(); });
let walkResetAt = -Infinity;
const staleWalkEvent = e => document.hidden || (e.timeStamp > 0 && e.timeStamp < walkResetAt);
function blockWalkStart(e) {
  if (!useWalkView() || autoWalk || flying()) return false;
  return staleWalkEvent(e) || !!readingPanel() || (!detail.hidden && detail.classList.contains("walk-detail"));
}
const walkDrag = createLookDrag({
  setSneak,
  canSneak: () => canMoveOnWalk() && !ctrlFree && !uiFree && !quick.open &&
    !readingPanel() && detail.hidden && !flying() && !scenery,
});
addEventListener("mousedown", e => {
  if (TOUCH || tag?.busy || e.button !== 2 || !isActive() || uiFree || ctrlFree || quick.open ||
      (!controls.isLocked && e.target !== renderer.domElement) || blockWalkStart(e)) return;
  if (controls.isLocked) { if (!lens.active) setSneak(true); return; }
  walkView.resetLook();
  walkDrag.begin(e, !lens.active && useWalkView() && !scenery && !flying());
});
// 押した後にカーソルがボタンの上に移っても、左右それぞれの解除を受け取る。
addEventListener("mouseup", (e) => {
  if (!TOUCH && tag?.playing) tag.mouse(e);
  else if (e.button === 2) walkDrag.reset();
}, true);
addEventListener("pointercancel", e => {
  if (!TOUCH && tag?.playing) tag.mouse(e);
  else if (!TOUCH) walkDrag.reset();
}, true);
const lookDelta = { x:0, y:0 };
const highWalkView = () => walkView.fixed && viewMode === 1 && !flying() && !tutorial.running && !practice.active;
function userLook(dx, dy, scale, time) {
  if (useWalkView() && !lens.active) walkView.look(dx, dy, scale, time, lookDelta, highWalkView());
  else { lookDelta.x = dx * scale; lookDelta.y = dy * scale; }
  euler.setFromQuaternion(head.quaternion);
  euler.y -= lookDelta.x;
  euler.x = Math.max(-1.4, Math.min(1.4, euler.x - lookDelta.y));
  head.quaternion.setFromEuler(euler);
  lastLook = elapsed;
}
// 視点を固定した場合も、散歩の上下と左右の設定を独立に反映する。
// 窓の照準・双眼鏡・対戦には、それぞれの専用操作を使う。
addEventListener("mousemove", e => {
  if (TOUCH || !controls.isLocked || !useWalkView() || lens.active || pointer.position || quick.open) return;
  e.stopPropagation();
  if (isActive() && !uiFree && !ctrlFree && !autoWalk && !blockWalkStart(e)) {
    userLook(e.movementX, e.movementY, .002, e.timeStamp);
  }
}, true);
// 固定していないときは、景色から始めた右ドラッグだけで見回せる。
addEventListener("mousemove", (e) => {
  if (TOUCH || controls.isLocked || featureMenu?.active) return;
  if (tag?.busy) {
    if (!tag.playing || confirming() || !tag.mouse(e, renderer.domElement)) return;
  } else {
    const drag = walkDrag.move(e);
    const free = uiPrefs.cameraInput === "move" && e.target === renderer.domElement &&
      e.buttons === 0 && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !lens.active && !drone.active;
    if (!(drag || free) || !isActive() || uiFree || ctrlFree || quick.open || autoWalk ||
        staleWalkEvent(e) || readingPanel() || !detail.hidden) return;
  }
  userLook(e.movementX, e.movementY, .004 / lens.power, e.timeStamp);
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
  const pace = document.getElementById("t-pace");
  if (pace) {
    pace.hidden = !n;
    pace.innerHTML = n===1 ? icon("run")+"<small>走る</small>" : icon("walk")+"<small>歩く</small>";
    pace.setAttribute("aria-label", n===1?"自動で走る":"自動で歩く");
  }
}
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
  walkResetAt = performance.now();
  walkDrag.reset();
  walkView.resetLook();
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
  if(lens.active){
    if(pinch.d0>=10)lens.zoomBy(d/pinch.d0);
    pinch.d0=d;
    return;
  }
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
  let R = 42;
  const moveStick = (e) => {
    const r = stickEl.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    stick.x = dx / R; stick.y = dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // 歩き始めたら自動移動も解除する。指を離したときに動き出すのを防ぐ。
    if (autoMove && Math.hypot(stick.x, stick.y) > WALK_STICK_LIMIT) setAutoMove(0);
  };
  // 指が部品の外に出ても追い続ける（使えない環境では無視して続ける）
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch {} };
  stickEl.addEventListener("pointerdown", (e) => {
    if (stick.id !== null || e.button !== 0 || blockWalkStart(e)) return;
    R = Math.max(28,stickEl.clientWidth*.36);
    stick.id = e.pointerId;
    capture(stickEl, e.pointerId);
    moveStick(e);
  });
  stickEl.addEventListener("pointermove", (e) => e.pointerId === stick.id && moveStick(e));
  const releaseStick = (e) => {
    if (e.pointerId !== stick.id) return;
    resetWalkStick();
  };
  stickEl.addEventListener("pointerup", releaseStick);
  stickEl.addEventListener("pointercancel", releaseStick);
  stickEl.addEventListener("lostpointercapture", releaseStick);
  const stopStick = () => {
    if (stick.id !== null) releaseStick({pointerId:stick.id});
  };
  window.addEventListener("blur", stopStick);
  window.addEventListener("pagehide", stopStick);
  document.addEventListener("visibilitychange", stopStick);

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    // 鬼ごっこはダッシュ中にも向きを変えられる専用操作に任せる。
    if (autoWalk || tag?.busy || blockWalkStart(e)) return;
    if (scenery && e.clientX < innerWidth*.45 && stick.id===null) {
      stickEl.style.left = Math.max(0,Math.min(innerWidth-stickEl.offsetWidth,e.clientX-stickEl.offsetWidth/2))+"px";
      stickEl.style.top = Math.max(0,Math.min(innerHeight-stickEl.offsetHeight,e.clientY-stickEl.offsetHeight/2))+"px";
      stickEl.classList.add("scenery-stick");
      stick.id=e.pointerId;
      capture(stickEl, e.pointerId);
      moveStick(e);
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    capture(canvas, e.pointerId);
    // 2本目の指が触れたら、見回すのをやめてピンチにする
    if (ptrs.size === 2) {
      clearTimeout(sneakTimer);
      setSneak(false);
      look.id = null;
      pinch = { d0: pinchDistance(), z0: zoom, drone: drone.active };
      return;
    }
    if (look.id !== null || pinch) return;
    walkView.resetLook();
    look.dragged = false; look.id = e.pointerId; look.x = look.sx = e.clientX; look.y = look.sy = e.clientY; look.t = performance.now();
    // 指をあまり動かさずに押し続けたら、忍び足（指を動かすと、進む向きも変えられる）
    clearTimeout(sneakTimer);
    const id = e.pointerId;
    if (!lens.active && !drone.active && !flying() && !scenery) sneakTimer = setTimeout(() => {
      if (look.id === id && !look.dragged && !pinch && canMoveOnWalk() && !readingPanel()) setSneak(true);
    }, 630);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) { applyPinch(); return; }
    if (e.pointerId !== look.id) return;
    const drift = Math.hypot(e.clientX - look.sx, e.clientY - look.sy);
    if (useWalkView() && !lens.active && !look.dragged) {
      // 写真を選んだ指の小さなずれを見回しや忍び足と取り違えない。
      if (drift < (walkView.quiet ? 6 : 4)) return;
      look.dragged = true;
      clearTimeout(sneakTimer);
    }
    if (drift >= 10) look.dragged = true;
    userLook(e.clientX - look.x, e.clientY - look.y, .005 / lens.power, e.timeStamp);
    look.x = e.clientX; look.y = e.clientY;
  });
  const endLook = (e) => {
    if (!ptrs.delete(e.pointerId)) return;
    if (e.pointerId === look.id || ptrs.size === 0) { clearTimeout(sneakTimer); if (sneak) { setSneak(false); look.id = null; return; } }
    // ピンチが終わったら（指が1本以下）、残った指では見回さない（指を全部離してから、また見回せる）
    if (pinch) { if (ptrs.size < 2) pinch = null; look.id = null; return; }
    if (e.pointerId !== look.id) return;
    look.id = null;
    const tap = !look.dragged && !scenery && performance.now() - look.t < 300 && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 10;
    if (!lens.active && !tag?.busy && tap && e.type === "pointerup" && !pickAt(e.clientX, e.clientY)) {
      if (!detail.hidden) detail.hidden = true;
      else if (tutorial.step === "seek" || tutorial.step === "photo") pickNearbyPhoto();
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
  document.getElementById("t-pace").onclick = () => setAutoMove(autoMove===1?2:1);
  document.getElementById("t-stop").onclick = () => setAutoMove(0);
  document.getElementById("t-home").onclick = goHome;
  document.getElementById("t-photo").onclick = () => photo.openMenu();
  viewBtn.onclick = cycleView;
  document.getElementById("t-ride").onclick = interact;
  document.getElementById("t-call").onclick = callCritters;
  document.getElementById("t-run").onclick = toggleRunLock;
  document.getElementById("t-auto").onclick = () => setAutoMove(1);
  document.getElementById("t-tour").onclick = toggleTour;
  gestureBtn.onclick = () => toggleGestures();
  document.getElementById("t-chat").onclick = () => toggleChat();
  document.getElementById("t-pause").onclick = () => {
    stopStick();
    resetLookInput();
    if (canOpenWalkMenu()) featureMenu.open();
    else if (!featureMenu?.active && !readingPanel()) pause();
  };
}

// 画面中央の目印をクリックで詳細
const ray = new THREE.Raycaster();
// 全画面では視点用のマウスを解放せず、中央の点を動かして印を選ぶ。
// 固定を外したあとも、拡大写真やメニューでは設定で選んだ形のカーソルを使う。
let ctrlFree = false;
let ctrlPickCount = 0; // Ctrl+クリックで詳細を開いた回数（チュートリアルで使う）
const ctrlHint = document.getElementById("ctrl-hint");
const reticle = document.getElementById("crosshair");
const pointer = createPanelPointer({ canvas: renderer.domElement, reticle, chatEl, gestureEl, bigmapEl, prefs: uiPrefs, inPanel: () => uiFree });
const { beginAim, stopAim, clickReading, scrollReading, readingPanel } = pointer;
document.addEventListener("reading-settings", () => {
  if (TOUCH || !freeWalkPointer()) return;
  clearWalkLock();
  if (document.pointerLockElement !== document.body) return;
  if (!uiFree && !ctrlFree) photoCursor = true;
  stopAim();
  releaseWalkLock();
});
document.addEventListener("confirmopened", () => {
  if (controls.isLocked) { uiFree=true; beginAim(); }
});
document.addEventListener("confirmclosed", () => {
  if (tag?.playing && !tag.typing) { uiFree=false; stopAim(); }
  else if (uiFree && controls.isLocked && readingPanel()) beginAim();
  else panelClosed();
});
function freeCursor() {
  stopAim();
  photoCursor = false;
  ctrlFree = true;
  ctrlHint.hidden = false;
}
function ctrlPick(x, y) {
  if (scenery) return;
  const n = detailShown;
  if (!pickAt(x, y)) detail.hidden = true;
  if (detailShown > n) ctrlPickCount++;
}
function pickWithAim() {
  const {x,y} = pointer.position;
  const el = document.elementFromPoint(x,y);
  // 景色だけの間、非表示の被写体や人には反応させない。
  if (scenery && !el?.closest("#scene-return,#credits")) return;
  if (!el || el === renderer.domElement || el === document.body) return ctrlPick(x,y);
  const obs = nameTags.get(el.closest(".name-tag")?.obsId)?.o;
  if (obs && markers.visible.includes(obs)) {
    openMarker(obs);
    ctrlPickCount++;
    return;
  }
  const action = el.closest("button, a[href], summary, [role=button], label, #minimap, #hint");
  if (!TOUCH && action?.matches("#hint")) interact();
  else action?.click();
}
// 最前面の窓にも照準を移し、閉じたら下の窓へ戻す。
document.addEventListener("beforetoggle", e => {
  const dialog = e.target;
  if (e.newState !== "open" || !(dialog instanceof HTMLDialogElement) || !controls.isLocked || dialog.id==="scene-recovery") return;
  const parent = reticle.closest("dialog[open]") && reticle.parentNode;
  const layer = document.createElement("div");
  layer.className = "dialog-pointer-layer";
  // 窓の変形・スクロールの外に描く。選択肢も照準と同じ座標系を使う。
  if (layer.showPopover) layer.popover = "manual";
  uiFree = true;
  dialog.append(layer);
  layer.append(reticle);
  queueMicrotask(() => {
    if (!dialog.open || !layer.isConnected) return;
    layer.style.zoom = 1 / (dialog.currentCSSZoom || 1);
    layer.showPopover?.();
    if (controls.isLocked && layer.contains(reticle)) beginAim();
  });
  dialog.addEventListener("close", () => {
    layer.remove();
    // シオリの窓は close イベントより先に中身を空にする。外れた照準も元へ戻す。
    if (reticle.parentNode !== layer && reticle.isConnected) return;
    (parent?.closest("dialog[open]") ? parent : document.body).append(reticle);
    panelClosed();
    if (uiFree && controls.isLocked) beginAim();
  }, { once:true });
}, true);
controls.addEventListener("unlock", stopAim);
addEventListener("keydown", (e) => {
  if (autoWalk || tag?.busy || e.repeat || quick.open) return;
  if ((e.code === "ControlLeft" || e.code === "ControlRight") && (controls.isLocked || photoCursor)) {
    if (uiFree||lens.active) return;
    if (controls.isLocked) {
      beginAim();
      pointer.centerOn(scenery ? sceneReturn : document.querySelector("#showme:not([hidden]) .sm-buttons"));
    } else freeCursor();
  }
});
addEventListener("mousedown", (e) => {
  if (TOUCH || lens.active) return;
  if (uiFree && controls.isLocked && pointer.position) {
    if (e.button === 0 && readingPanel() === detail && !detail.contains(document.elementFromPoint(pointer.position.x,pointer.position.y))) {
      e.preventDefault();
      dismissDetail();
      return;
    }
    e.preventDefault();
    if (e.button === 0) clickReading();
    return;
  }
  if (tag?.busy) {
    // 固定前の最初のクリックから糸・加速を使える。固定後は固定先がクリックを受け取る。
    if (!tag.playing || !tag.mouse(e, renderer.domElement, document.pointerLockElement)) return;
    if (!controls.isLocked) requestWalkLock();
    return;
  }
  if (e.button !== 0) return;
  if (pointer.position && controls.isLocked) { pickWithAim(); return; }
  if (controls.isLocked) { clickAction(); return; }
  if (freeWalkPointer() && photoCursor && !uiFree && !ctrlFree && !readingPanel() &&
      e.target === renderer.domElement && startEl.classList.contains("hidden")) {
    clickAction(e.clientX, e.clientY);
    return;
  }
  // チャットなどの一覧を開いている（または閉じた直後でマウスが固定されていない）ときに画面をクリックしたら、一覧を閉じて歩行に戻る
  if (!ctrlFree && e.target === renderer.domElement && startEl.classList.contains("hidden")) {
    if (photoCursor) closeWalkDetail();
    if (walkDesk.active) return;
    if (!chatEl.hidden) toggleChat(false);
    if (!gestureEl.hidden) toggleGestures(false);
    if (quests.open) quests.close();
    if (!bigmapEl.hidden) toggleBigMap(false);
    uiFree = false; requestWalkLock();
    return;
  }
  if (!ctrlFree || e.target !== renderer.domElement) return;
  if (e.ctrlKey) ctrlPick(e.clientX, e.clientY);
  else { ctrlFree = false; ctrlHint.hidden = true; closeWalkDetail(); requestWalkLock(); }
});
// 印を直接選ばずに開ける範囲。野帳に登録できる距離（NEAR_RADIUS）とは別。
const photoReach = 8;
function inPhotoReach(o) {
  return !!o && Math.hypot(o.x - player.x, o.z - player.z) <= photoReach;
}
function pickNearbyPhoto() {
  if (autoWalk || drone.active || isBird() || flying() || !isWalkPhoto()) return false;
  // 写真、人、相棒を直接押したときは pickAt が優先。背景を押したときだけ練習中の印を補う。
  if (tutorial.step === "seek" || tutorial.step === "photo") {
    const guide = firstPhoto();
    if (inPhotoReach(guide)) { openMarker(guide); return true; }
  }
  if (TOUCH) return false;
  let nearest = null, limit = photoReach * photoReach;
  for (const o of markers.visible) {
    const d2 = (o.x-player.x)**2 + (o.z-player.z)**2;
    if (d2 <= limit && o.photo && o.name) { nearest = o; limit = d2; }
  }
  if (!nearest) return false;
  openMarker(nearest);
  return true;
}
function clickAction(x = innerWidth / 2, y = innerHeight / 2) {
  if (scenery) return;
  if (!detail.hidden && detail.classList.contains("walk-detail")) { dismissDetail(); return; }
  if (pickAt(x, y)) return;
  if (pickNearbyPhoto()) return;
  if (!riding && !drone.active && (quests.nearby(player.x, player.z) || campusSpots.nearby(player.x, player.z) || drone.nearby(player.x, feetY(), player.z))) { interact(); return; }
  if (drone.active) { drone.stop(); return; }
  detail.hidden = true;
}
// 画面上の点 (px) にある目印の詳細を出す。タッチではタップした所、PC では画面中央か Ctrl+クリックした所
const proj = new THREE.Vector3();
function pickAt(px, py) {
  if (autoWalk||lens.active||scenery) return false;
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), camera);
  ray.far = isBird() ? 600 : 150 + (VIEWS[viewMode].dist || 0) * zoom;
  // 名札も景色と同じ指の動きで判定し、なぞり始めの視点操作を妨げない。
  if (TOUCH) for (const tag of nameTags.values()) {
    if (!tag.hit || markers.state(tag.o)?.hidden) continue;
    const {left,right,top,bottom}=tag.hit;
    if (px>=left-4 && px<=right+4 && py>=top-4 && py<=bottom+4) {
      openMarker(tag.o);
      return true;
    }
  }
  // 人（クエストをくれる NPC）に当たったら、目印より先に話しかける
  if (!riding && quests.pick(ray, player.x, player.z)) { if(autoMove)setAutoMove(0); return true; }
  if (!riding && campusSpots.pick(ray, player.x, player.z)) { if(autoMove)setAutoMove(0); return true; }
  // 動物に当たったら乗る（近すぎなければ、近づくように知らせる）
  if (!riding) {
    const ah = ray.intersectObjects(cows.map((c) => c.mesh).filter(Boolean), true)[0];
    if (ah) {
      const c = cows.find((c) => { for (let o = ah.object; o; o = o.parent) if (o === c.mesh) return true; return false; });
      if (c) {
        const d = Math.hypot(c.x - player.x, c.z - player.z);
        if (d <= TAP_RIDE) { if(autoMove)setAutoMove(0); toggleRide(c); }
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
  const cards = [...markers.activePhotos.values(),...markers.backs].filter(sp => sp.visible && sp.material.opacity > 0.2);
  const hit = ray.intersectObjects([markers.balls, ...cards], false)[0];
  if (hit) { openMarker(hit.object.isSprite ? hit.object.userData.obs : markers.pins[hit.instanceId]); return true; }
  const peer=net.peerAt(camera,px,py,TOUCH);
  if(peer){social.openPerson(peer);return true;}
  // 直接押したものを優先。PCでは、写真の下の支点だけでなく四辺にも余白をとる。
  let best = null;
  for (const o of markers.pins) {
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
    const visiblePhoto = card?.visible && card.material.opacity > .2;
    if (visiblePhoto) {
      const side = card.scale.x * innerHeight * camera.projectionMatrix.elements[5] / (2 * depth);
      const edge = photoEdgeDistance(dx, dy, side, card.center.y, card.material.rotation);
      if (edge < (TOUCH ? 10 : 22)) d = Math.min(d, edge);
    }
    best = pickNearbyMarker(best, o, d, !!visiblePhoto && inPhotoReach(o), TOUCH);
  }
  if (best) { openMarker(best.marker); return true; }
  return false;
}

// 詳細パネル
const detail = document.getElementById("detail");
const stackPanel=createBundleSheet({
  opened:()=>{clearPanelInput();panelOpened();},closed:panelClosed,touch:TOUCH,
  state:markers.state,near:o=>Math.hypot(o.x-player.x,o.z-player.z)<=NEAR_RADIUS,
  label:o=>markers.state(o)?.hidden||pinNames==="off"?"名前を伏せた一枚":speciesName(o)||"名前のない写真",
  visible:o=>markers.visible.includes(o),
  inspect:(o,back)=>{markers.bounce(o);showDetail(o,false,back);}
});
function canOpenBundle(o) {
  return firstWalk.reported && !tag.busy && !drone.active &&
    Math.hypot(o.x-player.x,o.z-player.z)<=NEAR_RADIUS;
}
function openMarker(o) {
  if(!o||!markers.visible.includes(o)||lens.active)return;
  if(canOpenBundle(o) && stackPanel.open(markers.bundle(o)))return;
  markers.bounce(o);
  showDetail(o);
}
new MutationObserver(()=>{
  if (!detail.hidden) return;
  detailReturn = null;
  quests.notebook.detailClosed();
  if (detail.classList.contains("reading-detail")) panelClosed();
}).observe(detail,{attributes:true,attributeFilter:["hidden"]});
function closeWalkDetail() {
  if (detail.classList.contains("walk-detail")) detail.hidden = true;
}
let detailObservation, detailReturn;
function previousDetail() {
  const back = detailReturn;
  detail.hidden = true;
  if (!back?.()) resumeAfterDetail();
}
function dismissDetail() {
  detail.hidden = true;
  resumeAfterDetail();
}
function resumeAfterDetail() {
  walkResetAt = performance.now();
  if (!photoCursor || !startEl.classList.contains("hidden") || tag.busy) return;
  // 固定にクリックが必要な環境では、再試行の案内を表示する。
  requestWalkLock();
}
detail.querySelector(".detail-back").onclick = previousDetail;
document.getElementById("close").onclick = dismissDetail;
let detailShown = 0; // 詳細を開いた回数
// 167: 「見た」（写真と名前を見る）と「野帳に書いた」（頼まれて報告する）を言い分ける。はじめの2回だけ知らせる
let seenTips = 0;
try { seenTips = Number(localStorage.getItem("seenTips")) || 0; } catch { /* 今の散歩で数える */ }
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
  writeProgress({seenTips:String(seenTips)});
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
function showMeeting(o, first, found, history, collected) {
  const box = document.getElementById("d-meeting");
  const registered = quests.inBook(o.name);
  const requests = quests.requestsFor(o.name);
  const target = found || requests.some(r => r.state === "active");
  box.hidden = false;
  box.replaceChildren();
  const label = document.createElement("strong");
  label.textContent = found ? "お願いの生き物を発見！" : first ? "初めての出会い" :
    registered ? "野帳に登録済み" : quests.met(o.name) ? "出会い済み・野帳は未登録" : "野帳は未登録";
  box.append(label);
  if (collected) {
    const stamp=document.createElement("span");
    stamp.className="field-stamp";
    const today=new Date(collected.t).toLocaleDateString("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric"});
    stamp.textContent=`${today}　${collected.completed?"全記録完成":"野帳に追加"}　${collected.count} / ${collected.total}件`;
    if (!found) label.remove();
    box.append(stamp);
  }
  if (requests.length && (target || history || !registered || requests.some(r => r.state === "found"))) {
    const more = document.createElement("details");
    more.innerHTML = "<summary>関連するお願いを見る</summary>";
    for (const row of requests) {
      const p = document.createElement("p");
      p.textContent = quests.requestText(row);
      more.append(p);
    }
    more.open = found;
    box.append(more);
  }
  detail.classList.toggle("meet-target", target);
  if (history) return;
  if(!found&&!registered)quests.photoActions(box,o);
  if (found || first || collected) playShiori(found || collected ? "found" : "hello");
}

function animateMeeting(o, first, found) {
  if (reduceMotion.matches || (useWalkView() && walkView.quiet)) return;
  if (useWalkView()) {
    detail.animate([{ opacity:.55 }, { opacity:1 }], { duration:145, easing:"ease-out", id:"meeting" });
    return;
  }
  const photo = detail.querySelector(".detail-photo");
  if (photo.hidden) return;
  const card = markers.activePhotos.get(o.id);
  let origin = "0 14%";
  if ((first || found) && card?.visible) {
    const at = card.position.clone().project(camera);
    if (Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1 && at.z <= 1) {
      const r = detail.getBoundingClientRect();
      const dx = (1 + at.x) * innerWidth / 2 - r.left - r.width / 2;
      const dy = (1 - at.y) * innerHeight / 2 - r.top - r.height / 2;
      origin = `${dx}px ${dy}px`;
    }
  }
  const frames = first || found ? [
    {translate:origin, rotate:"-6deg", scale:".32", opacity:.5},
    {translate:"0 0", rotate:"1deg", scale:"1.01", offset:.74},
    {translate:"0 0", rotate:"0deg", scale:"1", opacity:1}
  ] : [{scale:".96"},{scale:"1"}];
  detail.animate(frames, {duration:first || found ? 490 : 170, easing:"ease-out", id:"meeting"});
}
function showDetail(o, history = false, back = null) {
  detailReturn = back;
  pauseLegend();
  const walking = isWalkPhoto() && !history;
  document.getElementById("d-meeting").hidden = true;
  detail.classList.remove("meet-target");
  detail.getAnimations().forEach(a => { if (a.id === "meeting") a.cancel(); });
  walkMotion.release();
  detailObservation = o;
  quests.notebook.detail(o,walking && !firstWalk.event,Math.hypot(o.x-player.x,o.z-player.z));
  detailShown++;
  if (walking) {
    const places = o.moved || o.obscured ? [] : shioriPlaces(o);
    const distance = Math.hypot(o.x - player.x, o.z - player.z);
    if (repeatPractice && tutorial.running && distance <= NEAR_RADIUS && o.photo) repeatedPhoto ||= o;
    firstWalk.observe(o, places, distance, quests.canKeepHunt(o.name));
    if (distance <= NEAR_RADIUS && walkGoal?.key && firstWalk.photo(walkGoal.key)) {
      walkGoal = { npc: "shiori", practice: walkGoal.practice };
    }
    if (distance<=NEAR_RADIUS && !firstWalk.event && (firstWalk.freeStart || firstWalk.reported))
      shiori.noteSeen({ t:Date.now(), places, group:o.group || "" });
  }
  const cEl = document.getElementById("d-caution"), c = cautionOf(o.name);
  cEl.hidden = !c;
  if (c) cEl.innerHTML = `${icon("info")} <b>${t("注意")}</b> ${escapeHtml(c.text)}${c.status === "draft" ? `<small>${t("この文は仮のものです。あとで確かめて直します")}</small>` : ""}`;
  // 182: 植えたもの・飼っているものの記録
  const capEl = document.getElementById("d-captive");
  capEl.hidden = !o.captive;
  if (o.captive) capEl.textContent = t("この記録は、植えたもの・飼っているものです。本物を記録するときも、iNaturalist で「野生ではない」に印を付けます。");
  if (quests.bookOpen) document.getElementById("d-note").hidden = true;
  else seenTip(o);
  const walkDetail = !quests.open && !tag.busy && bigmapEl.hidden && !exhibition.isOpen;
  const fullScreen = TOUCH && walkDetail;
  // 全画面では印の写真を先に見せ、拡大用の写真が届いたら差し替える。
  const dPhoto = document.getElementById("d-photo");
  const state = document.getElementById("d-state"), retry = document.getElementById("d-retry");
  const loadPhoto = () => showDetailPhoto(dPhoto, o.photo, markers.preview(o.id),
    fullScreen && !o.photoRestricted ? "large" : "medium", step => {
      state.hidden = step !== "loading" && step !== "failed";
      retry.hidden = step !== "failed";
      dPhoto.setAttribute("aria-busy", String(step === "loading"));
      if (!state.hidden) state.querySelector("span").textContent = t(step === "loading" ? "写真を読み込み中" : "写真を読み込めませんでした");
    });
  retry.onclick = e => { e.stopPropagation(); loadPhoto(); };
  loadPhoto();
  if (!fullScreen && o.photo && !o.photoRestricted) warmPhoto(o.photo, "large");
  dPhoto.parentElement.hidden = !o.photo;
  document.getElementById("d-more").open = !o.photo;
  updateDetailLanguage(o);
  document.getElementById("d-link").href = observationLink(o);
  const taxonLink = document.getElementById("d-taxon");
  taxonLink.hidden = !o.taxonId;
  if (o.taxonId) taxonLink.href = `https://www.inaturalist.org/taxa/${o.taxonId}`;
  // 視点操作を続ける下見・飛行・対戦と、Ctrl を押したまま続けて選ぶときは小窓を保つ。
  const reader = !TOUCH && !tag.busy && !drone.active && !obsPreview && !autoWalk && !isBird() &&
    !ctrlFree && !(pointer.position && !uiFree);
  detail.classList.toggle("walk-detail", walkDetail);
  detail.classList.toggle("reading-detail", reader);
  detail.querySelector(".detail-back").setAttribute("aria-label", back ? "この場所の写真に戻る" : "戻る");
  detail.hidden = false;
  detail.scrollTop = 0;
  if (reader) {
    clearPanelInput();
    if (controls.isLocked) { uiFree = true; beginAim(); }
    document.getElementById("close").focus({preventScroll:true});
  }
  if (fullScreen) {
    if (useWalkView() && !flying() && !autoWalk) clearPanelInput();
    else resetLookInput();
    document.getElementById("close").focus({ preventScroll: true });
  }
  // 野帳の過去の写真を見返しても、今いる場所での観察には数えない。
  let animate;
  if (history) showMeeting(o, false, false, true);
  else if (!quests.bookOpen) {
    if (!walkSpots.some((s) => Math.hypot(s.x - o.x, s.z - o.z) < 5)) walkSpots.push({ x: o.x, z: o.z, name: o.name });
    const {found,collected} = firstWalk.event ? {} : quests.onDetail(o, player.x, player.z, walking && !!o.photo);
    if (walking && !firstWalk.event && o.name && o.photo) {
      const near = Math.hypot(o.x-player.x, o.z-player.z) <= NEAR_RADIUS;
      const first = (near || found) && !quests.inBook(o.name) && quests.remember(o);
      if (near && !(repeatPractice && tutorial.running)) study.discover(o);
      showMeeting(o, first, found, false, collected);
      animate = () => animateMeeting(o, first, found);
    }
  }
  const record = document.getElementById("d-study");
  record.hidden = !(walkDetail && !obsPreview && !drone.active && !autoWalk && !tutorial.running &&
    quests.localProgress && study.hasPhoto(o));
  record.onclick = record.hidden ? null : e => {
    e.stopPropagation();
    if (!study.hasPhoto(o) || !quests.localProgress) return;
    detail.hidden = true;
    study.open(() => showDetail(o, true, back), o);
  };
  // 依頼の説明や操作で窓の高さが変わる。中身がそろい、写真を動かし始める前の位置に合わせる。
  if (reader && controls.isLocked) pointer.centerOn(document.getElementById("close"));
  animate?.();
}

function observationLink(o) {
  return `https://www.inaturalist.org/observations/${o.id}`;
}

function updateDetailLanguage(o) {
  const { primary, isScientific, japanese, english, scientific } = observationNames(o);
  const ask = document.getElementById("d-guide");
  ask.innerHTML = isWalkPhoto() || quests.bookOpen || exhibition.isOpen ? fieldGuide.entry(o, false) : "";
  ask.hidden = !ask.firstElementChild;
  const heading = document.getElementById("d-name");
  heading.textContent = primary;
  heading.classList.toggle("scientific-name", isScientific);
  document.getElementById("d-sci").textContent = isScientific ? "" : scientific;
  document.getElementById("d-name-ja").textContent = japanese || "—";
  document.getElementById("d-name-en").textContent = english || "—";
  document.getElementById("d-credit-label").textContent = !o.photo && o.photoRestricted
    ? t("写真は撮影者の権利保護のため、iNaturalist でご覧ください") : "";
  document.getElementById("d-credit-source").innerHTML = photoSource(o, t("写真"));
  const grade = { research: "研究用", needs_id: "要同定", casual: "カジュアル" }[o.grade] || o.grade || "不明";
  const observed = Date.parse(o.date);
  const date = Number.isFinite(observed) ? new Intl.DateTimeFormat(getLanguage(), { dateStyle: "medium", timeZone: "UTC" }).format(observed) : t("不明");
  const observer = document.createElement("span");
  observer.translate = false;
  observer.textContent = o.user || t("不明");
  document.getElementById("d-meta").replaceChildren(
    `${t(GROUPS[o.group][0])} · ${t("観察日")} ${date}`,
    document.createElement("br"), `${t("観察者")} `, observer, ` · ${t(grade)}`,
  );
  if (!o.moved && !o.obscured && !o.private && !o.masked && (!o.geoprivacy || o.geoprivacy==="open")
      && Number.isFinite(o.x) && Number.isFinite(o.z)) {
    const near = whereIs(o.x,o.z).near;
    if (near!==OUTSKIRT) document.getElementById("d-meta").append(document.createElement("br"), placeName(near));
  }
}

// ---------------------------------------------------------------
// ループ
// ---------------------------------------------------------------
const hereEl = document.getElementById("here");
let nearestObs = [];
let lastWarm = 0, lastWalkPhoto = null;
const perfReadout = document.getElementById("perf-readout");
function syncPerformanceReadout() {
  perfReadout.hidden = !(readoutInMatch ? uiPrefs.matchPerf : uiPrefs.walkPerf);
}
document.addEventListener("reading-settings",syncPerformanceReadout);
const walkReadoutAnchor = document.getElementById("online");
let readoutStart = 0, readoutFrames = 0, readoutInMatch = false;
syncPerformanceReadout();
function updateReadout(now, covered) {
  if (readoutInMatch !== tag.playing) {
    readoutInMatch = tag.playing;
    const anchor = readoutInMatch ? document.querySelector("#tag-hud .tag-score") : walkReadoutAnchor;
    anchor.after(perfReadout);
    syncPerformanceReadout();
    readoutStart = 0;
  }
  if (perfReadout.hidden || covered || !startupEl.hidden || document.hidden) { readoutStart = 0; return; }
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
// 場面ごとに描画の経路が違う。会話を読んでいた時間を、散歩の1コマに足さない。
function pauseWalkMeasurement() {
  readoutStart = readoutFrames = 0;
  if (renderSampleStart) graphics.resetSamples();
  renderSampleStart = renderSampleFrames = 0;
}

let lastMusic = -Infinity;
function musicActivity() {
  if (tag.playing) return tag.musicScene;
  if (quiz.isOpen) return "quiz";
  if (birchSky.active) return "stars";
  if (flying()) return "flight";
  if (chapelSeats.some(([[x,z]]) => Math.hypot(player.x-x,player.z-z) < 19)) return "chapel";
  if (["rain","snow","blizzard","sleet","fog"].includes(env.weather) || env.hour >= 20 || env.hour < 6) return "";
  const places = shioriPlaces(player);
  if (places.includes("pond")) return "pond";
  if (places.includes("forest")) return "forest";
  if (places.includes("swf")) return "field";
  return "";
}
let lastHud = 0, lastMap = -Infinity;
let mapX, mapZ, mapYaw;
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3();

// ---- 目印の上の名札: 近づくと、生き物の名前がだんだん浮かび上がる ----
const NAME_TAG = { far: 16, near: 9, max: 4 }; // 見え始める距離・はっきり見える距離 (m)・同時に出す数
const nameTagLayer = Object.assign(document.createElement("div"), { id: "name-tags" });
nameTagLayer.setAttribute("aria-hidden", "true"); // 同じ名前は写真を開いたときの説明で読める
document.body.append(nameTagLayer);
const reduceMotion = motionPreference;
const nameTags = new Map(); // 観察 id → { el, a }
const tagPos = new THREE.Vector3();
const tagObstacles = "#t-buttons button, #walk-shortcuts, #t-quest, #online, #flight-height, #stick, #picker, #pick-toggle, #side-buttons button, #keyhint, #minimap, #filters-toggle, #hud-bar, #t-pause, #t-info, #bird-return, #gps-stop, #riddle-hud, #legend-banner:not([hidden]), #toast:not([hidden])";
let tagExclusions = [];
const npcWalkControls = [];
let npcMeasuredUnderSign = false;
let lastSceneryButton = null, sceneryWidth = 0, sceneryHeight = 0;
function measureNpcControls() {
  const reading = campusSpots.reading || "";
  const sign = reading.startsWith("sign-");
  const button = quests.measureWalkControls(document, npcWalkControls);
  if (!sign) {
    // 看板を閉じた直後に戻る景観ボタンの場所を一回だけ空ける。
    if (npcMeasuredUnderSign && !reading && !button && lastSceneryButton &&
        sceneryWidth === innerWidth && sceneryHeight === innerHeight) {
      npcWalkControls.push(lastSceneryButton);
    }
    lastSceneryButton = button;
    sceneryWidth = innerWidth;
    sceneryHeight = innerHeight;
  }
  npcMeasuredUnderSign = sign;
}
const tagSizes = new ResizeObserver(entries => {
  for (const { target, borderBoxSize } of entries) {
    const tag = nameTags.get(target.obsId);
    if (!tag) continue;
    const box = borderBoxSize?.[0];
    tag.w = box?.inlineSize ?? target.offsetWidth;
    tag.h = box?.blockSize ?? target.offsetHeight;
  }
});
let pinRevision=-1, pinDay=-1;
let pinNames="near",pinTasks=0,pinFilter=null,pinFiltering=false,pinPause="";
function syncPins(){
  const day=Math.floor((Date.now()+32400000)/86400000);
  const atlas=quests.atlas,team=inGroup();
  const context={team,practicing:tutorial.running || practice.running};
  const filtering=atlas.active && canApplyAtlasFilter(firstWalk,uiPrefs.guidance,context);
  const pause=atlasPauseMessage(firstWalk,uiPrefs.guidance,context);
  if (pause!==pinPause || pinFilter!==atlas.data.filter) {
    pinPause=pause;
    if (setAtlasPause(pause,atlas.active) && !bigmapEl.hidden) sizeBigMap();
  }
  pinNames=atlas.data.names;
  minimap.setMode(chooseMini(atlas.data.mini,{team,tasks:pinTasks,search:filtering}));
  if(pinRevision===quests.revision&&pinDay===day&&pinFilter===atlas.data.filter&&pinFiltering===filtering)return;
  pinFilter=atlas.data.filter;pinFiltering=filtering;
  pinRevision=quests.revision;pinDay=day;
  const {leaves,tasks}=quests.survey();
  atlas.review();
  pinTasks=tasks.length;
  $id("bm-atlas").querySelector("[data-atlas=filters]").classList.toggle("on",filtering);
  markers.applyPins(describePins(allObs,leaves,tasks),
    (o,s)=>recommendObservation(o)&&(!filtering||atlas.passes(o,s)));
}
function markerStatus(o) {
  const state=markers.state(o);
  return state?.active?"active":state?.owns?"book":state?.seen||!state?.eligible?"seen":"new";
}
// 主人公の目の高さを基準に、カメラからの距離に応じて帽子の分も空ける。
function walkingFace(focal) {
  if (!avatar.visible || isBird() || drone.active) return null;
  tagPos.set(0,1.65,0).applyQuaternion(avatar.quaternion).add(avatar.position)
    .applyMatrix4(camera.matrixWorldInverse);
  if (tagPos.z>=-camera.near) return null;
  const radius=Math.max(7,-.27*focal/tagPos.z);
  tagPos.applyMatrix4(camera.projectionMatrix);
  const x=(tagPos.x+1)*innerWidth/2,y=(1-tagPos.y)*innerHeight/2;
  return {left:x-radius,right:x+radius,top:y-radius,bottom:y+radius};
}
function updateNameTags(dt) {
  const want = new Map();
  const far = (pinNames==="wide"?27:NAME_TAG.far) + quests.walkEffects.range;
  if (!isBird() && pinNames!=="off" && !lens.active && !scenery) for (const { o, d } of nearestObs) {
    if (d > far) break;
    const state = markers.state(o);
    if (state?.hidden) continue;
    want.set(o.id, { o, rank: markerRank(state), target: Math.min(1, (far - d) / (NAME_TAG.far - NAME_TAG.near)) });
  }
  // 距離順を保ったまま、依頼・未収集・収集済みの順で重なりを解く。
  const ordered = [...want.keys()].sort((a,b)=>want.get(a).rank-want.get(b).rank);
  const limit=TOUCH && uiPrefs.walkDisplay==="simple"?1:NAME_TAG.max;
  for (const id of ordered.splice(limit)) want.delete(id);
  for (const [id, { o, target }] of want) {
    if (!nameTags.has(id)) {
      const el = document.createElement("div");
      // 初対面のときだけ、名前を一文字ずつ出す。
      const fresh = !quests.inBook(o.name) && !quests.met(o.name);
      el.className = fresh ? "name-tag fresh" : "name-tag";
      const label = speciesName(o);
      const text = fresh ? [...label].map((c, i) => `<span style="animation-delay:${(i * 0.06).toFixed(2)}s">${escapeHtml(c)}</span>`).join("") : escapeHtml(label);
      el.innerHTML = `<i style="background:${GROUPS[o.group][1]}"></i><em class="nt-new"></em><span class="nt-text">${text}</span><b class="nt-count" hidden></b>`;
      // 名札を押すと、見に行くリストに入れる（129）。画面の操作（歩く・見回す）には伝えない
      el.title = t("押すと、見に行くリストに入れます");
      for (const ev of ["pointerdown", "mousedown", "touchstart"]) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!TOUCH && ctrlFree && e.ctrlKey && !tag.busy && markers.visible.includes(o)) {
          openMarker(o); ctrlPickCount++;
          return;
        }
        if (quests.addToGoList(o.name)) { el.classList.remove("added"); void el.offsetWidth; el.classList.add("added"); }
      });
      nameTagLayer.append(el);
      nameTags.set(id, { el, a: 0, o, w: 0, h: 0 });
      el.obsId = id;
      tagSizes.observe(el);
    }
    const tag = nameTags.get(id);
    tag.target = target;
    const status = markerStatus(o);
    const count=canOpenBundle(o) ? markers.bundle(o)?.length||1 : 1;
    if(count!==tag.count){
      tag.count=count;
      const total=tag.el.querySelector(".nt-count");
      total.hidden=count<=1;total.textContent=count>1?t("{v0}枚",{v0:count}):"";
    }
    if (status !== tag.status) {
      tag.status = status;
      tag.el.dataset.meeting = status;
      const badge = tag.el.querySelector(".nt-new");
      badge.title = { new:"初めての出会い", active:"お願いの生き物", book:"野帳に登録済み", seen:"" }[status];
      badge.innerHTML = status === "seen" ? "" : icon(status === "book" ? "check" : status === "active" ? "book" : "star");
      badge.hidden = status === "seen";
    }
  }
  const k = reduceMotion.matches ? 1 : Math.min(1, dt * 3); // 1/3 秒ほどで目当ての濃さに近づく（「動きを減らす」ではすぐ）
  // 優先順に置き、離れたときに消えかけている名札は最後に回す。
  const occupied = tagExclusions.slice();
  const focal=innerHeight*camera.projectionMatrix.elements[5]/2;
  const face=nameTags.size ? walkingFace(focal) : null;
  for (const id of new Set([...ordered, ...nameTags.keys()])) {
    const tag = nameTags.get(id);
    if (!want.has(id)) tag.target = 0;
    if(markers.state(tag.o)?.hidden||pinNames==="off")tag.a=0;
    tag.a += (tag.target - tag.a) * k;
    if (tag.a < 0.02 && tag.target === 0) { tagSizes.unobserve(tag.el); tag.el.remove(); nameTags.delete(id); continue; }
    // 写真の下端は大きさによらず同じ地点。タブと名札の間に余白を残す。
    const o=tag.o, sprite=markers.activePhotos.get(o.id), photo=sprite?.visible;
    tagPos.set(o.x, o.y+markers.markerTop(o)+(photo ? 0 : .5), o.z).applyMatrix4(camera.matrixWorldInverse);
    const pixels=tagPos.z<-camera.near ? -focal/tagPos.z : 0;
    tagPos.applyMatrix4(camera.projectionMatrix);
    const x=(tagPos.x+1)*innerWidth/2, base=(1-tagPos.y)*innerHeight/2;
    const size=photo ? sprite.scale.y*pixels : 0;
    const top=photo ? base-size*(1-sprite.center.y) : base-tag.h/2;
    const box=pixels && Math.abs(tagPos.z)<1 && markerNameRect(x,base+(photo?6:-tag.h/2),
      tag.w,tag.h,innerWidth,innerHeight,occupied,face,top,size/2);
    tag.el.style.opacity = box ? tag.a.toFixed(2) : "0";
    tag.el.style.pointerEvents = !TOUCH && box && tag.a > 0.2 ? "auto" : "none";
    if (TOUCH) tag.hit = box && tag.a>.2 ? box : null;
    if (box) {
      tag.el.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px)`;
      occupied.push(box);
    }
  }
  const playerFace = nameTags.size ? face : walkingFace(focal);
  quests.npcNameplates.layout(camera, innerWidth, innerHeight, occupied, npcWalkControls, playerFace);
  roofLabels?.reserve(occupied, npcWalkControls, playerFace, lastSceneryButton);
}

// 依頼した道案内と練習中の目的地だけを示す。散歩の進み具合は案内の終了後も残る。
let guideTarget = null, guideLabel = "";
let repeatPractice = false, repeatedPhoto = null;
function firstPhoto() {
  return walkCandidate("first");
}
function practicePhoto() {
  return pinFiltering ? walkCandidate("first",markers.practiceCandidates()) : firstPhoto();
}
function distanceToShiori() {
  const p = quests.npcPosById("shiori");
  return p ? Math.hypot(p.x-player.x, p.z-player.z) : Infinity;
}
function pickGuideTarget(force=false) {
  guideTarget = null;
  guideLabel = "";
  const manual=manualGoal();
  roadGuide.setGoal(manual);
  if (isBird()) return;
  const dest = practice.goal;
  if (dest && Math.hypot(dest.x-player.x,dest.z-player.z)>2.5) {
    guideTarget=dest; guideLabel=dest.call || dest.short || dest.name;
    return;
  }
  if (walkGoal?.target && !markers.visible.includes(walkGoal.target)) walkGoal = null;
  if (walkGoal) {
    const p = walkGoal.npc ? quests.npcPosById(walkGoal.npc) : walkGoal.target||walkGoal.destination;
    if(manual){
      if(manual.destination?.photo && (!precisePin(p,markers.state(p),recommendObservation(p))||!quests.survey().allowed(p))){
        roadGuide.stop();return;
      }
      const next=roadGuide.show(manual,player,p,performance.now(),force);
      if(next){guideTarget=next.focus;guideLabel=next.label;}
      return;
    }
    if (p && Math.hypot(p.x - player.x, p.z - player.z) > 3) guideTarget = p;
    else if (walkGoal.npc) walkGoal = null;
    if (guideTarget) guideLabel = walkGoal.label || (walkGoal.npc ? t("シオリさん") : speciesName(p));
    return;
  }
  const returning = tutorial.step === "shiori" || tutorial.step === "return";
  if (returning || ((tutorial.step === "photo" || tutorial.step === "seek") && (repeatPractice || !firstWalk.seen))) {
    const p = returning ? quests.npcPosById("shiori") : firstPhoto();
    if (p) guideLabel = returning ? t("シオリさん") : speciesName(p);
    if (p && Math.hypot(p.x - player.x, p.z - player.z) > 3) guideTarget = p;
  }
}

function updateHud() {
  const showGround=isBird()&&!drone.active&&!autoWalk&&!obsPreview&&!tag.busy;
  if(birdReturn.hidden===showGround)birdReturn.hidden=!showGround;
  if(lens.active && (readingPanel()||intro.open))lens.close();
  document.body.classList.toggle("shiori-first", !firstWalk.map);
  document.body.classList.toggle("shiori-no-buddy", !firstWalk.buddy);
  const wasFiltering=pinFiltering;
  syncPins();
  if (wasFiltering!==pinFiltering && !bigmapEl.hidden) bigmap.refresh();
  pickGuideTarget();
  tagExclusions = [];
  roofLabels?.clock(0);
  measureNpcControls();
  if (practice.obstacle) tagExclusions.push(practice.obstacle.getBoundingClientRect());
  for (const el of document.querySelectorAll(tagObstacles)) {
    const rect = el.getBoundingClientRect();
    if (rect.width && rect.height && getComputedStyle(el).visibility === "visible") {
      tagExclusions.push(rect);
      if (el.id === "hud-bar") roofLabels?.clock(rect.bottom);
    }
  }
  // 近くの5件だけを距離順に残す。遠い観察記録には一時オブジェクトを作らない。
  nearestObs.length = 0;
  for (const o of markers.pins) {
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
  markers.decorate();
  let closest, best = 60*60;
  for (const f of buildingFootprints) {
    if (!f.name || !f.campus) continue;
    const d2 = (f.cx-player.x)**2 + (f.cz-player.z)**2;
    if (d2 < best) { best = d2; closest = f; }
  }
  const nearby = walkLandmark() || (closest ? t("{name}付近", { name: placeName(closest.name) }) : "");
  setHTML(hereEl, nearby ? `${icon("here")} ${escapeHtml(nearby)}` : "");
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
const syncCourse = chooseCourse(walkCourseChoice, walkCourses);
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
  if(walkCourseChoice.value && manualGoal())roadGuide.stop();
  syncCourse();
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
    syncCourse();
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
    syncCourse();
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
    toggleBigMap(true, null, {center:pos});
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
    const startFeet = onGround && Math.hypot(player.x - start.x, player.z - start.z) < .01 ? feetY() : heightAt(start.x, start.z);
    player.set(start.x, groundAt(start.x, start.z, startFeet) + EYE, start.z);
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
  state.yaw += walkView.courseTurn(turn, dt, state.wait > 0);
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
    const next = walkPoint(player, x, z, feetY(), blockedAt, groundAt);
    if (!next) {
      walkAutoChoice.checked = false;
      stopAutoWalk();
      showToast("通れない場所で自動散歩を止めました。次の旗まで手動で進めます。", 4200);
      return 0;
    }
    player.set(x, groundAt(x, z, next.feet) + EYE, z);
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
const flightHeight = document.getElementById("flight-height");
const flightReading = flightHeight.querySelector("span");
let shownHeight, heightLanguage;
const flightManual = document.getElementById("flight-manual");
// 操作を変えた後に前の行き先や着陸案内が順番待ちで出ないようにする。
function flightNote(message, ms=1800, values) {
  showToast(values ? t(message,values) : message,ms,"flight");
}
function setTour(route) {
  tour = route;
  flightManual.hidden = !tour;
}
flightManual.onclick = () => { if(tour)toggleTour(); };
let lastLook = -10;  // 最後に自分で見回した時刻（しばらく見回さなければ、カメラを進む向きに戻す）
controls.addEventListener("change", () => (lastLook = elapsed));
// 遊覧飛行のボタン（T キー）: 飛んでいれば手動に戻す。飛んでいなければ、行き先を選ぶ一覧を出す
function toggleTour(back) {
  if (!buddyReady()) return;
  if (autoWalk) return;
  if (tour) { setTour(null); flightNote("手動の飛行に戻ります"); return; }
  toggleTourMenu(tourMenu.hidden,typeof back==="function"?back:null);
}
// 行き先を選ぶ一覧: 大学をぐるっと巡る／名前のある建物／地図で選ぶ
const tourMenu = document.createElement("div");
tourMenu.id = "tour-menu"; tourMenu.hidden = true;
tourMenu.setAttribute("role", "dialog"); tourMenu.setAttribute("aria-label", "遊覧飛行の行き先");
document.body.append(tourMenu);
let tourOrigin=null;
function leaveTourList(back=false) {
  const origin=tourOrigin;
  toggleTourMenu(false);
  if(back)origin?.();
}
function toggleTourMenu(open = tourMenu.hidden,origin=null,restore=null) {
  tourMenu.hidden = !open;
  tourOrigin=open?origin:null;
  if (!open) { panelClosed(); return; }
  // 同じ名前の案内所が各地にある。名前で探し直さず、選んだ場所の座標に向かう。
  const directions = ["北","北東","東","南東","南","南西","西","北西"];
  const stops = tourStops.map((f) => {
    const x = f.cx - player.x, z = f.cz - player.z;
    const direction = directions[(Math.round(Math.atan2(x,-z) * 4 / Math.PI) + 8) % 8];
    return {f, direction, distance:Math.round(Math.hypot(x,z))};
  }).sort((a,b) => a.distance-b.distance);
  tourMenu.innerHTML = `<div class="tm-head"><button type="button" class="paper-prev">${icon("back")} 戻る</button>
    <b>${illustration("fly")} 遊覧飛行の行き先</b><button type="button" class="tm-close" aria-label="閉じる">${icon("close")}</button></div>
    <div class="tm-body">
    <p class="tm-help">${t("ワシと一緒に高さ{h}mへ。行き先を決めると、着いた所で降りるよ。",{h:TOUR_ALT})}</p>
    <div class="tm-main">
      <button type="button" data-go="loop">${scenePrint("campus")}<span>${illustration("fly")} 大学をぐるっと巡る</span></button>
      <button type="button" data-go="map">${scenePrint("forest")}<span>${illustration("map")} 地図で行き先を選ぶ</span></button>
    </div>
    <h3>建物から選ぶ<small>近い順</small></h3>
    <div class="tm-list">${stops.map(({f,direction,distance},i) =>
      `<button type="button" data-go="stop" data-stop="${i}"><span>${escapeHtml(placeName(f.name))}</span>
        <small>${distance?`<i aria-hidden="true" style="--bearing:${directions.indexOf(direction)*45}deg"></i>`:""}
        <b>${distance ? t(direction) : ""}</b> ${distance} m</small></button>`).join("")}</div></div>`;
  tourMenu.querySelector(".paper-prev").onclick=()=>leaveTourList(true);
  tourMenu.querySelector(".tm-close").onclick = (e) => { e.stopPropagation(); toggleTourMenu(false); };
  tourMenu.querySelectorAll("[data-go]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    const go = b.dataset.go;
    const back=tourOrigin,top=tourMenu.querySelector(".tm-body").scrollTop;
    tourMenu.hidden = true;
    tourOrigin=null;
    if (go === "loop") { panelClosed(); startTour(null); return; }
    if (go === "map") { pickOnBigMap("遊覧飛行の行き先をタップしてください", (x, z, name) => { toggleBigMap(false); const near = whereIs(x, z).near; startTour({ x, z, name: name || (near.endsWith("付近") ? near : "地図で選んだ場所") }); },()=>toggleTourMenu(true,back,{top})); return; }
    const f = stops[Number(b.dataset.stop)]?.f;
    panelClosed();
    if (f) startTour({ x: f.cx, z: f.cz, name: f.name });
  }));
  panelOpened();
  tourMenu.querySelector(".tm-body").scrollTop=restore?.top||0;
  tourMenu.querySelector(restore?'[data-go=map]':'[data-go=loop]').focus({preventScroll:true});
}
for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) tourMenu.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
// 遊覧飛行を始める。dest: 行き先（null なら大学をぐるっと巡る）
function startTour(dest) {
  if (!buddyReady()) return;
  if (!riding || !typeOf(riding).fly) {
    if (riding) toggleRide(null, true);
    // 相棒をワシにして（ワシでなければオジロワシに）、すぐそばに呼んで乗る
    if (!MOUNT_TYPES[buddy.kind].fly) setBuddyKind("ojiro",true);
    const r = flatRight(yawOf());
    buddy.x = player.x + r.x * 1.5; buddy.z = player.z + r.z * 1.5;
    buddy.y = heightAt(buddy.x, buddy.z); buddy.coming = false;
    buddy.mesh.position.set(buddy.x, buddy.y, buddy.z);
    toggleRide(buddy);
    if (!riding) { showToast("ここでは飛び立てません。少し広い所で試してください", 3000); return; }
  }
  landing = false;
  if (dest) {
    setTour({ dest, yaw: bodyYaw });
    flightNote("{name}へ。着いたら着陸します",3500,{name:dest.name});
  } else {
    let best = 0;
    tourStops.forEach((f, i) => { if (Math.hypot(f.cx - player.x, f.cz - player.z) < Math.hypot(tourStops[best].cx - player.x, tourStops[best].cz - player.z)) best = i; });
    setTour({ i:best, yaw:bodyYaw });
    flightNote("高さ{height}mで大学を巡ります",3500,{height:TOUR_ALT});
  }
}

function flyStep(dt) {
  const t = typeOf(riding);
  const running = runLock || keys.ShiftLeft || keys.ShiftRight;
  let thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  let turn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (Math.hypot(stick.x, stick.y) > 0.15) { thr = -stick.y; turn = stick.x; }
  // 自分で操作したら、自動遊覧はやめる
  if (tour && (Math.abs(thr)>0.2 || turn || landing || (!tour.dest && !tourStops.length))) {
    setTour(null);
    if(!landing) flightNote("手動の飛行に戻ります");
  }
  climbBoost -= dt;
  const foot = feetY();
  let vx, vz, vyy, climb = 0;

  if (tour) {
    // 次の建物へ向きを少しずつ変え、高度 100m を保つ
    const f = tour.dest ? { cx: tour.dest.x, cz: tour.dest.z, name: tour.dest.name } : tourStops[tour.i];
    const dx = f.cx - player.x, dz = f.cz - player.z;
    if (Math.hypot(dx, dz) < (tour.dest ? 25 : TOUR_ARRIVE)) {
      if (tour.dest) { flightNote("{name}に着きました。着陸します",2600,{name:f.name}); setTour(null); landing = true; return flyStep(dt); }
      flightNote("{name} の上空",1800,{name:f.name}); tour.i = (tour.i + 1) % tourStops.length;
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
    if (elapsed - lastLook > 2 && !walkView.quiet) {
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
    if (landing && ((keys.Space && !landHeld) || climbBoost > 0)) { landing = false; flightNote("着陸をやめました"); }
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
    if (landing) { player.y = ny; landing = false; toggleRide(); flightNote("着陸しました"); return 0; }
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
function showNearbyAction(verb, art) {
  rideBtn.classList.toggle("hidden-soft", !verb);
  if (!verb) return;
  const label = t(verb);
  if (rideBtn.getAttribute("aria-label") !== label) rideBtn.setAttribute("aria-label", label);
  setHTML(rideBtn, `${art}<small class="t-lab" aria-hidden="true">${escapeHtml(label)}</small>`);
}
const camTarget = new THREE.Vector3(), camDir = new THREE.Vector3();
const passageSight = typeof surveyParts !== "undefined" && typeof siteSurvey !== "undefined" &&
    typeof roofScreens !== "undefined" ? createPassageCamera({
  bridge: surveyParts.get(737), obstacles: siteSurvey?.obstacles, walls: buildingFootprints,
  camera, cellAt, heightAt, insideBuilding3D, roofScreens, roofHeight,
}) : null;
let wallReach = Infinity, roofReturn = null;
const flyCamDir = new THREE.Vector3(0, -0.2, -1).normalize(); // 飛行中のカメラの向き（なめらかに追う）
let elapsed = 0;
function drawWalkFrame() {
  if (needsBloom()) renderWithBloom();
  else renderer.render(scene, camera);
}

let lastClock = 0, lastShadowScan = -1e9;
// 建物などの名前の札: 遠いものほど薄くし、ある距離より先は出さない（建物に隠れずに見える札なので、遠くまで出ると邪魔になる）
function updateLabels() {
  const far = uiPrefs.wideLabels ? (isBird() ? 700 : flying() ? 400 : 150) : isBird() ? 210 : flying() ? 100 : 70, near = far * 0.7;
  const cp = camera.position;
  const walking = !isBird() && !riding && !drone.active && !tag.busy;
  for (const s of labelSprites) {
    if(lens.active || scenery){s.visible=false;continue;}
    const d = Math.hypot(s.position.x - cp.x, s.position.z - cp.z);
    let a = d <= near ? 1 : d >= far ? 0 : 1 - (d - near) / (far - near);
    // 案内先のすぐそばの建物は、遠くても目印にできるよう少し早く出す。
    if (!uiPrefs.wideLabels && walking && guideTarget && d > near && d < 150 &&
        (s.position.x-guideTarget.x)**2 + (s.position.z-guideTarget.z)**2 < 35**2) {
      a = Math.max(a, THREE.MathUtils.smoothstep(150-d,0,50));
    }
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
  if (!scenery && guideLabel && guideTarget && !shiori.isOpen && detail.hidden &&
      !((visibleTag?.hit || visibleTag?.el.style.pointerEvents === "auto") && Math.hypot(guideTarget.x-player.x, guideTarget.z-player.z) <= 8)) {
    const navigation=guideTarget===roadGuide.current?.focus ? roadGuide.current : null;
    list.push({ key:"shiori", x:guideTarget.x, z:guideTarget.z, label:guideLabel, kind:"shiori",remaining:navigation?.distance });
  }
  if (net.groupSize) for (const [x, z, name, , id, inGroup] of net.positions()) if (inGroup && social.arrowOn(id)) list.push({ key: "p" + id, x, z, label: name, kind: "team" });
  for (const g of quests.reportTargets()) {
    const selected=walkGoal?.fromJournal&&quests.npcPosById(walkGoal.npc);
    if(selected&&Math.hypot(g.x-selected.x,g.z-selected.z)<1)continue;
    list.push({ key: "q" + g.name, x: g.x, z: g.z, label: t("報告：{name}",{name:g.name}), kind: "report" });
  }
  for (const c of wildlife.legends()) if (!c.seen) list.push({ key: "w" + c.kind, x: c.x, z: c.z, label: c.t.name, kind: "legend" });
  return list;
}
const guideDistance = d => d < 1000 ? Math.round(d) + "m" : (d / 1000).toFixed(1) + "km";
const remainingText = (name,d) => t("{name}　あと{distance}",{name,distance:guideDistance(d)});
function updateEdgeArrows(list, match = false) {
  if (!list.length && !edgeItems.size) return;
  const keep = new Set();
  const W = innerWidth, H = innerHeight;
  const layer = match ? document.getElementById("tag-hud") : edgeEl;
  const avoid = [];
  let bounds;
  if (!match && TOUCH && list.length) {
    bounds = new DOMRect(5, 5, W-10, H-41);
    avoid.push(...tagExclusions);
  }
  if (match && list.length) {
    bounds = layer.getBoundingClientRect();
    // 同じ画面でも飛行、鬼の交代、お題の表示で空いている位置が変わる。
    for (const el of layer.querySelectorAll(".tag-score,#perf-readout,.tag-readout > div,.tag-map,.tag-map span,.tag-exit,.tag-skills button,.tag-stamina.overhead,.tag-flash:not([hidden])")) {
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
    // 道案内の矢印は手前の曲がり角を向く。角に近づいても目的地までの距離で表示を決める。
    if (!match && (t.remaining ?? dist) < (t.kind === "shiori" ? 3 : 6)) continue;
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
    const text = t.remaining!=null?remainingText(t.label,t.remaining):`${t.label} ${guideDistance(dist)}`;
    if (e.lastChild.textContent !== text) e.lastChild.textContent = text;
    if (match || TOUCH) {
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
// 散歩の演出であることを示し、手帳や地図、会話を閉じた後で続きを見せる。
let wildSeason = null, outfitWeather=null, legendAnnounced = false;
let legendLeft=0, legendBegan=0;
function pauseLegend() {
  if(legendEl.hidden)return;
  legendLeft=Math.max(0,legendLeft-(performance.now()-legendBegan));
  legendEl.hidden=true;
}
legendEl.onclick=()=>{legendLeft=0;legendEl.hidden=true;};
function legendMet(name) {
  legendEl.hidden=true;
  legendLeft=0;
  showToast(t("ゲームで{name}に会えた！ 驚かさないよう、そっと見守ろう", { name }), 6000);
}
function checkLegend() {
  const ls = wildlife.legends();
  if(!ls.length || !canMoveOnWalk() || !detail.hidden || tutorial.running || practice.goal || readingPanel()) {
    pauseLegend();
    return;
  }
  for (const c of ls) if (!c.seen && Math.hypot(c.x - player.x, c.z - player.z) < 12) { c.seen = true; legendMet(c.t.name); }
  const c=ls.find(item=>!item.seen);
  // 先に届いた通知を読んでいる分は出会いの表示時間から引かない。
  if (!c || toastHeld || !toastEl.hidden || toastQueue.length || quick.open) {
    pauseLegend();
    return;
  }
  if (!legendAnnounced) {
    legendAnnounced=true;
    const near = whereIs(c.x, c.z).near;
    const place = getLanguage() === "ja" ? near.replace(/^酪農学園大学\s+(?=.+付近)/, "") : placeName(near.replace(/付近$/, ""));
    const hint = t("{place}。金色の矢印が目印", { place });
    legendEl.innerHTML = `<small>ゲーム内</small><b>${escapeHtml(c.t.name)}</b><span>${escapeHtml(hint)}</span>`;
    legendEl.title = t("閉じる");
    legendLeft=5200;
    playWhistle();
  }
  if(legendLeft>0 && legendEl.hidden){
    legendBegan=performance.now();
    legendEl.hidden=false;
  }
  if(!legendEl.hidden && performance.now()-legendBegan>=legendLeft)pauseLegend();
}
// 鬼ごっこ中の移動は試合の部屋だけに伝える。散歩側の仲間には受付前の位置で待つ。
function clearPanelInput() {
  walkMotion.release();
  walkView.stop();
  resetLookInput();
  for (const code in keys) keys[code] = false;
  lastShift = -Infinity;
  resetWalkStick();
  quick.cancel();
  if (autoMove) setAutoMove(0);
}
tag = createTag({
  hall:(...args)=>social.openHall(...args),
  renderer,ownStyle:()=>avatar.userData.style,
  roomTalk:social.hall,
  onTyping(active) {
    if (active) panelOpened();
    else panelClosed();
  },
  trainingChanged:value=>social.hall.training(value),
  bankFinds:(finds,area,hunt)=>{
    quests.stampAction(hunt?"hunt":"tag");
    return quests.notebook.visits.finish(finds,area,hunt);
  },
  walkAfter:back=>quests.from(back,()=>quests.notebook.show("visit")),
  scene, camera, player, eye: EYE, stick, groundAt, blockedAt, buildingFootprints,
  treeHooks,
  terrain: minimap.terrain, openPhotoZoom,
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
  entry: mode => ({ access: firstWalk.access(mode) }),
  finishEvent: finishCampusEvent,
  inBook: quests.inBook, canKeepHunt: quests.canKeepHunt,
  huntVisit: {
    place: o => whereIs(o.x, o.z).near,
    has: quests.onGoList,
    add: name => quests.addToGoList(name, true),
  },
  recordHunt: o => quests.recordHunt(o.name, whereIs(o.x, o.z).near, o.id),
  canAddPhoto:o=>quests.canAddPhoto(o),
  addPhotos:(rows,rule)=>quests.addPhotos(rows,rule),
  groupName: o => GROUPS[o.group]?.[0] || "その他", observationLink,
  panel() {
    clearPanelInput();
    detail.hidden = true;
    document.body.classList.add("tag-active");
    document.body.classList.remove("tag-playing");
    panelOpened();
  },
  close() {
    document.body.classList.remove("tag-active", "tag-playing");
    clearPanelInput();
    panelClosed();
  },
  enter(spawn) {
    lens.close();
    uiFree = ctrlFree = photoCursor = false;
    ctrlHint.hidden = true;
    stopAim();
    // 通信待ちの後はブラウザが固定を拒むこともある。移動キーとクリックでも再試行する。
    requestWalkLock();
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

// 描画機能が戻っても、中断したフレームの続きは自動で予約されない。
let walkFrame = null;
const drawBackground=readingFrames();
function scheduleWalkFrame() {
  if (walkFrame === null && !renderer.getContext().isContextLost()) {
    walkFrame = requestAnimationFrame(tick);
  }
}
function tick() {
  walkFrame = null;
  if (renderer.getContext().isContextLost()) return;
  if(outfitArrived(avatar))replaceAvatar(avatar.userData.style);
  if (startupEl.dataset.failed) return; // 支度へ移るときにも読み込みバーは隠れる
  // 解像度の変更は描画面を消す。完成した一枚を表示するまで待ち、次の描画の直前に反映する。
  // 読み物の背後だけピクセル数を減らす。カメラや時間は止めず、閉じたフレームで解像度を戻す。
  // メニューや道具の上での選択は毎フレーム反映し、止まっている間の背景だけを間引く。
  const selecting = walkPets?.active || featureMenu?.active || !startEl.classList.contains("hidden") || !social.listEl.hidden || $id("save-panel")?.open || $id("walk-filters")?.open;
  const preparing = !startupEl.hidden && !startupAvoid.hidden;
  const reading = !tag.playing && !conversation.active && !intro.open &&
    (preparing || (startupEl.hidden && (selecting || quests.open || !bigmapEl.hidden || walkDesk.active || quiz.isOpen)));
  if (reading !== readingBackground) {
    readingBackground = reading;
    resolutionPending = true;
  }
  const refreshCanvas=resolutionPending||resizePending;
  if (refreshCanvas) {
    setRenderResolution();
    if (resizePending) {
      renderer.setSize(innerWidth, innerHeight);
      composer?.setSize(innerWidth, innerHeight);
    }
    resolutionPending = resizePending = false;
  }
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!startupEl.hidden || tag.busy || intro.open || birchSky.active) walkAmbience.stop();
  if (!startupEl.hidden && startupAvoid.hidden) {
    pauseWalkMeasurement();
    titleTour.render(dt, !startupNext.hidden);
    checkStartupFrame();
    scheduleWalkFrame();
    return;
  }
  checkAudio();
  if (performance.now() - lastMusic > 200) {
    lastMusic = performance.now();
    const talking = intro.open || conversation.active || quests.offeringQuest || shiori.isOpen;
    bgm.update(env.settings.season, env.weather, env.hour, talking, musicPicker.value,
      intro.open && intro.firstMeeting, shiori.ending, musicActivity());
    musicPicker.status(bgm.playing, bgm.fallback);
  }
  if (birchSky.active) {
    pauseWalkMeasurement();
    treeSight.value = 0;
    net.update(dt, false);
    birchSky.draw();
    scheduleWalkFrame();
    return;
  }
  if (practice.drawMoment()) {
    pauseWalkMeasurement();
    scheduleWalkFrame();
    return;
  }
  if (intro.open) {
    pauseWalkMeasurement();
    treeSight.value = 0;
    elapsed += dt;
    intro.render(dt);
    scheduleWalkFrame();
    return;
  }
  elapsed += dt;
  let moved = 0, swoopPose = 0;
  const lastX = player.x, lastZ = player.z;
  const walkingAutomatically = walkAutoChoice.checked && currentWalkCourse();
  const readingPhoto = TOUCH && !detail.hidden && detail.classList.contains("walk-detail");
  const optical = useWalkView() && !isBird();
  const travel = optical && !flying();
  // 戻った瞬間に直前の歩行速度を復元しない。対戦や道具の速さと倍率は専用の設定を使う。
  if (!travel || !isActive() || featureMenu?.active || lens.active || stackPanel.active ||
      readingPhoto || !social.listEl.hidden || walkingAutomatically || walkMotion.hooked) walkView.stop();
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
  } else if (walkPets?.active || featureMenu?.active || tag.busy || lens.active || stackPanel.active || drone.active || readingPhoto || !social.listEl.hidden) {
    moved = 0;
  } else if (obsPreview) {
    moved = 0;
    const tryingMove = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight || Math.hypot(stick.x, stick.y) > 0.25;
    if (tryingMove && performance.now() - obsPreview.lastWarn > 2500) {
      obsPreview.lastWarn = performance.now();
      showToast("ワープ後は操作がロックされています（元の場所に戻ると動けます）", 2200);
    }
  } else if (walkingAutomatically) {
    if (isActive() && !featureMenu.active && !walkDesk.active && !readingPanel()) moved = autoWalkStep(dt);
  } else if (isActive() && flying()) moved = flyStep(dt);
  else if (walkMotion.hooked) {
    walkMotion.step(dt, yawOf(),euler.x);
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
    const atRunEdge = walkView.runEdge(sMag, dt, TOUCH && travel && !riding && !sneak && !runLock);
    if (sMag > WALK_STICK_LIMIT) {
      mx = stick.x; mz = -stick.y;
      const amount = travel ? walkView.stickInput(sMag) : sMag;
      speed = runLock ? run * amount : atRunEdge ? run : walk * amount;
    } else if (autoMove && !mx && !mz) {
      // 自動で進む: スティックやキーを触っていないときは、向いている方向へ歩き続ける・走り続ける
      mz = 1;
      speed = autoMove === 2 ? run : walk;
    }
    // 忍び足: キーやスティックを触っていないときは、アバターが向いている向きへ進む（3人称・引きの視点。1人称は見ている向き）
    let sneakBody = false;
    if (sneak) { if (!mx && !mz) { mz = 1; sneakBody = viewMode !== 0; } speed = walk * SNEAK_SPEED_FACTOR; }
    if (sneakBody) { fwd.copy(flatFwd(bodyYaw)); right.copy(flatRight(bodyYaw)); }
    const slowWalk = travel && !riding && walkView.gentle && !tutorial.running && !practice.active;
    if (slowWalk && !sneak && !running && autoMove !== 2 && !atRunEdge) speed = Math.min(speed, walk * .68);
    if (travel) speed = walkView.stepSpeed(speed, mx, mz, dt);
    const step = fwd.clone().multiplyScalar(mz).addScaledVector(right, mx);
    if (step.lengthSq() > 0) {
      step.normalize().multiplyScalar(speed * dt);
      const x0 = player.x, z0 = player.z, ft = feetY();
      // 建物にぶつかったら、通れる方向だけ進む（壁ずり）。屋上にいるときは、その建物にはぶつからない
      const next = walkPoint(player, x0 + step.x, z0 + step.z, ft, blockedAt, groundAt, true, onGround && vy <= 0);
      player.x = next.x; player.z = next.z;
      if (next.feet !== ft) player.y = next.feet + eyeH();
      player.x = Math.max(gx0 + 5, Math.min(gx1 - 5, player.x));
      player.z = Math.max(gz0 + 5, Math.min(gz1 - 5, player.z));
      moved = Math.hypot(player.x - x0, player.z - z0);
      if (!riding) {
        if (sneak) walkActions.crept += moved;
        else if (runLock && !keys.ShiftLeft && !keys.ShiftRight) walkActions.lockRan += moved;
        else if (TOUCH ? atRunEdge : keys.ShiftLeft || keys.ShiftRight) walkActions.ran += moved;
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
      vy=walkFall(dt,vy,riding?1:quests.walkEffects.gravity);
      player.y += vy*dt;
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
  // 遠い牛舎や草地は位置だけを覚える。作る距離と片付ける距離を分け、境目での作り直しを防ぐ。
  const reach=lens.active?440:150;
  for (const c of cows) {
    if(c!==buddy&&c!==riding){
      const d2=Math.min((c.x-player.x)**2+(c.z-player.z)**2,(c.x-camera.position.x)**2+(c.z-camera.position.z)**2);
      if(c.mesh&&d2>(reach+105)**2){
        scene.remove(c.mesh);disposeModel(c.mesh);c.mesh=null;
      }
      if(!c.mesh&&d2>reach**2)continue;
      if(!c.mesh)placeAnimal(c);
    }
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
    if (typeOf(c).fly) {
      c.mesh.userData.flying = air || c.coming;
      // 呼ばれて飛んでくるときも、風切羽の先が地面を突き抜けないようにする。
      const lift = c.coming ? Math.min(1, Math.max(0, Math.hypot(player.x-c.x,player.z-c.z)-3)*.14) : 0;
      c.mesh.position.y += lift;
    }
    c.mesh.userData.animate(c.phase, amp, elapsed, dt);
  }
  // 呼び寄せた動物は列になってついてくる。それ以外は、すみかのまわりをうろうろする
  const gap = riding ? 2.2 : 1.4;
  followers.forEach((c, i) => { [c.tx, c.tz] = trailPoint(gap * (i + 1) + (riding ? 1 : 0)); });
  wildlife.update(dt, player.x, player.z, elapsed);
  walkPhase += moved * (speedNow > 5.5 ? 1.55 : 1.95);
  avatar.visible = viewMode !== 0;
  const mount = tag.playing ? tag.mount : riding?.mesh;
  stitching.update(avatar,riding===buddy && !tag.playing ? mount:null,tag.playing?null:chosenThread);
  raceFlight = THREE.MathUtils.damp(raceFlight, tag.mount ? 1 : 0, 6, dt);
  const groundRide = riding && !tag.playing && viewMode === 1 && !typeOf(riding).fly && !typeOf(riding).bike;
  ridePull = THREE.MathUtils.damp(ridePull, groundRide ? (innerWidth < innerHeight ? 1.29 : .77) : 0, travel ? walkView.pullRate : 9, dt);
  let isAir = false;
  const stride = Math.min(0.7, speedNow * 0.12);
  const walkingPose = campusStride(avatar, walkPhase, dt, moved, speedNow,
    !mount && avatar.visible && onGround && !tag.busy && !tag.playing && !drone.active &&
    !walkMotion.hooked && !swoopPose, reduceMotionMq.matches);
  if (walkingPose) walkPhase = walkingPose.phase;
  if (mount) {
    // 乗っている動物の背中の上に、動物と同じ傾きで座る
    seatRider(avatar, mount);
  } else {
    avatar.rotation.set(0, bodyYaw, 0);
    avatar.position.set(player.x, footY, player.z);
    if (speedNow > 0.8 && avatar.userData.gesture) avatar.userData.stopGesture(); // 歩き出したらやめる
    const groundNow = groundAt(player.x, player.z, footY);
    isAir = !onGround && (footY > groundNow + 0.25 || vy > 0.4);
    avatar.userData.animate(walkPhase, stride, 0, { air: isAir, vy, swoopPose, pose: walkingPose });
  }
  if (gestureViewBack !== null && !avatar.userData.gestureActive()) { viewMode = gestureViewBack; gestureViewBack = null; }

  // カメラ（傾斜での細かな上下揺れを smoothCamY で吸収し、画面酔いを防ぐ）
  if (walkView.newPlace(player.x, player.z)) {
    smoothCamY = null;
    wallReach = Infinity;
    roofReturn = null;
  }
  const otherLens = photo.panelOpen || conversation.active;
  if (passageSight && otherLens && onRoofLine && !roofReturn) roofReturn = { x:player.x, z:player.z, d:wallReach };
  if (passageSight) onRoofLine = false;
  if (drone.active || viewMode === 0 || isBird()) wallReach = Infinity;
  if (drone.active) {
    drone.update(dt, keys, stick, yawOf, elapsed);
  } else if (viewMode === 0) {
    if (travel) smoothCamY = walkView.eye(smoothCamY, player.y, dt, true, isAir);
    else if (smoothCamY === null || Math.abs(player.y - smoothCamY) > 6) smoothCamY = player.y;
    else smoothCamY = THREE.MathUtils.damp(smoothCamY, player.y, 16, dt);
    camera.position.set(player.x, smoothCamY, player.z);
    camera.quaternion.copy(head.quaternion);
    if (travel && passageSight) passageSight.clear(camera.position);
    else clearCameraWall(camera.position,cellAt,roofHeight);
  } else if (isBird()) {
    const f = flatFwd(yaw);
    camera.position.set(player.x - f.x * 120, player.y + 160, player.z - f.z * 120);
    camera.lookAt(player.x, player.y, player.z);
  } else {
    // 3人称・引き: 頭の後ろ上から、顔の向きと同じ方向を見る
    const v = VIEWS[viewMode];
    const wantCamY = autoWalk ? autoWalk.cameraY - EYE + 1.5 : footY + (mount ? mount.userData.saddleY + 0.9 : 1.5);
    if (optical) smoothCamY = walkView.eye(smoothCamY, wantCamY, dt, false, isAir || flying());
    else if (smoothCamY === null || Math.abs(wantCamY - smoothCamY) > 6) smoothCamY = wantCamY;
    else smoothCamY = THREE.MathUtils.damp(smoothCamY, wantCamY, 14, dt);
    const track = optical ? walkView.focus(player.x, player.z, riding, dt, !!flying()) : player;
    camTarget.set(track.x, smoothCamY, track.z);
    camDir.set(0, 0, -1).applyQuaternion(head.quaternion);
    if (flying()) {
      // 飛んでいるときは、機首を上げてもカメラがワシの下に回り込まないよう、いつも少し上から見下ろす。
      // 向きの急な変化は、なめらかに追う（画面が大きく揺れないように）
      const y = yawOf(), p = Math.min(euler.setFromQuaternion(head.quaternion).x, -0.2);
      flyCamDir.lerp(new THREE.Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), Math.min(1, dt * 3)).normalize();
      camDir.copy(flyCamDir);
    } else flyCamDir.copy(camDir);
    // 着地後は見回す向きを保ち、飛行中の見下ろしだけを徐々に戻す。
    if (optical) {
      const pitch = walkView.flightPitch(!!flying(), Math.asin(THREE.MathUtils.clamp(camDir.y,-1,1)), dt);
      if (!flying() && Math.abs(camDir.y - Math.sin(pitch)) > 1e-6) {
        const len = Math.hypot(camDir.x, camDir.z);
        if (len > 1e-5) {
          const scale = Math.cos(pitch) / len;
          camDir.set(camDir.x * scale, Math.sin(pitch), camDir.z * scale);
        }
      }
    }
    // ワシの両翼と着地先が見えるよう、離陸時だけ少し引いて上から追う。
    const pull = viewMode === 1 ? ridePull * Math.min(1,zoom) : 0;
    const setting = travel && viewMode === 1 ? walkView.profile : null;
    const dist = optical && flying() && viewBeforeFlight === 1 ? 8.8 : v.dist;
    const wantFull = dist * zoom * (setting?.distance ?? 1) + 5 * raceFlight + pull;
    const wantLift = camLift(v, wantFull) * (dist / v.dist) + 2.7 * raceFlight + .32 * pull + (setting?.lift ?? 0);
    const {full, lift} = walkView.view(wantFull, wantLift, dt, optical && zoom < 3 && !lens.active);
    if (setting && highWalkView()) {
      const yaw = yawOf();
      camDir.set(-Math.sin(yaw) * Math.cos(.23), -Math.sin(.23), -Math.cos(yaw) * Math.cos(.23));
    }
    // 壁までの距離が短ければ目の高さに寄る。壁を抜けたときだけゆっくり引く。
    const allowRoof = zoom > 1.8 && viewMode === 1 && !scenery && !otherLens && !lens.active && !riding;
    const clear = travel && passageSight
      ? passageSight.reach(camTarget, camDir, full, lift, dt, wallReach, allowRoof)
      : cameraReach(camTarget,camDir,full,lift,insideBuilding3D);
    if (passageSight) onRoofLine = travel && passageSight.throughRoof;
    if (!otherLens && roofReturn) {
      if (passageSight && onRoofLine && Math.hypot(player.x - roofReturn.x, player.z - roofReturn.z) < .003) wallReach = roofReturn.d;
      roofReturn = null;
    }
    const d = optical ? walkView.distance(wallReach, clear, full, dt)
      : wallReach < clear-.01 ? THREE.MathUtils.damp(wallReach,clear,14,dt) : clear;
    wallReach = d < full-.01 ? d : Infinity;
    camera.position.copy(camTarget).addScaledVector(camDir, -d);
    camera.position.y += lift * (d / full);
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(camTarget);
    if (travel && passageSight) passageSight.clear(camera.position);
    else clearCameraWall(camera.position,cellAt,roofHeight);
    // 橋の床を避けると視線の傾きが変わる。実際に頭へ寄ったときだけ人物を隠す。
    if (d < .71 && (!travel || riding || camera.position.distanceToSquared(player) < .71 ** 2)) avatar.visible = false;
  }

  if (tag.playing) tag.captureView(camera, bodyYaw, walkPhase, avatar.userData.walkPose, isAir, swoopPose, viewMode);
  const now = performance.now();
  if (!tag.playing && now - lastHud > 250) {
    updateHud(); updateWalkCourse(); updatePhotos(); placeChatLog(); campusSpots.update(player.x, player.z);
    if (!firstWalk.event) stamps.check(player.x, player.z);
    if (walkNotices.size && !social.inviteVisible && !toastNow && !toastHeld && !toastQueue.length && !discovery.pending &&
        !firstWalk.event && !tutorial.running && !practice.active && canMoveOnWalk() && detail.hidden && !readingPanel()) {
      const [text,ms]=walkNotices.entries().next().value;
      walkNotices.delete(text);
      showToast(text, ms, "walk-note");
    }
    lastHud = now;
    // 季節の早回し: 早回しの日付が変わったら、次の季節へ
    if (seasonPref === "cycle" && cycleSeason() !== env.settings.season) {
      env.apply({ season: cycleSeason() });
      if (weatherPref === "pick") env.apply({ weather: weatherFromPref() }); // おまかせの固定は、新しい季節に合う天気に選び直す
      keepSnowInWinter();
      seasonChanged(); syncEnvButtons(); updateBirches(); updateClock();
      showToast(`季節が${SEASONS[env.settings.season].name}になりました`, 2600);
    }
    if (env.season!==wildSeason || env.weather!==outfitWeather) {
      if(env.season!==wildSeason){wildSeason=env.season;wildlife.setSeason(wildSeason)}
      outfitWeather=env.weather;quests.setWear(wildSeason,outfitWeather);
    }
    checkLegend();
    // 牛に乗る・降りる・話しかける・掲示板を読む・ドローンを飛ばすの案内
    const board = boardingBuddy() && !drone.active;
    const canTalk = !board && !riding && !drone.active && !(practice.mounting && buddy.coming);
    const npc = canTalk && quests.nearby(player.x, player.z);
    const spot = canTalk && !npc && campusSpots.nearby(player.x, player.z);
    const dr = canTalk && !npc && !spot && drone.nearby(player.x, feetY(), player.z);
    const near = board ? buddy : canTalk && !npc && !spot && !dr && nearestCow();
    const mobility = quests.walkMobility;
    const onFoot = !riding && !drone.active && !autoWalk && !obsPreview && !tag.busy;
    lens.sync(onFoot ? DEV?600:quests.bookCount() : 0,onFoot&&mobility.air.scan);
    if(!tag.busy&&!drone.active&&!obsPreview&&startEl.classList.contains("hidden")&&
      !intro.open&&!firstWalk.event&&inCampus(player.x,player.z))quests.atlas.visit(player.x,player.z);
    if (TOUCH) {
      const f = !!flying();
      if (flightHeight.hidden===f) flightHeight.hidden=!f;
      if (f) {
        const height = Math.max(0,Math.round(altitude()));
        if(height!==shownHeight || heightLanguage!==getLanguage()) {
          shownHeight=height;
          heightLanguage=getLanguage();
          flightReading.textContent=t("高度 {height} m",{height});
        }
      }
      document.body.classList.toggle("walk-mounted",!!riding);
      if (f && altitude()>1) showNearbyAction(landing?"取消":"着陸", icon("land"));
      else if (riding) showNearbyAction("降りる", icon("land"));
      else if (npc) showNearbyAction("話す", icon("talk"));
      else if (spot) showNearbyAction("読む", icon("book"));
      else if (dr) showNearbyAction("飛ばす", icon("tour"));
      else if (near) showNearbyAction("乗る", typeOf(near).icon);
      else showNearbyAction(null);
      document.getElementById("t-jump").hidden = !f;
      const hop = document.getElementById("t-hop"), web = document.getElementById("t-web");
      hop.hidden = !onFoot;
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
    const aim=pointer.position;
    const who=!TOUCH && net.online && uiPrefs.showNames && !npc && !spot && !riding && !uiFree &&
      net.peerAt(camera,aim?.x??innerWidth/2,aim?.y??innerHeight/2);
    if (!TOUCH) setHTML(hintEl, who ? `${icon("person")} ${escapeHtml(net.nameOf(who))} ・ クリックで観察者カード`
      : npc ? `E · ${escapeHtml(t("{name}に話しかける", { name: getLanguage() === "ja" ? npc.call || withSan(npc.name) : npc.name }))}`
      : spot ? `E · ${escapeHtml(spot.name)}を読む`
      : dr ? `E · ${escapeHtml(dr.name)}`
      : riding
      ? `${tour?"T · "+escapeHtml(t("手動へ"))+"　":""}E · ${escapeHtml(flying() && altitude() > 1
        ? t(landing ? "着陸をやめる（高さ {height}m）" : "着陸する（高さ {height}m）", { height: Math.round(altitude()) })
        : t("{name}から降りる", { name: t(nameOf(riding)) }))}`
      : near ? `E · ${escapeHtml(t("{name}に乗る", { name: t(nameOf(near)) }))}` : "");
  }
  // コンパス: 顔の左右の向き（yaw）だけで決める。上や下を向いても、上空視点でもずれない
  // 窓の裏でも時計・通信・移動は続ける。画面を閉じた最初のフレームは必ず描く。
  const covered = startupEl.hidden && !tag.playing &&
    (reading || !startEl.classList.contains("hidden") || quests.open || !bigmapEl.hidden ||
      readingPhoto || tag.busy || quiz?.isOpen || shiori?.isOpen || campusSpots?.isOpen);
  if (!tag.playing && !covered) {
    if (npcMeasuredUnderSign) measureNpcControls();
    // 静止中も仲間や目印を更新。移動中は方位の変化に追従する。
    const moving = mapX !== player.x || mapZ !== player.z || mapYaw !== yaw;
    if (now-lastMap >= (moving ? 1000/30 - 1 : 200)) {
      minimap.draw(player.x, player.z, yaw);
      lastMap=now; mapX=player.x; mapZ=player.z; mapYaw=yaw;
    }
  } else lastMap = -Infinity;
  // 時計、操作、通信や会話は通常どおり。観戦や撮影中の絵も間引かない。
  const paper=reading && (preparing || selecting || quests.open || quiz.isOpen || walkDesk.active) && !tag.busy &&
    !social.hall.tracking && !photo.panelOpen && !scenery && !moved;
  const redraw=drawBackground(now,paper,refreshCanvas);
  env.update(dt,redraw);
  if (tag.busy || !startupEl.hidden || !soundStarted || !uiPrefs.ambientVolume) walkAmbience.stop();
  else walkAmbience.update(dt,env.conditions,env.cover,
    onGround && !riding && !drone.active && !walkMotion.hooked && !isBird() && isActive());
  limitScenery(scene.fog, graphics.settings.distance, isBird() || flying() || drone.active);
  lamps.update(env.hour);
  followSun(player.x, heightAt(player.x, player.z), player.z, viewMode === 3 || !!flying());
  nearGlow.position.set(player.x, heightAt(player.x, player.z) + 2.6, player.z);
  nearGlow.intensity = 2.2 * env.night;
  if (sun.castShadow && now - lastShadowScan > 2000) { updateShadows(); lastShadowScan = now; }
  if (!tag.playing) {
    updateLabels();
    updateBeacons();
    updateEdgeArrows(walkTargets());
    updateQuestGlow(elapsed);
  }
  const showGrass = graphics.settings.grass && !isBird();
  veg.setVisible(showGrass);
  woodland?.updateView(player.x, player.z, graphics.settings);
  updateLook(elapsed);
  if (!tag.playing) {
    markers.pulse(player.x, player.z, now / 1000, !isBird() && !drone.active);
    updateTalkRing(performance.now() / 1000);
    // 影を描くときは、画面の外から影を落とす人も残す。
    camera.updateMatrixWorld();
    quests.update(dt, player.x, player.z, now / 1000, npcView(camera, scene.fog.far), sun.target.position, shadowReach(), lens.active || scenery, camera.position);
    if(lens.active)lens.aim(yawOf(),markers.inSight());
    updateNameTags(dt);
  }
  walkPets?.update(dt,{
    avatar,bodyYaw,riding,isAir,view:viewMode,speed:speedNow,still:reduceMotionMq.matches,
    hidePeople:!!(tag.playing||conversation.active||intro.open),
    locked:!!(tag.busy||conversation.active||intro.open||drone.active||walkMotion.hooked||scenery||lens.active||isBird())
  });
  photo.resumePreview();
  quests.updatePhotoNotice();
  net.update(dt, !tag.playing, !photo.panelOpen && !isBird() ? camera : null);
  if (!drone.active) drone.update(dt, keys, stick, yawOf, elapsed);
  if (now - lastClock > 1000) { updateClock(); net.activity(tag.activity||social.hall.status||""); social.hall.tick(now); social.refreshCard(); renderOnlineList(); lastClock = now; }
  treeSight.value = !drone.active && (viewMode === 1 || viewMode === 2) ? camera.position.distanceTo(camTarget) : 0;
  if (conversation.active) conversation.draw();
  else if (!renderSpectator(social.hall.tracking,dt) && redraw) {
    const restore = scenery ? photoPrepare({q:false,scenery:true}) : null;
    try {
      if (roofLabels && !scenery && !tag.playing && !photo.panelOpen && !lens.active &&
          !isBird() && !riding && !drone.active && !tag.busy) {
        roofLabels.draw(camera, innerWidth, innerHeight, quests.npcNameplates?.inView ?? [], nameTagLayer);
      }
      if (optical && mount && flying() && viewBeforeFlight === 1 && !scenery && !photo.panelOpen && elapsed - takeoffAt < .24) {
        drawTakeoff(mount, avatar, elapsed - takeoffAt, drawWalkFrame);
      } else drawWalkFrame();
    } finally {
      roofLabels?.restore();
      restore?.();
    }
  }
  roofLabels?.finish();
  if (tag.playing) tag.placeMeter(camera, avatar.position);
  if (tag.playing) updateEdgeArrows(tag.guideTargets, true);
  // 窓の開閉による負荷は散歩の解像度の自動調整に混ぜない。
  updateReadout(now, covered);
  if (covered || !startupEl.hidden || conversation.active) pauseWalkMeasurement();
  else updateRenderPerformance();
  window.__dbg?.onFrame?.(dt);
  scheduleWalkFrame();
}

// 光のにじみ（PC だけ）: 太陽や明るい空・灯りのまわりを、ふわっとにじませる。スマホは重いので使わない
function prepareComposer() {
  if (!composer) {
    composer = new EffectComposer(renderer);
    composerRatio = renderer.getPixelRatio();
    scenePass = new RenderPass(scene, camera);
    outputPass = new OutputPass();
    composer.addPass(scenePass);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.22, 0.35, 1.3));
    composer.addPass(outputPass);
  }
}

// 表紙と散歩では色の出し方が異なる。開始できるようになった後、光のにじみを使うPCだけ、
// 散歩用の描画プログラムも用意しておく。景色を二重に描かず、表紙の描画先を必ず戻す。
function prepareBloom() {
  if (!needsBloom() || composer || renderer.getContext().isContextLost()) return;
  const previous = renderer.getRenderTarget();
  const sample = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  try {
    prepareComposer();
    renderer.setRenderTarget(sample);
    prepareScenery(true);
    const pass = composer.passes[1];
    const filters = [pass.materialHighPassFilter, ...pass.separableBlurMaterials, pass.compositeMaterial, pass.blendMaterial];
    // 画面の上に重ねる処理と同じく、光源と法線を持たない平面を使う。
    const plane = new THREE.PlaneGeometry(2, 2).deleteAttribute("normal");
    try {
      renderer.compile(new THREE.Mesh(plane, filters), camera, new THREE.Scene());
    } finally { plane.dispose(); }
  } finally {
    renderer.setRenderTarget(previous);
    sample.dispose();
  }
}
function renderWithBloom() {
  prepareComposer();
  // 最後の画面転送だけでなく、景色とにじみの描画回数も合わせて数える。
  renderer.info.autoReset = false;
  renderer.info.reset();
  if (readingBackground) {
    // 通常の描画先へ直接切り替えると、全材質の色変換の再作成で初めて窓を開いた瞬間に止まる。
    // 散歩と同じ色変換を使い、窓の後ろの景色は小さな一枚に描く。にじみの処理は通さない。
    readingTarget ??= composer.readBuffer.clone();
    const ratio = readingRatio(composerRatio);
    readingTarget.setSize(Math.max(1, Math.floor(innerWidth * ratio)), Math.max(1, Math.floor(innerHeight * ratio)));
    const previous = renderer.getRenderTarget();
    scenePass.render(renderer, null, readingTarget);
    outputPass.renderToScreen = true;
    outputPass.render(renderer, null, readingTarget);
    renderer.setRenderTarget(previous);
  } else composer.render();
  renderer.info.autoReset = true;
}
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  resizePending = true;
});

let renderSampleStart = 0, renderSampleFrames = 0;
const renderPerformance = { frameMs: null, pixelRatio: renderer.getPixelRatio(), calls: 0, triangles: 0 };
const graphicsControls = setupGraphicsControls({
  touch: TOUCH,
  current: () => graphics,
  change(mode, custom) {
    if (mode === "custom") uiPrefs.customGraphics = custom ?? uiPrefs.customGraphics ?? { ...graphics.settings };
    graphics = createGraphics(mode, uiPrefs.customGraphics, TOUCH);
    uiPrefs.gfx = graphics.mode;
    saveUiPrefs();
    renderSampleStart = renderSampleFrames = 0;
    renderPerformance.frameMs = null;
    applyGraphics();
  },
});
function applyGraphics() {
  sun.castShadow = graphics.settings.shadows;
  resolutionPending = true;
  graphicsControls.sync();
}
document.addEventListener("visibilitychange", () => {
  pauseWalkMeasurement();
  graphics.resume();
  if(!document.hidden)resolutionPending=true;
});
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
  if (duration < (graphics.settings.target60 ? 1000 : 2000)) return;
  const frameMs = duration / renderSampleFrames;
  const { calls, triangles } = renderer.info.render;
  Object.assign(renderPerformance, { frameMs, pixelRatio: renderer.getPixelRatio(), calls, triangles });
  renderSampleStart = now;
  renderSampleFrames = 0;
  graphicsControls.report(frameMs, renderer.domElement);
  const before = graphics.level;
  if (graphics.sample(frameMs)) {
    applyGraphics();
    if (graphics.level !== before) {
      showToast(`重いので、画質を「${graphics.level === "mid" ? "中" : "低"}」にして軽くしました（設定の「画質」で変えられます）`, 4000);
    }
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
if (!TOUCH) hintEl.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (hintEl.textContent) interact(); });
if (!TOUCH) hintEl.addEventListener("click", (e) => e.stopPropagation());

// ---- 開いた一覧は、関係ない所をタップ（クリック）すると閉じる ----
// el: 一覧、open(): 開いているか、close(): 閉じる、keep: 押しても閉じない所（開け閉めのボタンなど）
const DISMISSABLE = [
  { el:()=>stackPanel.el, open:()=>stackPanel.active, close:stackPanel.close, keep:"#pin-stack" },
  { el: () => $id("exhibit"), open: () => exhibition.isOpen, close: () => exhibition.close(), keep: "#exhibit, #detail" },
  { el: () => $id("photo-panel"), open: () => photo.panelOpen, close: () => photo.close(), keep: "#photo-panel, #t-photo" },
  { el: () => chatEl, open: () => !chatEl.hidden, close: () => toggleChat(false), keep: "#t-chat, #pc-chat" },
  { el: () => gestureEl, open: () => !gestureEl.hidden, close: () => toggleGestures(false), keep: "#t-gesture, #t-more-menu" },
  { el: () => $id("t-more-menu"), open: () => $id("t-more-menu") && !$id("t-more-menu").hidden, close: () => featureMenu.close(), keep: "#t-more" },
  { el: () => social.listEl, open: () => !social.listEl.hidden, close: () => toggleOnlineList(false), keep: "#online" },
  { el: () => $id("tour-menu"), open: () => !$id("tour-menu").hidden, close: () => toggleTourMenu(false), keep: "#t-tour, #t-more-menu" },
  { el: () => $id("bigmap"), open: () => !bigmapEl.hidden, close: () => toggleBigMap(false), keep: "#minimap, #fieldbook, #gps-dialog" },
  { el: () => $id("gps-dialog"), open: () => gpsDialogEl && !gpsDialogEl.hidden, close: () => closeGpsDialog(), keep: "#gps-dialog, #bm-gps" },
  { el: () => $id("shiori"), open: () => shiori.isOpen, close: () => shiori.close(), keep: "#shiori, #tutorial" },
  { el: () => $id("tour-quiz"), open: () => quiz.isOpen, close: () => quiz.close(), keep: "#tour-quiz, #photo-zoom, #walk-quiz-btn" },
  { el: () => $id("spot-panel"), open: () => campusSpots.isOpen, close: () => campusSpots.close(), keep: "#spot-panel" },
  { el: () => $id("quest"), open: () => !$id("quest").hidden, close: () => quests.close(), keep: "#questlog, #detail" },
  { el: () => $id("journal"), open: () => !$id("journal").hidden, close: () => quests.close(), keep: "#questlog, #detail" },
  { el: () => $id("summary-card"), open: () => summaryCardEl && !summaryCardEl.hidden, close: () => closeSummaryCard(), keep: "#summary-card" },
  { el: () => $id("fieldbook"), open: () => !$id("fieldbook").hidden, close: () => quests.close(), keep: "#questlog, #detail, #bigmap, #summary-card" },
];
document.addEventListener("pointerdown", (e) => {
  const t = e.target;
  // 2本目の指や、同じ操作で既に差し替わった要素を「窓の外」とみなさない。
  if (!(t instanceof Element) || !t.isConnected || (e.pointerType === "touch" && !e.isPrimary) ||
      controls.isLocked || confirming() || t.closest(".confirm-backdrop,.confirm-sheet")) return;
  // 着替え・チュートリアル・誘いの知らせの中は、どの一覧も閉じない
  if (t.closest("#walk-desk, #wardrobe, #bindery, #tutorial, #walk-coach, #walk-index, #invite, #start, #photo-zoom, #shiori-guide")) return;
  if (!detail.hidden && detail.classList.contains("reading-detail") && readingPanel() === detail && !detail.contains(t)) {
    dismissDetail();
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  let dismissed = false;
  for (const d of DISMISSABLE) {
    const el = d.el();
    if (!el || !d.open() || el.contains(t) || t.closest(d.keep)) continue;
    if (!el.classList.contains("closing")) dismissed = true;
    d.close();
  }
  if (dismissed && (t === renderer.domElement || t.closest("#stick")) &&
      useWalkView() && !autoWalk && !flying()) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

// ---- 着替え（avatar-editor.js）。スタート画面の「着替える」で開く ----
const wardrobe = createAvatarEditor({
  renderer,honours:()=>quests.honours,canBuy:()=>quests.localProgress,
  getStyle: () => avatar.userData.style,
  setStyle: (st) => setAvatarStyle(st),
  badgeLevels: () => quests.badgeLevels(),
  badgeName: (t, l) => quests.badgeName(t, l),
  showToast: (...a) => showToast(...a),
  dev: DEV,
});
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
  box.querySelectorAll("[data-stamps]").forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation();
    if (b.dataset.stamps === "0" && !await askConfirm(confirmCopy("clearStamps"))) return;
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
    quests.notebook.outfit.apply();
    campusSpots.setDevProgressPreview(devProgressPreview);
    e.currentTarget.setAttribute("aria-pressed", String(devProgressPreview));
    refreshDevMenu();
  };
}
function walkInformation(next=quests.nextStep()) {
  const ready=firstWalk.reported||firstWalk.freeStart;
  const lesson=practice.continuation();
  return {ready,able:firstWalk.map,advice:nextAdvice({
    event:firstWalk.event,first:!ready,seen:firstWalk.seen,reportTo:next.journal&&next.person?.call,
    unread:quests.firstLeaf(),lesson:lesson?.title,active:!!next.journal,waiting:quests.hasHeldPhoto(),
    nearby:next.person?.call,able:firstWalk.map,done:quests.doneTotal()
  })};
}
function infoDestination(key,back) {
  if(key==="intro") key=firstWalk.seen ? "shiori" : "basics";
  if(key==="basics") return practice.start("basics");
  if(key==="resume") return practice.start(practice.continuation()?.id);
  if(key==="first") return quests.openFirstLeaf(back);
  if(key==="shiori") return speakWithShiori(back);
  if(key==="journal") return quests.openJournal(back);
  if(key==="campus") return quests.people(back);
  if(key==="study"||key==="go") return quests.from(back,()=>quests.openBookAt(key));
  if(key==="map") return toggleBigMap(true,back);
  if(key==="friends") return toggleOnlineList(true,undefined,"",back);
  if(key==="solo") return quiz.open("問野 コトハ",back);
}
const walkDesk=createWalkDesk({
  information:walkInformation,guideSetting,destination:infoDestination,
  walkPlan:()=>({courses:walkCourses,current:walkCourseChoice.value,automatic:walkAutoChoice.checked,guided:!!manualGoal()}),
  setWalkPlan(id,automatic){
    if (id!==walkCourseChoice.value){
      walkCourseChoice.value=id;
      walkCourseChoice.dispatchEvent(new Event("change",{bubbles:true}));
    }
    walkAutoChoice.checked=!!id && automatic;
    walkAutoChoice.dispatchEvent(new Event("change",{bubbles:true}));
  },
  touch:TOUCH, mounts:MOUNT_TYPES, styles:AVATAR_STYLES, prefs:uiPrefs,
  buddy:()=>buddy.kind, outfit:()=>avatar.userData.base, canRide:()=>firstWalk.buddy, riding:()=>!!riding,
  onOpen(){
    clearPanelInput();
    $id("pick-toggle")?.setAttribute("aria-expanded",String($id("walk-desk").dataset.view==="mount"));
    panelOpened();
  },
  onClose(resume){
    $id("pick-toggle")?.setAttribute("aria-expanded","false");
    if(resume&&!startEl.classList.contains("hidden"))playBtn.click();
    panelClosed();
  },
  pick(kind){
    if(!firstWalk.buddy)return "シオリさんの紹介を待とう。";
    if(riding===buddy&&flying()&&!MOUNT_TYPES[kind].fly)return "着陸してから選び直そう。";
    setBuddyKind(kind,!riding);
    if(!riding)whistle();
  },
  dress:style=>wardrobe.open(style),
  learn:(returnTo,leave)=>practice.openIndex({returnTo,leave}),
  center:element=>pointer.centerOn(element),
  adjust(key,value) {
    const preset=key==="gfx"?"pref-gfx":key==="text"?"pref-text":"";
    if(preset){
      const match=Array.from($id(preset).children).find(b=>b.dataset.v===String(value));
      match?.click();
    }else{
      const field=document.querySelector('[data-reading="'+key+'"]');
      if(!field)return;
      if(key==="cursor"){
        document.querySelector('[data-reading="cursor"][value="'+value+'"]')?.click();
      }else {
        if(field.type==="checkbox")field.checked=value;
        else field.value=key==="scale"?Math.round(value*100):value;
        field.dispatchEvent(new Event("input",{bubbles:true}));
      }
    }
  }
});
$id("walk-prepare").onclick=()=>walkDesk.open("mount");
$id("walk-help").onclick=()=>walkDesk.open("help");
$id("t-info").onclick=$id("pc-info").onclick=()=>{if(canOpenWalkMenu())walkDesk.open("info");};

// 散歩中の機能一覧。試合・会話・文字入力などの Tab はその画面に任せる。
function canOpenWalkMenu() {
  return isActive() && !tag.busy && !drone.active && !lens.active && !scenery &&
    !obsPreview && !intro.open && !quick.open && !readingPanel() && detail.hidden &&
    !DISMISSABLE.some(d => d.open()) && !wardrobe.isOpen && !document.querySelector("dialog[open]");
}
function openWalkPanel() {
  clearPanelInput();
  if (ctrlFree) {
    ctrlFree = false;
    ctrlHint.hidden = true;
    photoCursor = true;
  }
  panelOpened();
}
// 身じたくで選んだ犬猫は自分の散歩だけに表示する。相棒の解放・騎乗や野生動物には触れない。
walkPets=createPets({
  scene,player,npcDogs,ground:groundAt,cover:typeof walkingCover==="function"?walkingCover:null,
  blocked:(x,z,y)=>blockedAt(x,z,y)||trunkAt(x,z)||!inCampus(x,z)||campusWater.some(poly=>pointInPoly(x,z,poly)),
  onRoad:()=>inCampus(player.x,player.z)&&!insideBuilding(player.x,player.z)&&
    !cows.some(c=>c!==buddy&&Math.hypot(c.x-player.x,c.z-player.z)<9),
  notify:showToast, firstPerson:()=>viewMode===0, riding:()=>!!riding,
  allow:()=>startupEl.hidden&&!tag.busy&&!intro.open&&!drone.active&&!lens.active&&!wardrobe.isOpen&&
    startEl.classList.contains("hidden")&&!document.querySelector("dialog[open]"),
  pause:openWalkPanel, resume:panelClosed
});
// 散歩で控えた写真は、依頼の達成や現地の観察と分けて野帳に残す。
study = createStudy({
  records: allObs, avoid: () => avoidGroups, hidden: () => quests.maskedNames(),
  canWrite: () => quests.localProgress && !tag.busy && !obsPreview,
  photoAttrs, openPhotoZoom, opened: openWalkPanel, closed: panelClosed,
  // 観察の記録からも、最初の一枚だけは野帳と同じ手順でシオリさんに見せられる。
  firstStep: o => !firstWalk.freeStart && !firstWalk.event && !firstWalk.reported &&
    quests.localProgress && !tag.busy && !obsPreview && firstWalk.photo("first")?.id === o.id &&
    quests.shioriRecords()(o) ?
      (firstWalk.firstNote ? "intoDiary" : "intoGuide") : "",
  showFirst: back => speakWithShiori(back),
  consult: (o, {media}) => photoAdviceHTML(o, {media, hidden:quests.maskedNames()}),
});

featureMenu = createFeatureMenu({
  menuSuggestion: () => {
    if (!quests.localProgress) return;
    const {pending,reported} = study.summary();
    if (!pending && !reported) return;
    return {title:t("観察の記録"),
      label:pending ? t("控え {count}件", {count:pending}) : t("報告済み {count}件", {count:reported}),
      run:back => study.open(back)};
  },
  touch:TOUCH,
  center:element=>pointer.centerOn(element),
  companion:() => Math.max(0,MOUNT_KEYS.indexOf(buddy.kind)),
  autoTool:() => ({
    run:() => setAutoMove(autoMove ? 0 : 1),
    lock:autoWalk && "自動散歩を終えよう",
  }),
  info:back => walkDesk.open("info","walk",back),
  available:canOpenWalkMenu,
  opened:openWalkPanel,
  closed: panelClosed,
  sections: walkFeatures,
});

installWalkShortcuts({
  touch:TOUCH, available:canOpenWalkMenu, showKeys:showKeyHelp, takePhoto:() => photo.openMenu(), lockBlocked:NO_POINTER_LOCK,
});

function walkFeatures() {
  const photoLock = !firstWalk.map && "近くの生き物の写真を一枚開こう";
  const manual = autoWalk && "自動散歩を終えよう";
  const lensLock = manual || (riding || !onGround ? "地面に立って使おう" :
    !DEV && quests.bookCount() < LENS_UNLOCK && `野帳に${LENS_UNLOCK}種登録しよう`);
  const buddyLock = !firstWalk.buddy && "シオリさんが紹介する人のお願いを一つかなえよう";
  const item = (symbol, title, note, run, key, lock) => ({symbol, title, note, run, key, lock});
  const book = (section, symbol, title, note, key, lock) =>
    item(symbol, title, note, back => quests.from(back, () => quests.openBookAt(section)), key, photoLock || lock);
  const study = (page, symbol, title, note) =>
    item(symbol, title, note, back => quests.from(back, () => quests.notebook.show(page)), "", photoLock);
  const online = (tab, page = "") => back => toggleOnlineList(true, tab, page, back);
  const desk = view => back => walkDesk.open(view,"walk",back);
  function match(mode, symbol, title, where) {
    const access = firstWalk.access(mode);
    const lock = access === "locked" ? "近くの写真を一枚開こう" :
      riding ? "相棒から降りて受付へ" : autoWalk ? "自動散歩を終えて受付へ" : "";
    return item(symbol, title, where + "　受付を開く", back => tag.open(mode, back), "", lock && where + "　" + lock);
  }
  return [
    {symbol:"map", title:"散歩と地図", hint:"地図で行き先を探したり、白樺並木や森を巡るコースを選んだりできます。", items:[
      item("map","学内地図","写真の場所を探す・目印を置く",back => toggleBigMap(true, back),"N",photoLock),
      item("walk","散歩コース","白樺並木・学内の小径・森の散策路",desk("course")),
      item("view","視点を切り替える","自分の目線や後ろから見る",cycleView,"V",manual),
      item("compass",isBird() ? "地上に戻る" : "上空から見る","キャンパスを見渡す",toggleBirdView,"M",manual),
      item("tour",tour ? "遊覧飛行をやめる" : "遊覧飛行",tour ? "手動の飛行に戻る" : "空から巡る行き先を選ぶ",toggleTour,"T",buddyLock || manual),
      item("here","白樺並木に戻る","散歩の出発地点へ移動する",goHome,"L",manual),
    ]},
    {symbol:"book",title:"野帳",hint:"見つけた生き物の写真を見返して、季節ごとの違いや次に探す場所を確かめよう。",items:[
      book("cover","book","野帳の表紙","表紙の装丁や集めた成績を見る"),
      book("zukan","photo","写真図鑑","登録した生き物を名前や分類で探す","K"),
      book("diary","clock","散歩日記","日ごとに発見を振り返る"),
      book("go","walk","見に行く","次に探したい生き物を確かめる"),
      book("season","leaf","季節の野帳","観察された月から探す"),
      book("study","telescope","見比べる","写真を並べて違いを探す"),
      book("albums","photo","アルバム","お気に入りの写真をまとめる"),
      book("tally","chart","集めた記録","集めた写真の数を確かめる"),
      book("rank","medal","ランク","成長とごほうびを見る"),
      book("stamp","here","スタンプ","立ち寄った場所を振り返る","",!DEV && !shiori.rewards().stamps && "シオリさんからスタンプ帳を受け取ろう"),
      study("study/spot","map","好きな場所の一年","同じ場所の写真を月ごとに集める"),
      study("study/family","tree","名前の隣人","同じ科や属の生き物を見つける"),
    ]},
    {symbol:"quest",title:"クエスト",hint:"頼まれた生き物を探して、お願いをした人に見つけた写真を見せよう。",items:[
      item("quest","クエスト一覧","お願いの内容と報告先を確かめる",back => quests.openJournal(back),"J",
        firstQuestHint(firstWalk, true)),
      item("talk","シオリさん","お願いを聞く・散歩の相談をする",speakWithShiori),
      item("person","出会った人たち","居場所や届いた手紙を見る",back => quests.people(back)),
      item("info","生き物掲示板","新着や観察会のお知らせを見る",back => exhibition.open(back)),
      study("study/week","compass","今週の分野","優先して紹介してほしいお願いを選ぶ"),
    ]},
    {symbol:"binoculars",title:"観察と撮影",hint:"双眼鏡で遠くをのぞいたり、仲間と一緒に記念写真を撮ったりできます。",items:[
      item("binoculars","双眼鏡","遠くの生き物や景色を拡大する",() => lens.open(),"B",lensLock),
      item("camera","記念撮影","一人で撮る・仲間と撮る",back => photo.openMenu(back),"Y",
        photo.invitation && "先に集合写真の誘いに返事をしよう"),
      item("photo",markers.photoMode ? "目印を玉に戻す" : "目印を写真にする","生き物の目印の見え方を変える",() => setPhotoMode(!markers.photoMode),"P"),
      item("call","動物を呼ぶ","近くの動物に呼びかける",() => callCritters(),"R"),
      study("study/list","book","実地メモ","生き物を選び、現地で観察した日を残す"),
      item("view","景色だけを見る","案内を隠す・0 で元に戻す",() => setScenery(true),"0",(practice.active || tour || autoWalk) && "練習や自動の移動を終えよう"),
    ]},
    {symbol:"play",title:"ミニゲーム",hint:"ビンゴや写真クイズに挑戦しよう。鬼ごっこと争奪戦は受付で遊び方を選べます。",items:[
      book("bingo","star","観察ビンゴ","写真を集めて列をそろえる"),
      item("leaf","生き物クイズ","酪農学園本館のコトハさんに挑戦",back => quiz.open("問野 コトハ",back)),
      match("tag","run","生き物収集鬼ごっこ","白樺並木のカケルさん"),
      match("hunt","target","生き物争奪戦","中央館のハヤトさん"),
      book("review","search","写真で練習","野帳で集めた写真から名前を思い出す"),
      item("online","対戦の部屋","部屋を探す・観戦する",online(2)),
    ]},
    {symbol:"online",title:"仲間と交流",hint:"一緒に歩く人を探したり、班で生き物の発見を知らせ合ったりできます。",items:[
      item("online","オンライン","散歩中の人や遊びの部屋を見る",online(),"O"),
      study("team","together","班","仲間を誘う・班の活動を見る"),
      item("chat","チャット","あいさつや班の会話を開く",back => toggleChat(true,back),"Enter"),
      item("gesture","しぐさ","手を振る・おじぎをする",back => toggleGestures(true,back),"G"),
      item("person","調査員証","自分のカードを確かめる",online(0,"card:self")),
      item("heart","フレンド","仲間や届いた申請を見る",online(1)),
      item("info","お知らせ","集合や遊びの誘いを確かめる",online(3)),
      item("settings","名前・オンライン設定","表示名や散歩の気分を変える",back => openPauseDetail("online",back)),
    ]},
    {symbol:"paw",title:"相棒と着替え",hint:"相棒と出かける準備をしたり、散歩に着ていく服を選んだりできます。",items:[
      item("paw","相棒を選ぶ","動物や自転車を見て選ぶ",desk("mount")),
      item("whistle","相棒を呼ぶ","今の相棒を近くに呼ぶ",() => whistle(),"Q",buddyLock),
      item("info","相棒の乗り方","相棒の近くで E を押すと乗り降り",desk("ride")),
      item("outfit","着替え","服を選ぶ・今の服を直す",desk("outfit")),
      study("study/growth","medal","分野別の成長帳","肩書きや刺繍を選ぶ・獲得条件を見る"),
      {...item("paw","犬猫と歩く",walkPets.label(),back=>walkPets.open(back)),pets:true},
    ]},
    {symbol:"settings",title:"遊び方と設定",hint:"操作を調べるほか、季節や時間、音、文字の大きさ、カーソルなどを調整できます。",items:[
      item("controls","遊び方と設定","操作の一覧・散歩の練習",desk("help"),"H"),
      item("settings","ゲーム設定","季節と時間・生き物・音と見え方・クエスト",back => openPauseDetail("game",back)),
      item("view","表示と動き","画質や文字の大きさを変える",desk("display")),
      item("target","カーソルの調整","形や動く速さを変える",desk("cursor")),
      item("book","データ管理","書き出し・引き継ぎ",back=>openWalkSave({back,opened:panelOpened,closed:panelClosed})),
      item("pause","散歩を一時停止","散歩を休む・タイトルに戻る",back => { pause(); pauseOrigin=back; },"Esc"),
    ]},
  ];
}
addEventListener("prepare-buddy",()=>{
  if(!readingPanel() && !tag?.busy && startEl.classList.contains("hidden"))walkDesk.open("mount");
});
const tutorial = createTutorial({
  progressPreview: () => devProgressPreview,
  touch: TOUCH,
  pos: () => [player.x, player.z],
  yaw: () => yawOf(),
  pitch: () => euler.setFromQuaternion(head.quaternion).x,
  paused: () => !startEl.classList.contains("hidden") || tag.busy || shiori.isOpen || quests.open ||
    featureMenu?.active || walkDesk.active || !bigmapEl.hidden || !!document.querySelector("dialog[open]"),
  sneaking: () => sneak,
  detailOpen: () => !detail.hidden,
  ctrlPicks: () => ctrlPickCount,
  running: () => (TOUCH ? autoMove > 0 : runLock || keys.ShiftLeft || keys.ShiftRight),
  autoMove: () => autoMove,
  calls: () => buddyCalls,
  riding: () => !!riding,
  shioriTalks: () => shiori.talks,
  savePractice: () => !firstWalk.event && !firstWalk.classMode,
  firstStep: i => practice.rememberFirst(i),
  endPractice() {
    repeatPractice=false; repeatedPhoto=null;
    if (walkGoal?.practice) walkGoal = null;
    pickGuideTarget();
  },
  canRide: () => firstWalk.buddy,
  sawPhoto: () => repeatPractice ? !!repeatedPhoto : firstWalk.seen,
  hasGuide: () => !!firstPhoto(),
  nearPhoto: () => inPhotoReach(firstPhoto()),
  atHome: () => distanceToShiori() <= 6,
  distanceHome() {
    const d = distanceToShiori();
    return Number.isFinite(d) ? t("あと約{distance}。", {distance:guideDistance(d)}) : "";
  },
  photoStory() {
    const first = repeatedPhoto || firstWalk.photo("first");
    if (!first) return t("どこが気になったか、あとで聞かせてね。");
    const month = Number(first.date?.slice(5,7));
    const name = speciesName(first);
    const found = month ? t("「{name}」は{month}に学内で見つかったんだよ。", {name,month:monthName(month)}) :
      t("「{name}」は学内で見つかったんだよ。", {name});
    const question = month && month !== gameMonth() ?
      t("今の散歩は{month}。写真と今の景色、どこか違うかな？", {month:monthName(gameMonth())}) :
      t("また探すとしたら、何を目印にする？　写真の中にヒントがあるかも。");
    return found + (getLanguage() === "ja" ? "" : " ") + question;
  },
  photoName() {
    const first = repeatedPhoto || firstWalk.photo("first");
    return first ? speciesName(first) : t("最初の一枚");
  },
  photoHint(seeking) {
    const o = firstPhoto();
    if (!o) return t("近くに印がないね。「分類で絞りこむ」を見直すか、並木の入口でわたしに相談してね。");
    if (inPhotoReach(o)) return t(TOUCH ? "もう届くよ。景色をタップしてみて。" : "もう届くよ。景色をクリックしてみて。");
    const d = Math.ceil(Math.hypot(o.x - player.x, o.z - player.z));
    return t(seeking ? "黄色い矢印をたどって、{reach}m以内で止まろう。「{name}」まで約{d}m。" :
      "黄色い矢印の方に戻って、{reach}m以内で止まろう。「{name}」まで約{d}m。", {reach:photoReach,name:speciesName(o),d});
  },
  returnHint: () => t(!firstWalk.seen ? "どの写真を探すか、並木の入口で相談しよう。" :
    firstWalk.event ? "並木に戻ったら、遊びたいゲームを教えてね。" :
    "並木の入口で待ってるね。きみの一枚、わたしにも見せて！") +
    " " + t(TOUCH ? "近くで「話す」を押してね。" : "近くで E キーを押してね。"),
  nearest: () => nearestObs[0] ? { name: speciesName(nearestObs[0].o), d: Math.max(1, Math.round(nearestObs[0].d)) } : null,
});
const intro = createShioriIntro({
  guidance:()=>uiPrefs.guidance, guideSetting,
  scene, renderer, home: HOME, avenue: avDir, heightAt, light: nearGlow, toXZ,
  firstPhoto,
  photoColor: o => GROUPS[o.group]?.[1],
  winter: () => env.season === "winter",
  lightScene(position, sky, dt) {
    camera.position.copy(position);
    env.update(dt);
    if (sky) {
      scene.fog.near = Math.max(280, scene.fog.near);
      scene.fog.far = Math.max(900, scene.fog.far);
    }
    followSun(position.x, heightAt(position.x, position.z), position.z, sky);
    updateLook(elapsed);
  },
  mode: TOUCH ? "touch" : "pc",
  name: () => nameInput.value,
  rename(value) {
    startupName.value = value;
    applyStartupName();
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
  clearInput() { clearPanelInput(); runLock = false; },
  prepare() {
    const restore = photoPrepare({});
    const savedPosition = camera.position.clone();
    const hidden = [];
    scene.traverseVisible(obj => {
      if (obj.isSprite || obj.userData.rig || obj.userData.walkPet || obj === talkRing) {
        hidden.push(obj);
        obj.visible = false;
      }
    });
    return () => { camera.position.copy(savedPosition); for (const o of hidden) o.visible = true; restore(); };
  },
  finish(accept, replay) {
    bgm.update(env.settings.season, env.weather, env.hour, false, musicPicker.value);
    if (!replay) {
      firstWalk.begin(accept);
      if (!savedStyle && !firstWalk.event) {
        writeProgress({["avatarStyle"]:avatar.userData.style});
      }
    }
    if (TOUCH) touchPlaying = true;
    else { uiFree = false; requestWalkLock(); }
    if (!replay && accept) tutorial.start(false, true);
  },
});
// 並木で声をかけた時と同じく、本人の進み具合を確かめる。散歩の現在地は変えない。
function speakWithShiori(back,topic) {
  if (firstWalk.seen || repeatedPhoto) {
    if (repeatPractice && repeatedPhoto) practice.finishFirst(true);
    tutorial.stop();
  }
  walkGoal = null;
  refreshShioriPosters();
  shiori.open(back,topic);
}

installPaperFeedback();
const destinations = startEl.querySelector(".signposts");
function updateSignposts() {
  const locked = !firstWalk.map;
  for (const b of destinations.querySelectorAll("[data-place]")) {
    b.disabled = locked && ["book","team"].includes(b.dataset.place);
  }
  $id("places-lock").hidden = !locked;
  const letters=destinations.querySelector('[data-place="people"] small');
  if(letters)letters.textContent=quests.unreadLetters?"未読の手紙 "+quests.unreadLetters+"通":"居場所・手紙";
}
destinations.addEventListener("click", openPausePlace);
resumeLine.addEventListener("click", openPausePlace);
function openPausePlace(event) {
  const button = event.target.closest("[data-place]");
  if (!button || button.disabled || playBtn.disabled || tag.busy) return;
  event.stopPropagation();
  const card=startEl.querySelector(".card");
  const top=card.scrollTop, origin=pauseOrigin;
  const back=()=>{
    pause();
    pauseOrigin=origin;
    card.scrollTop=top;
    button.focus({preventScroll:true});
  };
  const open = {
    book: () => quests.from(back,()=>quests.toggleBook()),
    journal: () => quests.openJournal(back),
    wish: () => quests.from(back,()=>quests.openBookAt("go")),
    shiori: () => speakWithShiori(back),
    team: () => quests.from(back,()=>quests.notebook.show("team")),
    board: () => exhibition.open(back),
    people: () => quests.people(back),
  }[button.dataset.place];
  if (!open) return;
  startEl.classList.add("hidden");
  if (TOUCH) touchPlaying = true;
  else if (!controls.isLocked) photoCursor = true;
  open();
}
const tutorialAgain = document.getElementById("tut-again");
const helpSummary = $id("help-summary");
const helpFold = helpSummary.closest("details");
const foldConfirm = guideConfirm(helpFold,TOUCH);
// ほかの見出しを開くと、同じグループの操作一覧も自動的に閉じる。
startEl.addEventListener("click",e=>{
  if (!helpFold.open) return;
  const summary = e.target.closest("details.fold > summary");
  const play = e.target.closest("#play");
  const place = e.target.closest(".signposts button, #tut-again, .desk-launch button");
  if (!summary && !play && !place) return;
  e.preventDefault();
  e.stopPropagation();
  foldConfirm.ask(()=>{
    helpFold.open=false;
    if (play) playBtn.click();
    else if (place) place.click();
    else if (summary!==helpSummary) summary.click();
  },"help");
  helpSummary.scrollIntoView({block:"nearest"});
},true);
helpFold.addEventListener("toggle",()=>{ if (!helpFold.open) foldConfirm.reset(); });
// 練習は本編の移動・会話・登録を読み取る。練習の達成で報酬を増やさない。
const practice = createWalkGuide({
  guidance:()=>uiPrefs.guidance, openFirstLeaf:()=>quests.openFirstLeaf(),
  touch: TOUCH,
  show() {
    const origin = new THREE.Vector3(player.x, heightAt(player.x, player.z), player.z);
    conversation.show({style:"shiori", def:{}, mesh:{position:origin}}, {pair:false, beat:"found", familiar:true});
    panelOpened();
  },
  draw: conversation.draw,
  end() { conversation.end(); panelClosed(); },
  clickMoment: clickReading,
  aimMoment() { if (controls.isLocked) beginAim(); },
  available: () => ({
    collection:quests.collectionProgress(),
    reported:firstWalk.reported, legacy:firstWalk.freeStart || devProgressPreview, event:firstWalk.event,
    count:quests.bookCount(), buddy:firstWalk.buddy, tag:["full","event"].includes(firstWalk.access("tag")),
    hunt:["full","event"].includes(firstWalk.access("hunt")), multi:quests.walkMobility.jumps>1, web:quests.walkMobility.web
  }),
  persist: () => !firstWalk.event && !firstWalk.classMode && !devProgressPreview,
  busy: () => !startEl.classList.contains("hidden") || intro.open || tutorial.running || shiori.isOpen ||
    autoWalk || drone.active || obsPreview || wardrobe.isOpen || document.hidden || discovery.pending,
  panel: () => quests.open || !bigmapEl.hidden || campusSpots.isOpen || exhibition.isOpen || tag.busy ||
    featureMenu?.active || walkDesk.active || !tourMenu.hidden || quiz.isOpen || !social.listEl.hidden || photo.panelOpen || !!document.querySelector("dialog[open]"),
  paused: () => !startEl.classList.contains("hidden"),
  openPanel:()=>panelOpened(), closePanel:panelClosed, play:()=>playBtn.click(),
  first(step) {
    repeatPractice = firstWalk.freeStart || firstWalk.reported;
    repeatedPhoto = null;
    if (repeatPractice || (!firstWalk.seen && !practicePhoto())) goHome();
    if (!repeatPractice) firstWalk.begin(true);
    tutorial.start(false,true,step);
  },
  stopFirst: () => { tutorial.stop(); walkGoal=null; },
  read() {
    const field = $id("fieldbook");
    const controls = tag.busy && !!document.querySelector("#tag-panel .tag-guide");
    return {
      ...walkActions, x:player.x, z:player.z, view:viewMode, lock:runLock, auto:autoMove,
      moving: !!(keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown ||
        keys.ArrowLeft || keys.ArrowRight || Math.hypot(stick.x,stick.y)>.25),
      steering: !!(keys.KeyA || keys.KeyD || keys.ArrowLeft || keys.ArrowRight || Math.abs(stick.x)>.25),
      space: !!keys.Space, rising: keys.Space || climbBoost>0, sinking: !!keys.KeyC, sneaking:sneak,
      airborne:!riding && !onGround, chat:!chatEl.hidden,
      calls:buddyCalls, coming:buddy.coming, closeBuddy:boardingBuddy(), kind:buddy.kind, eagle:!!typeOf(buddy).fly, flying:!!flying(),
      riding:!!riding, onBuddy:riding===buddy, hooked:walkMotion.hooked,
      hudOpen:!document.body.classList.contains('hud-min'), month:bmMonth, quick:quick.open,
      gestures:!gestureEl.hidden, portrait:photo.panelOpen, help:walkDesk.help,
      tourMenu:!tourMenu.hidden, touring:!!tour, followers:followers.length,
      landing, canLand:!!flying() && altitude()>1,
      map:!bigmapEl.hidden, filters:document.body.classList.contains("filters-open"),
      // 掲示板・班・相談は野帳の窓を借りるが、開いても野帳の練習は進めない。
      ...quests.practicePage(),
      recordGuide: !field.hidden && !!field.querySelector(".fb-page-join"),
      bookPhoto: !field.hidden && !!field.querySelector(".fb-page-diary .fb-card[data-name]"),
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
const startupOnline = document.getElementById("startup-online");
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
startEl.querySelector(".desk-launch").after(settings);
for (const fold of startEl.querySelectorAll("details.fold")) {
  fold.name = "pause-menu";
  fold.addEventListener("toggle", () => {
    if (fold.open && !isolatedFold && startEl.contains(fold) && !startEl.classList.contains("hidden")) {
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
  if(step===0){
    const resume=$id("startup-resume");
    const job=quests.resumeJob();
    resume.hidden=firstWalk.event || firstWalk.classMode || uiPrefs.guidance==="free" ||
      !(job || firstWalk.seen || quests.bookCount() || practice.continuation());
    if(!resume.hidden) {
      const advice=walkInformation().advice;
      const note=job && !["resume","first"].includes(advice.key) ? job.text : advice.note;
      const title=document.createElement("b"),body=document.createElement("span");
      title.textContent=t("前回の続き");
      body.textContent=t(note);
      resume.replaceChildren(title,body);
    }
  }
  if (step === 1) wardrobe.showExamples(document.getElementById("startup-outfits"), document.getElementById("startup-outfits-motion"));
  startupStep = step;
  for (const panel of startupAvoid.querySelectorAll("[data-startup-step]")) panel.hidden = Number(panel.dataset.startupStep) !== step;
  const title = document.getElementById("startup-step-title");
  const [picture, heading] = [["gear","散歩の準備"], ["shirt","着替え"], ["settings","ゲーム設定"]][step];
  title.innerHTML = illustration(picture) + heading;
  document.getElementById("prep-page").textContent = `0${step + 1} / 03`;
  startupEl.setAttribute("aria-labelledby", title.id);
  title.tabIndex = -1;
  startupContinue.textContent = step === 2 ? "散歩をはじめる" : "次へ";
  startupEl.scrollTop = 0;
  title.focus({preventScroll:true});
}
const titleItems = [];
function openStartupSetup(step = 0) {
  titleTour.suspend();
  // タイトルに戻っても再読み込みしない。入力した名前と準備中の設定はこのまま使える。
  for (const child of startupAvoid.parentElement.children) {
    if (child !== startupAvoid && !child.hidden) {
      titleItems.push(child);
      child.hidden = true;
    }
  }
  startupNext.hidden = startupOnline.hidden = true;
  startupAvoid.hidden = false;
  settingsWasOpen = settings.open;
  document.getElementById("startup-settings-slot").append(settings);
  document.getElementById("startup-online-slot").append(onlineRow);
  settings.open = true;
  showStartupStep(step);
}
startupAvoid.elements.controls.value = TOUCH ? "touch" : "pc";
document.getElementById("startup-wardrobe").onclick = () => wardrobe.open();
function showTitle(returning = false) {
  startupNext.hidden = false;
  startupOnline.hidden = firstWalk.event;
  $id("title-motion").hidden = false;
  const continuing = !firstWalk.first && !firstWalk.classMode;
  startupNext.querySelector("strong").textContent = firstWalk.event || firstWalk.classMode
    ? "散歩をはじめる" : continuing ? "散歩をつづける" : "オフラインで遊ぶ";
  startupNext.querySelector("small").textContent = continuing ? "オフラインで前回の続きから"
    : firstWalk.first ? "白樺並木でシオリさんに会う" : "散歩の準備";
  startupOnline.querySelector("small").textContent = resumeOnline ? "前回の名前で接続" : "名前を確認してから接続";
  // 読み込み中に言語やデータ管理を開いた場合はフォーカスを奪わない。
  if (returning || document.activeElement === document.body) {
    const target = returning || startupOnline.hidden ? startupNext : startupOnline;
    target.focus({preventScroll:true});
  }
}
startupNext.onclick = () => {
  if (startupNext.hidden || startupEl.hidden || startupEl.dataset.failed) return;
  startSound();
  if (!firstWalk.first) return openStartupSetup();
  titleTour.stop();
  leaveTitle();
  playBtn.click();
};
// この回だけ案内を飛ばす。初回の会話・練習を済ませたことにはしない。
startupOnline.onclick = () => {
  if (startupOnline.hidden || startupEl.hidden || startupEl.dataset.failed) return;
  startSound();
  titleTour.stop();
  leaveTitle();
  startedOnline = true;
  // 初めての人には、一覧で名前や共有内容を確認してから参加してもらう。
  if (resumeOnline && !onlineChk.disabled) {
    onlineChk.checked = true;
    onlineChk.onchange();
  }
  if (TOUCH) touchPlaying = true;
  else uiFree = true;
  toggleOnlineList(true, 0);
};
function previousSetup() {
  if (startupStep > 0) return showStartupStep(startupStep - 1);
  soundStarted=false;
  enableGameAudio(false);
  restoreStartupControls();
  startupAvoid.hidden = true;
  for (const child of titleItems.splice(0)) child.hidden = false;
  if (onlineChk.checked) {
    onlineChk.checked = false;
    net.setEnabled(false);
  }
  startupEl.setAttribute("aria-labelledby","startup-title");
  startupEl.scrollTop = 0;
  showTitle(true);
}
startupBack.onclick = previousSetup;
document.addEventListener("keydown", (e) => {
  if (e.code !== "Escape" || e.defaultPrevented || e.repeat || e.isComposing || startupEl.hidden ||
      startupAvoid.hidden || document.querySelector("dialog[open]")) return;
  e.preventDefault();
  previousSetup();
});
startupAvoid.onsubmit = (event) => {
  event.preventDefault();
  if (startupStep === 0) applyStartupName();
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
  titleTour.stop();
  restoreStartupControls();
  leaveTitle();
  playBtn.click();
}
function leaveTitle() {
  startupNext.hidden = true;
  startupOnline.hidden = true;
  startupEl.hidden = true;
  syncWalkEscape();
  startEl.inert = false;
  playBtn.disabled = tutorialAgain.disabled = false;
  updateSignposts();
  const fullscreenStart = document.getElementById("fs-start");
  if (fullscreenStart) fullscreenStart.disabled = false;
  startEl.classList.add("hidden");
}

let startupFrame = 0, startupSince = 0, stableFrames = 0;
let reducedStartupResolution = false;
function checkStartupFrame() {
  if (startupEl.dataset.failed || startupProgress.value === startupProgress.max) return;
  const now = performance.now();
  if (!startupSince) startupSince = now;
  stableFrames = startupFrame && now - startupFrame <= 50 ? stableFrames + 1 : 0;
  startupFrame = now;
  // 複数フレームを実際に描き、初回のシェーダーやテクスチャの準備が落ち着くまで待つ。
  if (stableFrames < 4) {
    if (now - startupSince < (reducedStartupResolution ? 400 : 1200)) return;
    // 高解像度の画面で描画が重いときは、開始前に一度だけ描画解像度を下げて試す。
    if (!reducedStartupResolution && graphics.reduceAtStartup(renderer.getPixelRatio())) {
      resolutionPending = true;
      reducedStartupResolution = true;
      startupSince = now;
      return;
    }
  }
  updateObservationCount();
  startupProgress.value = startupProgress.max;
  if (parallelShaders && needsBloom()) requestAnimationFrame(prepareBloom);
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
    document.addEventListener("pointerdown", startSound, { once:true });
    document.addEventListener("keydown", startSound, { once:true });
    intro.start(false, true);
    return;
  }
  if (resume === mode) {
    soundStarted = true;
    bgm.setEnabled(!personalMusic);
    enableGameAudio(true, personalMusic);
    openStartupSetup(1);
    return;
  }
  showTitle();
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

updatePhotos();
// 写真の転送と最初の描画を並行する。画面外の写真やフォントは開始の条件にしない。
const firstImage = !firstWalk.seen && !firstWalk.freeStart ? firstPhoto() : null;
quests.prepareCover();
if (firstImage && !firstImage.photoRestricted) {
  warmPhoto(firstImage.photo, "medium", true);
  warmPhoto(firstImage.photo, "large");
}
iconsReady.then(() => startupEl.classList.add("icons-ready"));
// 和名の取得が遅くても散歩に進める。次に名前を表示するときから読み込めた分を使う。
let dataTimer;
await Promise.race([speciesNamesReady, new Promise(resolve => { dataTimer = setTimeout(resolve, 350); })]);
clearTimeout(dataTimer);
// 初めての二人は「遊ぶ」を押す前に仕立てておく。表紙や記念撮影には映さない。
if (firstWalk.first) intro.prepareCast();
lightCampus({
  scene, camera, env, architecture, groundMesh, roadMesh, pathMesh, toXZ, heightAt, insideBuilding, inCampus,
  nearRoad, pointInPoly, groundLight, campusPond, walkCourses, land, TOUCH,
  near:()=>viewMode===0 && !drone.active && !scenery && !photo.panelOpen && !lens.active && !intro.open,
  busy:()=>tag.busy || tag.playing || social.hall.tracking || !!net.groupSize,
  reduce:()=>reduceMotionMq.matches,
  lifeVisible:()=>!scenery && !photo.panelOpen && !drone.active && !lens.active && !obsPreview &&
    !intro.open && !conversation.active && !tag.busy && !shiori.isOpen && !quests.open && !isBird() && isActive(),
});
await nextStage(4, "景色を仕上げています");
renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  if (walkFrame !== null) cancelAnimationFrame(walkFrame);
  walkFrame = null;
  clearPanelInput();
});
renderer.domElement.addEventListener("webglcontextrestored", () => {
  pauseWalkMeasurement();
  graphics.resume();
  resolutionPending=true;
  clock.getDelta();
  scheduleWalkFrame();
});
scheduleWalkFrame();

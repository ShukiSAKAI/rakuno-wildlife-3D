import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeCow, makeHorse, makeBear, makeDeer, makeFox, makeTanuki, makeSquirrel, makePerson, AVATAR_STYLES, makeWhiteTailedEagle, makeStellersSeaEagle } from "./models.js";
import { playWhistle, playRururu } from "./sounds.js";
import { createEnvironment, SEASONS, TIME_MODES, WEATHERS } from "./environment.js";
import { paintLandcover, createVegetation, classifyFields } from "./vegetation.js";
import { GESTURES, GESTURE_KEYS } from "./gestures.js";
import { createNet } from "./net.js";
import { CHAT_CATEGORIES, phraseText, showBubble } from "./chat.js";
import { createQuests, photoAttrs } from "./quests.js";
import { createTutorial } from "./tutorial.js";
import { icon } from "./icons.js";
// 中身が変わったときだけ書き換える（毎回書き換えると、押している最中のボタンが反応しにくくなるため）
const setHTML = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };

// ---------------------------------------------------------------
// 設定
// ---------------------------------------------------------------
const EYE = 1.6;              // 目の高さ (m)
const WALK = 4.5, RUN = 12;   // 速さ (m/s)
const NEAR_RADIUS = 30;       // 「近くの生き物」に出す範囲 (m)
const DEFAULT_BUILDING_H = 9; // 高さ情報が無い建物の高さ (m)
const ROOF_H = 3.5;           // 屋根だけの建物（ひさし・車寄せ）の屋根の高さ (m)
const PASS_H = 2.2;           // 建物の下がこの高さ以上あいていれば通れる (m)
const RIDE_REACH = 4;         // この距離まで近づけば動物に乗れる (m)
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
const [obsData, osm, dem, boundary] = await Promise.all(
  ["data/observations.json", "data/osm.json", "data/dem.json", "data/boundary.json"].map((p) => fetch(withV(p)).then((r) => r.json()))
);
// 牧草地・畑などの区画（空中写真を見てなぞったもの）。無くても動くようにする
const hints = await fetch(withV("data/landcover.json")).then((r) => (r.ok ? r.json() : { polys: [] })).catch(() => ({ polys: [] }));
// 区画の形は OSM の土地利用に合わせ、種類だけを空中写真でなぞった区画から決める
const land = { polys: classifyFields(osm.fields, hints.polys) };
// 生き物クエストの設定（NPC と、クエストに出す生き物）
const questConfig = await fetch(withV("data/quests.json")).then((r) => (r.ok ? r.json() : { npcs: [] })).catch(() => ({ npcs: [] }));
// OSM の階数から出した高さ（1階 3.5m）が実物と合わない建物は、ここで直す (m)
const HEIGHT_OVERRIDES = { 中央館: 39 };
for (const b of osm.buildings) if (HEIGHT_OVERRIDES[b.name] && !b.part) b.height = HEIGHT_OVERRIDES[b.name];

// 経緯度 → ローカル座標 (m)。x=東, z=南（three.js では -z が北）
const bbox = obsData.bbox;
const LON0 = (bbox.west + bbox.east) / 2, LAT0 = (bbox.south + bbox.north) / 2;
const MY = 111320, MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const toXZ = (lon, lat) => [(lon - LON0) * MX, -(lat - LAT0) * MY];

// ---------------------------------------------------------------
// 地形（標高）
// ---------------------------------------------------------------
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const demN = mercY(dem.north), demS = mercY(dem.south);
function heightAtLonLat(lon, lat) {
  const fx = ((lon - dem.west) / (dem.east - dem.west)) * (dem.w - 1);
  const fy = ((demN - mercY(lat)) / (demN - demS)) * (dem.h - 1);
  const x = Math.max(0, Math.min(dem.w - 1.001, fx)), y = Math.max(0, Math.min(dem.h - 1.001, fy));
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const d = dem.data, w = dem.w;
  return (
    d[j * w + i] * (1 - u) * (1 - v) + d[j * w + i + 1] * u * (1 - v) +
    d[(j + 1) * w + i] * (1 - u) * v + d[(j + 1) * w + i + 1] * u * v
  );
}
const heightAt = (x, z) => heightAtLonLat(x / MX + LON0, -z / MY + LAT0);

// 道の幅 (m)。国道12号（trunk）は上下線が別の道になっているので、片側2車線ぶん
const ROAD_W = { trunk: 8, primary: 9, secondary: 8, tertiary: 7, residential: 6, service: 4.5, unclassified: 6 };

// ---------------------------------------------------------------
// シーン
// ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.id = "scene";
// 色の調整（トーンマッピング）: 明るい所が白く飛ばないようにし、写真のような色の幅にする
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
// 影: 自分のまわりだけに落とす（下の updateShadows）。スマホは影の細かさを落として軽くする
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color("#bcd9ec");
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 150, 900);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 5000);
const hemi = new THREE.HemisphereLight("#eef6ff", "#5b6b45", 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff6e0", 1.6);
sun.position.set(-300, 500, 200);
scene.add(sun, sun.target);
{
  const coarse = matchMedia("(pointer: coarse)").matches;
  const R = 70; // 影を落とす範囲（自分のまわりの半径 m）
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 1400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 3;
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
env.apply({
  season: savedEnv.season in SEASONS ? savedEnv.season : "all",
  time: savedEnv.time in TIME_MODES ? savedEnv.time : "fixed",
  weather: savedEnv.weather === "auto" || savedEnv.weather in WEATHERS ? savedEnv.weather : "clear",
});

// --- 地面: 地形メッシュ + OSM を描いたテクスチャ ---
const [gx0, gz0] = toXZ(dem.west, dem.north);
const [gx1, gz1] = toXZ(dem.east, dem.south);
const SEG_X = Math.min(dem.w - 1, 300), SEG_Z = Math.min(dem.h - 1, 300);
const groundGeo = new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0, SEG_X, SEG_Z);
groundGeo.rotateX(-Math.PI / 2);
groundGeo.translate((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2);
const gp = groundGeo.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, heightAt(gp.getX(i), gp.getZ(i)));
groundGeo.computeVertexNormals();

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
  g.fillStyle = opts.base || "#8fae5f"; g.fillRect(0, 0, size, size);
  osm.fields.forEach((f) => poly(f.pts, f.kind === "farmland" ? "#b8b46a" : "#9cc06a"));
  paintLandcover(g, land.polys, px, mpp, opts.season || "summer");
  osm.woods.forEach((f) => poly(f.pts, "#4f7a3a"));
  osm.water.forEach((f) => poly(f.pts, "#5d9ccc"));
  osm.waterways.forEach((f) => line(f.pts, "#5d9ccc", Math.max(1, 3 / mpp)));
  const roadW = ROAD_W;
  osm.roads.forEach((r) => {
    const w = roadW[r.kind] || 2.2;
    line(r.pts, w > 3 ? "#9a9890" : "#c9b48c", Math.max(opts.minLine || 0.5, w / mpp));
  });
  if (opts.buildings) osm.buildings.forEach((b) => poly(b.pts, "#d9d2c3"));
  return { canvas: c, px };
}
// 地面の絵は季節で塗り直す（季節が「すべて」のときは夏）
const landLook = () => (env.settings.season === "all" ? "summer" : env.settings.season);
const groundTex = new THREE.CanvasTexture(drawMapCanvas(4096, { season: landLook() }).canvas);
groundTex.colorSpace = THREE.SRGBColorSpace;
groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
scene.add(new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: groundTex })));

// --- 建物 ---
const buildingFootprints = []; // 当たり判定用
const labelSprites = [];
function makeLabel(text) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  g.font = "bold 44px system-ui, sans-serif";
  const w = Math.ceil(g.measureText(text).width) + 40;
  c.width = w; c.height = 72;
  g.font = "bold 44px system-ui, sans-serif";
  g.fillStyle = "rgba(30,60,40,.82)"; g.beginPath(); g.roundRect(0, 0, w, 72, 18); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 20, 38);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(w / 12, 6, 1);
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
  const h = b.height || (roofOnly ? ROOF_H : DEFAULT_BUILDING_H);
  const minH = roofOnly ? Math.max(b.minHeight || 0, h - 0.4) : Math.min(b.minHeight || 0, h - 0.5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - minH + (minH ? 0 : 0.5), bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  let base = Infinity;
  for (const [x, z] of pts) base = Math.min(base, heightAt(x, z));
  geo.translate(0, minH ? base + minH : base - 0.5, 0);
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
  for (const g of geo.groups) {
    if (g.materialIndex === 0) col.set(fp.campus ? "#b4553f" : "#d8d2c4");
    else col.setRGB(shade, shade * 0.96, shade * 0.9);
    for (let i = g.start; i < g.start + g.count; i++) col.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.clearGroups();
  buildingGeos.push(geo);
  if (b.name && fp.campus) {
    const s = makeLabel(b.name);
    s.position.set(fp.cx, base + h + 5, fp.cz);
    scene.add(s); labelSprites.push(s);
  }
}
scene.add(new THREE.Mesh(mergeGeometries(buildingGeos), new THREE.MeshLambertMaterial({ vertexColors: true })));
buildingGeos.forEach((g) => g.dispose());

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

// --- 木（林の範囲にランダム配置） ---
{
  const spots = [];
  const MAX_TREES = 9000;
  const woods = osm.woods.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat)));
  const areas = woods.map((p) => {
    let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
    return Math.abs(a / 2);
  });
  const total = areas.reduce((s, a) => s + a, 0) || 1;
  const density = Math.min(1 / 60, MAX_TREES / total); // 60m² に 1 本程度
  woods.forEach((p, k) => {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.round(areas[k] * density);
    for (let tries = 0, made = 0; made < n && tries < n * 4; tries++) {
      const x = ax + Math.random() * (bx - ax), z = az + Math.random() * (bz - az);
      if (pointInPoly(x, z, p) && !insideBuilding(x, z)) { spots.push([x, z]); made++; }
    }
  });
  const crownGeo = new THREE.ConeGeometry(2.6, 9, 7); crownGeo.translate(0, 8.5, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 4.5, 5); trunkGeo.translate(0, 2.25, 0);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: "#ffffff" }), spots.length);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: "#5a4632" }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const k = 0.7 + Math.random() * 0.7;
    pos.set(x, heightAt(x, z) - 0.2, z); s.set(k, k * (0.8 + Math.random() * 0.5), k);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    m.compose(pos, q, s); crowns.setMatrixAt(i, m); trunks.setMatrixAt(i, m);
    crowns.setColorAt(i, col.setHSL(0.27 + Math.random() * 0.08, 0.45, 0.22 + Math.random() * 0.1));
  });
  scene.add(crowns, trunks);
}

// ---------------------------------------------------------------
// 白樺並木（大学のシンボル）。国道12号側の入口から本館の前へ続く道の両側に植える
// 道の位置は OSM の way 344951870。並木の木は 2025〜2033年に順に植え替えている（2026年にはライラックも植樹）
// ---------------------------------------------------------------
// 白樺並木の道（国道12号側 → 本館側）
const AVENUE = [[141.506867, 43.0763135], [141.5069866, 43.0762162], [141.5091391, 43.0744222]];
const birches = (() => {
  const road = AVENUE.map(([lon, lat]) => toXZ(lon, lat));
  const SIDE = 5.5, STEP = 6.5;          // 道の中心から木までの距離、木の間隔 (m)
  const spots = [], lilacs = [];
  // 国道などの広い道（と歩道ぶんの 3.5m）にかかる所には植えない
  const mainRoads = osm.roads.filter((r) => r.kind === "trunk" || r.kind === "primary").map((r) => ({ w: ROAD_W[r.kind], pts: r.pts.map(([lon, lat]) => toXZ(lon, lat)) }));
  const nearMainRoad = (x, z) => mainRoads.some(({ w, pts }) => pts.some(([ax, az], i) => {
    if (i === 0) return false;
    const [bx, bz] = pts[i - 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < w / 2 + 3.5;
  }));
  let carry = 2;
  for (let i = 0; i < road.length - 1; i++) {
    const [x0, z0] = road[i], [x1, z1] = road[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let d = carry; d < len; d += STEP) {
      for (const side of [-1, 1]) {
        const j = (Math.random() - 0.5) * 0.8; // 少しだけ不揃いに
        const x = x0 + ux * d - uz * (SIDE + j) * side, z = z0 + uz * d + ux * (SIDE + j) * side;
        if (!insideBuilding(x, z) && !nearMainRoad(x, z)) spots.push([x, z]);
      }
      carry = d + STEP - len;
    }
  }
  // ライラック: 入口側に左右5株ずつ、白樺の外側に
  {
    const [x0, z0] = road[0], [x1, z1] = road[road.length - 1];
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
      const d = 5 + k * STEP;
      lilacs.push([x0 + ux * d - uz * (SIDE + 2.2) * side, z0 + uz * d + ux * (SIDE + 2.2) * side]);
    }
  }

  // シラカンバの特徴: 白い樹皮に横長の皮目と黒い「への字」の枝跡、根元は黒くざらつく。
  // 枝は幹から斜め上に伸び、細い枝先は黒っぽい。葉は三角形に近い卵形で、春は若葉、秋は黄葉
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 樹皮のテクスチャ（下が根元）
  const c = document.createElement("canvas");
  c.width = 64; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#eeebe3"; g.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 160; i++) { // 横長の皮目
    g.fillStyle = `rgba(35,32,30,${rnd(0.45, 0.95)})`;
    g.fillRect(rnd(-8, 60), rnd(0, 480), rnd(4, 16), rnd(1, 2.5));
  }
  for (let i = 0; i < 9; i++) { // 枝の落ちた跡（黒い「への字」）
    const x = rnd(0, 50), y = rnd(20, 440);
    g.fillStyle = "#1b1917"; g.beginPath();
    g.moveTo(x, y + 8); g.lineTo(x + 9, y); g.lineTo(x + 18, y + 8); g.lineTo(x + 9, y + 4); g.closePath(); g.fill();
  }
  const base = g.createLinearGradient(0, 512, 0, 430); // 根元の黒い部分
  base.addColorStop(0, "rgba(40,36,32,1)"); base.addColorStop(1, "rgba(40,36,32,0)");
  g.fillStyle = base; g.fillRect(0, 430, 64, 82);
  const bark = new THREE.CanvasTexture(c);
  bark.colorSpace = THREE.SRGBColorSpace;
  bark.wrapS = THREE.RepeatWrapping;

  // 葉のテクスチャ: 三角状の卵形の葉をたくさん描いた、すき間のある葉のかたまり。
  // 色は白っぽく描いておき、季節の色をかけ合わせて使う
  const lc = document.createElement("canvas");
  lc.width = lc.height = 256;
  const lg = lc.getContext("2d");
  for (let i = 0; i < 150; i++) {
    const r = Math.sqrt(Math.random()) * 112, a = Math.random() * Math.PI * 2;
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * 0.9, size = rnd(9, 14);
    lg.save(); lg.translate(x, y); lg.rotate(rnd(0, Math.PI * 2));
    const v = Math.round(rnd(165, 255));
    lg.fillStyle = `rgb(${v},${v},${Math.round(v * 0.92)})`;
    lg.beginPath(); // 付け根は幅広く、先はとがる
    lg.moveTo(0, -size); lg.quadraticCurveTo(size * 0.75, -size * 0.1, size * 0.45, size * 0.55);
    lg.quadraticCurveTo(0, size * 0.75, -size * 0.45, size * 0.55); lg.quadraticCurveTo(-size * 0.75, -size * 0.1, 0, -size);
    lg.fill();
    lg.strokeStyle = "rgba(0,0,0,.18)"; lg.lineWidth = 1; // 葉脈
    lg.beginPath(); lg.moveTo(0, -size * 0.9); lg.lineTo(0, size * 0.6); lg.stroke();
    lg.restore();
  }
  const leafTex = new THREE.CanvasTexture(lc);
  leafTex.colorSpace = THREE.SRGBColorSpace;

  // 1本の木の形を作る（3通り作って使い回す）。枝は円柱、葉は交差させた板に葉のテクスチャを貼る
  const up = new THREE.Vector3(0, 1, 0);
  const stick = (from, dir, len, r0, r1, list) => {
    const geo = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true);
    geo.translate(0, len / 2, 0);
    geo.applyMatrix4(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(up, dir), new THREE.Vector3(1, 1, 1)));
    list.push(geo);
    return from.clone().addScaledVector(dir, len);
  };
  function makeBirchShape() {
    const H = rnd(13, 16);
    const trunk = new THREE.CylinderGeometry(0.11, 0.22, H, 10);
    trunk.translate(0, H / 2, 0);
    const branches = [], twigs = [], leafCards = [];
    const leafAt = (p, size) => {
      for (let k = 0; k < 2; k++) {
        const pl = new THREE.PlaneGeometry(size, size * rnd(0.8, 1.1));
        pl.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rnd(-0.5, 0.5), rnd(0, Math.PI) + k * Math.PI / 2, rnd(-0.3, 0.3))));
        pl.translate(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.3));
        leafCards.push(pl);
      }
    };
    const nB = 11 + Math.floor(Math.random() * 4);
    for (let i = 0; i < nB; i++) {
      const f = i / (nB - 1);                         // 0: 下の枝、1: てっぺん
      const h = 4.5 + f * (H - 5.5);
      const az = i * 2.4 + rnd(-0.4, 0.4);              // 枝はらせん状につく
      const tilt = 0.95 - f * 0.55 + rnd(-0.1, 0.1);    // 下ほど開き、上ほど立つ（斜め上）
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
      const len = (3.4 - f * 2.2) * rnd(0.85, 1.15);
      const start = new THREE.Vector3(0, h, 0);
      const tip = stick(start, dir, len, 0.07, 0.025, branches);
      // 小枝: 枝の途中と先から。先は少したれる
      for (const t of [0.45, 0.75, 1]) {
        const p = start.clone().lerp(tip, t);
        for (let k = 0; k < 2; k++) {
          const tw = dir.clone().add(new THREE.Vector3(rnd(-0.7, 0.7), rnd(-0.55, 0.2), rnd(-0.7, 0.7))).normalize();
          const end = stick(p, tw, rnd(0.7, 1.3) * (1.2 - f * 0.5), 0.022, 0.008, twigs);
          leafAt(p.clone().lerp(end, 0.7), rnd(1.3, 1.9) * (1.1 - f * 0.3));
        }
      }
    }
    leafAt(new THREE.Vector3(0, H + 0.2, 0), 1.6); // てっぺん
    return {
      trunk,
      branches: mergeGeometries(branches),
      twigs: mergeGeometries(twigs),
      leaves: mergeGeometries(leafCards),
    };
  }
  const shapes = [makeBirchShape(), makeBirchShape(), makeBirchShape()];
  const trunkMat = new THREE.MeshLambertMaterial({ map: bark });
  const branchMat = new THREE.MeshLambertMaterial({ color: "#d8d3c8" });  // 太い枝は白っぽい
  const twigMat = new THREE.MeshLambertMaterial({ color: "#3a2c2a" });    // 細い枝は黒っぽい
  const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide });
  const groups = shapes.map((sh, v) => {
    const mine = spots.filter((_, i) => i % 3 === v);
    const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, mine.length); scene.add(im); return im; };
    return { mine, trunk: mk(sh.trunk, trunkMat), branches: mk(sh.branches, branchMat), twigs: mk(sh.twigs, twigMat), leaves: mk(sh.leaves, leafMat), shade: mine.map(() => rnd(0.85, 1.1)) };
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  for (const gr of groups) {
    gr.mine.forEach(([x, z], i) => {
      const k = rnd(0.85, 1.1);
      m.compose(pos.set(x, heightAt(x, z) - 0.1, z), q.setFromAxisAngle(up, rnd(0, Math.PI * 2)), sc.set(k, k * rnd(0.92, 1.08), k));
      for (const part of [gr.trunk, gr.branches, gr.twigs, gr.leaves]) part.setMatrixAt(i, m);
    });
  }

  // ライラック（低い株）
  const lilacGeo = new THREE.IcosahedronGeometry(1.1, 1); lilacGeo.scale(1, 0.85, 1); lilacGeo.translate(0, 1, 0);
  const lilacMesh = new THREE.InstancedMesh(lilacGeo, new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true }), lilacs.length);
  lilacs.forEach(([x, z], i) => {
    m.compose(pos.set(x, heightAt(x, z) - 0.1, z), q.setFromAxisAngle(up, rnd(0, 6)), sc.setScalar(rnd(0.9, 1.2)));
    lilacMesh.setMatrixAt(i, m);
  });
  scene.add(lilacMesh);

  // 名前の札（並木の中ほど）
  const mid = road[Math.floor(road.length / 2)];
  const label = makeLabel("白樺並木");
  label.position.set(mid[0], heightAt(mid[0], mid[1]) + 19, mid[1]);
  scene.add(label); labelSprites.push(label);

  // 季節と天気に合わせる。冬か雪の日は葉が散って枝だけになる。
  // 季節が「すべて」のときは夏の姿（雪の日を除く）
  const LEAF = { spring: "#b9dd72", summer: "#5e9a45", autumn: "#f0c53c" };
  const LILAC = { spring: "#b48ad8", summer: "#4f7f3e", autumn: "#7a7a3a" };
  const col = new THREE.Color();
  function update(season, weather) {
    const look = season === "all" ? "summer" : season;
    const bare = look === "winter" || weather === "snow";
    for (const gr of groups) {
      gr.leaves.visible = !bare;
      if (!bare) {
        gr.shade.forEach((v, i) => gr.leaves.setColorAt(i, col.set(LEAF[look]).multiplyScalar(v)));
        gr.leaves.instanceColor.needsUpdate = true;
      }
    }
    lilacMesh.visible = !bare;
    if (!bare) lilacMesh.material.color.set(LILAC[look]);
  }
  return { update, count: spots.length };
})();
const updateBirches = () => birches.update(env.settings.season, env.weather);
updateBirches();

// 牧草地・畑・デントコーン畑などの作物と草（自分のまわりだけに置く）。地面の色は季節で塗り直す
// 作物や草を置かない所（道とその両側 1m、建物、林、水）。2m 四方のます目に塗っておき、すぐ引けるようにする
const blocked = (() => {
  const RES = 2;
  const W = Math.ceil((gx1 - gx0) / RES), H = Math.ceil((gz1 - gz0) / RES);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const path = (pts) => { g.beginPath(); pts.forEach(([lon, lat], k) => { const [x, z] = toXZ(lon, lat); g[k ? "lineTo" : "moveTo"]((x - gx0) / RES, (z - gz0) / RES); }); };
  g.fillStyle = g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round";
  for (const f of [...osm.woods, ...osm.water, ...osm.buildings]) { path(f.pts); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); }
  for (const r of osm.roads) { path(r.pts); g.lineWidth = ((ROAD_W[r.kind] || 2.2) + 2) / RES; g.stroke(); }
  const a = g.getImageData(0, 0, W, H).data;
  return (x, z) => {
    const i = Math.floor((x - gx0) / RES), j = Math.floor((z - gz0) / RES);
    return i < 0 || j < 0 || i >= W || j >= H || a[(j * W + i) * 4 + 3] > 0;
  };
})();
const veg = createVegetation({ scene, heightAt, blocked, polys: land.polys.map((f) => ({ kind: f.kind, pts: f.pts.map(([lon, lat]) => toXZ(lon, lat)) })) });
veg.setSeason(landLook());
function updateLand() {
  groundTex.image = drawMapCanvas(4096, { season: landLook() }).canvas;
  groundTex.needsUpdate = true;
  veg.setSeason(landLook());
}

// ---------------------------------------------------------------
// 生き物の目印
// ---------------------------------------------------------------
const [ex0, ez0] = [gx0, gz0], [ex1, ez1] = [gx1, gz1];
const allObs = obsData.observations
  .filter((o) => !o.obscured)
  .map((o) => {
    const [x, z] = toXZ(o.lng, o.lat);
    return { ...o, x, z, group: groupOf(o.iconic) };
  })
  .filter((o) => o.x > ex0 && o.x < ex1 && o.z > ez0 && o.z < ez1);
const hiddenCount = obsData.observations.length - allObs.length;
// 同じ地点に重なる記録を少しずつ高さをずらして見やすく
const stackKey = (o) => `${Math.round(o.x)},${Math.round(o.z)}`;
const stacks = {};
allObs.forEach((o) => { const k = stackKey(o); o.stack = stacks[k] = (stacks[k] ?? -1) + 1; o.y = heightAt(o.x, o.z); });

const enabled = new Set(Object.keys(GROUPS));
const ballGeo = new THREE.SphereGeometry(0.45, 14, 10);
const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 4); poleGeo.translate(0, 0.5, 0);
const balls = new THREE.InstancedMesh(ballGeo, new THREE.MeshBasicMaterial(), allObs.length);
const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshBasicMaterial({ color: "#ffffff" }), allObs.length);
scene.add(balls, poles);
let visibleObs = [];
// 写真モード: 近くの目印の上に写真を浮かべる。写真のある目印は玉を小さくし、重なる記録の間隔を広げる
const PHOTO = { size: 1.7, range: 120, max: 48 }; // 写真の大きさ (m)、表示する距離 (m)、同時に出す枚数
let photoMode = (() => { try { return localStorage.getItem("markerMode") !== "ball"; } catch { return true; } })();
const markerTop = (o) => 2.2 + o.stack * (photoMode ? PHOTO.size + 0.5 : 1.0);
// 季節の絞り込み: 観察日の月で決める（日付のない記録は「すべて」のときだけ出す）
const inSeason = (o) => env.settings.season === "all" || SEASONS[env.settings.season].months.includes(Number(o.date?.slice(5, 7)));
function rebuildMarkers() {
  visibleObs = allObs.filter((o) => enabled.has(o.group) && inSeason(o));
  updateFilterCounts();
  const m = new THREE.Matrix4(), c = new THREE.Color();
  visibleObs.forEach((o, i) => {
    const top = markerTop(o), sc = photoMode && o.photo ? 0.4 : 1;
    m.makeScale(sc, sc, sc).setPosition(o.x, o.y + top, o.z); balls.setMatrixAt(i, m);
    balls.setColorAt(i, c.set(GROUPS[o.group][1]));
    m.makeScale(1, top, 1).setPosition(o.x, o.y, o.z); poles.setMatrixAt(i, m);
  });
  balls.count = poles.count = visibleObs.length;
  balls.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
  if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
  balls.computeBoundingSphere(); poles.computeBoundingSphere();
  drawMinimapBase();
  for (const sp of activePhotos.values()) placePhoto(sp, sp.userData.obs);
  updatePhotos();
}

// 写真のテクスチャ。分類の色の枠をつけた正方形にする。読み込むまでは枠の色だけを出す
const photoTex = new Map(); // 観察 id → テクスチャ（新しく使ったものほど後ろ）
const placeholderTex = {};
function frameCanvas(color) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const g = cv.getContext("2d");
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  return [cv, g];
}
function placeholderFor(group) {
  if (!placeholderTex[group]) {
    const [cv, g] = frameCanvas(GROUPS[group][1]);
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(14, 14, 228, 228);
    placeholderTex[group] = new THREE.CanvasTexture(cv);
    placeholderTex[group].colorSpace = THREE.SRGBColorSpace;
  }
  return placeholderTex[group];
}
function photoTextureFor(o) {
  const cached = photoTex.get(o.id);
  if (cached) { photoTex.delete(o.id); photoTex.set(o.id, cached); return cached; }
  const [cv, g] = frameCanvas(GROUPS[o.group][1]);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.loaded = false;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const s = Math.min(img.width, img.height); // 中央を正方形に切り抜く
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 14, 14, 228, 228);
    tex.needsUpdate = true; tex.userData.loaded = true;
    for (const sp of activePhotos.values()) if (sp.userData.obs.id === o.id) sp.material.map = tex;
  };
  img.src = o.photo;
  photoTex.set(o.id, tex);
  // 古いものから捨てる（いま浮かべている写真は残す）
  for (const [id, t] of photoTex) {
    if (photoTex.size <= 200) break;
    if (activePhotos.has(id)) continue;
    t.dispose(); photoTex.delete(id);
  }
  return tex;
}

const activePhotos = new Map(); // 観察 id → スプライト
const photoPool = [];
function placePhoto(sp, o) {
  sp.position.set(o.x, o.y + markerTop(o) + 0.25 + PHOTO.size / 2, o.z);
}
function updatePhotos() {
  const want = new Map();
  if (photoMode) {
    visibleObs
      .filter((o) => o.photo)
      .map((o) => ({ o, d: Math.hypot(o.x - player.x, o.z - player.z) }))
      .filter((e) => e.d < PHOTO.range)
      .sort((a, b) => a.d - b.d)
      .slice(0, PHOTO.max)
      .forEach((e) => want.set(e.o.id, e.o));
  }
  for (const [id, sp] of activePhotos) {
    if (want.has(id)) continue;
    sp.visible = false; photoPool.push(sp); activePhotos.delete(id);
  }
  for (const [id, o] of want) {
    if (activePhotos.has(id)) continue;
    let sp = photoPool.pop();
    if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial()); sp.scale.set(PHOTO.size, PHOTO.size, 1); scene.add(sp); }
    const tex = photoTextureFor(o);
    sp.material.map = tex.userData.loaded ? tex : placeholderFor(o.group);
    sp.userData.obs = o; sp.visible = true;
    placePhoto(sp, o);
    activePhotos.set(id, sp);
  }
}
function setPhotoMode(on) {
  photoMode = on;
  try { localStorage.setItem("markerMode", on ? "photo" : "ball"); } catch { /* 保存できなくても続ける */ }
  photoBtn.classList.toggle("on", on);
  rebuildMarkers();
  showToast(on ? "目印: 写真" : "目印: 玉");
}

// 絞り込みボタン
const filtersEl = document.getElementById("filters");
const counts = {};
allObs.forEach((o) => (counts[o.group] = (counts[o.group] || 0) + 1));
const filterBtns = {};
// ボタンの数字は、選んでいる季節の記録の数
function updateFilterCounts() {
  const n = {};
  for (const o of allObs) if (inSeason(o)) n[o.group] = (n[o.group] || 0) + 1;
  for (const [key, b] of Object.entries(filterBtns)) b.querySelector(".n").textContent = n[key] || 0;
}
Object.entries(GROUPS).forEach(([key, [label, color]]) => {
  if (!counts[key]) return;
  const b = document.createElement("button");
  filterBtns[key] = b;
  b.innerHTML = `<span class="dot" style="background:${color}"></span>${label} <span class="n">${counts[key]}</span>`;
  b.onclick = () => {
    enabled.has(key) ? enabled.delete(key) : enabled.add(key);
    b.classList.toggle("off", !enabled.has(key));
    rebuildMarkers();
  };
  filtersEl.append(b);
});
const photoBtn = document.createElement("button");
photoBtn.className = "mode";
photoBtn.title = "目印を写真で表示する（P キー）";
photoBtn.innerHTML = `${icon("photo")} 写真で表示`;
photoBtn.classList.toggle("on", photoMode);
photoBtn.onclick = (e) => { e.stopPropagation(); setPhotoMode(!photoMode); photoBtn.blur(); };
filtersEl.prepend(photoBtn);

// ---------------------------------------------------------------
// ミニマップ
// ---------------------------------------------------------------
const mini = document.getElementById("minimap");
const mg = mini.getContext("2d");
const MINI_RANGE = 250; // ミニマップに映す半径 (m)
const miniSrc = drawMapCanvas(2048, { buildings: true, minLine: 1.5 });
const miniBase = document.createElement("canvas");
miniBase.width = miniBase.height = 2048;
function drawMinimapBase() {
  const g = miniBase.getContext("2d");
  g.drawImage(miniSrc.canvas, 0, 0);
  // 大学の敷地の境界
  const S = 2048 / (gx1 - gx0);
  g.strokeStyle = "rgba(180,40,40,.8)"; g.lineWidth = 3; g.setLineDash([10, 6]);
  for (const p of campusPolys) {
    g.beginPath(); p.forEach(([x, z], k) => (k ? g.lineTo : g.moveTo).call(g, (x - gx0) * S, (z - gz0) * S)); g.closePath(); g.stroke();
  }
  g.setLineDash([]);
  for (const o of visibleObs) {
    const [a, b] = miniSrc.px(o.lng, o.lat);
    g.fillStyle = GROUPS[o.group][1]; g.beginPath(); g.arc(a, b, 3, 0, Math.PI * 2); g.fill();
  }
}
function drawMinimap(x, z, yaw) {
  const S = 2048 / (gx1 - gx0); // px/m
  const cx = (x - gx0) * S, cz = (z - gz0) * S, r = MINI_RANGE * S;
  mg.clearRect(0, 0, 200, 200);
  mg.save(); mg.beginPath(); mg.arc(100, 100, 98, 0, Math.PI * 2); mg.clip();
  mg.drawImage(miniBase, cx - r, cz - r, r * 2, r * 2, 0, 0, 200, 200);
  mg.restore();
  // クエストで探している生き物のあたり（黄色い円）と NPC
  for (const t of quests.targets()) {
    const a = 100 + ((t.x - x) / MINI_RANGE) * 100, b = 100 + ((t.z - z) / MINI_RANGE) * 100;
    mg.strokeStyle = "rgba(255,190,0,.95)"; mg.fillStyle = "rgba(255,210,60,.25)"; mg.lineWidth = 2;
    mg.beginPath(); mg.arc(a, b, Math.max(6, (t.r / MINI_RANGE) * 100), 0, Math.PI * 2); mg.fill(); mg.stroke();
  }
  for (const [nx, nz, m] of quests.npcPositions()) {
    const a = 100 + ((nx - x) / MINI_RANGE) * 100, b = 100 + ((nz - z) / MINI_RANGE) * 100;
    if (Math.hypot(a - 100, b - 100) > 94) continue;
    mg.fillStyle = "#b8740a"; mg.beginPath(); mg.arc(a, b, 5, 0, Math.PI * 2); mg.fill();
    if (m) { mg.fillStyle = "#3a2500"; mg.font = "bold 12px sans-serif"; mg.textAlign = "center"; mg.fillText(m === "!" ? "！" : "？", a, b - 7); mg.textAlign = "start"; }
  }
  // オンラインの他の人（青い点）
  for (const [px, pz] of net.positions()) {
    const a = 100 + ((px - x) / MINI_RANGE) * 100, b = 100 + ((pz - z) / MINI_RANGE) * 100;
    if (Math.hypot(a - 100, b - 100) > 96) continue;
    mg.fillStyle = "#1f6fd1"; mg.strokeStyle = "#fff"; mg.lineWidth = 2;
    mg.beginPath(); mg.arc(a, b, 5, 0, Math.PI * 2); mg.fill(); mg.stroke();
  }
  // 目印（ミニマップの外にあるときは、ふちに寄せてその方向を示す）
  for (const p of allPins()) {
    let a = ((p.x - x) / MINI_RANGE) * 100, b = ((p.z - z) / MINI_RANGE) * 100;
    const d = Math.hypot(a, b);
    if (d > 88) { a *= 88 / d; b *= 88 / d; }
    drawPinMark(mg, 100 + a, 100 + b, p.color, 0.8, "");
  }
  mg.save(); mg.translate(100, 100); mg.rotate(-yaw);
  mg.fillStyle = "#d33"; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(6, 6); mg.lineTo(0, 3); mg.lineTo(-6, 6); mg.closePath(); mg.fill();
  mg.restore();
  mg.fillStyle = "#333"; mg.font = "bold 12px sans-serif"; mg.fillText("N", 96, 14);
}

// ---------------------------------------------------------------
// 操作
// ---------------------------------------------------------------
// スマホ・タブレット（指で操作する端末）はタッチ操作にする。PC でも URL に ?touch=1 を付ければ試せる
const TOUCH = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
document.body.classList.toggle("touch", TOUCH);

// 「顔の向き」はカメラと別に持つ（head）。カメラは視点に合わせて、毎フレーム head から位置と向きを決める
const head = new THREE.Object3D();
const controls = new PointerLockControls(head, document.body);
// 真上・真下ちょうどを向くと左右の向き（コンパス）が決まらなくなるので、少し手前で止める
controls.minPolarAngle = 0.15;
controls.maxPolarAngle = Math.PI - 0.15;
const startEl = document.getElementById("start");
const playBtn = document.getElementById("play");
let touchPlaying = false;
let viewMode = 0, lastGroundView = 0, zoom = 1;
let gestureViewBack = null; // 1人称のままジェスチャーを始めたとき、終わったら1人称に戻す
const isBird = () => viewMode === 3;
function pause() { startEl.classList.remove("hidden"); playBtn.textContent = "散歩をつづける"; }
playBtn.onclick = () => {
  if (TOUCH) { touchPlaying = true; startEl.classList.add("hidden"); }
  else controls.lock();
  // はじめて遊ぶときは、操作の練習（チュートリアル）を出す
  if (!tutorial.seen && !tutorial.running) tutorial.start();
};
controls.addEventListener("lock", () => startEl.classList.add("hidden"));
controls.addEventListener("unlock", () => { if (!isBird() && !ctrlFree && !uiFree) pause(); });
// マウスの固定に戻せなかったとき（Esc の直後など）は、一時停止の画面を出してクリックで再開できるようにする
document.addEventListener("pointerlockerror", () => { if (!TOUCH && !uiFree && !ctrlFree) pause(); });
const isActive = () => controls.isLocked || isBird() || touchPlaying || ctrlFree || uiFree;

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
// 見た目は学類ごとに選べる（スタート画面か B キー）。選んだものはブラウザに覚えておく
const AVATAR_KEYS = Object.keys(AVATAR_STYLES);
const savedStyle = (() => { try { return localStorage.getItem("avatarStyle"); } catch { return null; } })();
let avatar = makePerson(AVATAR_KEYS.includes(savedStyle) ? savedStyle : AVATAR_KEYS[0]);
scene.add(avatar);
const avatarPickerEl = document.getElementById("avatar-picker");
function setAvatarStyle(id, announce = false) {
  if (!AVATAR_STYLES[id]) return;
  const old = avatar;
  avatar = makePerson(id);
  avatar.position.copy(old.position); avatar.rotation.copy(old.rotation); avatar.visible = old.visible;
  scene.remove(old);
  old.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  scene.add(avatar);
  try { localStorage.setItem("avatarStyle", id); } catch { /* 保存できなくても続ける */ }
  for (const b of avatarPickerEl.children) b.classList.toggle("on", b.dataset.style === id);
  if (announce) showToast(`アバター: ${AVATAR_STYLES[id].name}`);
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
for (const b of avatarPickerEl.children) b.classList.toggle("on", b.dataset.style === avatar.userData.style);
const cycleAvatar = () => setAvatarStyle(AVATAR_KEYS[(AVATAR_KEYS.indexOf(avatar.userData.style) + 1) % AVATAR_KEYS.length], true);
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
const flying = () => riding && typeOf(riding).fly;
const feetY = () => player.y - eyeH();
const altitude = () => feetY() - groundAt(player.x, player.z, feetY());
function toggleRide() {
  // 空中で降りようとしたら、まず着陸する
  if (flying() && altitude() > 1) { landing = true; showToast("着陸します"); return; }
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
    const c = nearestCow();
    if (!c) return;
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
  vy = 0;
}
// 相棒の種類を変える（乗っているときはその場で乗り換える）
function setBuddyKind(kind) {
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
  showToast(`相棒: ${MOUNT_TYPES[kind].name}${riding === buddy ? "" : "（口笛で呼べます）"}`);
}
// 口笛「ピューイ」: 降りている相棒が走ってくる。遠すぎるときは近くまで来てから走る
function whistle() {
  playWhistle();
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
const followers = []; // ついてくる順
let warnedFox = false;
// 「るーるるるる」: 近くの動物が集まって後ろについてくる。ついてきているときにもう一度呼ぶと、解散する
function callCritters() {
  playRururu();
  if (followers.length) {
    for (const c of followers) { c.following = false; c.hx = c.x; c.hz = c.z; }
    followers.length = 0;
    showToast("るーるるるる… みんな森へ帰っていった");
    return;
  }
  const byDist = critters.map((c) => ({ c, d: Math.hypot(c.x - player.x, c.z - player.z) })).sort((a, b) => a.d - b.d);
  // 250m 以内の動物が来る。だれもいなければ、近い順に3匹
  const coming = byDist.filter((e) => e.d < 250);
  for (const { c } of coming.length ? coming : byDist.slice(0, 3)) { c.following = true; followers.push(c); }
  const names = [...new Set(followers.map((c) => CRITTER_TYPES[c.kind].name))].join("・");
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
let runLock = false, lastShift = 0;
function toggleRunLock() {
  runLock = !runLock;
  document.getElementById("t-run")?.classList.toggle("on", runLock);
  showToast(runLock ? "走りっぱなし ON" : "走りっぱなし OFF");
}

// ---- 時間帯・天気・季節の設定（スタート画面） ----
const clockEl = document.getElementById("clock");
function updateClock() {
  const h = env.hour, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const w = WEATHERS[env.weather];
  const time = env.settings.time === "fixed" ? "" : `${icon("clock")} ${hh}:${String(mm).padStart(2, "0")}${env.settings.time === "fast" ? "（早回し）" : ""}　`;
  const season = env.settings.season === "all" ? "" : `　${SEASONS[env.settings.season].name}の記録`;
  setHTML(clockEl, `${time}${icon(w.icon)} ${w.name}${env.settings.weather === "auto" ? "（おまかせ）" : ""}${season}`);
}
const ENV_OPTIONS = {
  season: Object.fromEntries(Object.entries(SEASONS).map(([k, v]) => [k, v.name])),
  time: Object.fromEntries(Object.entries(TIME_MODES).map(([k, v]) => [k, v.name])),
  weather: { auto: "おまかせ", ...Object.fromEntries(Object.entries(WEATHERS).map(([k, v]) => [k, `${icon(v.icon)} ${v.name}`])) },
};
for (const [key, opts] of Object.entries(ENV_OPTIONS)) {
  const row = document.getElementById(`env-${key}`);
  for (const [val, label] of Object.entries(opts)) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.val = val; b.innerHTML = label;
    b.classList.toggle("on", env.settings[key] === val);
    b.onclick = (e) => {
      e.stopPropagation();
      env.apply({ [key]: val });
      for (const c of row.children) c.classList.toggle("on", c === b);
      try { localStorage.setItem("envSettings", JSON.stringify(env.settings)); } catch { /* 保存できなくても続ける */ }
      if (key === "season") rebuildMarkers();
      updateBirches();
      if (key === "season") { updateLand(); quests.setSeason(val); }
      updateClock();
    };
    row.append(b);
  }
}
env.onChange(({ weather }) => { showToast(`天気が${WEATHERS[weather].name}になりました`); updateClock(); updateBirches(); });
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
// マウスの固定を外すが、一時停止にはしない。閉じたら固定に戻す
let uiFree = false;
function panelOpened() {
  if (TOUCH || !controls.isLocked) return;
  uiFree = true;
  controls.unlock();
}
function panelClosed() {
  if (!uiFree) return;
  uiFree = false;
  if (chatEl.hidden && gestureEl.hidden && !quests.open && bigmapEl.hidden) controls.lock();
}

// ---- チャット（定型文だけ） ----
const chatEl = document.getElementById("chat");
const chatLogEl = document.getElementById("chatlog");
let chatTab = 0, lastChatAt = 0;
function renderChat() {
  const cat = CHAT_CATEGORIES[chatTab];
  chatEl.innerHTML = `<div class="tabs">${CHAT_CATEGORIES.map((c, i) => `<button type="button" data-tab="${i}" class="${i === chatTab ? "on" : ""}">${icon(c.icon)} ${c.name}</button>`).join("")}</div>
    <div class="phrases">${cat.phrases.map(([id, text], i) => `<button type="button" data-id="${id}"><kbd>${i + 1}</kbd>${text}</button>`).join("")}</div>
    <p class="help"><kbd>1</kbd>〜<kbd>${cat.phrases.length}</kbd> で送る　<kbd>←</kbd><kbd>→</kbd> 種類を切り替え　<kbd>Enter</kbd> / <kbd>Esc</kbd> 閉じる</p>`;
}
chatEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.tab) { chatTab = Number(b.dataset.tab); renderChat(); }
  else if (b.dataset.id) sendChat(Number(b.dataset.id));
});
function toggleChat(open = chatEl.hidden) {
  if (open) { toggleGestures(false); renderChat(); }
  chatEl.hidden = !open;
  document.getElementById("t-chat")?.classList.toggle("on", open);
  if (open) panelOpened(); else panelClosed();
}
function addChatLog(who, text) {
  const d = document.createElement("div");
  d.textContent = `${who}：${text}`;
  chatLogEl.append(d);
  while (chatLogEl.children.length > 4) chatLogEl.firstChild.remove();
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

// ---- PC の操作説明（スタート画面と、H キーで出す早見表に同じものを出す） ----
const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join("");
const KEY_HELP = [
  ["歩く・見る", [
    [`${K("W", "A", "S", "D")} / ${K("↑", "↓", "←", "→")}`, "歩く"],
    [K("マウス"), "見回す"],
    [K("Shift"), "走る（2回すばやく押すと走りっぱなし）"],
    [K("右クリック"), "押している間、忍び足でゆっくり進む"],
    [K("Space"), "ジャンプ"],
    [K("V"), "視点を切り替え（1人称→3人称→引き→上空）"],
    [K("ホイール"), "カメラの距離"],
    [K("M"), "上空から見る／戻る"],
    [K("N"), "全体図（ミニマップのクリックでも）"],
  ]],
  ["生き物を見る", [
    [K("F"), "いちばん近い生き物の詳細"],
    [`${K("Ctrl")}+クリック`, "目印を選んで詳細を見る"],
    [K("P"), "目印を写真で表示／玉に戻す"],
  ]],
  ["動物と遊ぶ", [
    [K("E"), "そばの動物に乗る／降りる"],
    [`${K("1")}〜${K("6")}`, "相棒の動物を選ぶ"],
    [K("Q"), "口笛で相棒を呼ぶ"],
    [K("R"), "「るーるるるる」で動物を呼ぶ"],
    [K("T"), "ワシで自動遊覧飛行"],
  ]],
  ["ワシで飛んでいるとき", [
    [K("W"), "加速"], [K("A", "D"), "旋回"],
    [`${K("Space")} / ${K("C")}`, "上昇／下降"], [K("E"), "着陸"],
  ]],
  ["みんなと交流", [
    [K("E"), "そばの人（！や？の印）に話しかける"],
    [K("J"), "クエストの確認"],
    [K("K"), "野帳（クエストで見つけた生き物）"],
    [K("O"), "オンラインの人の一覧と居場所"],
    [K("Enter"), "チャット（定型文）→ 数字で送る"],
    [`${K("G")} → ${K("1")}〜${K("8")}`, "ジェスチャー"],
    [K("B"), "アバターの見た目を切り替え"],
  ]],
  ["そのほか", [
    [K("H"), "この操作説明を出す／しまう"],
    [K("Esc"), "一時停止（設定の変更）"],
  ]],
];
const keyHelpHtml = KEY_HELP.map(([title, rows]) => `<section class="kh-group"><h3>${title}</h3>${rows.map(([k, d]) => `<div><span class="k">${k}</span><span class="d">${d}</span></div>`).join("")}</section>`).join("");
document.getElementById("pc-keys").innerHTML = keyHelpHtml;
const keyHelpEl = document.getElementById("keyhelp");
keyHelpEl.innerHTML = `<div class="keys">${keyHelpHtml}</div>`;
const toggleKeyHelp = () => { keyHelpEl.hidden = !keyHelpEl.hidden; };

// ---- 生き物クエスト（NPC から話を聞いて、記録された生き物を探す） ----
const quests = createQuests({
  scene, makePerson, heightAt, obs: allObs,
  buildings: buildingFootprints.filter((f) => f.name && f.campus),
  // NPC は建物の外で、牛などの動物やスタート地点と重ならない所に立たせる
  isFree: (x, z) => !insideBuilding(x, z) && !insideBuilding(x, z - 1.3) && !insideBuilding(x, z + 1.3),
  occupied: [...cows.map((c) => [c.x, c.z]), [player.x, player.z]],
  config: questConfig,
  inSeason: (o, season) => season === "all" || SEASONS[season].months.includes(Number(o.date?.slice(5, 7))),
  ui: { showToast, showBubble, openPanel: panelOpened, closePanel: panelClosed, showDetail: (o) => showDetail(o), groupName: (o) => GROUPS[o.group]?.[0] || "", showOnMap: (name, recs) => showSpeciesOnMap(name, recs) },
});
// 苦手な生き物（クエストに出さない分類）。スタート画面で選び、ブラウザに覚えておく
const AVOID_GROUPS = [["Insecta", `${icon("bug")} 昆虫`], ["Arachnida", `${icon("spider")} クモ`], ["Reptilia", `${icon("snake")} ヘビ・トカゲ`], ["Amphibia", `${icon("frog")} カエル`], ["Mollusca", `${icon("snail")} カタツムリ・ナメクジ`], ["Fungi", `${icon("mushroom")} きのこ`]];
let avoidGroups = (() => { try { return JSON.parse(localStorage.getItem("avoidGroups")) || []; } catch { return []; } })();
const avoidRow = document.getElementById("avoid-groups");
for (const [g, label] of AVOID_GROUPS) {
  const b = document.createElement("button");
  b.type = "button"; b.innerHTML = label;
  b.classList.toggle("on", avoidGroups.includes(g));
  b.onclick = (e) => {
    e.stopPropagation();
    avoidGroups = avoidGroups.includes(g) ? avoidGroups.filter((x) => x !== g) : [...avoidGroups, g];
    b.classList.toggle("on", avoidGroups.includes(g));
    try { localStorage.setItem("avoidGroups", JSON.stringify(avoidGroups)); } catch { /* 保存できなくても続ける */ }
    quests.setAvoid(avoidGroups);
  };
  avoidRow.append(b);
}
quests.setAvoid(avoidGroups);
quests.setSeason(env.settings.season);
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
// E キー・話しかけるボタン: そばに NPC がいれば話しかける。いなければ動物に乗る／降りる
function interact() {
  const npc = !riding && quests.nearby(player.x, player.z);
  if (npc) npc.talk(); else toggleRide();
}

// ---- オンライン（他の人が見える） ----
// 中継サーバーのアドレス（server/ を Cloudflare にデプロイしたもの）。手元で試すときは ?relay=ws://localhost:8787/ws
const RELAY_URL = new URLSearchParams(location.search).get("relay") || "wss://rakuno-campus-relay.parus-exuvia.workers.dev/ws";
const onlineEl = document.getElementById("online");
let onlineCount = 0, onlineStatus = "off";
onlineEl.addEventListener("click", (e) => { e.stopPropagation(); toggleOnlineList(); });
const onlineChk = document.getElementById("online-on");
const nameInput = document.getElementById("online-name");
const onlineNote = document.getElementById("online-note");
let lastSpeed = 0;
const net = createNet({
  url: RELAY_URL, scene,
  // 動物に乗っているときは、動物の位置・向き・傾きと種類を送る（相手の画面で動物も出すため）
  getMe: () => riding
    ? { x: riding.mesh.position.x, y: riding.mesh.position.y, z: riding.mesh.position.z, yaw: riding.mesh.rotation.y, rx: riding.mesh.rotation.x, rz: riding.mesh.rotation.z, sp: lastSpeed, ride: riding.kind, fly: flying() }
    // 歩いているときは自分の足元の位置（アバターは画面の描き直しのたびに動くので、裏のタブでは古いままのことがある）
    : { x: player.x, y: player.y - eyeH(), z: player.z, yaw: bodyYaw, sp: lastSpeed, ride: null },
  makeMount: (kind) => (kind === "cow" ? makeCow(11) : MOUNT_TYPES[kind]?.make()),
  onInvite: (id, name) => showInvite(id, name),
  onDecline: (name) => showToast(`${name}さんは、今回は参加しないそうです`, 2400),
  onGroup: (ids) => groupChanged(ids),
  onChat: (name, id, mesh) => { const t = phraseText(id); if (!t) return; showBubble(mesh, t); addChatLog(name, t); },
  onCount: (n) => { onlineCount = n; renderOnlineBtn(); if (!n) onlineListEl.hidden = true; },
  onStatus: (st) => {
    onlineNote.textContent = { unavailable: "（準備中）", off: "", connecting: "つないでいます…", retrying: "つなぎ直しています…", online: "つながりました" }[st] || "";
    onlineStatus = st; if (st !== "online") { onlineCount = 0; renderOnlineBtn(); }
  },
});
const savedOnline = (() => { try { return JSON.parse(localStorage.getItem("online")) || {}; } catch { return {}; } })();
nameInput.value = savedOnline.name || "";
onlineChk.checked = !!savedOnline.on && !!RELAY_URL;
onlineChk.disabled = !RELAY_URL;
const myName = () => nameInput.value.trim().slice(0, 16) || "ゲスト";
function saveOnline() { try { localStorage.setItem("online", JSON.stringify({ name: nameInput.value.trim().slice(0, 16), on: onlineChk.checked })); } catch { /* 保存できなくても続ける */ } }
onlineChk.onchange = () => { saveOnline(); net.setProfile(myName(), avatar.userData.style); net.setEnabled(onlineChk.checked); };
nameInput.onchange = () => { saveOnline(); net.setProfile(myName(), avatar.userData.style); };
net.setProfile(myName(), avatar.userData.style);
net.setEnabled(onlineChk.checked);
addEventListener("avatar-gesture", (e) => net.sendGesture(e.detail.id));

// ---- 全体図（N キー / ミニマップをクリック）と、オンラインの人の一覧（O キー / 人数の表示を押す） ----
const bigmapEl = document.getElementById("bigmap");
const bigCv = document.getElementById("bigmap-cv");
const bg = bigCv.getContext("2d");
const onlineListEl = document.getElementById("online-list");
const campusNamed = buildingFootprints.filter((f) => f.name && f.campus);
const DIRS = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];
// 自分から見た方角（x が東、z が南）と、いちばん近い名前のある建物
function whereIs(x, z) {
  const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
  const dir = DIRS[Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 / 45) % 8];
  const b = campusNamed.reduce((m, f) => { const e = Math.hypot(f.cx - x, f.cz - z); return e < m.e ? { f, e } : m; }, { f: null, e: Infinity });
  return { near: b.f && b.e < 120 ? `${b.f.name}付近` : "キャンパスの外れ", far: d < 8 ? "すぐそば" : `${dir} ${Math.round(d)}m` };
}
// 全体図の表示範囲: 中心 (vx, vz) と倍率 vZoom（1 で全体、最大 8 倍）。地図の外へははみ出さない
const MAP_W = gx1 - gx0, MAP_H = gz1 - gz0, MAX_ZOOM = 8;
let vZoom = 1, vx = (gx0 + gx1) / 2, vz = (gz0 + gz1) / 2;
function clampView() {
  vZoom = Math.min(MAX_ZOOM, Math.max(1, vZoom));
  const hw = MAP_W / vZoom / 2, hh = MAP_H / vZoom / 2;
  vx = Math.min(gx1 - hw, Math.max(gx0 + hw, vx));
  vz = Math.min(gz1 - hh, Math.max(gz0 + hh, vz));
}
// 画面の点 (px, py)（キャンバスの CSS ピクセル）を固定したまま、倍率を f 倍にする
function zoomAt(f, px, py) {
  const size = bigCv.clientWidth;
  const wx = vx + (px / size - 0.5) * (MAP_W / vZoom), wz = vz + (py / size - 0.5) * (MAP_H / vZoom);
  vZoom *= f; clampView();
  vx = wx - (px / size - 0.5) * (MAP_W / vZoom); vz = wz - (py / size - 0.5) * (MAP_H / vZoom);
  clampView(); drawBigMap();
}

// 名前の札: 近くにいる人の名前は 1 つにまとめ、ほかの札と重なるときは少しずらして線でつなぐ
function placeLabels(items, k) {
  const groups = [];
  for (const it of items) {
    const g = groups.find((g) => Math.hypot(g.x - it.x, g.y - it.y) < 14 * k);
    if (g) g.names.push(it.name); else groups.push({ x: it.x, y: it.y, names: [it.name] });
  }
  const boxes = [];
  const hit = (b) => boxes.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
  bg.font = `bold ${12 * k}px system-ui, sans-serif`;
  for (const g of groups) {
    const text = g.names.length > 3 ? `${g.names.slice(0, 3).join("・")} ほか${g.names.length - 3}人` : g.names.join("・");
    const w = bg.measureText(text).width + 10 * k, h = 17 * k;
    // 上 → 下 → 右 → 左 → もっと上 … の順に、空いている所を探す
    const offs = [[0, -14], [0, 14], [1, 0], [-1, 0], [0, -32], [0, 32], [1, -18], [-1, -18], [1, 18], [-1, 18], [0, -50], [0, 50]];
    let box = null;
    for (const [ox, oy] of offs) {
      const cx = g.x + (ox > 0 ? 10 * k + w / 2 : ox < 0 ? -10 * k - w / 2 : 0), cy = g.y + oy * k;
      const b = { x: cx - w / 2, y: cy - h / 2, w, h };
      if (!hit(b)) { box = b; break; }
    }
    box ||= { x: g.x - w / 2, y: g.y - 14 * k - h / 2, w, h };
    boxes.push(box);
    // 点から離れた札は線でつなぐ
    const bx = Math.max(box.x, Math.min(g.x, box.x + w)), by = Math.max(box.y, Math.min(g.y, box.y + h));
    if (Math.hypot(bx - g.x, by - g.y) > 8 * k) {
      bg.strokeStyle = "rgba(18,60,117,.7)"; bg.lineWidth = 1.5 * k;
      bg.beginPath(); bg.moveTo(g.x, g.y); bg.lineTo(bx, by); bg.stroke();
    }
    bg.fillStyle = "rgba(255,255,255,.92)"; bg.strokeStyle = "#1f6fd1"; bg.lineWidth = 1.5 * k;
    bg.beginPath(); bg.roundRect(box.x, box.y, w, h, 5 * k); bg.fill(); bg.stroke();
    bg.fillStyle = "#123c75"; bg.textAlign = "center"; bg.textBaseline = "middle";
    bg.fillText(text, box.x + w / 2, box.y + h / 2 + 0.5 * k);
    bg.textBaseline = "alphabetic";
  }
}

function drawBigMap() {
  const size = Math.min(innerWidth - 40, innerHeight - 110, 900);
  const dpr = Math.min(devicePixelRatio, 2);
  if (bigCv.width !== Math.round(size * dpr)) {
    bigCv.width = bigCv.height = Math.round(size * dpr);
    bigCv.style.width = bigCv.style.height = `${size}px`;
  }
  clampView();
  const W = bigCv.width, k = dpr;
  const viewW = MAP_W / vZoom, viewH = MAP_H / vZoom, left = vx - viewW / 2, top = vz - viewH / 2;
  const sx = W / viewW, sz = W / viewH;
  const X = (x) => (x - left) * sx, Z = (z) => (z - top) * sz;
  // 地図（miniBase は全体を 2048px に描いたもの）の、見えている部分だけを切り出して描く
  const mbx = miniBase.width / MAP_W, mbz = miniBase.height / MAP_H;
  bg.imageSmoothingEnabled = true;
  bg.drawImage(miniBase, (left - gx0) * mbx, (top - gz0) * mbz, viewW * mbx, viewH * mbz, 0, 0, W, W);
  // 探すあたり（ヒントを使ったクエスト）
  for (const t of quests.targets()) {
    bg.strokeStyle = "rgba(255,190,0,.95)"; bg.fillStyle = "rgba(255,210,60,.3)"; bg.lineWidth = 2 * k;
    bg.beginPath(); bg.arc(X(t.x), Z(t.z), Math.max(8 * k, t.r * sx), 0, Math.PI * 2); bg.fill(); bg.stroke();
  }
  // 野帳から開いたとき: その種の記録の場所（緑の点）
  if (mapSpecies) {
    for (const r of mapSpecies.recs) {
      bg.fillStyle = "#2e9b4f"; bg.strokeStyle = "#fff"; bg.lineWidth = 2 * k;
      bg.beginPath(); bg.arc(X(r.x), Z(r.z), 6 * k, 0, Math.PI * 2); bg.fill(); bg.stroke();
    }
  }
  // NPC（！ は依頼あり、？ は報告できる）
  bg.textAlign = "center";
  for (const [nx, nz, m] of quests.npcPositions()) {
    bg.fillStyle = "#b8740a"; bg.strokeStyle = "#fff"; bg.lineWidth = 1.5 * k;
    bg.beginPath(); bg.arc(X(nx), Z(nz), 4.5 * k, 0, Math.PI * 2); bg.fill(); bg.stroke();
    if (m) { bg.font = `bold ${13 * k}px sans-serif`; bg.fillStyle = "#3a2500"; bg.fillText(m === "!" ? "！" : "？", X(nx), Z(nz) - 7 * k); }
  }
  // オンラインの人（点を描いてから、重ならないように名前の札を置く）
  const peers = net.positions().map(([px, pz, name]) => ({ x: X(px), y: Z(pz), name }));
  for (const p of peers) {
    bg.fillStyle = "#1f6fd1"; bg.strokeStyle = "#fff"; bg.lineWidth = 2 * k;
    bg.beginPath(); bg.arc(p.x, p.y, 6 * k, 0, Math.PI * 2); bg.fill(); bg.stroke();
  }
  placeLabels(peers.filter((p) => p.x > -50 && p.x < W + 50 && p.y > -50 && p.y < W + 50), k);
  // 目印（自分は黄、グループの人は青で名前つき）
  for (const p of allPins()) drawPinMark(bg, X(p.x), Z(p.z), p.color, k * 1.2, p.label);
  // 自分（向いている方へ矢印）
  bg.save(); bg.translate(X(player.x), Z(player.z)); bg.rotate(-yawOf()); bg.scale(k * 1.3, k * 1.3);
  bg.fillStyle = "#d33"; bg.strokeStyle = "#fff"; bg.lineWidth = 1.5;
  bg.beginPath(); bg.moveTo(0, -10); bg.lineTo(7, 7); bg.lineTo(0, 3); bg.lineTo(-7, 7); bg.closePath(); bg.fill(); bg.stroke();
  bg.restore();
  bg.textAlign = "start";
  bg.fillStyle = "#333"; bg.font = `bold ${14 * k}px sans-serif`; bg.fillText("N ↑", 10 * k, 22 * k);
  // 縮尺（100m）と倍率
  const bar = 100 * sx;
  bg.fillStyle = "rgba(255,255,255,.85)"; bg.fillRect(W - bar - 24 * k, W - 30 * k, bar + 16 * k, 22 * k);
  bg.strokeStyle = "#333"; bg.lineWidth = 2 * k;
  bg.beginPath(); bg.moveTo(W - bar - 16 * k, W - 14 * k); bg.lineTo(W - 16 * k, W - 14 * k); bg.stroke();
  bg.fillStyle = "#333"; bg.font = `${11 * k}px sans-serif`; bg.textAlign = "center";
  bg.fillText(`100m（${vZoom.toFixed(1)}倍）`, W - bar / 2 - 16 * k, W - 18 * k);
  bg.textAlign = "start";
}
let bigmapTimer = 0;
// 野帳の種のページから「地図で記録の場所を見る」: { name, recs }。地図を閉じたら消す
let mapSpecies = null;
const bmSpeciesEl = document.getElementById("bm-species");
function toggleBigMap(open = bigmapEl.hidden) {
  if (open === !bigmapEl.hidden) return;
  bigmapEl.hidden = !open;
  clearInterval(bigmapTimer);
  if (open) { vZoom = 1; drawBigMap(); bigmapTimer = setInterval(drawBigMap, 250); panelOpened(); }
  else { mapSpecies = null; bmSpeciesEl.hidden = true; panelClosed(); }
}
function showSpeciesOnMap(name, recs) {
  toggleBigMap(true);
  mapSpecies = { name, recs };
  bmSpeciesEl.innerHTML = `${icon("here")} ${escapeHtml(name)}の記録（${recs.length}件）を緑の点で表示しています`;
  bmSpeciesEl.hidden = false;
  // 記録がすべて入るように寄せる
  if (recs.length) {
    const xs = recs.map((r) => r.x), zs = recs.map((r) => r.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    vx = (minX + maxX) / 2; vz = (minZ + maxZ) / 2;
    vZoom = Math.max(1, Math.min(6, MAP_W / ((maxX - minX) * 1.6 + 120), MAP_H / ((maxZ - minZ) * 1.6 + 120)));
  }
  drawBigMap();
}
document.getElementById("bigmap-close").onclick = (e) => { e.stopPropagation(); toggleBigMap(false); };
document.getElementById("minimap").addEventListener("click", (e) => { e.stopPropagation(); toggleBigMap(true); });
bigmapEl.addEventListener("click", (e) => e.stopPropagation());
// 拡大縮小のボタン
const centerOf = () => bigCv.clientWidth / 2;
document.getElementById("bm-in").onclick = (e) => { e.stopPropagation(); zoomAt(1.5, centerOf(), centerOf()); };
document.getElementById("bm-out").onclick = (e) => { e.stopPropagation(); zoomAt(1 / 1.5, centerOf(), centerOf()); };
document.getElementById("bm-me").onclick = (e) => { e.stopPropagation(); vZoom = Math.max(vZoom, 4); vx = player.x; vz = player.z; drawBigMap(); };
document.getElementById("bm-all").onclick = (e) => { e.stopPropagation(); vZoom = 1; drawBigMap(); };
// ホイール（マウスの位置を中心に）
bigCv.addEventListener("wheel", (e) => {
  e.preventDefault();
  const r = bigCv.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.25 : 1 / 1.25, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
// ドラッグで動かす。2 本指ならつまんで拡大縮小
const mapPointers = new Map();
let pinchDist = 0;
bigCv.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  bigCv.setPointerCapture(e.pointerId);
  mapPointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (mapPointers.size === 2) { const [a, b] = [...mapPointers.values()]; pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]); }
});
bigCv.addEventListener("pointermove", (e) => {
  const prev = mapPointers.get(e.pointerId);
  if (!prev) return;
  const r = bigCv.getBoundingClientRect(), size = bigCv.clientWidth;
  if (mapPointers.size === 1) {
    vx -= ((e.clientX - prev[0]) / size) * (MAP_W / vZoom);
    vz -= ((e.clientY - prev[1]) / size) * (MAP_H / vZoom);
    mapPointers.set(e.pointerId, [e.clientX, e.clientY]);
    clampView(); drawBigMap();
  } else if (mapPointers.size === 2) {
    mapPointers.set(e.pointerId, [e.clientX, e.clientY]);
    const [a, b] = [...mapPointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinchDist > 0) zoomAt(d / pinchDist, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
    pinchDist = d;
  }
});
const endMapPointer = (e) => { mapPointers.delete(e.pointerId); pinchDist = 0; };
bigCv.addEventListener("pointerup", endMapPointer);
bigCv.addEventListener("pointercancel", endMapPointer);
bigCv.style.touchAction = "none";
// 全体図を開いているときのキー（＋／− で拡大縮小）。処理したら true
function bigMapKey(e) {
  if (bigmapEl.hidden) return false;
  if (e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+") { zoomAt(1.5, centerOf(), centerOf()); return true; }
  if (e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-") { zoomAt(1 / 1.5, centerOf(), centerOf()); return true; }
  return false;
}

// オンラインのボタンの表示（人数・グループの人数・つないでいる最中）
function renderOnlineBtn() {
  const wait = !onlineCount && (onlineStatus === "connecting" || onlineStatus === "retrying");
  onlineEl.classList.toggle("wait", wait);
  onlineEl.innerHTML = onlineCount ? `${icon("online")} オンライン ${onlineCount}人${net?.groupSize ? `（グループ ${net.groupSize + 1}人）` : ""} ▾`
    : wait ? `${icon("online")} オンライン（接続中）` : "";
}
// オンラインの人の一覧
function renderOnlineList() {
  if (onlineListEl.hidden) return;
  const me = whereIs(player.x, player.z);
  const rows = [`<li class="me">${icon("me")} ${escapeHtml(myName())}（あなた）<small>${escapeHtml(me.near)}</small></li>`];
  for (const [x, z, name, , id, mate] of net.positions()) {
    const w = whereIs(x, z);
    const btn = mate ? `<span class="ol-mate">グループ</span>`
      : performance.now() - (invited.get(id) ?? -1e9) < 60000 ? `<span class="ol-sent">誘いました</span>` : `<button type="button" class="ol-invite" data-invite="${escapeHtml(id)}" data-name="${escapeHtml(name)}">誘う</button>`;
    rows.push(`<li${mate ? ' class="mate"' : ""}><span class="ol-row">${icon("person")} ${escapeHtml(name)}${btn}</span><small>${escapeHtml(w.near)}・${escapeHtml(w.far)}</small></li>`);
  }
  const leave = net.groupSize ? `<button type="button" class="ol-leave" data-leave="1">グループを抜ける</button>` : "";
  const help = net.groupSize ? "" : `<p class="ol-help">「誘う」で、一緒に歩くグループを作れます。グループの人とは、全体図の目印（右クリック・長押し）を見せ合えます。</p>`;
  onlineListEl.innerHTML = net.online ? `<ul>${rows.join("")}</ul>${leave}${help}` : "<p>オンラインにつながっていません（スタート画面の「他の人と一緒に歩く」）</p>";
}
function toggleOnlineList(open = onlineListEl.hidden) {
  onlineListEl.hidden = !open;
  renderOnlineList();
}
// ---- 目印（全体図で右クリック・長押し）。1 人 1 つ。グループの人にも見える ----
let myPin = null; // { x, z }
const PIN_ME = "#d9a521", PIN_GROUP = "#2c7fc4";
function placePin(x, z) {
  if (myPin && Math.hypot(myPin.x - x, myPin.z - z) < 4 * (MAP_W / vZoom) / 100) {
    myPin = null; showToast("目印を消しました");
  } else {
    showToast(myPin ? "目印を置き直しました" : net.groupSize ? "目印を置きました（グループの人にも見えます）" : "目印を置きました（同じ所をもう一度で消えます）", 2200);
    myPin = { x, z };
  }
  net.setPin(myPin);
  drawBigMap();
}
// 地図の上に目印（旗）を描く
function drawPinMark(g, x, y, color, s, label) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = "#1c1d1b"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.stroke();
  g.fillStyle = color; g.beginPath(); g.moveTo(0, -20); g.lineTo(13, -15); g.lineTo(0, -10); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#1c1d1b"; g.beginPath(); g.arc(0, 0, 2.2, 0, Math.PI * 2); g.fill();
  if (label) {
    g.font = "bold 11px sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    const w = g.measureText(label).width + 8;
    g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(15, -22, w, 15);
    g.fillStyle = "#123c75"; g.fillText(label, 19, -14.5);
    g.textBaseline = "alphabetic";
  }
  g.restore();
}
const allPins = () => [
  ...(myPin ? [{ ...myPin, color: PIN_ME, label: "", key: "me" }] : []),
  ...net.groupPins().map((p) => ({ ...p, color: PIN_GROUP, label: p.name, key: p.id })),
];
// 3D の景色: 目印の場所に光の柱を立てる（遠くからでも見えるように、霧に消えない）
const beacons = new Map(); // key → { mesh, color }
const beaconGeo = new THREE.CylinderGeometry(0.5, 0.5, 60, 12, 1, true).translate(0, 30, 0);
function updateBeacons() {
  const pins = allPins(), keep = new Set();
  for (const p of pins) {
    keep.add(p.key);
    let b = beacons.get(p.key);
    if (!b || b.color !== p.color) {
      if (b) scene.remove(b.mesh);
      const mesh = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.45, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      mesh.renderOrder = 5;
      b = { mesh, color: p.color }; beacons.set(p.key, b); scene.add(mesh);
    }
    b.mesh.position.set(p.x, heightAt(p.x, p.z), p.z);
    // 遠いほど太くする（画面の上でおよそ同じ太さに見えるように）
    const w = Math.max(1, Math.hypot(p.x - camera.position.x, p.z - camera.position.z) / 120);
    b.mesh.scale.set(w, 1 + (w - 1) * 0.3, w);
    b.mesh.material.opacity = 0.35 + 0.15 * Math.sin(performance.now() / 400);
  }
  for (const [k, b] of beacons) if (!keep.has(k)) { scene.remove(b.mesh); b.mesh.material.dispose(); beacons.delete(k); }
}
// 全体図の右クリック（PC）
const mapToWorld = (px, py) => {
  const size = bigCv.clientWidth;
  return [vx + (px / size - 0.5) * (MAP_W / vZoom), vz + (py / size - 0.5) * (MAP_H / vZoom)];
};
bigCv.addEventListener("contextmenu", (e) => {
  e.preventDefault(); e.stopPropagation();
  const r = bigCv.getBoundingClientRect();
  placePin(...mapToWorld(e.clientX - r.left, e.clientY - r.top));
});
// 全体図の長押し（スマホ）: 指をあまり動かさずに 0.55 秒
let mapHold = null;
bigCv.addEventListener("pointerdown", (e) => {
  clearTimeout(mapHold?.timer);
  if (e.pointerType !== "touch" || mapPointers.size > 1) { mapHold = null; return; }
  const r = bigCv.getBoundingClientRect();
  mapHold = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
    if (mapHold) { placePin(...mapToWorld(mapHold.x - r.left, mapHold.y - r.top)); navigator.vibrate?.(30); }
    mapHold = null;
  }, 550) };
});
bigCv.addEventListener("pointermove", (e) => {
  if (mapHold && (e.pointerId !== mapHold.id || Math.hypot(e.clientX - mapHold.x, e.clientY - mapHold.y) > 8)) { clearTimeout(mapHold.timer); mapHold = null; }
});
for (const t of ["pointerup", "pointercancel"]) bigCv.addEventListener(t, () => { if (mapHold) { clearTimeout(mapHold.timer); mapHold = null; } });

const invited = new Map(); // 誘った相手の id → 誘った時刻（60 秒は「誘いました」と出す）
// ---- グループ: オンラインの一覧で誘う。誘われたら、参加するか断るかを選ぶ ----
onlineListEl.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.invite) { net.invite(b.dataset.invite); invited.set(b.dataset.invite, performance.now()); renderOnlineList(); showToast(`${b.dataset.name}さんを誘いました`); }
  if (b.dataset.leave) { net.leaveGroup(); }
});
const inviteEl = document.createElement("div");
inviteEl.id = "invite"; inviteEl.hidden = true; inviteEl.setAttribute("role", "dialog");
document.body.append(inviteEl);
let inviteTimer = 0;
function showInvite(id, name) {
  inviteEl.innerHTML = `<p><b>${escapeHtml(name)}</b>さんから、グループに誘われました。一緒に歩くと、地図の目印を見せ合えます。</p>
    <div class="iv-buttons"><button type="button" class="iv-no">断る</button><button type="button" class="iv-yes">参加する</button></div>`;
  inviteEl.hidden = false;
  clearTimeout(inviteTimer);
  const close = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
  inviteEl.querySelector(".iv-yes").onclick = (e) => { e.stopPropagation(); net.accept(id); close(); };
  inviteEl.querySelector(".iv-no").onclick = (e) => { e.stopPropagation(); net.decline(id); close(); };
  inviteTimer = setTimeout(close, 60000);
}
let lastGroupSize = 0;
function groupChanged(ids) {
  const n = ids.length;
  if (n && !lastGroupSize) showToast(`グループに入りました（${n + 1}人）`, 2400);
  else if (!n && lastGroupSize) showToast("グループを抜けました", 2000);
  else if (n !== lastGroupSize) showToast(`グループは ${n + 1}人になりました`, 2000);
  lastGroupSize = n;
  renderOnlineBtn();
  renderOnlineList();
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---- 相棒を選ぶボタン ----
const pickerEl = document.getElementById("picker");
MOUNT_KEYS.forEach((k, i) => {
  const b = document.createElement("button");
  b.dataset.kind = k;
  // スマホは短い名前（ワシは絵が同じなので、名前で見分ける）
  b.innerHTML = `${MOUNT_TYPES[k].icon}<small>${TOUCH ? MOUNT_TYPES[k].short : i + 1 + " " + MOUNT_TYPES[k].name}</small>`;
  b.onclick = (e) => { e.stopPropagation(); setBuddyKind(k); b.blur(); };
  pickerEl.append(b);
});
function updatePicker() {
  for (const b of pickerEl.children) b.classList.toggle("on", b.dataset.kind === buddy.kind);
}
updatePicker();

const keys = {};
let vy = 0;
function jump() {
  if (flying()) { climbBoost = 0.8; return; } // 飛行中は上昇
  if (Math.abs(feetY() - groundAt(player.x, player.z, feetY())) < 0.05) vy = riding ? 4 : 5;
}
function showNearest() { nearestObs[0] && showDetail(nearestObs[0].o); }
const viewBtn = document.getElementById("t-view");
function setView(m) {
  viewMode = m;
  gestureViewBack = null;
  if (m !== 3) lastGroundView = m;
  showToast(`視点: ${VIEWS[m].name}`);
}
const cycleView = () => setView((viewMode + 1) % VIEWS.length);
const toggleBirdView = () => setView(isBird() ? lastGroundView : 3);
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea")) return; // 名前の入力中は操作にしない
  if (quests.key(e)) return;
  if (chatKey(e)) return;
  if (e.code === "Enter" && !e.repeat && startEl.classList.contains("hidden")) { toggleChat(true); return; }
  if (e.code === "KeyH" && !e.repeat) toggleKeyHelp();
  if (bigMapKey(e)) return;
  if (e.code === "KeyN" && !e.repeat) { toggleBigMap(); return; }
  if (e.code === "KeyO" && !e.repeat) toggleOnlineList();
  if (e.code === "Escape" && !bigmapEl.hidden) { toggleBigMap(false); return; }
  if (e.code === "Escape" && !gestureEl.hidden) toggleGestures(false);
  keys[e.code] = true;
  if (e.code === "Space") jump();
  if (e.code === "KeyF") showNearest();
  if (e.code === "KeyM") toggleBirdView();
  if (e.code === "KeyV") cycleView();
  if (e.code === "KeyE") interact();
  if (e.code === "KeyQ" && !e.repeat) whistle();
  if (e.code === "KeyR" && !e.repeat) callCritters();
  if (e.code === "KeyT" && !e.repeat) toggleTour();
  if (e.code === "KeyB" && !e.repeat) cycleAvatar();
  if (e.code === "KeyP" && !e.repeat) setPhotoMode(!photoMode);
  if (e.code === "KeyG" && !e.repeat) toggleGestures();
  const n = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8"].indexOf(e.code);
  // ジェスチャーの一覧を開いているときは、数字キーでジェスチャーを選ぶ。閉じているときは相棒を選ぶ
  if (n >= 0 && !gestureEl.hidden) playGesture(GESTURE_KEYS[n]);
  else if (n >= 0 && n < MOUNT_KEYS.length) setBuddyKind(MOUNT_KEYS[n]);
  if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) {
    const now = performance.now();
    if (now - lastShift < 350) { toggleRunLock(); lastShift = 0; } else lastShift = now;
  }
});
addEventListener("keyup", (e) => (keys[e.code] = false));
// マウスのホイールで、3人称・引きのカメラの距離を変える
addEventListener("wheel", (e) => {
  if (viewMode === 1 || viewMode === 2) zoom = Math.max(0.4, Math.min(3, zoom * (e.deltaY > 0 ? 1.1 : 0.9)));
}, { passive: true });

// 画面下の短い知らせ
const toastEl = document.getElementById("toast");
let toastTimer = 0;
function showToast(text, ms = 1800) {
  toastEl.textContent = text; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastEl.hidden = true), ms);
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
addEventListener("mousedown", (e) => { if (!TOUCH && e.button === 2 && isActive() && (controls.isLocked || e.target === renderer.domElement)) setSneak(true); });
addEventListener("mouseup", (e) => { if (e.button === 2) setSneak(false); });
addEventListener("blur", () => setSneak(false));
let autoMove = 0;
const AUTO_LABELS = ["play", "walk", "run"];
function cycleAutoMove() {
  autoMove = (autoMove + 1) % 3;
  const b = document.getElementById("t-auto");
  if (b) { b.innerHTML = icon(AUTO_LABELS[autoMove]); b.classList.toggle("on", autoMove > 0); }
  showToast(["自動で進むのをやめました", "向いている方向へ歩き続けます（画面をなぞると曲がります）", "向いている方向へ走り続けます"][autoMove], 2200);
}
// ピンチ（2本指）でカメラの距離を変える。広げると寄る、狭めると引く。1人称で引くと3人称に、3人称で寄りきると1人称になる
const ptrs = new Map(); // 画面（3D の部分）に触れている指
let pinch = null;       // { d0: 始めの指の間隔, z0: 始めの距離の倍率 }
const ZOOM_MIN = 0.4, ZOOM_MAX = 3;
function pinchDistance() {
  const [a, b] = [...ptrs.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function applyPinch() {
  const d = pinchDistance();
  if (d < 10 || !pinch) return;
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
  zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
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
  };
  // 指が部品の外に出ても追い続ける（使えない環境では無視して続ける）
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch {} };
  stickEl.addEventListener("pointerdown", (e) => { stick.id = e.pointerId; capture(stickEl, e.pointerId); moveStick(e); });
  stickEl.addEventListener("pointermove", (e) => e.pointerId === stick.id && moveStick(e));
  const releaseStick = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.x = stick.y = 0; knob.style.transform = "";
  };
  stickEl.addEventListener("pointerup", releaseStick);
  stickEl.addEventListener("pointercancel", releaseStick);

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    capture(canvas, e.pointerId);
    // 2本目の指が触れたら、見回すのをやめてピンチにする
    if (ptrs.size === 2) { look.id = null; pinch = { d0: pinchDistance(), z0: zoom }; return; }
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
    ptrs.delete(e.pointerId);
    if (e.pointerId === look.id || ptrs.size === 0) { clearTimeout(sneakTimer); if (sneak) { setSneak(false); look.id = null; return; } }
    // ピンチが終わったら（指が1本以下）、残った指では見回さない（指を全部離してから、また見回せる）
    if (pinch) { if (ptrs.size < 2) pinch = null; look.id = null; return; }
    if (e.pointerId !== look.id) return;
    look.id = null;
    const tap = performance.now() - look.t < 300 && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 10;
    if (tap && e.type === "pointerup") pickAt(e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", endLook);
  canvas.addEventListener("pointercancel", endLook);

  document.getElementById("t-info").onclick = showNearest;
  document.getElementById("t-jump").onclick = jump;
  viewBtn.onclick = cycleView;
  document.getElementById("t-ride").onclick = interact;
  document.getElementById("t-whistle").onclick = whistle;
  document.getElementById("t-call").onclick = callCritters;
  document.getElementById("t-run").onclick = toggleRunLock;
  document.getElementById("t-auto").onclick = cycleAutoMove;
  document.getElementById("t-tour").onclick = toggleTour;
  gestureBtn.onclick = () => toggleGestures();
  document.getElementById("t-chat").onclick = () => toggleChat();
  document.getElementById("t-pause").onclick = () => { touchPlaying = false; pause(); };
}

// 画面中央の目印をクリックで詳細
const ray = new THREE.Raycaster();
// PC: Ctrl を押すとマウスのカーソルが出て、目印をクリックして詳細を見られる。Ctrl を放したあとのクリックで歩行に戻る
let ctrlFree = false;
const ctrlHint = document.getElementById("ctrl-hint");
addEventListener("keydown", (e) => {
  if ((e.code === "ControlLeft" || e.code === "ControlRight") && controls.isLocked) {
    ctrlFree = true; ctrlHint.hidden = false;
    controls.unlock();
  }
});
addEventListener("mousedown", (e) => {
  if (TOUCH || e.button !== 0) return;
  if (controls.isLocked) { pickAt(innerWidth / 2, innerHeight / 2); return; }
  // チャットなどの一覧を開いている（または閉じた直後でマウスが固定されていない）ときに画面をクリックしたら、一覧を閉じて歩行に戻る
  if (!ctrlFree && e.target === renderer.domElement && startEl.classList.contains("hidden")) {
    if (!chatEl.hidden) toggleChat(false);
    if (!gestureEl.hidden) toggleGestures(false);
    if (quests.open) quests.close();
    if (!bigmapEl.hidden) toggleBigMap(false);
    uiFree = false; controls.lock();
    return;
  }
  if (!ctrlFree || e.target !== renderer.domElement) return;
  if (e.ctrlKey) pickAt(e.clientX, e.clientY);
  else { ctrlFree = false; ctrlHint.hidden = true; controls.lock(); }
});
// 画面上の点 (px) にある目印の詳細を出す。タッチではタップした所、PC では画面中央か Ctrl+クリックした所
const proj = new THREE.Vector3();
function pickAt(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), camera);
  ray.far = isBird() ? 600 : 150 + (VIEWS[viewMode].dist || 0) * zoom;
  // 人（クエストをくれる NPC）に当たったら、目印より先に話しかける
  if (!riding && quests.pick(ray, player.x, player.z)) return;
  const hit = ray.intersectObjects([balls, ...activePhotos.values()], false)[0];
  if (hit) return showDetail(hit.object.isSprite ? hit.object.userData.obs : visibleObs[hit.instanceId]);
  // 球に当たらなくても、画面上で 28px 以内のいちばん近い目印を選ぶ（目印は小さいので）
  let best = null, bd = 28;
  for (const o of visibleObs) {
    const dist = Math.hypot(o.x - camera.position.x, o.z - camera.position.z);
    if (dist > ray.far) continue;
    proj.set(o.x, o.y + markerTop(o), o.z).project(camera);
    if (proj.z > 1) continue; // カメラの後ろ
    const d = Math.hypot((proj.x + 1) / 2 * innerWidth - px, (1 - proj.y) / 2 * innerHeight - py);
    if (d < bd) { bd = d; best = o; }
  }
  if (best) showDetail(best);
}

// 詳細パネル
const detail = document.getElementById("detail");
document.getElementById("close").onclick = () => (detail.hidden = true);
function showDetail(o) {
  // 詳細の写真は大きく出すので、画面に合う大きさの写真を選ばせる（スマホで粗くならないように）
  const dPhoto = document.getElementById("d-photo");
  const pa = photoAttrs(o.photo, "(max-width: 700px) 100vw, 300px");
  dPhoto.removeAttribute("srcset");
  for (const [, k, v] of pa.matchAll(/(\w+)="([^"]*)"/g)) dPhoto.setAttribute(k, v);
  document.getElementById("d-photo").style.display = o.photo ? "" : "none";
  document.getElementById("d-credit").textContent = o.photo
    ? `写真 ${o.photoCredit || ""}`
    : o.photoRestricted ? "写真は撮影者の権利保護のため、iNaturalist でご覧ください" : "";
  document.getElementById("d-name").textContent = o.name;
  document.getElementById("d-sci").textContent = o.sci;
  const grade = { research: "研究用", needs_id: "要同定", casual: "カジュアル" }[o.grade] || o.grade;
  document.getElementById("d-meta").textContent = `${GROUPS[o.group][0]}｜観察日 ${o.date || "不明"}｜${o.user}｜${grade}`;
  document.getElementById("d-link").href = `https://www.inaturalist.org/observations/${o.id}`;
  const taxonLink = document.getElementById("d-taxon");
  taxonLink.hidden = !o.taxonId;
  if (o.taxonId) taxonLink.href = `https://www.inaturalist.org/taxa/${o.taxonId}`;
  detail.hidden = false;
  quests.onDetail(o, player.x, player.z);
}

// ---------------------------------------------------------------
// ループ
// ---------------------------------------------------------------
const nearbyEl = document.getElementById("nearby");
const hereEl = document.getElementById("here");
let nearestObs = [];
let lastHud = 0;
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3();

function updateHud() {
  nearestObs = visibleObs
    .map((o) => ({ o, d: Math.hypot(o.x - player.x, o.z - player.z) }))
    .filter((e) => e.d < NEAR_RADIUS)
    .sort((a, b) => a.d - b.d)
    .slice(0, 5);
  nearbyEl.innerHTML = nearestObs.length
    ? `<h3>近くの生き物（${TOUCH ? icon("info") : "F"} で詳細）</h3><ol>${nearestObs
        .map((e, i) => `<li class="${i ? "" : "first"}"><span style="color:${GROUPS[e.o.group][1]}">●</span> ${e.o.name} <small>${Math.round(e.d)}m</small></li>`)
        .join("")}</ol>`
    : "";
  const b = buildingFootprints
    .filter((f) => f.name && f.campus)
    .map((f) => ({ f, d: Math.hypot(f.cx - player.x, f.cz - player.z) }))
    .sort((a, c) => a.d - c.d)[0];
  setHTML(hereEl, b && b.d < 60 ? `${icon("here")} ${escapeHtml(b.f.name)} 付近` : "");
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
let tour = null;     // { i: 次に向かう建物の番号, yaw: 進む向き }
let lastLook = -10;  // 最後に自分で見回した時刻（しばらく見回さなければ、カメラを進む向きに戻す）
controls.addEventListener("change", () => (lastLook = elapsed));
function toggleTour() {
  if (tour) { tour = null; showToast("手動の飛行に戻ります"); return; }
  if (!riding || !typeOf(riding).fly) {
    if (riding || !nearestCow() || !typeOf(nearestCow()).fly) {
      showToast(`ワシに乗ってから使えます（相棒をオジロワシかオオワシにして、${TOUCH ? "音符のボタンで呼び、右下のボタン" : "Q で呼び、E"} で乗る）`, 4000);
      return;
    }
    toggleRide(); // そばにワシがいれば乗って飛び立つ
  }
  landing = false;
  let best = 0;
  tourStops.forEach((f, i) => { if (Math.hypot(f.cx - player.x, f.cz - player.z) < Math.hypot(tourStops[best].cx - player.x, tourStops[best].cz - player.z)) best = i; });
  tour = { i: best, yaw: bodyYaw };
  showToast(`自動遊覧飛行: 高度 ${TOUR_ALT}m で大学を巡ります（${TOUCH ? "飛行機のボタン" : "T"} でやめる）`, 3500);
}

function flyStep(dt) {
  const t = typeOf(riding);
  const running = runLock || keys.ShiftLeft || keys.ShiftRight;
  let thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  let turn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (Math.hypot(stick.x, stick.y) > 0.15) { thr = -stick.y; turn = stick.x; }
  // 自分で操作したら、自動遊覧はやめる
  if (tour && (thr > 0.2 || thr < -0.2 || turn || landing || !tourStops.length)) { tour = null; showToast("手動の飛行に戻ります"); }
  climbBoost -= dt;
  const foot = feetY();
  let vx, vz, vyy, climb = 0;

  if (tour) {
    // 次の建物へ向きを少しずつ変え、高度 100m を保つ
    const f = tourStops[tour.i];
    const dx = f.cx - player.x, dz = f.cz - player.z;
    if (Math.hypot(dx, dz) < TOUR_ARRIVE) { showToast(`${f.name} の上空`); tour.i = (tour.i + 1) % tourStops.length; }
    let d = Math.atan2(-dx, -dz) - tour.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    tour.yaw += Math.max(-TOUR_TURN * dt, Math.min(TOUR_TURN * dt, d));
    flySpeed += (TOUR_SPEED - flySpeed) * Math.min(1, dt);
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
    const target = landing ? 6 : thr > 0 ? t.walk + (fast - t.walk) * thr : thr < 0 ? Math.max(3, t.walk * (1 + thr * 0.8)) : running ? t.run : t.walk;
    flySpeed += (target - flySpeed) * Math.min(1, dt * 1.5);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(head.quaternion);
    // 着陸中は水平に進みながら、秒速 12m で降りる
    if (landing) { dir.y = 0; dir.normalize(); }
    climb = !landing && (keys.Space || climbBoost > 0) ? 8 : 0;
    const sink = landing ? 12 : keys.KeyC ? 8 : 0;
    vx = dir.x * flySpeed; vz = dir.z * flySpeed;
    vyy = dir.y * flySpeed + climb - sink;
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
  for (const s of labelSprites) {
    const d = Math.hypot(s.position.x - cp.x, s.position.z - cp.z);
    const a = d <= near ? 1 : d >= far ? 0 : 1 - (d - near) / (far - near);
    s.visible = a > 0.01;
    s.material.opacity = a;
  }
}
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  const yaw = yawOf();
  let moved = 0;
  if (isActive() && flying()) moved = flyStep(dt);
  else if (isActive()) {
    const [walk, run] = riding ? [typeOf(riding).walk, typeOf(riding).run] : [WALK, RUN];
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
    if (sneak) { if (!mx && !mz) mz = 1; speed = walk * 0.35; }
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
      // 体は進む向きへ少しずつ回す
      const target = Math.atan2(-step.x, -step.z);
      let d = target - bodyYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      bodyYaw += d * Math.min(1, dt * 10);
    }
    // 屋上の端から出たら、下の地面まで落ちる
    const ground = groundAt(player.x, player.z, feetY()) + eyeH();
    vy -= 14 * dt; player.y += vy * dt;
    if (player.y < ground) { player.y = ground; vy = 0; }
  }

  // アバターと牛の位置・動き
  const footY = player.y - eyeH();
  const speedNow = moved / Math.max(dt, 1e-4);
  lastSpeed = speedNow;
  if (riding) {
    riding.x = player.x; riding.y = footY; riding.z = player.z; riding.yaw = bodyYaw;
    riding.phase += flying() ? dt * (flapping ? 9 : 2.5) : moved * 1.6;
  }
  recordTrail();
  for (const c of cows) {
    let amp = c === riding ? (flying() ? (flapping ? 0.45 : 0.05) : Math.min(0.5, speedNow * 0.06)) : 0;
    // 口笛で呼ばれた相棒は、自分のそばまで走ってくる
    if (c.coming && c !== riding) {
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
  walkPhase += moved * 2.2;
  avatar.visible = viewMode !== 0;
  if (riding) {
    // 乗っている動物の背中の上に、動物と同じ傾きで座る
    riding.mesh.updateMatrixWorld();
    avatar.position.copy(riding.mesh.localToWorld(seatLocal.set(0, riding.mesh.userData.saddleY - avatar.userData.seatOffset + 0.05, 0)));
    avatar.rotation.copy(riding.mesh.rotation);
    avatar.userData.animate(0, 0, riding.mesh.userData.halfWidth);
  } else {
    avatar.rotation.set(0, bodyYaw, 0);
    avatar.position.set(player.x, footY, player.z);
    if (speedNow > 0.8 && avatar.userData.gesture) avatar.userData.stopGesture(); // 歩き出したらやめる
    avatar.userData.animate(walkPhase, Math.min(0.7, speedNow * 0.12));
  }
  if (gestureViewBack !== null && !avatar.userData.gestureActive()) { viewMode = gestureViewBack; gestureViewBack = null; }

  // カメラ
  if (viewMode === 0) {
    camera.position.copy(player);
    camera.quaternion.copy(head.quaternion);
  } else if (isBird()) {
    const f = flatFwd(yaw);
    camera.position.set(player.x - f.x * 120, player.y + 160, player.z - f.z * 120);
    camera.lookAt(player.x, player.y, player.z);
  } else {
    // 3人称・引き: 頭の後ろ上から、顔の向きと同じ方向を見る
    const v = VIEWS[viewMode];
    camTarget.set(player.x, footY + (riding ? riding.mesh.userData.saddleY + 0.9 : 1.5), player.z);
    camDir.set(0, 0, -1).applyQuaternion(head.quaternion);
    if (flying()) {
      // 飛んでいるときは、機首を上げてもカメラがワシの下に回り込まないよう、いつも少し上から見下ろす。
      // 向きの急な変化は、なめらかに追う（画面が大きく揺れないように）
      const y = yawOf(), p = Math.min(euler.setFromQuaternion(head.quaternion).x, -0.2);
      flyCamDir.lerp(new THREE.Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), Math.min(1, dt * 3)).normalize();
      camDir.copy(flyCamDir);
    } else flyCamDir.copy(camDir);
    // 自分からカメラの位置へ 0.5m ずつ確かめ、建物に入る手前で止める
    const full = v.dist * zoom;
    let d = 0.5;
    for (; d <= full; d += 0.5) {
      const k = d / full;
      if (insideBuilding3D(camTarget.x - camDir.x * d, camTarget.y - camDir.y * d + v.lift * zoom * k, camTarget.z - camDir.z * d)) break;
    }
    d = Math.max(0.8, Math.min(full, d - 0.6));
    camera.position.copy(camTarget).addScaledVector(camDir, -d);
    camera.position.y += v.lift * zoom * (d / full);
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(camTarget);
  }

  const now = performance.now();
  if (now - lastHud > 250) {
    updateHud(); updatePhotos(); lastHud = now;
    // 牛に乗る・降りるの案内
    const npc = !riding && quests.nearby(player.x, player.z);
    const near = !riding && !npc && nearestCow();
    rideBtn.classList.toggle("hidden-soft", !riding && !near && !npc);
    setHTML(rideBtn, riding ? icon("land") : npc ? icon("talk") : near ? typeOf(near).icon : icon("cow"));
    setHTML(hintEl, npc ? `${TOUCH ? icon("talk") : "E"}：${escapeHtml(npc.name)}さんに話しかける` : riding
      ? flying() && altitude() > 1 ? `${TOUCH ? icon("land") : "E"}：着陸する（高さ ${Math.round(altitude())}m）` : `${TOUCH ? icon("land") : "E"}：${escapeHtml(nameOf(riding))}から降りる`
      : near ? `${TOUCH ? typeOf(near).icon : "E"}：${escapeHtml(nameOf(near))}に乗る` : "");
  }
  // コンパス: 顔の左右の向き（yaw）だけで決める。上や下を向いても、上空視点でもずれない
  drawMinimap(player.x, player.z, yaw);
  env.update(dt);
  followSun(player.x, heightAt(player.x, player.z), player.z, viewMode === 3 || !!flying());
  if (now - lastShadowScan > 2000) { updateShadows(); lastShadowScan = now; }
  updateLabels();
  updateBeacons();
  veg.update(player.x, player.z);
  net.update(dt);
  quests.update(dt, player.x, player.z, performance.now() / 1000);
  veg.setVisible(!isBird());
  if (now - lastClock > 1000) { updateClock(); renderOnlineList(); lastClock = now; }
  renderer.render(scene, camera);
  window.__dbg?.onFrame?.(dt);
  requestAnimationFrame(tick);
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 動作確認用: URL に ?debug=1 を付けたときだけ、中の値をブラウザのコンソールから触れるようにする
if (new URLSearchParams(location.search).has("debug"))
  window.__dbg = { quests,
    player, head, stick, keys, camera, renderer, scene, sun, net, toXZ, heightAt, groundAt, buildingFootprints, feetY, altitude, yawOf, flying,
    env, setView, toggleRide, setBuddyKind, whistle, callCritters, toggleTour, showDetail,
    get riding() { return riding; }, get tour() { return tour; }, get buddy() { return buddy; }, get cows() { return cows; },
    get followers() { return followers; }, get visibleObs() { return visibleObs; }, get viewMode() { return viewMode; },
    critters, tourStops, // 呼び寄せる動物と、自動遊覧で巡る建物（録画の台本で中身を入れ替える）
    onFrame: null, // 毎フレームの描画のあとに呼ぶ（録画用）
  };

rebuildMarkers();
document.getElementById("loading").textContent =
  `観察 ${allObs.length} 件を表示（位置が非公開・ぼかし済みの ${hiddenCount} 件は除外）`;
// 操作の練習（チュートリアル）
const tutorial = createTutorial({
  touch: TOUCH,
  pos: () => [player.x, player.z],
  yaw: () => yawOf(),
  sneaking: () => sneak,
  detailOpen: () => !detail.hidden,
  running: () => (TOUCH ? autoMove > 0 : runLock || keys.ShiftLeft || keys.ShiftRight),
});
document.getElementById("tut-again").onclick = () => { playBtn.click(); tutorial.start(); };
playBtn.disabled = false;
tick();

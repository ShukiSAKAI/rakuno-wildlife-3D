import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// ---------------------------------------------------------------
// 設定
// ---------------------------------------------------------------
const EYE = 1.6;              // 目の高さ (m)
const WALK = 4.5, RUN = 12;   // 速さ (m/s)
const NEAR_RADIUS = 30;       // 「近くの生き物」に出す範囲 (m)
const DEFAULT_BUILDING_H = 9; // 高さ情報が無い建物の高さ (m)
const ROOF_H = 3.5;           // 屋根だけの建物（ひさし・車寄せ）の屋根の高さ (m)
const PASS_H = 2.2;           // 建物の下がこの高さ以上あいていれば通れる (m)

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
const [obsData, osm, dem, boundary] = await Promise.all(
  ["data/observations.json", "data/osm.json", "data/dem.json", "data/boundary.json"].map((p) => fetch(p).then((r) => r.json()))
);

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

// ---------------------------------------------------------------
// シーン
// ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.id = "scene";
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color("#bcd9ec");
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 150, 900);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 5000);
scene.add(new THREE.HemisphereLight("#eef6ff", "#5b6b45", 1.6));
const sun = new THREE.DirectionalLight("#fff6e0", 1.6);
sun.position.set(-300, 500, 200);
scene.add(sun);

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
  osm.woods.forEach((f) => poly(f.pts, "#4f7a3a"));
  osm.water.forEach((f) => poly(f.pts, "#5d9ccc"));
  osm.waterways.forEach((f) => line(f.pts, "#5d9ccc", Math.max(1, 3 / mpp)));
  const roadW = { primary: 9, secondary: 8, tertiary: 7, residential: 6, service: 4.5, unclassified: 6 };
  osm.roads.forEach((r) => {
    const w = roadW[r.kind] || 2.2;
    line(r.pts, w > 3 ? "#9a9890" : "#c9b48c", Math.max(opts.minLine || 0.5, w / mpp));
  });
  if (opts.buildings) osm.buildings.forEach((b) => poly(b.pts, "#d9d2c3"));
  return { canvas: c, px };
}
const groundTex = new THREE.CanvasTexture(drawMapCanvas(4096).canvas);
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
for (const b of osm.buildings) {
  const pts = b.pts.map(([lon, lat]) => toXZ(lon, lat));
  if (pts.length < 4) continue;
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
  const fp = { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), name: b.name };
  fp.solid = minH < PASS_H; // 下を人が通れる高さがあれば、ぶつからない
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
const insideBuilding = (x, z) =>
  (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some(
    (f) => x > f.minX - 0.3 && x < f.maxX + 0.3 && z > f.minZ - 0.3 && z < f.maxZ + 0.3 && pointInPoly(x, z, f.pts)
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
function rebuildMarkers() {
  visibleObs = allObs.filter((o) => enabled.has(o.group));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  visibleObs.forEach((o, i) => {
    const top = 2.2 + o.stack * 1.0;
    m.makeTranslation(o.x, o.y + top, o.z); balls.setMatrixAt(i, m);
    balls.setColorAt(i, c.set(GROUPS[o.group][1]));
    m.makeScale(1, top, 1).setPosition(o.x, o.y, o.z); poles.setMatrixAt(i, m);
  });
  balls.count = poles.count = visibleObs.length;
  balls.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
  if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
  balls.computeBoundingSphere(); poles.computeBoundingSphere();
  drawMinimapBase();
}

// 絞り込みボタン
const filtersEl = document.getElementById("filters");
const counts = {};
allObs.forEach((o) => (counts[o.group] = (counts[o.group] || 0) + 1));
Object.entries(GROUPS).forEach(([key, [label, color]]) => {
  if (!counts[key]) return;
  const b = document.createElement("button");
  b.innerHTML = `<span class="dot" style="background:${color}"></span>${label} ${counts[key]}`;
  b.onclick = () => {
    enabled.has(key) ? enabled.delete(key) : enabled.add(key);
    b.classList.toggle("off", !enabled.has(key));
    rebuildMarkers();
  };
  filtersEl.append(b);
});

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

const controls = new PointerLockControls(camera, document.body);
const startEl = document.getElementById("start");
const playBtn = document.getElementById("play");
let touchPlaying = false;
function pause() { startEl.classList.remove("hidden"); playBtn.textContent = "散歩をつづける"; }
playBtn.onclick = () => {
  if (TOUCH) { touchPlaying = true; startEl.classList.add("hidden"); }
  else controls.lock();
};
controls.addEventListener("lock", () => startEl.classList.add("hidden"));
controls.addEventListener("unlock", () => { if (!birdView) pause(); });
const isActive = () => controls.isLocked || birdView || touchPlaying;

// スタート地点: 酪農学園本館の前（無ければ範囲中央に最も近い学内の建物）
const named = buildingFootprints.filter((f) => f.name && f.campus);
const startB = named.find((f) => f.name === "酪農学園本館") ||
  (named.length ? named : buildingFootprints).reduce((a, f) => (Math.hypot(f.cx, f.cz) < Math.hypot(a.cx, a.cz) ? f : a));
const player = new THREE.Vector3(startB.cx, 0, startB.maxZ + 8);
if (insideBuilding(player.x, player.z)) player.z += 15;
player.y = heightAt(player.x, player.z) + EYE;
camera.position.copy(player);
camera.lookAt(startB.cx, player.y + 3, startB.cz);
// ?at=緯度,経度 でその場所から始める（場所を指して確認・共有するため）
const at = new URLSearchParams(location.search).get("at")?.split(",").map(Number);
if (at?.length === 2 && at.every(Number.isFinite)) {
  const [ax, az] = toXZ(at[1], at[0]);
  player.set(ax, heightAt(ax, az) + EYE, az);
  camera.position.copy(player);
}

const keys = {};
let vy = 0, birdView = false;
function jump() { if (Math.abs(player.y - (heightAt(player.x, player.z) + EYE)) < 0.05) vy = 5; }
function showNearest() { nearestObs[0] && showDetail(nearestObs[0].o); }
// 上空モードではカメラ姿勢を保つため、通常視点に戻るとき向きを元に戻す
let savedQuat = null;
function toggleBirdView() {
  if (!birdView) savedQuat = camera.quaternion.clone();
  else if (savedQuat) camera.quaternion.copy(savedQuat);
  birdView = !birdView;
}
addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") jump();
  if (e.code === "KeyF") showNearest();
  if (e.code === "KeyM") toggleBirdView();
});
addEventListener("keyup", (e) => (keys[e.code] = false));

// ---- タッチ操作 ----
// 左下のスティックで歩く、画面のほかの所をなぞって見回す、軽くタップした目印の詳細を出す
const stick = { x: 0, y: 0, id: null };
const look = { id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0 };
const euler = new THREE.Euler(0, 0, 0, "YXZ");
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
    if (look.id !== null) return;
    look.id = e.pointerId; look.x = look.sx = e.clientX; look.y = look.sy = e.clientY; look.t = performance.now();
    capture(canvas, e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== look.id || birdView) return;
    const k = 0.005; // 1px あたりの回転 (rad)
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= (e.clientX - look.x) * k;
    euler.x = Math.max(-1.4, Math.min(1.4, euler.x - (e.clientY - look.y) * k));
    camera.quaternion.setFromEuler(euler);
    look.x = e.clientX; look.y = e.clientY;
  });
  const endLook = (e) => {
    if (e.pointerId !== look.id) return;
    look.id = null;
    const tap = performance.now() - look.t < 300 && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 10;
    if (tap && e.type === "pointerup") pickAt(e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", endLook);
  canvas.addEventListener("pointercancel", endLook);

  document.getElementById("t-info").onclick = showNearest;
  document.getElementById("t-jump").onclick = jump;
  document.getElementById("t-bird").onclick = toggleBirdView;
  document.getElementById("t-pause").onclick = () => { touchPlaying = false; pause(); };
}

// 画面中央の目印をクリックで詳細
const ray = new THREE.Raycaster();
addEventListener("mousedown", () => {
  if (!controls.isLocked) return;
  pickAt(innerWidth / 2, innerHeight / 2);
});
// 画面上の点 (px) にある目印の詳細を出す。タッチではタップした所、PC では画面中央
function pickAt(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), camera);
  ray.far = birdView ? 400 : 80;
  const hit = ray.intersectObject(balls)[0];
  if (hit) showDetail(visibleObs[hit.instanceId]);
}

// 詳細パネル
const detail = document.getElementById("detail");
document.getElementById("close").onclick = () => (detail.hidden = true);
function showDetail(o) {
  document.getElementById("d-photo").src = o.photo || "";
  document.getElementById("d-photo").style.display = o.photo ? "" : "none";
  document.getElementById("d-credit").textContent = o.photo
    ? `写真 ${o.photoCredit || ""}`
    : o.photoRestricted ? "写真は撮影者の権利保護のため、iNaturalist でご覧ください" : "";
  document.getElementById("d-name").textContent = o.name;
  document.getElementById("d-sci").textContent = o.sci;
  const grade = { research: "研究用", needs_id: "要同定", casual: "カジュアル" }[o.grade] || o.grade;
  document.getElementById("d-meta").textContent = `${GROUPS[o.group][0]}｜観察日 ${o.date || "不明"}｜${o.user}｜${grade}`;
  document.getElementById("d-link").href = `https://www.inaturalist.org/observations/${o.id}`;
  detail.hidden = false;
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
    ? `<h3>近くの生き物（${TOUCH ? "ⓘ" : "F"} で詳細）</h3><ol>${nearestObs
        .map((e, i) => `<li class="${i ? "" : "first"}"><span style="color:${GROUPS[e.o.group][1]}">●</span> ${e.o.name} <small>${Math.round(e.d)}m</small></li>`)
        .join("")}</ol>`
    : "";
  const b = buildingFootprints
    .filter((f) => f.name && f.campus)
    .map((f) => ({ f, d: Math.hypot(f.cx - player.x, f.cz - player.z) }))
    .sort((a, c) => a.d - c.d)[0];
  hereEl.textContent = b && b.d < 60 ? `📍 ${b.f.name} 付近` : "";
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (isActive()) {
    let speed = keys.ShiftLeft || keys.ShiftRight ? RUN : WALK;
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    right.crossVectors(fwd, camera.up);
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    // スティック: 倒した量で速さが変わり、いちばん端まで倒すと走る
    const sMag = Math.min(1, Math.hypot(stick.x, stick.y));
    if (sMag > 0.15) {
      mx = stick.x; mz = -stick.y;
      speed = sMag > 0.95 ? RUN : WALK * sMag;
    }
    const step = fwd.clone().multiplyScalar(mz).addScaledVector(right, mx);
    if (step.lengthSq() > 0) {
      step.normalize().multiplyScalar(speed * dt);
      // 建物にぶつかったら、通れる方向だけ進む（壁ずり）
      if (!insideBuilding(player.x + step.x, player.z + step.z)) { player.x += step.x; player.z += step.z; }
      else if (!insideBuilding(player.x + step.x, player.z)) player.x += step.x;
      else if (!insideBuilding(player.x, player.z + step.z)) player.z += step.z;
      player.x = Math.max(gx0 + 5, Math.min(gx1 - 5, player.x));
      player.z = Math.max(gz0 + 5, Math.min(gz1 - 5, player.z));
    }
    const ground = heightAt(player.x, player.z) + EYE;
    vy -= 14 * dt; player.y += vy * dt;
    if (player.y < ground) { player.y = ground; vy = 0; }
  }

  if (birdView) {
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    camera.position.set(player.x - fwd.x * 120, player.y + 160, player.z - fwd.z * 120);
    camera.lookAt(player.x, player.y, player.z);
  } else {
    camera.position.copy(player);
  }

  const now = performance.now();
  if (now - lastHud > 250) { updateHud(); lastHud = now; }
  camera.getWorldDirection(fwd);
  drawMinimap(player.x, player.z, Math.atan2(fwd.x, -fwd.z));
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

rebuildMarkers();
document.getElementById("loading").textContent =
  `観察 ${allObs.length} 件を表示（位置が非公開・ぼかし済みの ${hiddenCount} 件は除外）`;
playBtn.disabled = false;
tick();

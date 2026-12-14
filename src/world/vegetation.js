// 牧草地・畑・デントコーン畑・雑草群落・水田の描き分け。
// 区画の形は OSM の土地利用（landuse）に合わせ、種類は data/landcover.json（国土地理院の空中写真を見て
// なぞった区画）から決める（classifyFields）。
// 地面の色・畝の陰影・濃淡は地図テクスチャに描き（paintLandcover）、
// 弧を描く立体草・作物・季節の野花は自分のまわりだけに置いて風で揺らす（createVegetation）。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addGrassSway } from "./look.js";
import { tintPatch, patchAt } from "./ground.js";
import { fieldFrame, spacing, visitPlot } from "./field-layout.js";
import { detailPlant } from "./field-plants.js";

export const LAND_KINDS = {
  pasture: "牧草地",
  field: "畑",
  corn: "デントコーン畑",
  weeds: "雑草群落",
  paddy: "水田",
  bare: "裸地（馬場・運動場）",
  lawn: "芝地",
};

// OSM の landuse から決める種類（空中写真の手がかりが無いとき）。null は塗らない
const FROM_OSM = { farmland: "field", meadow: "pasture", grass: "lawn", farmyard: "bare", greenfield: "weeds", brownfield: "weeds", construction: "bare" };

function inPolyLL(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// OSM の区画ごとに種類を決める。区画の中に点を並べ、空中写真でなぞった区画のどれに入るかを数えて、
// いちばん多い種類（区画の3割以上を占めるとき）にする。足りなければ OSM のタグから決める
export function classifyFields(osmFields, hints) {
  const out = [];
  for (const f of osmFields) {
    const fallback = FROM_OSM[f.kind];
    if (fallback === undefined) continue;
    const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const near = hints.filter((h) => h.pts.some(([x, y]) => x > x0 - 0.002 && x < x1 + 0.002 && y > y0 - 0.002 && y < y1 + 0.002));
    const votes = {};
    let inside = 0;
    const N = 16;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = x0 + (x1 - x0) * (i + 0.5) / N, y = y0 + (y1 - y0) * (j + 0.5) / N;
      if (!inPolyLL(x, y, f.pts)) continue;
      inside++;
      const h = near.find((h) => inPolyLL(x, y, h.pts));
      if (h) votes[h.kind] = (votes[h.kind] || 0) + 1;
    }
    const [best, n] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    out.push({ kind: inside && n / inside >= 0.3 ? best : fallback, pts: f.pts, osm: f.kind });
  }
  return out;
}

// 季節ごとの地面の色（冬は雪）。stripe: [影色, ハイライト色, 間隔(m)]、mottle: 自然な濃淡斑
const GROUND = {
  pasture: { spring: "#7ca753", summer: "#6b9649", autumn: "#a59b58", stripe: ["#35543120", "#e4efb824"], mottle: ["#b7c473", "#527b48"] },
  field: { spring: "#82604a", summer: "#806045", autumn: "#967044", stripe: ["#39221565", "#e9c59d44"], mottle: ["#967454", "#6b4f34"] },
  corn: { spring: "#795b3f", summer: "#6a5039", autumn: "#967047", stripe: ["#35201570", "#deb68838"], mottle: ["#987045", "#493622"] },
  weeds: { spring: "#8cb058", summer: "#769644", autumn: "#a39158", stripe: null, mottle: ["#a0bf68", "#67853c"] },
  paddy: { spring: "#7ca5ba", summer: "#68ab48", autumn: "#cba952", stripe: ["rgba(28,55,40,.14)", "rgba(255,255,255,.16)", 1.6], mottle: ["#95bdd0", "#5d9942"] },
  bare: { spring: "#b4a080", summer: "#b6a382", autumn: "#b09e7e", stripe: null, mottle: ["#c4b292", "#9f8c6c"] },
  lawn: { spring: "#85b65f", summer: "#6ca354", autumn: "#a3a155", stripe: null, mottle: ["#9ecf6a", "#689e44"] },
};
const SNOW = "#edf1f5";

const hash = (a, b) => { const t = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return t - Math.floor(t); };

// 地図テクスチャに区画を塗る（畝の明暗2本ライン＋自然な色ムラ斑で、のっぺり感をなくす）
export function paintLandcover(g, polys, px, mpp, look, toXZ, mppZ) {
  for (let idx = 0; idx < polys.length; idx++) {
    const f = polys[idx];
    const st = GROUND[f.kind];
    if (!st) continue;
    const pts = f.pts.map(([lon, lat]) => px(lon, lat));
    g.save();
    g.beginPath();
    pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fillStyle = look === "winter" ? SNOW : st[look];
    g.fill();

    const winter = look === "winter";
    if (!winter || st.stripe) {
      g.clip();
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const w = maxX - minX, h = maxY - minY;

      // 絵画的なやわらかな色ムラ斑（土や草の自然な濃淡）
      if (!winter && st.mottle && w > 8 && h > 8) {
        const count = Math.min(28, Math.max(5, Math.round((w * h) / 1400)));
        for (let k = 0; k < count; k++) {
          const rx = minX + hash(idx * 31 + k, 1.7) * w;
          const ry = minY + hash(idx * 31 + k, 5.3) * h;
          const rad = Math.max(6, (8 + hash(idx + k, 9.1) * 26) * (f.kind === "pasture" ? 1.5 : 1));
          g.globalAlpha = f.kind === "paddy" && look === "spring" ? 0.16 : 0.11;
          g.fillStyle = st.mottle[k % 2];
          g.beginPath();
          g.ellipse(rx, ry, rad, rad * (0.55 + hash(k, idx) * 0.45), hash(k, 2.3) * Math.PI, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      }

      // 畝・刈り跡の立体的な明暗ライン（溝の影＋山のハイライト）
      if (st.stripe && spacing[f.kind] > Math.max(mpp,mppZ) * 1.45) {
        const { angle } = fieldFrame(f.pts.map(p => toXZ(...p)));
        const pasture = f.kind === "pasture";
        const gap = spacing[f.kind], R = Math.hypot(w*mpp, h*mppZ) + gap;
        g.translate(...pts[0]); g.scale(1/mpp, 1/mppZ); g.rotate(angle);
        const stripe = (offset, width, color, step = gap) => {
          g.strokeStyle = color; g.lineWidth = width; g.beginPath();
          for (let i = -Math.ceil(R/step); i*step <= R; i++) {
            const y = i*step + offset;
            g.moveTo(-R, y); g.lineTo(R, y);
          }
          g.stroke();
        };
        if (winter) {
          stripe(0, gap*.72, pasture ? "#6586ae09" : "#7393b714", gap*3);
          stripe(gap*.58, gap*.45, "#ffffff46", gap*3);
        } else {
          stripe(gap*.5, gap*(pasture ? .48 : .36), st.stripe[0]);
          stripe(gap*.05, gap*(pasture ? .48 : .31), st.stripe[1]);
        }
      }
    }
    g.restore();
  }
}

// ---- 立体の作物・草・季節の野花 ----
const rnd = (a, b) => a + Math.random() * (b - a);

// 葉や茎を描いた高精細テクスチャ（256×256。白〜淡色で描き、季節の色と頂点カラーをかけ合わせる）
function cardTexture(kind) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.lineCap = "round";
  const tone = (lo = 175, hi = 255, warm = 0.92) => {
    const v = Math.round(rnd(lo, hi));
    return `rgb(${v},${v},${Math.round(v * warm)})`;
  };

  if (kind === "corn") {
    // デントコーン: 節のある太い茎＋弓なりに垂れる幅広い葉＋雄穂＋実のふくらみ
    for (const x of [42, 102, 158, 214]) {
      const top = rnd(20, 42);
      const lean = rnd(-10, 10);
      // 茎（下ほど太い）
      g.strokeStyle = tone(185, 225, 0.85); g.lineWidth = 9;
      g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + lean * 0.4, 140, x + lean, top); g.stroke();
      // 茎のハイライト筋
      g.strokeStyle = "rgba(255,255,240,.35)"; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x - 2, 256); g.quadraticCurveTo(x + lean * 0.4 - 2, 140, x + lean - 1, top); g.stroke();
      // 長く弓なりに垂れる葉（左右交互に）
      for (let y = 232, side = 1; y > top + 28; y -= rnd(20, 28), side = -side) {
        const L = rnd(48, 76);
        const sx = x + lean * (1 - (y - top) / (256 - top));
        g.fillStyle = tone(175, 248, 0.88);
        g.beginPath();
        g.moveTo(sx, y + 4);
        g.quadraticCurveTo(sx + side * L * 0.55, y - L * 0.42, sx + side * L, y + L * 0.28);
        g.quadraticCurveTo(sx + side * L * 0.5, y - L * 0.16, sx, y - 4);
        g.closePath();
        g.fill();
        // 中央脈
        g.strokeStyle = "rgba(255,255,235,.45)"; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(sx, y); g.quadraticCurveTo(sx + side * L * 0.52, y - L * 0.3, sx + side * L * 0.92, y + L * 0.22); g.stroke();
      }
      // 雌穂（茎の途中のトウモロコシのふくらみ）
      const ey = rnd(125, 165), es = Math.random() < 0.5 ? -1 : 1;
      g.fillStyle = "rgb(225,230,175)";
      g.beginPath(); g.ellipse(x + es * 9, ey, 6, 14, es * 0.35, 0, Math.PI * 2); g.fill();
      // てっぺんの雄穂
      g.strokeStyle = "rgb(245,230,175)"; g.lineWidth = 2.4;
      for (let k = -3; k <= 3; k++) {
        g.beginPath(); g.moveTo(x + lean, top + 2);
        g.quadraticCurveTo(x + lean + k * 5, top - 10, x + lean + k * 9, top - 18 + Math.abs(k) * 2);
        g.stroke();
      }
    }
  } else if (kind === "crop") {
    // 畑の作物（テンサイ・ジャガイモ・ダイズ風のこんもり茂る丸葉）
    for (let i = 0; i < 42; i++) {
      const bx = rnd(28, 228), by = rnd(145, 248);
      const ang = rnd(-1.1, 1.1), len = rnd(58, 125);
      const ex = bx + Math.sin(ang) * len, ey = by - Math.cos(ang) * len;
      // 葉柄
      g.strokeStyle = tone(165, 210, 0.88); g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(bx, 256); g.quadraticCurveTo(bx + Math.sin(ang) * len * 0.4, by - len * 0.35, ex, ey); g.stroke();
      // 丸みのある幅広い葉
      g.save(); g.translate(ex, ey); g.rotate(ang);
      g.fillStyle = tone(180, 255, 0.90);
      const rw = rnd(16, 26), rh = rnd(22, 34);
      g.beginPath(); g.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(255,255,240,.35)"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, rh * 0.7); g.lineTo(0, -rh * 0.65); g.stroke();
      g.restore();
    }
  } else if (kind === "paddy") {
    // 水田の稲株: 根元から束になって広がり、先にふっくら垂れる稲穂
    for (const cx of [64, 192]) {
      for (let i = 0; i < 24; i++) {
        const spread = rnd(-56, 56), h = rnd(145, 232);
        g.strokeStyle = tone(175, 245, 0.88); g.lineWidth = rnd(2.2, 4.0);
        g.beginPath();
        g.moveTo(cx + rnd(-10, 10), 256);
        g.quadraticCurveTo(cx + spread * 0.5, 256 - h * 0.75, cx + spread * 1.15, 256 - h + Math.abs(spread) * 0.35);
        g.stroke();
        // 稲穂
        if (i % 2 === 0) {
          const tx = cx + spread * 1.15, ty = 256 - h + Math.abs(spread) * 0.35;
          g.fillStyle = "rgb(252,240,192)";
          g.beginPath(); g.ellipse(tx, ty + 6, 4.5, 13, spread * 0.015, 0, Math.PI * 2); g.fill();
        }
      }
    }
  } else {
    // 牧草・雑草: 根元が太く先が細く尖る自然な草葉を扇状にたっぷり描く
    const isWeeds = kind === "weeds";
    const n = isWeeds ? 76 : 96;
    for (let i = 0; i < n; i++) {
      const x = rnd(10, 246);
      const h = isWeeds ? rnd(95, 242) : rnd(125, 244);
      const lean = rnd(-52, 52);
      const bw = rnd(2.8, 6.2);
      g.fillStyle = tone(165, 255, 0.90);
      g.beginPath();
      g.moveTo(x - bw, 256);
      g.quadraticCurveTo(x + lean * 0.32 - bw * 0.45, 256 - h * 0.58, x + lean, 256 - h);
      g.quadraticCurveTo(x + lean * 0.38 + bw * 0.45, 256 - h * 0.56, x + bw, 256);
      g.closePath();
      g.fill();
      // 雑草はススキ風のふわっとした穂を添える
      if (isWeeds && i % 4 === 0) {
        const tx = x + lean, ty = 256 - h;
        g.fillStyle = "rgba(252,246,226,.92)";
        g.beginPath(); g.ellipse(tx, ty + 6, 5, 14, lean * 0.008, 0, Math.PI * 2); g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3枚スター交差＋上に向かってふんわり外へ開く立体草ジオメトリ（根元暗→穂先明の頂点カラー＋上向き法線ブレンド）
function curvedTuft(w, h, bend = 0.16, cards = 3) {
  const parts = [];
  for (let k = 0; k < cards; k++) {
    const a = (k / cards) * Math.PI;
    // 弧と色は高さで決まる。横の中央点は不要で、縦の折れ目は隣の面と共有できる。
    const plane = new THREE.PlaneGeometry(w, h, 1, 3);
    plane.translate(0, h / 2, 0);
    const pos = plane.getAttribute("position");
    const norm = plane.getAttribute("normal");
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const t = Math.max(0, Math.min(1, py / h));
      // 上に行くほど弧を描いてわずかに開き、板の「＋」感を消す
      const arch = bend * h * t * t * (k % 2 === 0 ? 1 : -1);
      const spread = 1 + 0.14 * t;
      pos.setXYZ(i, px * spread, py, pz + arch);
      // 法線を上向き(0,1,0)に7割寄せることで、板の表裏で不自然な暗い切れ目が出ない柔らかな陰影になる
      const nx = norm.getX(i) * 0.3, ny = 0.92, nz = norm.getZ(i) * 0.3;
      const nl = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i, nx / nl, ny / nl, nz / nl);
      // 頂点カラー: 根元は地面になじむ影色(0.62)、穂先は陽を透かす明るい色(1.14)
      const lit = 0.62 + 0.52 * Math.pow(t, 0.85);
      colors[i * 3] = lit;
      colors[i * 3 + 1] = lit * (0.98 + 0.04 * t);
      colors[i * 3 + 2] = lit * 0.94;
    }
    plane.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    plane.rotateY(a);
    parts.push(plane);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

// 芝は交差する板の代わりに、長さの違う7枚の細い葉を曲げて開く。
// 根元は地面と同じ陰、縁は柔らかく光を通す。法線は大きく上へ寄せる。
function lawnTuft() {
  const pos = [], norms = [], colors = [], idx = [];
  for (let j = 0; j < 7; j++) {
    const ang = j * 2.4, x = Math.cos(ang), z = Math.sin(ang);
    const root = .026 + .09 * (j % 4) / 3;
    const width = .017 + .005 * (j % 3);
    const high = .63 + .34 * (j * 5 % 7) / 6;
    const length = root + .073 + .04 * (j % 3);
    const a = pos.length / 3;
    function leaf(f, w, y, shade) {
      pos.push(x*f - z*w,y,z*f + x*w);
      norms.push(x * .16, .986, z * .16);
      colors.push(shade * (.78 + y * .46),shade,shade * (1.12 - y * .5));
    }
    leaf(root, -width, 0, .40);
    leaf(root, width, 0, .43);
    leaf(root + (length-root)*.32, -width*.58, high*.72, .97);
    leaf(root + (length-root)*.32, width*.58, high*.72, 1.14);
    leaf(length, width*.5, high, 1.65);
    idx.push(a,a+1,a+2, a+1,a+3,a+2, a+2,a+3,a+4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norms,3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(idx);
  return geo;
}
// 整数のます目ごとの乱数（0〜1）
const cellHash = (i, j, salt) => {
  let h = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

// 季節の小さな野花クラスター（立体的な3輪の花＋葉）
function createFlowerGeo() {
  const parts = [];
  const prep = (geo, r, g, b) => {
    const ng = geo.index ? geo.toNonIndexed() : geo.clone();
    if (ng.getAttribute("uv")) ng.deleteAttribute("uv");
    ng.computeVertexNormals();
    const n = ng.getAttribute("position").count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cols[i * 3] = r; cols[i * 3 + 1] = g; cols[i * 3 + 2] = b; }
    ng.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return ng;
  };
  const blooms = [
    { x: 0.0, y: 0.34, z: 0.0, s: 1.0 },
    { x: 0.16, y: 0.27, z: 0.12, s: 0.82 },
    { x: -0.15, y: 0.29, z: -0.1, s: 0.88 },
  ];
  for (const b of blooms) {
    // 茎
    const st = new THREE.CylinderGeometry(0.005, 0.009, b.y, 4, 1, true);
    st.translate(b.x, b.y / 2, b.z);
    parts.push(prep(st, 0.38, 0.56, 0.28));
    st.dispose();
    const fl = new THREE.OctahedronGeometry(.023*b.s);
    fl.translate(b.x,b.y+.012,b.z);
    parts.push(prep(fl,1,.65,.19));
    fl.dispose();
    for (let j=0;j<8;j++) {
      const petal = new THREE.OctahedronGeometry(.026*b.s);
      petal.scale(1.23,.4,.68);
      petal.rotateZ(.3+.21*(j%2)); petal.translate(.033*b.s,0,0);
      petal.rotateY(j*Math.PI/4); petal.translate(b.x,b.y+.013,b.z);
      parts.push(prep(petal,1,1,.98));
      petal.dispose();
    }
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

// 植え直した時だけ、畝の並びに沿って連続する株を束ねる。
// 元の位置と色を保持し、見える束が変わった時だけ描画用の配列に詰め直す。
function plantBatches(mesh, reach = 0, lawn = false) {
  const batches = [];
  const p = new THREE.Vector3();
  const size = lawn ? 12 : reach ? 6 : 16;
  const padding = lawn ? new THREE.Vector3(.41,.45,.41) : new THREE.Vector3(1.7,3.5,1.7);
  const matrices = mesh.instanceMatrix.array.slice(0,mesh.count*16);
  const colors = mesh.instanceColor?.array.slice(0,mesh.count*3);
  for (let i = 0; i < mesh.count;) {
    const limit = Math.min(i + size, mesh.count);
    const bounds = new THREE.Box3();
    let end = i;
    for (; end < limit; end++) {
      const offset = end * 16 + 12;
      // 畝の端で折り返すとき、後ろの株を含めた巨大な箱を作らない。
      if (end > i && ((matrices[offset]-p.x)**2 + (matrices[offset+2]-p.z)**2 > 16)) break;
      bounds.expandByPoint(p.fromArray(matrices, offset));
    }
    batches.push({
      bounds: bounds.expandByVector(padding),
      matrices: matrices.subarray(i * 16, end * 16),
      colors: colors?.subarray(i * 3, end * 3),
      visible: true,
    });
    i = end;
  }
  return (frustum, camera) => {
    let changed = false;
    for (const batch of batches) {
      const { bounds } = batch;
      const above = camera.y - bounds.max.y;
      let visible = frustum.intersectsBox(bounds);
      if (visible && reach) {
        const x = Math.max(0, bounds.min.x - camera.x, camera.x - bounds.max.x);
        const z = Math.max(0, bounds.min.z - camera.z, camera.z - bounds.max.z);
        visible = x*x + z*z < reach*reach;
      }
      if (visible && above > 14) {
        // look.js の addGrassSway で全株の大きさがゼロになる場合だけ省く。
        const dx = Math.max(Math.abs(camera.x - bounds.min.x), Math.abs(camera.x - bounds.max.x));
        const dz = Math.max(Math.abs(camera.z - bounds.min.z), Math.abs(camera.z - bounds.max.z));
        visible = above * above < 0.85 ** 2 * (above * above + dx * dx + dz * dz);
      }
      if (visible !== batch.visible) changed = true;
      batch.visible = visible;
    }
    if (!changed) return;
    let count = 0;
    for (const batch of batches) {
      if (!batch.visible) continue;
      mesh.instanceMatrix.array.set(batch.matrices, count * 16);
      if (batch.colors) mesh.instanceColor.array.set(batch.colors, count * 3);
      count += batch.matrices.length / 16;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
      if (!attribute) continue;
      attribute.clearUpdateRanges();
      if (count) {
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  };
}

// 種類ごとの立体: 間隔 (m)、幅・高さ（季節ごと、0なら出さない）、色・揺れ幅
const PLANTS = {
  corn: { tex: "corn", rows: spacing.corn, along: 1.15, w: 1.42, bend: 0.18, sway: 0.16, h: { spring: 0, summer: 2.38, autumn: 2.42 }, color: { summer: "#558642", autumn: "#b1944f" }, max: 36000 },
  field: { tex: "crop", rows: spacing.field, along: 1.13, w: 1.16, bend: 0.15, sway: 0.08, h: { spring: 0.27, summer: 0.64, autumn: 0 }, color: { spring: "#729e47", summer: "#548548" }, max: 33000 },
  pasture: { tex: "grass", grid: 1.32, w: 1.82, bend: 0.16, sway: 0.15, h: { spring: 0.36, summer: 0.53, autumn: 0.38 }, color: { spring: "#80ac50", summer: "#709846", autumn: "#bb9e55" }, max: 33000 },
  weeds: { tex: "weeds", grid: 1.3, w: 1.28, bend: 0.2, sway: 0.18, h: { spring: 0.52, summer: 1.15, autumn: 1.05 }, color: { spring: "#92ba5a", summer: "#7ca04a", autumn: "#b89f64" }, max: 30000 },
  paddy: { tex: "paddy", rows: 0.95, along: 0.95, w: 0.78, bend: 0.14, sway: 0.13, h: { spring: 0.26, summer: 0.82, autumn: 0.96 }, color: { spring: "#88cc56", summer: "#66ab44", autumn: "#deb950" }, max: 30000 },
};

// 上の草や作物を置く種類（芝の草はここには置かない）
export const PLANT_KINDS = Object.keys(PLANTS);

const FLOWER_PALETTE = {
  spring: ["#f7d436", "#f2c629", "#fff8dc", "#f7d436"], // タンポポ中心
  summer: ["#ffffff", "#f6f8f0", "#e694b8", "#ffffff"], // シロツメクサ・アカツメクサ
  autumn: ["#d8c6ee", "#f2eef8", "#e8d6a8", "#cbb2e8"], // エゾノコンギク・秋の野花
};

// greenAt(x, z): その場所の地面の色（線形の [r, g, b]）。芝・草地でなければ null（芝の草を置かない）
// lawn: 芝の草を置く範囲 { radius (m), spacing (m) }。null なら置かない
export function createVegetation({ scene, polys, heightAt, blocked = () => false, blockedLawn = blocked, greenAt = null, lawn = null }) {
  const R = 130;           // 自分のまわり何 m まで立体を置くか
  const MOVE = 35;         // これだけ動いたら置き直す
  const textures = {
    grass: cardTexture("grass"),
    weeds: cardTexture("weeds"),
    paddy: cardTexture("paddy"),
  };
  const areas = polys.filter((f) => PLANTS[f.kind]).map((f) => {
    const xs = f.pts.map((p) => p[0]), zs = f.pts.map((p) => p[1]);
    return { ...f, ...fieldFrame(f.pts), minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });

  const meadows = areas.filter(a => a.kind === "pasture");
  const reach = lawn && lawn.radius < 20 ? 12 : 16;
  const nearPlants = {};
  const meshes = {};
  for (const [kind, p] of Object.entries(PLANTS)) {
    // 遠くから同じ立体の株を置き、足元では株の密度だけを増やす。
    if (["pasture","corn","field"].includes(kind)) {
      nearPlants[kind] = detailPlant(scene, kind, reach, 6000);
      meshes[kind] = detailPlant(scene, kind, 0, p.max);
      continue;
    }
    const mat = new THREE.MeshLambertMaterial({
      map: textures[p.tex],
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    addGrassSway(mat, p.sway);
    const mesh = new THREE.InstancedMesh(curvedTuft(p.w, 1, p.bend, 3), mat, p.max);
    mesh.count = 0; mesh.frustumCulled = false;
    // 草は影を受けるだけにする（何千本もの草が影を落とすと重く、草どうしの影で人や木の影が見えにくくなる）
    mesh.receiveShadow = true; mesh.castShadow = false; mesh.userData.shadowSet = true;
    scene.add(mesh);
    meshes[kind] = mesh;
  }

  nearPlants.stubble = detailPlant(scene, "stubble", reach, 3000);
  // 季節の野花（牧草地・雑草群落に点在）
  const FLOWER_MAX = 4500;
  const flowerMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  addGrassSway(flowerMat, 0.14);
  const flowerMesh = new THREE.InstancedMesh(createFlowerGeo(), flowerMat, FLOWER_MAX);
  flowerMesh.count = 0; flowerMesh.frustumCulled = false;
  flowerMesh.receiveShadow = true; flowerMesh.castShadow = false; flowerMesh.userData.shadowSet = true;
  scene.add(flowerMesh);

  // ---- 芝の短い草（芝地・区分のない緑の所。牧草地などは上の草があるので置かない） ----
  const L = lawn && greenAt ? lawn : null;
  let lawnMesh = null, lawnCull = null, lawnCx = Infinity, lawnCz = Infinity, lawnOn = true;
  if (L) {
    const max = Math.ceil((Math.PI * L.radius * L.radius) / (L.spacing * L.spacing) * 1.05);
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
    addGrassSway(mat, 0.038);
    // カメラから遠い草ほど小さくして消す。消える距離は株ごとに ±35% ばらつかせ、くっきりした輪に見えないようにする。
    // 高い所から見下ろしたときの星形は、addGrassSway の中で消す
    const sway = mat.onBeforeCompile;
    const fadeFrom = (L.radius * 0.38).toFixed(2), fadeTo = (L.radius * 0.7).toFixed(2);
    mat.onBeforeCompile = (shader) => {
      sway(shader);
      shader.vertexShader = shader.vertexShader
        // 風の揺れ（begin_vertex のあと）を足し終えてから縮める。先に縮めると揺れの分だけ葉先が残る
        .replace("#include <project_vertex>", `{
            vec3 lawnBase = vec3(0.0);
            #ifdef USE_INSTANCING
            lawnBase = instanceMatrix[3].xyz;
            #endif
            vec3 toTuft = lawnBase - cameraPosition;
            float jitter = 0.65 + 0.7 * fract(sin(dot(lawnBase.xz, vec2(12.9898, 78.233))) * 43758.5453);
            float keep = 1.0 - smoothstep(${fadeFrom}, ${fadeTo}, length(toTuft) / jitter);
            transformed *= keep;
          }
          #include <project_vertex>`);
    };
    mat.customProgramCacheKey = () => `lawn_${fadeFrom}_${fadeTo}`;
    lawnMesh = new THREE.InstancedMesh(lawnTuft(), mat, max);
    lawnMesh.count = 0; lawnMesh.frustumCulled = false; lawnMesh.receiveShadow = true;
    lawnMesh.castShadow = false; lawnMesh.userData.shadowSet = true;
    scene.add(lawnMesh);
  }
  const lawnRgb = [0, 0, 0];
  function rebuildLawn(px, pz) {
    lawnCx = px; lawnCz = pz;
    lawnCull = null;
    if (look === "winter") { lawnMesh.count = 0; lawnMesh.visible = false; return; }
    const R = L.radius, sp = L.spacing, R2 = R * R;
    const i0 = Math.floor((px - R) / sp), i1 = Math.ceil((px + R) / sp);
    const j0 = Math.floor((pz - R) / sp), j1 = Math.ceil((pz + R) / sp);
    const tall = { spring: 0.145, summer: 0.19, autumn: 0.16 }[look] || 0.16;
    let n = 0;
    for (let i = i0; i <= i1 && n < lawnMesh.instanceMatrix.count; i++) {
      for (let j = j0; j <= j1; j++) {
        const r1 = cellHash(i, j, 1), r2 = cellHash(i, j, 2), r3 = cellHash(i, j, 3);
        const x = (i + r1) * sp, z = (j + r2) * sp;
        if ((x - px) ** 2 + (z - pz) ** 2 > R2 || blockedLawn(x, z)) continue;
        const g = greenAt(x, z);
        if (!g) continue;
        lawnRgb[0] = g[0]; lawnRgb[1] = g[1]; lawnRgb[2] = g[2];
        tintPatch(lawnRgb, x, z);
        const v = 0.82 + r3 * 0.34;
        cTmp.setRGB(lawnRgb[0] * v, lawnRgb[1] * v, lawnRgb[2] * v);
        const k = 0.60 + r3 * 0.64;
        m.compose(pos.set(x, heightAt(x, z) - 0.02, z), q.setFromAxisAngle(up, r1 * 6.283), s.set(k, tall * (.45 + r2 * .94), k));
        lawnMesh.setMatrixAt(n, m);
        lawnMesh.setColorAt(n, cTmp);
        if (++n >= lawnMesh.instanceMatrix.count) break;
      }
    }
    lawnMesh.count = n;
    lawnMesh.instanceMatrix.clearUpdateRanges();
    lawnMesh.instanceColor?.clearUpdateRanges();
    lawnMesh.instanceMatrix.needsUpdate = true;
    if (lawnMesh.instanceColor) lawnMesh.instanceColor.needsUpdate = true;
    lawnMesh.visible = lawnOn && n > 0;
    if (n) lawnCull = plantBatches(lawnMesh, L.radius * .95, true);
  }

  const inPoly = (x, z, pts) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i], [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };

  let cx = Infinity, cz = Infinity, look = "summer";
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cTmp = new THREE.Color(), baseCol = new THREE.Color();

  let batches = [], detailBatches = [];
  let detailX = Infinity, detailZ = Infinity;
  const nearby = (a,x,z,r) => !(a.maxX < x-r || a.minX > x+r || a.maxZ < z-r || a.minZ > z+r);
  function rebuildDetail(px,pz) {
    detailX=px; detailZ=pz;
    const radius = reach + 7;
    for (const mesh of Object.values(nearPlants)) mesh.count=0;
    for (const a of areas) {
      if (!nearPlants[a.kind] || !nearby(a,px,pz,radius)) continue;
      const pasture = a.kind === "pasture", p = PLANTS[a.kind];
      const snow = look === "winter", cut = snow || (a.kind === "field" && look === "autumn");
      if (!cut && !p.h[look]) continue;
      const mesh = cut ? nearPlants.stubble : nearPlants[a.kind];
      const rowGap = pasture ? (snow ? 1.18 : .62) : p.rows;
      const step = cut ? .92 : pasture ? .62 : a.kind === "corn" ? .49 : .64;
      baseCol.set(cut ? (snow ? "#ac9467" : "#bb9655") : p.color[look]);
      visitPlot(a,px,pz,radius,rowGap,step,(x,z,row,i) => {
        if (mesh.count >= mesh.instanceMatrix.count) return;
        const r = cellHash(i,row,36), t = cellHash(i,row,71), k = cellHash(i,row,23);
        if (snow && r < (pasture ? .96 : .87)) return;
        const across = (r-.5) * (pasture ? rowGap : .09), along = (t-.5)*step*(pasture ? 1 : .35);
        x += along*a.cos - across*a.sin;
        z += along*a.sin + across*a.cos;
        if (!inPoly(x,z,a.pts) || blocked(x,z)) return;
        const patch = patchAt(x,z);
        const height = cut ? (snow ? .11 : .2) : p.h[look];
        const h = height*(.81+.35*k)*(pasture ? 1.36-.8*patch : 1);
        const size = (.84+.28*t)*(look === "spring" && !pasture ? .61 : 1);
        const rot = pasture ? r*6.28 : -a.angle+(t-.5)*1.8;
        m.compose(pos.set(x,heightAt(x,z)-.018,z),q.setFromAxisAngle(up,rot),s.set(size,h,size));
        const n = mesh.count++;
        mesh.setMatrixAt(n,m);
        cTmp.copy(baseCol).multiplyScalar((pasture && !snow ? .66 : .78)+.36*r);
        cTmp.r *= .78+.48*patch;
        mesh.setColorAt(n,cTmp);
      });
    }
    for (const mesh of Object.values(nearPlants)) {
      mesh.visible = mesh.count > 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    detailBatches = Object.values(nearPlants).filter(mesh => mesh.count).map(mesh => plantBatches(mesh, reach));
  }
  function rebuild(px, pz) {
    cx = px; cz = pz;
    const counts = {};
    for (const kind of Object.keys(PLANTS)) counts[kind] = 0;
    let flowerCount = 0;
    const palette = FLOWER_PALETTE[look] || null;

    for (const a of areas) {
      const p = PLANTS[a.kind], h = p.h[look];
      if (!h || a.maxX < px - R || a.minX > px + R || a.maxZ < pz - R || a.minZ > pz + R) continue;
      const mesh = meshes[a.kind];
      const colHex = p.color[look];
      if (colHex) baseCol.set(colHex);
      const du = p.rows || p.grid, dv = p.along || p.grid;
      visitPlot(a,px,pz,R,du,dv,(x,z,row,i) => {
          if (counts[a.kind] >= p.max) return;
          const r1 = cellHash(i,row,4), r2 = cellHash(i,row,7), r3 = cellHash(i,row,9);
          if (p.grid) { x += (r1 - 0.5) * p.grid; z += (r2 - 0.5) * p.grid; }
          if (x < a.minX || x > a.maxX || z < a.minZ || z > a.maxZ) return;
          if (!inPoly(x, z, a.pts) || blocked(x, z)) return;

          const y = heightAt(x, z) - 0.05;
          const k = 0.82 + r3 * 0.38;
          const idx = counts[a.kind]++;
          m.compose(
            pos.set(x, y, z),
            q.setFromAxisAngle(up, p.rows ? -a.angle + (r1 - 0.5) * 0.55 : r1 * Math.PI * 2),
            s.set(k, h * (0.82 + r2 * 0.36), k),
          );
          mesh.setMatrixAt(idx, m);
          // 株ごとにほんのり明度・色味のゆらぎを付けて絵画的な奥行きを出す
          if (colHex) {
            const tint = 0.86 + r2 * 0.26;
            cTmp.copy(baseCol).multiplyScalar(nearPlants[a.kind] ? tint*.84 : tint);
            mesh.setColorAt(idx, cTmp);
          }

          // 牧草地・雑草群落のところどころに季節の野花を咲かせる
          if (palette && (a.kind === "pasture" || a.kind === "weeds") && flowerCount < FLOWER_MAX && r3 > 0.95 && (x-px)**2+(z-pz)**2 < 75**2) {
            const fs = (0.72 + r1 * 0.45) * (a.kind === "weeds" ? 1.2 : 1.0);
            m.compose(
              pos.set(x + (r1 - 0.5) * 0.5, y + 0.02, z + (r2 - 0.5) * 0.5),
              q.setFromAxisAngle(up, r2 * Math.PI * 2),
              s.set(fs, fs, fs),
            );
            flowerMesh.setMatrixAt(flowerCount, m);
            flowerMesh.setColorAt(flowerCount, cTmp.set(palette[Math.floor(r1 * palette.length)]));
            flowerCount++;
          }
      });
    }

    for (const [kind, mesh] of Object.entries(meshes)) {
      mesh.count = counts[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = mesh.count > 0;
    }
    flowerMesh.count = flowerCount;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    flowerMesh.visible = flowerCount > 0;
    const plants = [...Object.values(meshes), flowerMesh];
    for (const mesh of plants) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceColor?.clearUpdateRanges();
    }
    batches = plants.filter(mesh => mesh.count).map(mesh => plantBatches(mesh));
  }

  return {
    meadowAt(x,z) {
      return meadows.some(a => nearby(a,x,z,0) && inPoly(x,z,a.pts)) && !blocked(x,z);
    },
    cull(frustum, camera) {
      if (lawnOn) lawnCull?.(frustum, camera);
      if (lawnOn) for (const update of batches) update(frustum, camera);
      if (lawnOn) for (const update of detailBatches) update(frustum, camera);
    },
    setSeason(l) { look = l; cx = cz = detailX = detailZ = lawnCx = lawnCz = Infinity; },
    update(px, pz, camera) {
      if (Math.hypot(px - cx, pz - cz) > MOVE) rebuild(px, pz);
      if (lawnOn && Math.hypot(camera.x-detailX,camera.z-detailZ) > 5) rebuildDetail(camera.x,camera.z);
      if (lawnMesh) {
        // 隠しているあいだ（鳥になって飛ぶときなど）は置き直さず、また見せるときに置き直す
        if (!lawnOn) lawnCx = lawnCz = Infinity;
        else if (Math.hypot(px - lawnCx, pz - lawnCz) > L.move) rebuildLawn(px, pz);
      }
    },
    setVisible(v) {
      lawnOn = v;
      if (lawnMesh) lawnMesh.visible = v && lawnMesh.count > 0;
      for (const mesh of Object.values(meshes)) mesh.visible = v && mesh.count > 0;
      for (const mesh of Object.values(nearPlants)) mesh.visible = v && mesh.count > 0;
      flowerMesh.visible = v && flowerMesh.count > 0;
    },
  };
}

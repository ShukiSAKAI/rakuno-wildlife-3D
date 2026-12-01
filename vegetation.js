// 牧草地・畑・デントコーン畑・雑草群落・水田の描き分け。
// 区画の形は OSM の土地利用（landuse）に合わせ、種類は data/landcover.json（国土地理院の空中写真を見て
// なぞった区画）から決める（classifyFields）。
// 地面の色と筋は地図テクスチャに描き（paintLandcover）、作物や草の立体は自分のまわりだけに置く（createVegetation）。
import * as THREE from "three";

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

// 季節ごとの地面の色（冬は雪）。stripe: 畝や刈り跡の筋の色と間隔 (m)
const GROUND = {
  pasture: { spring: "#8cc455", summer: "#6fae45", autumn: "#97a64c", stripe: ["rgba(255,255,255,.10)", 6] },
  field: { spring: "#8b6c4c", summer: "#7da447", autumn: "#b39a5c", stripe: ["rgba(60,40,20,.22)", 2] },
  corn: { spring: "#7d5f42", summer: "#55803a", autumn: "#a99459", stripe: ["rgba(40,30,15,.25)", 1.5] },
  weeds: { spring: "#91b05a", summer: "#7b9a46", autumn: "#a6975d", stripe: null },
  paddy: { spring: "#7ea6b8", summer: "#6aae4a", autumn: "#cdb05a", stripe: ["rgba(255,255,255,.12)", 1.5] },
  bare: { spring: "#b6a484", summer: "#b8a585", autumn: "#b3a283", stripe: null },
  lawn: { spring: "#8fc25a", summer: "#7db552", autumn: "#9aab5a", stripe: null },
};
const SNOW = "#eef1f4";

// 区画のいちばん長い辺の向き（畝の向き）
function mainAngle(pts) {
  let best = 0, ang = 0;
  pts.forEach(([x0, z0], i) => {
    const [x1, z1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L > best) { best = L; ang = Math.atan2(z1 - z0, x1 - x0); }
  });
  return ang;
}

// 地図テクスチャに区画を塗る。px: 経緯度 → キャンバスの点、mpp: 1px あたりの m、look: 季節
export function paintLandcover(g, polys, px, mpp, look) {
  for (const f of polys) {
    const st = GROUND[f.kind];
    if (!st) continue;
    const pts = f.pts.map(([lon, lat]) => px(lon, lat));
    g.save();
    g.beginPath();
    pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fillStyle = look === "winter" ? SNOW : st[look];
    g.fill();
    if (st.stripe && look !== "winter") {
      // 筋は区画の長い辺に沿わせる
      g.clip();
      const ang = mainAngle(pts), [c, gap] = st.stripe, step = Math.max(2, gap / mpp);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      g.translate(cx, cy); g.rotate(ang);
      g.strokeStyle = c; g.lineWidth = Math.max(1, step * 0.4);
      g.beginPath();
      for (let y = -R; y < R; y += step) { g.moveTo(-R, y); g.lineTo(R, y); }
      g.stroke();
    }
    g.restore();
  }
}

// ---- 立体の作物と草 ----
const rnd = (a, b) => a + Math.random() * (b - a);
const hash = (a, b) => { const t = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return t - Math.floor(t); };

// 葉や茎を描いた、透明な部分のあるテクスチャ（白っぽく描き、季節の色をかけ合わせる）
function cardTexture(kind) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const g = c.getContext("2d");
  g.lineCap = "round";
  const shade = () => { const v = Math.round(rnd(170, 255)); return `rgb(${v},${v},${Math.round(v * 0.9)})`; };
  if (kind === "corn") {
    // トウモロコシ: 太い茎に、弓なりに垂れる長い葉。てっぺんに雄穂
    for (const x of [22, 52, 82, 108]) {
      const top = rnd(14, 34);
      g.strokeStyle = shade(); g.lineWidth = 5;
      g.beginPath(); g.moveTo(x, 256); g.lineTo(x + rnd(-4, 4), top); g.stroke();
      for (let y = 230; y > top + 30; y -= rnd(22, 32)) {
        const s = Math.random() < 0.5 ? -1 : 1, L = rnd(28, 46);
        g.strokeStyle = shade(); g.lineWidth = 5;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * L * 0.6, y - L * 0.5, x + s * L, y + L * 0.25); g.stroke();
      }
      g.strokeStyle = "rgb(235,220,170)"; g.lineWidth = 2; // 雄穂
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + k * 5, top - 12); g.stroke(); }
    }
  } else {
    // 草: 細い葉をたくさん。雑草は丈がばらつき、穂を少し付ける
    const n = kind === "weeds" ? 46 : 60;
    for (let i = 0; i < n; i++) {
      const x = rnd(6, 122), h = kind === "weeds" ? rnd(90, 250) : rnd(140, 250), lean = rnd(-28, 28);
      g.strokeStyle = shade(); g.lineWidth = rnd(1.5, 3.5);
      g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h); g.stroke();
      if (kind === "weeds" && Math.random() < 0.25) {
        g.fillStyle = "rgb(250,245,225)"; g.beginPath(); g.ellipse(x + lean, 256 - h, 3, 8, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 十字に組んだ2枚の板（根元が原点）
function crossCards(w, h) {
  const a = new THREE.PlaneGeometry(w, h); a.translate(0, h / 2, 0);
  const b = a.clone(); b.rotateY(Math.PI / 2);
  const geo = new THREE.BufferGeometry();
  const merge = (attr) => { const x = a.getAttribute(attr), y = b.getAttribute(attr); const arr = new Float32Array(x.array.length + y.array.length); arr.set(x.array); arr.set(y.array, x.array.length); return new THREE.BufferAttribute(arr, x.itemSize); };
  geo.setAttribute("position", merge("position"));
  geo.setAttribute("normal", merge("normal"));
  geo.setAttribute("uv", merge("uv"));
  const ia = a.index.array, n = a.getAttribute("position").count;
  geo.setIndex([...ia, ...Array.from(ia, (i) => i + n)]);
  return geo;
}

// 種類ごとの立体: 間隔 (m)、板の幅と高さ（季節ごと、0 なら出さない）、色
const PLANTS = {
  corn: { tex: "corn", rows: 1.5, along: 1.1, w: 1.5, h: { spring: 0, summer: 2.6, autumn: 2.6 }, color: { summer: "#5f9a3e", autumn: "#c4a96a" }, max: 40000 },
  field: { tex: "grass", rows: 1.6, along: 1.4, w: 1.2, h: { spring: 0.25, summer: 0.6, autumn: 0 }, color: { spring: "#8fcf5a", summer: "#6fa848" }, max: 30000 },
  pasture: { tex: "grass", grid: 1.7, w: 1.1, h: { spring: 0.3, summer: 0.4, autumn: 0.3 }, color: { spring: "#8ccf52", summer: "#72b047", autumn: "#a8ad5a" }, max: 30000 },
  weeds: { tex: "weeds", grid: 1.3, w: 1.2, h: { spring: 0.5, summer: 1.1, autumn: 1.0 }, color: { spring: "#94bb5c", summer: "#7fa04a", autumn: "#b59c62" }, max: 30000 },
  paddy: { tex: "grass", rows: 0.9, along: 0.9, w: 0.7, h: { spring: 0.25, summer: 0.8, autumn: 0.95 }, color: { spring: "#8fcf5a", summer: "#69ad45", autumn: "#d9b955" }, max: 30000 },
};

export function createVegetation({ scene, polys, heightAt, blocked = () => false }) {
  const R = 130;           // 自分のまわり何 m まで立体を置くか
  const MOVE = 35;         // これだけ動いたら置き直す
  const textures = { corn: cardTexture("corn"), grass: cardTexture("grass"), weeds: cardTexture("weeds") };
  const areas = polys.filter((f) => PLANTS[f.kind]).map((f) => {
    const xs = f.pts.map((p) => p[0]), zs = f.pts.map((p) => p[1]);
    return { ...f, ang: mainAngle(f.pts), minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  const meshes = {};
  for (const [kind, p] of Object.entries(PLANTS)) {
    const mat = new THREE.MeshLambertMaterial({ map: textures[p.tex], alphaTest: 0.5, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(crossCards(p.w, 1), mat, p.max);
    mesh.count = 0; mesh.frustumCulled = false;
    scene.add(mesh);
    meshes[kind] = mesh;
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

  function rebuild(px, pz) {
    cx = px; cz = pz;
    const counts = {};
    for (const kind of Object.keys(PLANTS)) counts[kind] = 0;
    for (const a of areas) {
      const p = PLANTS[a.kind], h = p.h[look];
      if (!h || a.maxX < px - R || a.minX > px + R || a.maxZ < pz - R || a.minZ > pz + R) continue;
      const mesh = meshes[a.kind];
      // 区画の向きに合わせた格子（畝）の上に置く。格子の間隔は種類ごと
      const du = p.rows || p.grid, dv = p.along || p.grid;
      const cos = Math.cos(a.ang), sin = Math.sin(a.ang);
      for (let u = -R; u <= R; u += du) {
        for (let v = -R; v <= R; v += dv) {
          if (counts[a.kind] >= p.max) break;
          // 格子は区画の向きに回し、自分の位置にそろえる（歩いても畝がずれないよう、世界の原点を基準に丸める）
          const gu = Math.round((px * cos + pz * sin) / dv) * dv + v;
          const gv = Math.round((-px * sin + pz * cos) / du) * du + u;
          let x = gu * cos - gv * sin, z = gu * sin + gv * cos;
          // ゆらぎは場所で決まる乱数にする（置き直しても同じ所に同じ形で生える）
          const r1 = hash(gu, gv), r2 = hash(gv, gu), r3 = hash(gu + 7.1, gv - 3.3);
          if (p.grid) { x += (r1 - 0.5) * p.grid; z += (r2 - 0.5) * p.grid; }
          if (x < a.minX || x > a.maxX || z < a.minZ || z > a.maxZ) continue;
          if ((x - px) ** 2 + (z - pz) ** 2 > R * R || !inPoly(x, z, a.pts) || blocked(x, z)) continue; // 道・建物・林・水の上には置かない
          const k = 0.8 + r3 * 0.4;
          m.compose(pos.set(x, heightAt(x, z) - 0.05, z), q.setFromAxisAngle(up, p.rows ? -a.ang + (r1 - 0.5) * 0.6 : r1 * Math.PI), s.set(k, h * (0.85 + r2 * 0.3), k));
          mesh.setMatrixAt(counts[a.kind]++, m);
        }
      }
    }
    for (const [kind, mesh] of Object.entries(meshes)) {
      mesh.count = counts[kind];
      mesh.instanceMatrix.needsUpdate = true;
      const col = PLANTS[kind].color[look];
      if (col) mesh.material.color.set(col);
      mesh.visible = mesh.count > 0;
    }
  }

  return {
    // 季節（spring / summer / autumn / winter）。冬は雪で何も出さない
    setSeason(l) { look = l; cx = cz = Infinity; }, // 次の update で置き直す
    update(px, pz) { if (Math.hypot(px - cx, pz - cz) > MOVE) rebuild(px, pz); },
    // 上空から見ると置いた範囲の境目（円）が目立つので、そのときは隠す
    setVisible(v) { for (const mesh of Object.values(meshes)) mesh.visible = v && mesh.count > 0; },
  };
}

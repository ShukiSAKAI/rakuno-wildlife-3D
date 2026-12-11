// 北海道らしい混交林（トドマツ・広葉樹・シラカンバ）と、白樺並木・ライラックの3Dジオメトリ。
// 「やわらかい絵本調の色・光」と「北海道の自然の実在感」を両立し、
// すべて InstancedMesh＋ジオメトリ結合でスマホでも軽く描画する。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addLeafSway } from "./look.js";

const UP = new THREE.Vector3(0, 1, 0);
const rnd = (a, b) => a + Math.random() * (b - a);

// 再現性のある簡易乱数（木ごとの形状づくり用）
function seeded(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ジオメトリ結合前の正規化（非インデックス化＋UV除去可＋頂点カラー付与）
function prepGeo(geo, colorFn, keepUv = false) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!keepUv && g.getAttribute("uv")) g.deleteAttribute("uv");
  g.computeVertexNormals();
  const pos = g.getAttribute("position");
  const norm = g.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getX(i), norm.getY(i), norm.getZ(i), c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

// 2点間を結ぶテーパー枝ジオメトリ
function branchSeg(from, to, r0, r1, segs = 5) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, segs, 1, false);
  geo.translate(0, len / 2, 0);
  geo.applyMatrix4(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1)));
  return geo;
}

// 根張りとしなりのある幹（多段シリンダー）
function curvedTrunk(height, rBase, rTop, segs = 7, rings = 6, bendX = 0.25, bendZ = 0.15, keepUv = false) {
  const geo = new THREE.CylinderGeometry(rTop, rBase, height, segs, rings, false);
  geo.translate(0, height / 2, 0);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / height));
    // 根元の張り出し（下20%でふんわり広がる）
    const flare = 1 + 0.38 * Math.pow(Math.max(0, 1 - t / 0.22), 2);
    // 自然なしなり（S字気味にわずかに曲がる）
    const sx = Math.sin(t * Math.PI * 0.9) * bendX + t * t * bendX * 0.35;
    const sz = Math.sin(t * Math.PI * 1.1) * bendZ;
    pos.setXYZ(i, pos.getX(i) * flare + sx, y, pos.getZ(i) * flare + sz);
  }
  geo.computeVertexNormals();
  if (!keepUv && geo.getAttribute("uv")) geo.deleteAttribute("uv");
  return geo;
}

// 有機的に少し歪ませた葉のかたまり（絵画的なボリューム）
function foliageBlob(radius, detail, sx, sy, sz, cx, cy, cz, rand) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute("position");
  const ph1 = rand() * 6.28, ph2 = rand() * 6.28;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.14 * Math.sin(x * 2.1 + ph1) * Math.cos(z * 2.1 + ph2) + 0.08 * Math.sin(y * 3.0 + ph1);
    pos.setXYZ(i, x * sx * n + cx, y * sy * n + cy, z * sz * n + cz);
  }
  geo.computeVertexNormals();
  return geo;
}

// 絵画的な広葉樹の葉クラスターテクスチャ（空に透ける繊細な葉の輪郭）
function makeFoliageClusterTexture(kind = "broad") {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const rand = seeded(kind === "birch" ? 707 : 606);
  const count = kind === "birch" ? 130 : 105;
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rand(), 0.62) * 102;
    const a = rand() * Math.PI * 2;
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * 0.94;
    const size = kind === "birch" ? 9 + rand() * 8 : 13 + rand() * 12;
    const v = Math.round(170 + (1 - r / 115) * 45 + rand() * 40);
    const bright = Math.min(255, v);
    g.save();
    g.translate(x, y);
    g.rotate(rand() * Math.PI * 2);
    g.fillStyle = `rgb(${bright},${bright},${Math.round(bright * 0.94)})`;
    g.beginPath();
    if (kind === "birch") {
      g.moveTo(0, -size);
      g.quadraticCurveTo(size * 0.72, -size * 0.1, size * 0.42, size * 0.56);
      g.quadraticCurveTo(0, size * 0.78, -size * 0.42, size * 0.56);
      g.quadraticCurveTo(-size * 0.72, -size * 0.1, 0, -size);
    } else {
      // ふっくら丸みのある広葉樹の葉（絵本調のやわらかいシルエット）
      g.ellipse(0, 0, size * 0.68, size * 0.95, 0, 0, Math.PI * 2);
    }
    g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 透過葉クラスターカードを球殻状に重ね、球面法線＋上下内外の陰影を付けた樹冠ジオメトリ
// （スタンフォード大シミュレーター等で使われる「空に透ける繊細な木の輪郭」と「絵画的な丸い光回り」を両立）
function leafClusterCrown(blobs, yCenter, yMin, ySpan, rand) {
  const cards = [];
  for (const [cx, cy, cz, size] of blobs) {
    for (let k = 0; k < 3; k++) {
      const pl = new THREE.PlaneGeometry(size, size * (0.86 + rand() * 0.22));
      pl.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler((rand() - 0.5) * 0.9, (k / 3) * Math.PI + (rand() - 0.5) * 0.45, (rand() - 0.5) * 0.5),
      ));
      pl.translate(cx + (rand() - 0.5) * 0.35, cy + (rand() - 0.5) * 0.3, cz + (rand() - 0.5) * 0.35);
      const ng = pl.toNonIndexed();
      const pos = ng.getAttribute("position");
      const norm = ng.getAttribute("normal");
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        // 球面法線: 樹冠の中心から外側＋やや上向きへ法線をそろえ、板の継ぎ目の暗さを消す
        let nx = px, ny = (py - yCenter) + 1.1, nz = pz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        norm.setXYZ(i, nx, ny, nz);
        // 頂点カラー: 木陰（下・内側）を深く、陽だまり（上・外側）を明るく
        const hNorm = Math.max(0, Math.min(1, (py - yMin) / ySpan));
        const rad = Math.min(1, Math.hypot(px, py - yCenter, pz) / 3.8);
        const lit = 0.58 + 0.32 * hNorm + 0.16 * rad;
        colors[i * 3] = lit;
        colors[i * 3 + 1] = lit;
        colors[i * 3 + 2] = lit * 0.96;
      }
      ng.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      cards.push(ng);
      pl.dispose();
    }
  }
  const merged = mergeGeometries(cards);
  cards.forEach((g) => g.dispose());
  return merged;
}

// ===============================================================
// 1. 北海道の混交林（トドマツ・広葉樹・シラカンバ）
// ===============================================================
export function createForest({ scene, osm, toXZ, heightAt, pointInPoly, insideBuilding }) {
  const spots = [];
  const MAX_TREES = 9000;
  const woods = osm.woods.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat)));
  const areas = woods.map((p) => {
    let a = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
    return Math.abs(a / 2);
  });
  const total = areas.reduce((s, a) => s + a, 0) || 1;
  const density = Math.min(1 / 62, MAX_TREES / total);
  woods.forEach((p, k) => {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.round(areas[k] * density);
    for (let tries = 0, made = 0; made < n && tries < n * 4; tries++) {
      const x = ax + Math.random() * (bx - ax), z = az + Math.random() * (bz - az);
      if (pointInPoly(x, z, p) && !insideBuilding(x, z)) { spots.push([x, z]); made++; }
    }
  });

  // 3樹種に振り分け（トドマツ45%・広葉樹40%・シラカンバ15%）
  const coniferPts = [], broadPts = [], birchPts = [];
  for (const pt of spots) {
    const r = Math.random();
    if (r < 0.45) coniferPts.push(pt);
    else if (r < 0.85) broadPts.push(pt);
    else birchPts.push(pt);
  }

  // ---- ① トドマツ・エゾマツ（4段重ねの針葉樹＋冬の雪冠） ----
  const conifer = (() => {
    const rand = seeded(101);
    const trunk = prepGeo(curvedTrunk(4.8, 0.32, 0.14, 6, 4, 0.08, 0.05), (x, y, z, nx, ny, nz, c) => {
      const t = Math.min(1, y / 4.8);
      c.setRGB(0.26 + t * 0.09, 0.2 + t * 0.07, 0.15 + t * 0.05);
    });
    const tiers = [
      { y: 3.1, h: 3.6, r: 2.65 },
      { y: 5.2, h: 3.4, r: 2.25 },
      { y: 7.2, h: 3.1, r: 1.75 },
      { y: 9.0, h: 2.8, r: 1.18 },
    ];
    const crownParts = [], snowParts = [];
    for (const ti of tiers) {
      const g = new THREE.ConeGeometry(ti.r, ti.h, 8, 2);
      g.translate(0, ti.y + ti.h / 2, 0);
      // 枝先にわずかな不規則さ（自然の揺らぎ）を付ける
      const pos = g.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i), px = pos.getX(i), pz = pos.getZ(i);
        const rad = Math.hypot(px, pz);
        if (rad > 0.2) {
          const ang = Math.atan2(pz, px);
          const wave = 1 + 0.1 * Math.sin(ang * 4 + ti.y) + (rand() - 0.5) * 0.06;
          const droop = py < ti.y + ti.h * 0.35 ? -0.25 : 0;
          pos.setXYZ(i, px * wave, py + droop, pz * wave);
        }
      }
      crownParts.push(prepGeo(g, (x, y, z, nx, ny, nz, c) => {
        const hNorm = Math.max(0, Math.min(1, (y - 2.6) / 9.2));
        const lit = 0.58 + 0.34 * hNorm + 0.14 * Math.max(0, ny);
        c.setRGB(lit * 0.92, lit, lit * 0.94);
      }));
      // 冬の雪冠（各段の上半分にふんわり乗る）
      const sg = new THREE.ConeGeometry(ti.r * 0.78, ti.h * 0.56, 8, 1);
      sg.translate(0, ti.y + ti.h * 0.76, 0);
      snowParts.push(prepGeo(sg, (x, y, z, nx, ny, nz, c) => {
        const l = 0.88 + 0.12 * Math.max(0, ny);
        c.setRGB(l * 0.95, l * 0.97, l);
      }));
    }
    const crownGeo = mergeGeometries(crownParts);
    const snowGeo = mergeGeometries(snowParts);
    crownParts.forEach((g) => g.dispose());
    snowParts.forEach((g) => g.dispose());

    const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const crownMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    addLeafSway(crownMat, 0.035);
    const snowMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    addLeafSway(snowMat, 0.035);

    const trunks = new THREE.InstancedMesh(trunk, trunkMat, coniferPts.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, coniferPts.length);
    const snows = new THREE.InstancedMesh(snowGeo, snowMat, coniferPts.length);
    const shades = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    coniferPts.forEach(([x, z], i) => {
      const k = rnd(0.72, 1.32);
      pos.set(x, heightAt(x, z) - 0.25, z);
      s.set(k, k * rnd(0.88, 1.24), k);
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      snows.setMatrixAt(i, m);
      shades.push([rnd(-0.025, 0.025), rnd(0.84, 1.14)]);
    });
    scene.add(trunks, crowns, snows);
    return { crowns, snows, shades };
  })();

  // ---- ② ミズナラ・イタヤカエデ（枝分かれする広葉樹＋空に透ける繊細な透過葉クラスター） ----
  const broadleaf = (() => {
    const rand = seeded(202);
    const trunkParts = [
      curvedTrunk(4.6, 0.34, 0.18, 6, 4, 0.22, -0.14),
      branchSeg(new THREE.Vector3(0.08, 3.6, -0.05), new THREE.Vector3(1.65, 6.4, 0.9), 0.15, 0.055, 5),
      branchSeg(new THREE.Vector3(0.05, 3.9, -0.05), new THREE.Vector3(-1.55, 6.6, 0.6), 0.14, 0.055, 5),
      branchSeg(new THREE.Vector3(0.05, 4.1, -0.08), new THREE.Vector3(0.2, 6.9, -1.55), 0.13, 0.05, 5),
      branchSeg(new THREE.Vector3(0.02, 4.3, -0.05), new THREE.Vector3(-0.2, 7.8, 0.1), 0.12, 0.045, 5),
      branchSeg(new THREE.Vector3(0.85, 5.1, 0.45), new THREE.Vector3(2.2, 7.2, -0.2), 0.08, 0.03, 4),
      branchSeg(new THREE.Vector3(-0.8, 5.3, 0.3), new THREE.Vector3(-2.1, 7.4, -0.5), 0.08, 0.03, 4),
    ];
    const trunkGeo = mergeGeometries(trunkParts.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => {
      const t = Math.min(1, y / 7.8);
      c.setRGB(0.27 + t * 0.08, 0.21 + t * 0.06, 0.16 + t * 0.05);
    })));
    trunkParts.forEach((g) => g.dispose());

    const crownGeo = leafClusterCrown([
      [0.0, 7.8, 0.0, 4.2],
      [1.7, 6.6, 0.9, 3.6],
      [-1.6, 6.8, 0.65, 3.5],
      [0.25, 6.9, -1.6, 3.5],
      [1.8, 7.4, -0.6, 3.2],
      [-1.7, 7.5, -0.7, 3.2],
      [0.0, 9.2, 0.0, 3.3],
    ], 7.3, 4.8, 5.6, rand);

    const broadLeafTex = makeFoliageClusterTexture("broad");
    const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const crownMat = new THREE.MeshLambertMaterial({
      map: broadLeafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true,
    });
    addLeafSway(crownMat, 0.065);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, broadPts.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, broadPts.length);
    const tones = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    broadPts.forEach(([x, z], i) => {
      const k = rnd(0.76, 1.32);
      pos.set(x, heightAt(x, z) - 0.25, z);
      s.set(k * rnd(0.92, 1.12), k * rnd(0.86, 1.18), k * rnd(0.92, 1.12));
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      // 木ごとの個性（春の花木率・秋の紅葉色相・明度ゆらぎ）
      tones.push({ r: Math.random(), l: rnd(0.85, 1.12), h: rnd(-0.03, 0.03) });
    });
    scene.add(trunks, crowns);
    return { crowns, tones };
  })();

  // ---- ③ 林の中のシラカンバ（白い幹＋繊細な透過葉クラスター） ----
  const forestBirch = (() => {
    const rand = seeded(303);
    const trunkParts = [
      curvedTrunk(7.8, 0.2, 0.07, 6, 5, 0.3, 0.16),
      branchSeg(new THREE.Vector3(0.12, 4.8, 0.08), new THREE.Vector3(1.25, 7.2, 0.7), 0.07, 0.025, 4),
      branchSeg(new THREE.Vector3(0.1, 5.4, 0.06), new THREE.Vector3(-1.15, 7.9, -0.55), 0.065, 0.025, 4),
      branchSeg(new THREE.Vector3(0.08, 6.2, 0.04), new THREE.Vector3(0.65, 8.8, -0.85), 0.055, 0.02, 4),
    ];
    const trunkGeo = mergeGeometries(trunkParts.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => {
      const root = Math.max(0, Math.min(1, (y - 0.4) / 1.3));
      const v = 0.24 + 0.68 * root;
      c.setRGB(v, v * 0.99, v * 0.96);
    })));
    trunkParts.forEach((g) => g.dispose());

    const crownGeo = leafClusterCrown([
      [0.15, 8.4, 0.1, 3.2],
      [1.15, 7.2, 0.65, 2.8],
      [-1.05, 7.6, -0.5, 2.7],
      [0.5, 8.9, -0.7, 2.5],
      [0.1, 9.8, 0.05, 2.4],
    ], 8.2, 5.8, 5.0, rand);

    const birchLeafTex = makeFoliageClusterTexture("birch");
    const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const crownMat = new THREE.MeshLambertMaterial({
      map: birchLeafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true,
    });
    addLeafSway(crownMat, 0.075);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, birchPts.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, birchPts.length);
    const shades = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    birchPts.forEach(([x, z], i) => {
      const k = rnd(0.8, 1.25);
      pos.set(x, heightAt(x, z) - 0.2, z);
      s.set(k, k * rnd(0.9, 1.18), k);
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      shades.push(rnd(0.88, 1.12));
    });
    scene.add(trunks, crowns);
    return { crowns, shades };
  })();

  const col = new THREE.Color();
  const AUTUMN_PALETTE = ["#c8442a", "#df7326", "#e8a82e", "#d4b63c", "#9e4d26", "#7a8538"];

  function update(season, weather) {
    const look = season === "all" ? "summer" : season;
    const snowy = look === "winter" || weather === "snow";

    // ① トドマツ（常緑・冬はやや深い青緑＋雪冠を表示）
    const conH = look === "spring" ? 0.35 : look === "winter" ? 0.42 : 0.37;
    const conS = look === "winter" ? 0.32 : 0.42;
    const conL = look === "spring" ? 0.34 : look === "winter" ? 0.27 : 0.30;
    conifer.shades.forEach(([dh, dl], i) => {
      conifer.crowns.setColorAt(i, col.setHSL(conH + dh, conS, Math.min(0.65, conL * dl)));
    });
    if (conifer.crowns.instanceColor) conifer.crowns.instanceColor.needsUpdate = true;
    conifer.snows.visible = snowy;

    // ② 広葉樹（冬・雪は落葉して冬木立、春は若葉＋ところどころ淡いエゾヤマザクラ）
    broadleaf.crowns.visible = !snowy;
    if (!snowy) {
      broadleaf.tones.forEach((t, i) => {
        if (look === "spring") {
          if (t.r < 0.09) col.set("#f2c2cf").multiplyScalar(t.l * 0.98); // 北海道の春・エゾヤマザクラ
          else col.setHSL(0.24 + t.h, 0.50, Math.min(0.7, 0.48 * t.l));
        } else if (look === "autumn") {
          col.set(AUTUMN_PALETTE[Math.floor(t.r * AUTUMN_PALETTE.length)]).multiplyScalar(t.l);
        } else {
          col.setHSL(0.28 + t.h, 0.44, Math.min(0.55, 0.35 * t.l));
        }
        broadleaf.crowns.setColorAt(i, col);
      });
      if (broadleaf.crowns.instanceColor) broadleaf.crowns.instanceColor.needsUpdate = true;
    }

    // ③ 林のシラカンバ（春は淡黄緑、夏は明るい緑、秋は黄金色、冬は落葉）
    forestBirch.crowns.visible = !snowy;
    if (!snowy) {
      const base = look === "spring" ? "#b7dd70" : look === "autumn" ? "#f0c842" : "#67a44b";
      forestBirch.shades.forEach((v, i) => {
        forestBirch.crowns.setColorAt(i, col.set(base).multiplyScalar(v));
      });
      if (forestBirch.crowns.instanceColor) forestBirch.crowns.instanceColor.needsUpdate = true;
    }
  }

  return { update, count: spots.length };
}

// ===============================================================
// 2. 白樺並木とライラック（大学のシンボル）
// ===============================================================
export function createBirchAvenue({ scene, osm, avenue, roadWidths, toXZ, heightAt, insideBuilding }) {
  const road = avenue.map(([lon, lat]) => toXZ(lon, lat));
  const SIDE = 5.5, STEP = 6.5;
  const spots = [], lilacs = [];
  const mainRoads = osm.roads
    .filter((r) => r.kind === "trunk" || r.kind === "primary")
    .map((r) => ({ w: roadWidths[r.kind], pts: r.pts.map(([lon, lat]) => toXZ(lon, lat)) }));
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
        const j = (Math.random() - 0.5) * 0.8;
        const x = x0 + ux * d - uz * (SIDE + j) * side, z = z0 + uz * d + ux * (SIDE + j) * side;
        if (!insideBuilding(x, z) && !nearMainRoad(x, z)) spots.push([x, z]);
      }
      carry = d + STEP - len;
    }
  }
  {
    const [x0, z0] = road[0], [x1, z1] = road[road.length - 1];
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
      const d = 5 + k * STEP;
      lilacs.push([x0 + ux * d - uz * (SIDE + 2.2) * side, z0 + uz * d + ux * (SIDE + 2.2) * side]);
    }
  }

  // シラカンバの樹皮テクスチャ（白い樹皮＋横長の皮目＋枝跡＋根元の黒ずみ）
  const c = document.createElement("canvas");
  c.width = 128; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#f1eee6"; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(38,34,30,${rnd(0.35, 0.9)})`;
    g.fillRect(rnd(-10, 122), rnd(0, 475), rnd(6, 26), rnd(1, 2.6));
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd(0, 108), y = rnd(20, 435);
    g.fillStyle = "#1b1917"; g.beginPath();
    g.moveTo(x, y + 9); g.lineTo(x + 10, y); g.lineTo(x + 20, y + 9); g.lineTo(x + 10, y + 4.5); g.closePath(); g.fill();
  }
  const base = g.createLinearGradient(0, 512, 0, 420);
  base.addColorStop(0, "rgba(38,34,30,1)"); base.addColorStop(0.55, "rgba(48,44,38,0.65)"); base.addColorStop(1, "rgba(40,36,32,0)");
  g.fillStyle = base; g.fillRect(0, 420, 128, 92);
  const bark = new THREE.CanvasTexture(c);
  bark.colorSpace = THREE.SRGBColorSpace;
  bark.wrapS = THREE.RepeatWrapping;

  // シラカンバの葉テクスチャ（三角状の卵形の葉＋葉脈）
  const lc = document.createElement("canvas");
  lc.width = lc.height = 256;
  const lg = lc.getContext("2d");
  for (let i = 0; i < 165; i++) {
    const r = Math.sqrt(Math.random()) * 114, a = Math.random() * Math.PI * 2;
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * 0.92, size = rnd(9, 14.5);
    lg.save(); lg.translate(x, y); lg.rotate(rnd(0, Math.PI * 2));
    const v = Math.round(rnd(170, 255));
    lg.fillStyle = `rgb(${v},${v},${Math.round(v * 0.92)})`;
    lg.beginPath();
    lg.moveTo(0, -size); lg.quadraticCurveTo(size * 0.75, -size * 0.1, size * 0.45, size * 0.55);
    lg.quadraticCurveTo(0, size * 0.75, -size * 0.45, size * 0.55); lg.quadraticCurveTo(-size * 0.75, -size * 0.1, 0, -size);
    lg.fill();
    lg.strokeStyle = "rgba(0,0,0,.16)"; lg.lineWidth = 1;
    lg.beginPath(); lg.moveTo(0, -size * 0.9); lg.lineTo(0, size * 0.6); lg.stroke();
    lg.restore();
  }
  const leafTex = new THREE.CanvasTexture(lc);
  leafTex.colorSpace = THREE.SRGBColorSpace;

  const stick = (from, dir, len, r0, r1, list) => {
    const geo = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true);
    geo.translate(0, len / 2, 0);
    geo.applyMatrix4(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(UP, dir), new THREE.Vector3(1, 1, 1)));
    list.push(geo);
    return from.clone().addScaledVector(dir, len);
  };

  function makeBirchShape(idx) {
    const H = rnd(13.2, 16.0);
    const bendX = rnd(-0.35, 0.35), bendZ = rnd(-0.35, 0.35);
    // 根張りと自然なしなりのある幹
    const trunk = curvedTrunk(H, 0.23, 0.10, 10, 7, bendX, bendZ, true);
    const trunkCenter = (y) => {
      const t = Math.max(0, Math.min(1, y / H));
      return new THREE.Vector3(
        Math.sin(t * Math.PI * 0.9) * bendX + t * t * bendX * 0.35,
        y,
        Math.sin(t * Math.PI * 1.1) * bendZ,
      );
    };
    const branches = [], twigs = [], leafCards = [];
    const leafAt = (p, size) => {
      for (let k = 0; k < 2; k++) {
        const pl = new THREE.PlaneGeometry(size, size * rnd(0.82, 1.12));
        pl.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rnd(-0.5, 0.5), rnd(0, Math.PI) + k * Math.PI / 2, rnd(-0.3, 0.3))));
        pl.translate(p.x + rnd(-0.28, 0.28), p.y + rnd(-0.28, 0.28), p.z + rnd(-0.28, 0.28));
        // 木漏れ日の立体感: 樹冠の内側・下を暗く、上・外側を明るく頂点カラー付け
        leafCards.push(prepGeo(pl, (x, y, z, nx, ny, nz, c) => {
          const hNorm = Math.max(0, Math.min(1, (y - 4.2) / (H - 3.5)));
          const rad = Math.min(1, Math.hypot(x, z) / 3.4);
          const lit = 0.68 + 0.24 * hNorm + 0.12 * rad;
          c.setRGB(lit, lit, lit * 0.97);
        }, true));
        pl.dispose();
      }
    };
    const nB = 12 + (idx % 3);
    for (let i = 0; i < nB; i++) {
      const f = i / (nB - 1);
      const h = 4.4 + f * (H - 5.3);
      const az = i * 2.4 + rnd(-0.35, 0.35);
      const tilt = 0.95 - f * 0.55 + rnd(-0.1, 0.1);
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
      const len = (3.5 - f * 2.2) * rnd(0.88, 1.14);
      const start = trunkCenter(h);
      const tip = stick(start, dir, len, 0.072, 0.025, branches);
      for (const t of [0.45, 0.75, 1]) {
        const p = start.clone().lerp(tip, t);
        for (let k = 0; k < 2; k++) {
          const tw = dir.clone().add(new THREE.Vector3(rnd(-0.7, 0.7), rnd(-0.55, 0.2), rnd(-0.7, 0.7))).normalize();
          const end = stick(p, tw, rnd(0.75, 1.35) * (1.2 - f * 0.5), 0.022, 0.008, twigs);
          leafAt(p.clone().lerp(end, 0.72), rnd(1.35, 1.95) * (1.1 - f * 0.3));
        }
      }
    }
    leafAt(trunkCenter(H).add(new THREE.Vector3(0, 0.25, 0)), 1.7);
    const out = {
      trunk,
      branches: mergeGeometries(branches),
      twigs: mergeGeometries(twigs),
      leaves: mergeGeometries(leafCards),
    };
    branches.forEach((g) => g.dispose());
    twigs.forEach((g) => g.dispose());
    leafCards.forEach((g) => g.dispose());
    return out;
  }

  const shapes = [makeBirchShape(0), makeBirchShape(1), makeBirchShape(2)];
  const trunkMat = new THREE.MeshLambertMaterial({ map: bark });
  const branchMat = new THREE.MeshLambertMaterial({ color: "#ddd8cd" });
  const twigMat = new THREE.MeshLambertMaterial({ color: "#3a2c2a" });
  const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.48, side: THREE.DoubleSide, vertexColors: true });
  addLeafSway(leafMat, 0.08);

  const groups = shapes.map((sh, v) => {
    const mine = spots.filter((_, i) => i % 3 === v);
    const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, mine.length); scene.add(im); return im; };
    return { mine, trunk: mk(sh.trunk, trunkMat), branches: mk(sh.branches, branchMat), twigs: mk(sh.twigs, twigMat), leaves: mk(sh.leaves, leafMat), shade: mine.map(() => rnd(0.86, 1.1)) };
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  for (const gr of groups) {
    gr.mine.forEach(([x, z], i) => {
      const k = rnd(0.85, 1.12);
      m.compose(pos.set(x, heightAt(x, z) - 0.12, z), q.setFromAxisAngle(UP, rnd(0, Math.PI * 2)), sc.set(k, k * rnd(0.92, 1.08), k));
      for (const part of [gr.trunk, gr.branches, gr.twigs, gr.leaves]) part.setMatrixAt(i, m);
    });
  }

  // ---- ライラック（株立ちの枝＋葉の茂み＋春に咲く紫〜淡ピンクの花房） ----
  const lilac = (() => {
    const rand = seeded(404);
    const stemParts = [
      branchSeg(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.28, 1.15, 0.15), 0.06, 0.025, 5),
      branchSeg(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.26, 1.2, 0.12), 0.055, 0.022, 5),
      branchSeg(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 1.1, -0.28), 0.055, 0.022, 5),
    ];
    const stemGeo = mergeGeometries(stemParts.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => c.setRGB(0.32, 0.25, 0.2))));
    stemParts.forEach((g) => g.dispose());

    const leafBlobs = [
      foliageBlob(0.72, 1, 1.1, 0.9, 1.05, 0, 1.25, 0, rand),
      foliageBlob(0.58, 1, 1.05, 0.88, 1.0, 0.45, 1.05, 0.25, rand),
      foliageBlob(0.56, 1, 1.0, 0.9, 1.05, -0.42, 1.08, -0.22, rand),
    ];
    const leafGeo = mergeGeometries(leafBlobs.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => {
      const lit = 0.65 + 0.25 * Math.min(1, y / 2.0) + 0.12 * Math.max(0, ny);
      c.setRGB(lit, lit, lit * 0.95);
    })));
    leafBlobs.forEach((g) => g.dispose());

    // 春の花房（ライラックの円錐形の花穂を6つ配置）
    const bloomParts = [];
    const bloomCoords = [[0.35, 1.75, 0.2], [-0.38, 1.72, 0.18], [0.08, 1.85, -0.35], [0.55, 1.45, -0.22], [-0.52, 1.48, -0.28], [0.0, 2.02, 0.05]];
    for (const [bx, by, bz] of bloomCoords) {
      const cg = new THREE.ConeGeometry(0.16, 0.44, 6);
      cg.rotateZ(rnd(-0.35, 0.35));
      cg.rotateX(rnd(-0.35, 0.35));
      cg.translate(bx, by, bz);
      bloomParts.push(prepGeo(cg, (x, y, z, nx, ny, nz, c) => {
        const l = 0.82 + 0.18 * Math.max(0, ny);
        c.setRGB(l, l * 0.96, l);
      }));
      cg.dispose();
    }
    const bloomGeo = mergeGeometries(bloomParts);
    bloomParts.forEach((g) => g.dispose());

    const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), lilacs.length);
    const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), lilacs.length);
    const blooms = new THREE.InstancedMesh(bloomGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), lilacs.length);
    const bloomColors = ["#b88ee0", "#c89ee8", "#d8a8dc", "#a67cd6", "#e4c2ea"];
    const cTmp = new THREE.Color();
    lilacs.forEach(([x, z], i) => {
      m.compose(pos.set(x, heightAt(x, z) - 0.1, z), q.setFromAxisAngle(UP, rnd(0, 6.28)), sc.setScalar(rnd(0.9, 1.2)));
      stems.setMatrixAt(i, m);
      leaves.setMatrixAt(i, m);
      blooms.setMatrixAt(i, m);
      blooms.setColorAt(i, cTmp.set(bloomColors[i % bloomColors.length]));
    });
    if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
    scene.add(stems, leaves, blooms);
    return { leaves, blooms };
  })();

  const LEAF = { spring: "#b9dd72", summer: "#5e9a45", autumn: "#f0c53c" };
  const LILAC_LEAF = { spring: "#78a852", summer: "#4f7f3e", autumn: "#8c8642" };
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
    lilac.leaves.visible = !bare;
    lilac.blooms.visible = look === "spring" && !bare;
    if (!bare) lilac.leaves.material.color.set(LILAC_LEAF[look]);
  }

  return { update, count: spots.length, mid: road[Math.floor(road.length / 2)] };
}

// ===============================================================
// 3. 街灯（白樺並木と学内の主要歩道沿い。朝夕・夜に温かく灯る）
// ===============================================================
export function createStreetLamps({ scene, osm, avenue, roadWidths, toXZ, heightAt, inCampus, insideBuilding }) {
  const spots = [];
  const MIN_DIST = 34;
  const MAX_LAMPS = 85;
  const addSpot = (x, z) => {
    if (spots.length >= MAX_LAMPS || !inCampus(x, z) || insideBuilding(x, z)) return;
    if (spots.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < MIN_DIST * MIN_DIST)) return;
    spots.push([x, z]);
  };

  // 白樺並木の道沿い（道の片側ずつ交互に）
  const av = avenue.map(([lon, lat]) => toXZ(lon, lat));
  let avSide = 1;
  for (let i = 0; i < av.length - 1; i++) {
    const [x0, z0] = av[i], [x1, z1] = av[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let d = 14; d < len - 6; d += 36) {
      addSpot(x0 + ux * d - uz * 3.8 * avSide, z0 + uz * d + ux * 3.8 * avSide);
      avSide = -avSide;
    }
  }
  // 構内の主な道（service / residential / footway）沿い
  for (const r of osm.roads) {
    if (spots.length >= MAX_LAMPS) break;
    if (!["service", "residential", "unclassified", "footway", "path"].includes(r.kind)) continue;
    const pts = r.pts.map(([lon, lat]) => toXZ(lon, lat));
    const sideOff = (roadWidths[r.kind] || 2.5) / 2 + 1.2;
    let acc = 18;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 1) continue;
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
      for (let d = acc; d < len; d += 44) {
        addSpot(x0 + ux * d - uz * sideOff, z0 + uz * d + ux * sideOff);
      }
      acc = Math.max(8, 44 - (len % 44));
    }
  }
  if (!spots.length) return { update() {} };

  // 街灯本体（ダークグリーンの柱＋台座＋笠）
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.5, 6); baseGeo.translate(0, 0.25, 0);
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.085, 4.1, 6); poleGeo.translate(0, 2.35, 0);
  const capGeo = new THREE.ConeGeometry(0.28, 0.22, 6); capGeo.translate(0, 4.72, 0);
  const bodyGeo = mergeGeometries([baseGeo, poleGeo, capGeo].map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => c.setRGB(0.16, 0.22, 0.18))));
  baseGeo.dispose(); poleGeo.dispose(); capGeo.dispose();

  // 電球部分（昼は淡いガラス、夜は温かな電球色に発光）
  const bulbGeo = new THREE.SphereGeometry(0.16, 8, 6);
  bulbGeo.scale(1, 1.35, 1);
  bulbGeo.translate(0, 4.46, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: "#dbe2de" });

  // 地面に広がるやわらかな電球色の光輪（夜だけ見える）
  const haloTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,214,136,0.52)");
    gr.addColorStop(0.45, "rgba(255,204,118,0.22)");
    gr.addColorStop(1, "rgba(255,190,100,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const poolGeo = new THREE.PlaneGeometry(9.5, 9.5);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(0, 0.14, 0);
  const poolMat = new THREE.MeshBasicMaterial({
    map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  });

  // 灯りのまわりの光の輪（空中に浮かぶソフトグロー）
  const glowGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const glowMat = new THREE.MeshBasicMaterial({
    map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide,
  });
  const glowCross = mergeGeometries([glowGeo, glowGeo.clone().rotateY(Math.PI / 2)]);
  glowCross.translate(0, 4.46, 0);
  glowGeo.dispose();

  const poles = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, spots.length);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, spots.length);
  const glows = new THREE.InstancedMesh(glowCross, glowMat, spots.length);
  bulbs.userData.shadowSet = pools.userData.shadowSet = glows.userData.shadowSet = true;

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    pos.set(x, heightAt(x, z) - 0.1, z);
    m.compose(pos, q, s);
    poles.setMatrixAt(i, m);
    bulbs.setMatrixAt(i, m);
    pools.setMatrixAt(i, m);
    glows.setMatrixAt(i, m);
  });
  scene.add(poles, bulbs, pools, glows);

  const dayBulb = new THREE.Color("#d5ded9"), nightBulb = new THREE.Color("#ffe09c");
  let lastGlow = -1;
  function update(hour) {
    // 夕方 16:45〜18:15 でふわっと点灯、朝 5:00〜6:30 で消灯
    const evening = Math.max(0, Math.min(1, (hour - 16.75) / 1.4));
    const morning = Math.max(0, Math.min(1, (6.4 - hour) / 1.3));
    const lit = Math.max(evening, morning);
    if (Math.abs(lit - lastGlow) < 0.02) return;
    lastGlow = lit;
    bulbMat.color.copy(dayBulb).lerp(nightBulb, lit);
    poolMat.opacity = lit * 0.72;
    glowMat.opacity = lit * 0.85;
    pools.visible = glows.visible = lit > 0.03;
  }
  return { update, count: spots.length };
}

// ===============================================================
// 4. 池の水面（空の色と太陽のきらめきを映す半透明メッシュ）
// ===============================================================
export function createWaterSurfaces({ scene, osm, toXZ, heightAt }) {
  const waterGeos = [];
  for (const w of osm.water || []) {
    const pts = w.pts.map(([lon, lat]) => toXZ(lon, lat));
    if (pts.length < 3) continue;
    let sumY = 0, minY = Infinity;
    for (const [x, z] of pts) { const y = heightAt(x, z); sumY += y; if (y < minY) minY = y; }
    const waterY = minY + (sumY / pts.length - minY) * 0.35 + 0.16;
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape, 4);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, waterY, 0);
    waterGeos.push(geo.index ? geo.toNonIndexed() : geo);
  }
  if (!waterGeos.length) return { update() {} };
  const merged = mergeGeometries(waterGeos);
  waterGeos.forEach((g) => g.dispose());

  // 細かなさざ波の法線風ハイライトを軽く出す MeshPhongMaterial
  const mat = new THREE.MeshPhongMaterial({
    color: "#4a8eb8",
    specular: "#eef7ff",
    shininess: 90,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.userData.shadowSet = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  function update(season, weather) {
    const look = season === "all" ? "summer" : season;
    const frozen = look === "winter" || weather === "snow";
    if (frozen) {
      mat.color.set("#c8dce8");
      mat.specular.set("#ffffff");
      mat.shininess = 120;
      mat.opacity = 0.86;
    } else {
      mat.color.set(look === "autumn" ? "#457d9e" : "#4a8eb8");
      mat.specular.set("#eef7ff");
      mat.shininess = 90;
      mat.opacity = 0.76;
    }
  }
  return { update };
}

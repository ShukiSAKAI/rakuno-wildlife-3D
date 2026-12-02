// 動物と人のアバターの3Dモデル。外部の素材は使わず、単純な形を組み合わせて作る。
// どちらも足元が原点、正面が -Z 方向。rotation.y = θ のとき正面は (-sinθ, 0, -cosθ) を向く。
import * as THREE from "three";
import { rigPerson, applyGesture, gestureDone } from "./gestures.js";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
// 色を少し明るく（f > 0）・暗く（f < 0）する
const shade = (hex, f) => { const c = new THREE.Color(hex); return f >= 0 ? c.lerp(new THREE.Color("#ffffff"), f) : c.multiplyScalar(1 + f); };

// 同じ seed なら同じ模様になる乱数
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 白地に黒の斑模様。かたまりごとに楕円を重ねて、輪郭を不規則にする
function holsteinTexture(seed) {
  const r = rng(seed);
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#1c1c1c";
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const cx = r() * 256, cy = r() * 128, size = 14 + r() * 26;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(cx + (r() - 0.5) * size * 1.4, cy + (r() - 0.5) * size, size * (0.4 + r() * 0.5), size * (0.3 + r() * 0.4), r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 網の袋: 枠の形 outline（XY 平面の閉じた点の列）をそのまま口にして、後ろ（+z）へ深さ depth だけ伸ばす。
// 途中で少しふくらませてから丸くすぼめ、先は重さで少し下に垂らす。center はすぼめる先の中心
function pouchGeometry(outline, depth, center = [0, 0], rings = 10, sagSign = -1) {
  const pos = [], idx = [], n = outline.length;
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const sc = Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.18 * Math.sin(Math.PI * t)); // 口の大きさ → ふくらむ → 丸くすぼむ
    const sag = sagSign * 0.35 * depth * t * t;                                          // 先が下に垂れる（枠を逆さにしたときは sagSign を +1 に）
    for (const [x, y] of outline) pos.push(center[0] + (x - center[0]) * sc, center[1] + (y - center[1]) * sc + sag, depth * t);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, b = k * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

// ---------------------------------------------------------------
// 牛（体高 約1.45m、体長 約2.4m）
// ---------------------------------------------------------------
export function makeCow(seed = 1) {
  const cow = new THREE.Group();
  const hide = lambert("#ffffff", { map: holsteinTexture(seed) });
  const white = lambert("#f4f2ec"), black = lambert("#1c1c1c"), pink = lambert("#e9b3ad");
  const hoof = lambert("#3a3330"), horn = lambert("#e8dcc0"), tag = lambert("#f2c400");

  // 胴: 横倒しのカプセル
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.3, 6, 12), hide);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.95, 1, 1.05);
  body.position.set(0, 1.08, 0.05);
  cow.add(body);

  // 首と頭
  const head = new THREE.Group();
  head.position.set(0, 1.28, -0.95);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 8), hide);
  neck.rotation.x = -1.0; neck.position.set(0, -0.02, 0.12);
  head.add(neck);
  head.add(box(0.34, 0.36, 0.5, hide, 0, 0.02, -0.32));          // 頭
  head.add(box(0.32, 0.24, 0.2, pink, 0, -0.08, -0.62));         // 鼻先
  head.add(box(0.36, 0.08, 0.14, white, 0, 0.12, -0.5));         // 額の白い帯
  for (const s of [-1, 1]) {
    head.add(box(0.05, 0.06, 0.06, black, s * 0.17, 0.08, -0.42)); // 目
    const ear = box(0.18, 0.05, 0.12, hide, s * 0.26, 0.12, -0.18); // 耳
    ear.rotation.z = s * -0.3;
    head.add(ear);
    head.add(box(0.03, 0.08, 0.07, tag, s * 0.31, 0.06, -0.16));   // 耳標（黄色の札）
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), horn); // 角
    h.position.set(s * 0.13, 0.25, -0.2); h.rotation.z = s * -0.6;
    head.add(h);
  }
  cow.add(head);

  // 脚（付け根で回して歩かせる）
  const legs = [];
  for (const [x, z] of [[-0.24, -0.62], [0.24, -0.62], [-0.24, 0.68], [0.24, 0.68]]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.82, z);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.72, 7), white);
    shin.position.y = -0.38;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.1, 7), hoof);
    foot.position.y = -0.77;
    leg.add(shin, foot);
    cow.add(leg); legs.push(leg);
  }

  // 乳房と尾
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), pink);
  udder.scale.set(1, 0.7, 1.1); udder.position.set(0, 0.68, 0.5);
  cow.add(udder);
  const tail = new THREE.Group();
  tail.position.set(0, 1.3, 1.0);
  const tailRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 5), white);
  tailRod.position.y = -0.42;
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), black);
  tuft.position.y = -0.86; tuft.scale.y = 1.6;
  tail.add(tailRod, tuft);
  tail.rotation.x = -0.15;
  cow.add(tail);

  // phase: 歩いた量で進む角度、amp: 脚の振り幅（0 で止まる）、t: 経過時間（尾と頭をゆらす）
  cow.userData.animate = (phase, amp, t) => {
    legs[0].rotation.x = legs[3].rotation.x = Math.sin(phase) * amp;
    legs[1].rotation.x = legs[2].rotation.x = -Math.sin(phase) * amp;
    tail.rotation.z = Math.sin(t * 1.7 + seed) * 0.25;
    head.rotation.x = amp > 0.05 ? Math.sin(phase * 2) * 0.05 : 0.08 + Math.sin(t * 0.6 + seed) * 0.08;
  };
  cow.userData.saddleY = 1.42; // 背中の高さ（人が座る位置）
  cow.userData.halfWidth = 0.4; // 胴の半分の幅（またがる脚の開き方を決める）
  return cow;
}

// ---------------------------------------------------------------
// 四つ足の動物の組み立て役。o の数値はメートル。正面は -Z
// ---------------------------------------------------------------
export function makeQuadruped(o) {
  const a = new THREE.Group();
  const fur = lambert(o.color), legMat = lambert(o.legColor || o.color), footMat = lambert(o.footColor || "#2a2420");
  const dark = lambert("#151515");
  const sx = o.sx ?? 1, sy = o.sy ?? 1;

  // 胴
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(o.r, o.len, 6, 12), fur);
  body.rotation.x = Math.PI / 2;
  body.scale.set(sx, 1, sy);
  body.position.y = o.bodyY;
  a.add(body);
  const front = -(o.len / 2 + o.r * 0.6), rear = o.len / 2 + o.r * 0.7;

  // 脚
  const hipY = o.bodyY - o.r * sy * 0.45;
  const legs = [];
  for (const [x, z] of [[-o.legX, -o.legZ], [o.legX, -o.legZ], [-o.legX, o.legZ2 ?? o.legZ], [o.legX, o.legZ2 ?? o.legZ]]) {
    const leg = new THREE.Group();
    leg.position.set(x, hipY, z);
    const L = hipY - o.legR * 0.6;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(o.legR, o.legR * 0.8, L, 7), legMat);
    shin.position.y = -L / 2;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(o.legR * 0.85, o.legR * 0.95, o.legR * 1.2, 7), footMat);
    foot.position.y = -L - o.legR * 0.1;
    leg.add(shin, foot);
    a.add(leg); legs.push(leg);
  }

  // 首（胴の前の上から頭まで、円柱を斜めに渡す）
  const headPos = new THREE.Vector3(0, o.headY, o.headZ);
  const neckFrom = new THREE.Vector3(0, o.bodyY + o.r * sy * 0.3, front * 0.85);
  const neckVec = headPos.clone().sub(neckFrom);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(o.neckR * 0.8, o.neckR, neckVec.length(), 8), lambert(o.neckColor || o.color));
  neck.position.copy(neckFrom).addScaledVector(neckVec, 0.5);
  neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), neckVec.clone().normalize());
  a.add(neck);

  // 頭（頭の箱・鼻先・鼻・目・耳）
  const head = new THREE.Group();
  head.position.copy(headPos);
  head.rotation.x = -(o.headTilt || 0); // headTilt が正なら鼻先を下げる
  const [hw, hh, hd] = o.head;
  head.add(box(hw, hh, hd, fur, 0, 0, -hd * 0.25));
  const [nw, nh, nd] = o.snout;
  const snoutZ = -hd * 0.75 - nd / 2 + 0.01;
  head.add(box(nw, nh, nd, lambert(o.snoutColor || o.color), 0, -hh * 0.18, snoutZ));
  head.add(box(nw * 0.55, nh * 0.35, 0.02, dark, 0, -hh * 0.1, snoutZ - nd / 2));
  for (const s of [-1, 1]) {
    head.add(box(hw * 0.12, hw * 0.12, hw * 0.12, dark, s * hw * 0.42, hh * 0.18, -hd * 0.55));
    let ear;
    if (o.ears === "round") {
      ear = new THREE.Mesh(new THREE.SphereGeometry(o.earSize, 8, 6), lambert(o.earColor || o.color));
      ear.scale.z = 0.5;
    } else {
      ear = new THREE.Mesh(new THREE.ConeGeometry(o.earSize * 0.5, o.earSize * 1.6, 5), lambert(o.earColor || o.color));
      ear.rotation.z = s * -0.35;
    }
    ear.position.set(s * hw * 0.36, hh * 0.5 + o.earSize * 0.4, -hd * 0.1);
    head.add(ear);
  }
  a.add(head);

  // 尾（付け根で回す。tailAngle: 0 で真下、π/2 で真後ろ、π 近くで上向き）
  const tail = new THREE.Group();
  tail.position.set(0, o.bodyY + o.r * sy * 0.4, rear);
  const tl = o.tailLen;
  const rod = o.bushy
    ? new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), lambert(o.tailColor || o.color))
    : new THREE.Mesh(new THREE.CylinderGeometry(o.tailR, o.tailR * 0.7, tl, 6), lambert(o.tailColor || o.color));
  if (o.bushy) rod.scale.set(o.tailR, tl / 2, o.tailR);
  rod.position.y = -tl / 2;
  tail.add(rod);
  if (o.tailTip) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(o.tailR * 0.75, 8, 6), lambert(o.tailTip));
    tip.position.y = -tl * 0.92;
    tail.add(tip);
  }
  tail.rotation.x = -(o.tailAngle ?? 0.3);
  a.add(tail);

  if (o.extras) o.extras(a, { head, body, hw, hh, hd, front, rear, mats: { fur, dark } });

  const seed = Math.random() * 10;
  const baseTail = tail.rotation.x;
  a.userData.animate = (phase, amp, t) => {
    legs[0].rotation.x = legs[3].rotation.x = Math.sin(phase) * amp;
    legs[1].rotation.x = legs[2].rotation.x = -Math.sin(phase) * amp;
    tail.rotation.z = Math.sin(t * 2.1 + seed) * 0.2;
    tail.rotation.x = baseTail + (amp > 0.05 ? Math.sin(phase * 2) * 0.1 : 0);
    head.rotation.x = -(o.headTilt || 0) + (amp > 0.05 ? Math.sin(phase * 2) * 0.05 : Math.sin(t * 0.7 + seed) * 0.05);
  };
  a.userData.saddleY = o.bodyY + o.r * sy;
  a.userData.halfWidth = o.r * sx;
  return a;
}

// 馬（体高 約1.6m。鹿毛＝茶色の体に黒いたてがみと尾）
export function makeHorse() {
  return makeQuadruped({
    color: "#7a4a2a", legColor: "#4a2c19", footColor: "#1e1e1e",
    r: 0.36, len: 1.25, sy: 1.08, bodyY: 1.25, legX: 0.19, legZ: 0.62, legR: 0.07,
    neckR: 0.2, headY: 1.95, headZ: -1.25, headTilt: 0.55,
    head: [0.24, 0.28, 0.42], snout: [0.2, 0.2, 0.24], snoutColor: "#5e3820",
    ears: "point", earSize: 0.09,
    tailLen: 0.85, tailR: 0.07, tailColor: "#1e1a18", tailAngle: 0.35,
    extras: (a, { mats }) => {
      // たてがみ（首の上に沿った黒い板）
      const mane = box(0.07, 0.75, 0.16, lambert("#1e1a18"), 0, 1.72, -0.98);
      mane.rotation.x = -0.75;
      a.add(mane);
    },
  });
}

// ヒグマ（四つ足で肩の高さ 約1.2m。肩の盛り上がりが目印）
export function makeBear() {
  return makeQuadruped({
    color: "#4b3221", legColor: "#3a261a", footColor: "#241710",
    r: 0.52, len: 0.85, sx: 1.05, sy: 0.95, bodyY: 0.95, legX: 0.3, legZ: 0.42, legR: 0.15,
    neckR: 0.32, headY: 1.02, headZ: -1.08, headTilt: 0.1,
    head: [0.46, 0.4, 0.42], snout: [0.24, 0.2, 0.2], snoutColor: "#6b4a33",
    ears: "round", earSize: 0.09,
    tailLen: 0.12, tailR: 0.07, tailAngle: 1.2,
    extras: (a) => {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), lambert("#553a27"));
      hump.position.set(0, 1.32, -0.42); hump.scale.set(1.1, 0.7, 1);
      a.add(hump);
    },
  });
}

// エゾシカ（オス。体高 約1.2m。おしりの白い毛と、枝分かれした角）
export function makeDeer() {
  return makeQuadruped({
    color: "#7b5f45", legColor: "#6a513b", footColor: "#1e1a16",
    r: 0.3, len: 0.95, sy: 1.05, bodyY: 1.15, legX: 0.15, legZ: 0.5, legR: 0.045,
    neckR: 0.13, headY: 1.75, headZ: -0.98, headTilt: 0.35,
    head: [0.18, 0.2, 0.32], snout: [0.12, 0.12, 0.16], snoutColor: "#4e3b2b",
    ears: "point", earSize: 0.1,
    tailLen: 0.14, tailR: 0.05, tailColor: "#f2efe8", tailAngle: 0.5,
    extras: (a, { head, hh }) => {
      // おしりの白い毛
      const rump = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert("#f2efe8"));
      rump.rotation.x = Math.PI / 2; rump.position.set(0, 1.2, 0.72); rump.scale.set(1, 0.5, 1);
      a.add(rump);
      // 角: 左右に1本ずつ太い幹、それぞれに枝を3本
      const antler = lambert("#d9c7a0");
      const stick = (len, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r, len, 5), antler); m.geometry.translate(0, len / 2, 0); return m; };
      for (const s of [-1, 1]) {
        const beam = new THREE.Group();
        beam.position.set(s * 0.06, hh * 0.5, -0.02);
        beam.rotation.set(0.5, 0, s * -0.45);
        beam.add(stick(0.62, 0.025));
        for (const [y, tilt] of [[0.12, -0.9], [0.3, -0.8], [0.5, 0.7]]) {
          const tine = stick(0.2, 0.015);
          tine.position.y = y; tine.rotation.x = tilt;
          beam.add(tine);
        }
        head.add(beam);
      }
    },
  });
}

// キタキツネ（体長 約0.6m。赤茶色の体に黒い脚、先の白いふさふさの尾）
export function makeFox() {
  return makeQuadruped({
    color: "#c8692a", legColor: "#2a2420", footColor: "#1c1814",
    r: 0.12, len: 0.34, bodyY: 0.38, legX: 0.07, legZ: 0.17, legR: 0.024,
    neckR: 0.07, headY: 0.5, headZ: -0.33, headTilt: 0.05,
    head: [0.14, 0.12, 0.14], snout: [0.06, 0.05, 0.12],
    ears: "point", earSize: 0.06, earColor: "#3a2a20",
    tailLen: 0.42, tailR: 0.08, bushy: true, tailTip: "#f4f1ea", tailAngle: 1.25,
    extras: (a) => {
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), lambert("#f4f1ea"));
      chest.position.set(0, 0.36, -0.3); chest.scale.set(0.9, 1, 0.6);
      a.add(chest);
    },
  });
}

// エゾタヌキ（体長 約0.55m。冬毛でまるい体、目のまわりの黒い模様）
export function makeTanuki() {
  return makeQuadruped({
    color: "#7f6d56", legColor: "#2b241d", footColor: "#1c1814",
    r: 0.17, len: 0.26, sx: 1.15, sy: 1.05, bodyY: 0.34, legX: 0.09, legZ: 0.14, legR: 0.03,
    neckR: 0.11, headY: 0.43, headZ: -0.33, headTilt: 0,
    head: [0.18, 0.15, 0.15], snout: [0.07, 0.06, 0.08], snoutColor: "#cbbfa8",
    ears: "round", earSize: 0.035, earColor: "#2b241d",
    tailLen: 0.22, tailR: 0.07, bushy: true, tailTip: "#2b241d", tailAngle: 0.6,
    extras: (a, { head, hw, hh, hd }) => {
      head.add(box(hw * 1.02, hh * 0.28, 0.02, lambert("#1d1915"), 0, hh * 0.1, -hd * 0.76)); // 目のまわりの黒い帯
    },
  });
}

// エゾリス（体長 約0.25m。冬毛の灰褐色、大きく立てた尾と耳の房毛）
export function makeSquirrel() {
  return makeQuadruped({
    color: "#6a594b", legColor: "#5a4a3d", footColor: "#3a2f27",
    r: 0.055, len: 0.09, bodyY: 0.12, legX: 0.04, legZ: 0.05, legR: 0.012,
    neckR: 0.03, headY: 0.18, headZ: -0.11, headTilt: -0.1,
    head: [0.065, 0.06, 0.07], snout: [0.03, 0.03, 0.03],
    ears: "point", earSize: 0.022, earColor: "#3a2f27",
    tailLen: 0.24, tailR: 0.05, bushy: true, tailAngle: 2.7,
    extras: (a) => {
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), lambert("#efe9df"));
      belly.position.set(0, 0.1, -0.06); belly.scale.set(0.8, 1, 0.6);
      a.add(belly);
    },
  });
}

// ---------------------------------------------------------------
// 人のアバター（身長 約1.7m）。服・帽子・小物・髪型・色を組み合わせて着替えられる
// ---------------------------------------------------------------
// 色の候補（自由に選ばせず、ここから選ぶ）。unlock: 野帳のバッジで使えるようになる色
export const CLOTH_COLORS = [
  { c: "#2d4f86", name: "紺" }, { c: "#f6f6f2", name: "白" }, { c: "#d9cba4", name: "ベージュ" }, { c: "#4a5563", name: "灰" },
  { c: "#3aa6a0", name: "青緑" }, { c: "#5d6b3a", name: "オリーブ" }, { c: "#b23a2e", name: "赤" }, { c: "#e07a3a", name: "オレンジ" },
  { c: "#e5739c", name: "ピンク" }, { c: "#2b2f36", name: "黒" }, { c: "#8b8f96", name: "明るい灰" }, { c: "#6b5a3e", name: "茶" },
  { c: "#3c7a4d", name: "緑" }, { c: "#1f9bd1", name: "空色" },
  { c: "#d4a017", name: "金", unlock: { track: "all", level: 3 } },
  { c: "#7a5cd6", name: "むらさき", unlock: { track: "variety", level: 3 } },
];
export const SHOE_COLORS = [
  { c: "#2a2a2a", name: "黒" }, { c: "#f3f3f3", name: "白" }, { c: "#5a3a22", name: "茶" }, { c: "#2d4f86", name: "紺" },
  { c: "#3c7a4d", name: "緑" }, { c: "#b23a2e", name: "赤" },
];
export const HAIR_COLORS = [
  { c: "#1f1a17", name: "黒" }, { c: "#3a2a20", name: "こげ茶" }, { c: "#5a3a22", name: "茶" }, { c: "#8a6a3a", name: "明るい茶" },
  { c: "#c9b48a", name: "金" }, { c: "#8b8f96", name: "灰" },
];
export const SKIN_COLORS = [
  { c: "#f0c6a2", name: "1" }, { c: "#f6d7bd", name: "2" }, { c: "#e0b088", name: "3" }, { c: "#c68e62", name: "4" }, { c: "#8d5a3b", name: "5" },
];
// 服・帽子・小物・髪型。unlock: 野帳のバッジ（track は quests.js のバッジの id、level は段階 1〜5）
export const OUTFITS = [
  { id: "tshirt", name: "Tシャツ" },
  { id: "coverall", name: "つなぎ" },
  { id: "labcoat", name: "白衣" },
  { id: "apron", name: "白衣とエプロン" },
  { id: "fieldvest", name: "フィールドベスト" },
  { id: "safety", name: "安全ベスト" },
  { id: "scrubs", name: "スクラブ" },
  { id: "hoodie", name: "パーカー" },
  { id: "work", name: "作業服" },
  { id: "coat", name: "冬用のロングコート" },
  { id: "waders", name: "ウェーダー（胴長）", unlock: { track: "water", level: 2 } },
];
export const HATS = [
  { id: "none", name: "なし" },
  { id: "straw", name: "麦わら帽子" },
  { id: "bush", name: "つば広のハット" },
  { id: "cap", name: "キャップ" },
  { id: "hygiene", name: "衛生帽" },
  { id: "scrubcap", name: "スクラブキャップ" },
  { id: "knit", name: "ニット帽" },
  { id: "flower", name: "花かんむり", unlock: { track: "plant", level: 2 } },
  { id: "mushroom", name: "きのこの帽子", unlock: { track: "fungi", level: 2 } },
  { id: "feather", name: "羽根付きの帽子", unlock: { track: "bird", level: 3 } },
];
export const ACCESSORIES = [
  { id: "none", name: "なし" },
  { id: "binoculars", name: "双眼鏡" },
  { id: "stethoscope", name: "聴診器" },
  { id: "backpack", name: "リュック" },
  { id: "drone", name: "ドローン" },
  { id: "notebook", name: "野帳（手に持つ）" },
  { id: "mask", name: "マスク" },
  { id: "bugnet", name: "虫とり網", unlock: { track: "insect", level: 1 } },
  { id: "dipnet", name: "タモ網", unlock: { track: "water", level: 1 } },
  { id: "camera", name: "望遠レンズのカメラ（斜めがけ）", unlock: { track: "bird", level: 2 } },
];
export const HAIRSTYLES = [{ id: "short", name: "短い" }, { id: "long", name: "長い" }, { id: "tied", name: "後ろで結ぶ" }, { id: "headlamp", name: "ヘッドライト" }];
export const FOOTWEAR = [{ id: "shoes", name: "ふつうの靴" }, { id: "boots", name: "長靴" }];

// 見た目の書き方: 学類の名前 + "~" + 10文字（服・帽子・小物・髪型・上着の色・ズボンの色・靴の色・髪の色・肌の色・靴の形。それぞれ 0〜z の1文字）
// 例: "junkan~1100001101"。前の版の9文字（靴の形なし）も読める。学類の名前だけ（"junkan"）なら、その学類のおすすめの見た目
const LOOK_KEYS = ["outfit", "hat", "acc", "hair", "top", "pants", "shoes", "hairC", "skin", "boots"];
const LOOK_LISTS = { outfit: OUTFITS, hat: HATS, acc: ACCESSORIES, hair: HAIRSTYLES, top: CLOTH_COLORS, pants: CLOTH_COLORS, shoes: SHOE_COLORS, hairC: HAIR_COLORS, skin: SKIN_COLORS, boots: FOOTWEAR };
export const LOOK_PARTS = LOOK_LISTS;
const ci = (list, c) => Math.max(0, list.findIndex((x) => x.c === c));
const oi = (list, id) => Math.max(0, list.findIndex((x) => x.id === id));

// 学類のおすすめ（スタート画面で選ぶ6つ）。swatch は選択ボタンの色
export const AVATAR_STYLES = {
  junkan: { name: "循環農学類", group: "農食環境学群", outfit: "つなぎ・長靴・麦わら帽子", swatch: "#3c7a4d",
    look: { outfit: oi(OUTFITS, "coverall"), hat: oi(HATS, "straw"), acc: 0, hair: 0, top: 0, pants: 0, shoes: 1, hairC: 1, skin: 0, boots: 1 } },
  shoku: { name: "食と健康学類", group: "農食環境学群", outfit: "白衣・衛生帽・エプロン", swatch: "#e07a3a",
    look: { outfit: oi(OUTFITS, "apron"), hat: oi(HATS, "hygiene"), acc: oi(ACCESSORIES, "mask"), hair: 0, top: 1, pants: 10, shoes: 0, hairC: 1, skin: 0 } },
  kankyo: { name: "環境共生学類", group: "農食環境学群", outfit: "フィールドベスト・双眼鏡・リュック", swatch: "#6f8f3a",
    look: { outfit: oi(OUTFITS, "fieldvest"), hat: oi(HATS, "bush"), acc: oi(ACCESSORIES, "binoculars"), hair: 0, top: 2, pants: 11, shoes: 2, hairC: 2, skin: 0 } },
  joho: { name: "農環境情報学類", group: "農食環境学群", outfit: "安全ベスト・ドローンと送信機", swatch: "#1f9bd1",
    look: { outfit: oi(OUTFITS, "safety"), hat: oi(HATS, "cap"), acc: oi(ACCESSORIES, "drone"), hair: 0, top: 3, pants: 0, shoes: 1, hairC: 0, skin: 0 } },
  jui: { name: "獣医学類", group: "獣医学群", outfit: "白衣・聴診器", swatch: "#2d6a9f",
    look: { outfit: oi(OUTFITS, "labcoat"), hat: 0, acc: oi(ACCESSORIES, "stethoscope"), hair: 0, top: 1, pants: 0, shoes: 0, hairC: 0, skin: 0 } },
  kango: { name: "獣医保健看護学類", group: "獣医学群", outfit: "スクラブ・スクラブキャップ", swatch: "#e5739c",
    look: { outfit: oi(OUTFITS, "scrubs"), hat: oi(HATS, "scrubcap"), acc: oi(ACCESSORIES, "stethoscope"), hair: 0, top: 4, pants: 4, shoes: 1, hairC: 1, skin: 0 } },
};
const STYLE_IDS = Object.keys(AVATAR_STYLES);
const B36 = "0123456789abcdefghijklmnopqrstuvwxyz";
// 文字列 → { base, look }。おかしな値は、その学類のおすすめで補う
export function decodeLook(style) {
  const [b, code] = String(style || "").split("~");
  const base = STYLE_IDS.includes(b) ? b : "junkan";
  const look = { ...AVATAR_STYLES[base].look };
  if (code && /^[0-9a-z]{9,10}$/.test(code)) {
    LOOK_KEYS.forEach((k, i) => {
      if (i >= code.length) return;
      const n = B36.indexOf(code[i]);
      if (n >= 0 && n < LOOK_LISTS[k].length) look[k] = n;
    });
  }
  return { base, look };
}
export function encodeLook(base, look) {
  return `${STYLE_IDS.includes(base) ? base : "junkan"}~${LOOK_KEYS.map((k) => B36[look[k] || 0]).join("")}`;
}

export function makePerson(style = "junkan") {
  const { base, look } = decodeLook(style);
  const outfit = OUTFITS[look.outfit].id, hatId = HATS[look.hat].id, accId = ACCESSORIES[look.acc].id, hairStyle = HAIRSTYLES[look.hair].id;
  const topC = CLOTH_COLORS[look.top].c, pantsC = CLOTH_COLORS[look.pants].c;
  const p = new THREE.Group();
  const top = lambert(topC), skin = lambert(SKIN_COLORS[look.skin].c), hair = lambert(HAIR_COLORS[look.hairC].c);
  // つなぎ・スクラブは上下同じ色。ウェーダーは脚と胸まで濃い緑のゴム
  const waders = outfit === "waders";
  const pants = lambert(waders ? "#2f4a35" : outfit === "coverall" || outfit === "scrubs" ? topC : pantsC);
  const boot = lambert(waders ? "#2f4a35" : SHOE_COLORS[look.shoes].c);
  const tallBoots = FOOTWEAR[look.boots || 0].id === "boots" || waders;
  const black = lambert("#1d1d1d"), white = lambert("#f8f8f6"), dark = lambert("#2b2f36");

  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.11, 0.86, 0);
    leg.add(box(0.17, 0.62, 0.19, pants, 0, -0.31, 0));
    // 長靴は膝のすぐ下まで（脚と一緒に動くので、歩く動きとはぶつからない。ウェーダーはいつも長靴）
    leg.add(tallBoots ? box(0.2, 0.46, 0.27, boot, 0, -0.63, -0.03) : box(0.19, 0.12, 0.26, boot, 0, -0.8, -0.03));
    p.add(leg); legs.push(leg);
  }
  p.add(box(0.44, 0.62, 0.25, top, 0, 1.17, 0));                  // 胴
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.29, 1.44, 0);
    // Tシャツは半袖（腕の下半分は肌）
    if (outfit === "tshirt") arm.add(box(0.13, 0.24, 0.14, top, 0, -0.12, 0), box(0.11, 0.32, 0.12, skin, 0, -0.4, 0));
    else arm.add(box(0.12, 0.56, 0.13, top, 0, -0.28, 0));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), skin);
    hand.position.y = -0.6;
    arm.add(hand);
    p.add(arm); arms.push(arm);
  }
  p.add(box(0.11, 0.08, 0.11, skin, 0, 1.52, 0));                 // 首
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
  head.position.y = 1.65; head.scale.set(1, 1.1, 1);
  p.add(head);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  back.position.set(0, 1.66, 0.02); back.rotation.x = 0.5;
  p.add(back);
  const dome = (mat, y = 1.7, r = 0.14) => {                     // 頭頂を覆う半球（帽子・髪）
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    m.position.y = y; return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), mat);
    m.position.set(x, y, z); return m;
  };

  // ---- 髪型 ----
  if (hairStyle === "long") p.add(box(0.26, 0.3, 0.06, hair, 0, 1.5, 0.12));               // 背中にかかる長い髪
  if (hairStyle === "headlamp") {
    // 短い髪に、頭に巻くバンドと、おでこのライト（夜の観察に）
    p.add(cyl(0.142, 0.142, 0.035, lambert("#2b2f36"), 0, 1.69, 0));
    const lamp = cyl(0.035, 0.04, 0.05, lambert("#3a3f47"), 0, 1.69, -0.15); lamp.rotation.x = Math.PI / 2; p.add(lamp);
    const lens = cyl(0.028, 0.028, 0.01, lambert("#fff6c8", { emissive: "#fff2a0", emissiveIntensity: 0.9 }), 0, 1.69, -0.176); lens.rotation.x = Math.PI / 2; p.add(lens);
  }
  if (hairStyle === "tied") { const tail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), hair); tail.position.set(0, 1.6, 0.17); tail.scale.set(0.8, 1.4, 0.8); p.add(tail); }

  // ---- 服 ----
  if (outfit === "coverall") {
    // 作業つなぎに胸ポケット、首にタオル
    p.add(box(0.3, 0.12, 0.02, lambert(shade(topC, -0.15)), 0, 1.25, -0.13));
    p.add(box(0.34, 0.06, 0.28, white, 0, 1.49, 0));
  } else if (outfit === "labcoat" || outfit === "apron") {
    // 白衣（裾は膝まで）と胸の名札。エプロンはオレンジ
    p.add(box(0.47, 0.34, 0.28, top, 0, 0.74, 0));
    p.add(box(0.08, 0.05, 0.02, lambert("#2d6a9f"), -0.12, 1.3, -0.13));
    if (outfit === "apron") p.add(box(0.38, 0.56, 0.02, lambert("#e07a3a"), 0, 1.06, -0.135));
  } else if (outfit === "fieldvest") {
    // オリーブのベストとポケット
    const olive = lambert("#5d6b3a");
    p.add(box(0.46, 0.5, 0.27, olive, 0, 1.2, 0));
    for (const s of [-1, 1]) p.add(box(0.13, 0.11, 0.02, lambert("#4c5830"), s * 0.12, 1.08, -0.145));
  } else if (outfit === "safety") {
    // 反射材つきの安全ベスト
    p.add(box(0.46, 0.5, 0.27, lambert("#d4e63a"), 0, 1.2, 0));
    const refl = lambert("#e4e7ea");
    p.add(box(0.47, 0.04, 0.28, refl, 0, 1.08, 0), box(0.47, 0.04, 0.28, refl, 0, 1.3, 0));
  } else if (outfit === "scrubs") {
    // スクラブ（V首）と胸ポケット
    p.add(box(0.12, 0.1, 0.02, skin, 0, 1.43, -0.12));
    p.add(box(0.12, 0.1, 0.02, lambert(shade(topC, -0.15)), 0.12, 1.12, -0.13));
  } else if (outfit === "hoodie") {
    // フード（背中）とおなかのポケット
    p.add(box(0.3, 0.16, 0.12, top, 0, 1.47, 0.16));
    p.add(box(0.3, 0.13, 0.02, lambert(shade(topC, -0.12)), 0, 0.98, -0.13));
  } else if (outfit === "work") {
    // 作業服: 襟、胸ポケット2つ、ベルト
    p.add(box(0.3, 0.05, 0.27, lambert(shade(topC, -0.1)), 0, 1.47, 0));
    for (const s of [-1, 1]) p.add(box(0.12, 0.1, 0.02, lambert(shade(topC, -0.15)), s * 0.11, 1.28, -0.13));
    p.add(box(0.45, 0.05, 0.26, dark, 0, 0.88, 0));
  } else if (outfit === "coat") {
    // 冬用のロングコート: すねまでの裾、立てた襟、ボタン
    p.add(box(0.5, 0.62, 0.3, top, 0, 0.64, 0));
    p.add(box(0.34, 0.1, 0.29, top, 0, 1.49, 0));
    for (let i = 0; i < 4; i++) p.add(box(0.03, 0.03, 0.02, dark, 0, 1.33 - i * 0.18, -0.155));
  } else if (outfit === "waders") {
    // ウェーダー（胸まである胴長）: 胸当てと肩ひも
    const rubber = lambert("#2f4a35");
    p.add(box(0.45, 0.32, 0.26, rubber, 0, 1.0, 0));
    p.add(box(0.3, 0.22, 0.02, rubber, 0, 1.26, -0.13));
    for (const s of [-1, 1]) p.add(box(0.04, 0.28, 0.27, dark, s * 0.13, 1.33, 0));
  }

  // ---- 帽子（なしのときは髪で頭頂を覆う） ----
  if (hatId === "none") p.add(dome(hair, 1.68, 0.138));
  else if (hatId === "straw") {
    const straw = lambert("#e2c87a");
    p.add(cyl(0.27, 0.27, 0.02, straw, 0, 1.72, 0), cyl(0.12, 0.14, 0.12, straw, 0, 1.79, 0), cyl(0.142, 0.142, 0.03, lambert("#b23a2e"), 0, 1.75, 0));
  } else if (hatId === "bush") {
    const olive = lambert("#5d6b3a");
    p.add(cyl(0.23, 0.23, 0.02, olive, 0, 1.72, 0), cyl(0.13, 0.145, 0.1, olive, 0, 1.77, 0));
  } else if (hatId === "cap") {
    const capMat = lambert("#1f9bd1");
    p.add(dome(capMat, 1.7), box(0.2, 0.025, 0.14, capMat, 0, 1.71, -0.17));
  } else if (hatId === "hygiene") p.add(cyl(0.145, 0.135, 0.17, white, 0, 1.77, 0));
  else if (hatId === "scrubcap") p.add(dome(lambert("#e5739c"), 1.69, 0.142));
  else if (hatId === "knit") {
    const knit = lambert(shade(topC, 0.1));
    p.add(dome(knit, 1.69, 0.148), cyl(0.15, 0.15, 0.05, lambert(shade(topC, -0.1)), 0, 1.7, 0));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), white); pom.position.y = 1.86; p.add(pom);
  } else if (hatId === "flower") {
    p.add(dome(hair, 1.68, 0.138));
    const cols = ["#f2c94c", "#ffffff", "#e5739c", "#f2994a"];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), lambert(cols[i % cols.length]));
      f.position.set(Math.cos(a) * 0.14, 1.74, Math.sin(a) * 0.14); p.add(f);
    }
  } else if (hatId === "mushroom") {
    // ベニテングタケ風: 髪（前髪も）の上に、赤いかさ・白いひだ・表面に沿った白い水玉
    p.add(dome(hair, 1.68, 0.138), box(0.24, 0.06, 0.05, hair, 0, 1.74, -0.105));
    const CAP_Y = 1.765, CAP_R = 0.22, FLAT = 0.55;
    const capR = new THREE.Mesh(new THREE.SphereGeometry(CAP_R, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert("#c0392b"));
    capR.position.y = CAP_Y; capR.scale.set(1, FLAT, 1); p.add(capR);
    const gills = cyl(CAP_R * 0.98, 0.13, 0.05, lambert("#f3ead8"), 0, CAP_Y - 0.025, 0); p.add(gills);
    const dots = [[0, 0], [0.55, 0], [0.55, 1.6], [0.55, 3.1], [0.55, 4.7], [0.95, 0.8], [0.95, 2.4], [0.95, 3.9], [0.95, 5.5]];
    for (const [th, ph] of dots) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), white);
      d.position.set(Math.sin(th) * Math.cos(ph) * CAP_R, CAP_Y + Math.cos(th) * CAP_R * FLAT, Math.sin(th) * Math.sin(ph) * CAP_R);
      d.scale.set(1, 0.5, 1); d.lookAt(d.position.x * 2, CAP_Y + (d.position.y - CAP_Y) * 2 / FLAT, d.position.z * 2); d.rotateX(Math.PI / 2);
      p.add(d);
    }
  } else if (hatId === "feather") {
    // 帽子のリボンに、羽根を1本。横から後ろへ斜めに流れるように刺す
    const brown = lambert("#6b5a3e");
    p.add(cyl(0.21, 0.21, 0.02, brown, 0, 1.72, 0), cyl(0.12, 0.14, 0.11, brown, 0, 1.78, 0), cyl(0.142, 0.142, 0.03, lambert("#3a2a20"), 0, 1.75, 0));
    const feather = new THREE.Group();
    feather.position.set(0.12, 1.76, 0.06);           // 帽子の右後ろのリボン
    feather.rotation.set(0.55, 0, -0.22);             // 斜め後ろ上へ流し、少し外へ開く
    const vane = (color, sx, y, len) => {             // 羽（細長いだ円）
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), lambert(color));
      m.scale.set(0.006, len, sx); m.position.y = y; return m;     // 平たい面を外（横）に向ける
    };
    feather.add(vane("#2f7fd1", 0.032, 0.16, 0.15), vane("#e9eef5", 0.022, 0.29, 0.05));   // 青い羽と白い先
    feather.add(vane("#1d4f8f", 0.01, 0.14, 0.16));                                       // 羽の中の濃い筋
    feather.add(cyl(0.004, 0.006, 0.36, lambert("#efe6d2"), 0.004, 0.14, 0));             // 軸
    p.add(feather);
  }

  // ---- 小物 ----
  let drone = null;
  if (accId === "binoculars") {
    // 首から下げた双眼鏡: レンズ（筒）は下を向いて胸に沿い、上の接眼部がやや前に傾く
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 16, Math.PI), black);
    strap.position.set(0, 1.38, -0.13); strap.rotation.z = Math.PI; p.add(strap);
    const bino = new THREE.Group();
    bino.position.set(0, 1.18, -0.18); bino.rotation.x = 0.25;
    for (const s of [-1, 1]) bino.add(cyl(0.032, 0.036, 0.13, black, s * 0.038, 0, 0), cyl(0.022, 0.022, 0.03, dark, s * 0.038, 0.08, 0));
    bino.add(box(0.05, 0.05, 0.03, dark, 0, 0.03, 0));
    p.add(bino);
  } else if (accId === "stethoscope") {
    const tube = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), black);
    tube.position.set(0, 1.43, -0.135); tube.rotation.z = Math.PI;
    const chest = cyl(0.03, 0.03, 0.015, lambert("#b8bcc2"), 0.11, 1.33, -0.14);
    chest.rotation.x = Math.PI / 2;
    p.add(tube, chest, box(0.012, 0.09, 0.012, black, 0.11, 1.39, -0.137));
  } else if (accId === "backpack") {
    p.add(box(0.34, 0.44, 0.16, lambert("#b5652e"), 0, 1.17, 0.21));
  } else if (accId === "mask") {
    p.add(box(0.15, 0.07, 0.03, white, 0, 1.6, -0.12));
  } else if (accId === "notebook") {
    // 右手に野帳（緑の表紙）
    arms[1].add(box(0.12, 0.16, 0.03, lambert("#3c7a4d"), 0, -0.6, -0.08));
  } else if (accId === "bugnet" || accId === "dipnet") {
    // 網は背中に斜めにかける（左の腰から右肩の上へ）。枠は右肩の上の外側に出して、頭に重ならないようにする。
    // 網の袋は枠の全周につながって、背中の後ろへ垂れる
    // 虫とり網: 丸い枠に白い網。タモ網（ガサガサ用）: U 字の枠に黒く深い網。付け根が丸く、先端がまっすぐな棒（川底や草の根元をこする）
    const dip = accId === "dipnet";
    const net = new THREE.Group();
    net.position.set(-0.15, 0.75, 0.17);   // 柄の下の端（左の腰の後ろ）
    net.rotation.z = -0.55;                // 上を右へ倒す（右肩の上へ）
    const metal = lambert(dip ? "#8a9299" : "#9aa4ad");
    const meshMat = lambert(dip ? "#1d1f22" : "#f2f2f2", { transparent: true, opacity: dip ? 0.62 : 0.78, side: THREE.DoubleSide });
    net.add(cyl(0.013, 0.013, 1.3, lambert(dip ? "#b8bec4" : "#c9a66b"), 0, 0.5, 0)); // 柄（タモ網は銀色の金属、虫とり網は木）
    const F = new THREE.Group();
    F.position.y = 1.16;                                                        // 柄の先
    const R = dip ? 0.17 : 0.16;
    const outline = [];
    if (dip) {
      // U 字の枠（幅 40cm・高さ 40cm）: 柄の付け根から半円で広がり、両側はまっすぐ上がって、先端は白っぽいまっすぐな棒
      const HW = 0.2, H = 0.4;
      const u = [];                                                             // 枠の金属の部分（先端の棒を除く U 字）
      u.push([-HW, H]);
      for (let i = 0; i <= 18; i++) { const a = Math.PI + (i / 18) * Math.PI; u.push([Math.cos(a) * HW, HW + Math.sin(a) * HW]); }
      u.push([HW, H]);
      const curve = new THREE.CatmullRomCurve3(u.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
      F.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.009, 6, false), metal));
      const tip = lambert("#e6e8ea");
      const bar = cyl(0.012, 0.012, HW * 2 + 0.02, tip, 0, H, 0); bar.rotation.z = Math.PI / 2; F.add(bar);   // 先端のまっすぐな棒
      for (const sx of [-1, 1]) F.add(box(0.03, 0.04, 0.03, tip, sx * HW, H - 0.01, 0));                    // 角の継ぎ目
      // 網の口: U 字と、先端の棒（網は枠の全周につく）
      for (const pt of u.slice(0, -1)) outline.push(pt);
      outline.push([HW, H]);
      for (let i = 1; i < 10; i++) outline.push([HW - (2 * HW * i) / 10, H]);
    } else {
      // 丸い枠: 柄の先が枠の下の端
      F.position.y += R;
      F.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 6, 24), metal));
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; outline.push([Math.cos(a) * R, Math.sin(a) * R]); }
    }
    F.add(new THREE.Mesh(pouchGeometry(outline, dip ? 0.4 : 0.36, dip ? [0, 0.24] : [0, 0], 12), meshMat));
    net.add(F);
    p.add(net);
  } else if (accId === "camera") {
    // 望遠レンズのカメラを、肩から斜めがけ
    const strap = box(0.03, 0.75, 0.02, dark, 0, 1.17, -0.135); strap.rotation.z = 0.62; p.add(strap);
    const cam = new THREE.Group();
    // ストラップで吊ったカメラは、重い望遠レンズが下を向く（本体は上、レンズは脚の方へ）
    cam.position.set(0.14, 1.06, -0.18);
    cam.add(box(0.13, 0.09, 0.08, dark));
    cam.add(cyl(0.038, 0.042, 0.2, lambert("#e9e6dc"), 0, -0.14, 0), cyl(0.046, 0.046, 0.03, dark, 0, -0.255, 0));
    p.add(cam);
  } else if (accId === "drone") {
    // ドローンの操縦: 手に送信機、肩の上にドローン
    const tx = new THREE.Group();
    tx.position.set(0, -0.6, -0.08);
    tx.add(box(0.16, 0.03, 0.1, dark), box(0.01, 0.08, 0.01, dark, -0.06, 0.05, 0.04), box(0.01, 0.08, 0.01, dark, 0.06, 0.05, 0.04));
    arms[1].add(tx);
    // ドローン（クアッドコプター）。プロペラが回り、上下にゆれる
    drone = new THREE.Group();
    drone.add(box(0.16, 0.05, 0.16, lambert("#eceff1")), box(0.08, 0.03, 0.03, dark, 0, -0.035, -0.08));
    const rotors = [];
    for (const [ax, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const arm = box(0.2, 0.015, 0.02, dark, ax * 0.08, 0, az * 0.08);
      arm.rotation.y = ax * az > 0 ? -Math.PI / 4 : Math.PI / 4;
      const rotor = cyl(0.075, 0.075, 0.004, lambert("#9aa4ad", { transparent: true, opacity: 0.55 }), ax * 0.14, 0.03, az * 0.14);
      drone.add(arm, rotor); rotors.push(rotor);
    }
    drone.position.set(0.5, 2.1, 0.15);
    drone.userData.rotors = rotors;
    p.add(drone);
  }
  p.userData.style = encodeLook(base, look);
  p.userData.base = base;
  // 全身 → 上半身 → 頭 の入れ子にする（お辞儀や寝転がるため）。ドローンは体の動きと関係なく浮かせておく
  const rig = rigPerson(p, legs, arms, drone ? [drone] : []);
  // ジェスチャー: { id, t0 }（t0 は performance.now() の秒）。同じ id と t0 なら誰の画面でも同じ動きになる
  p.userData.gesture = null;
  p.userData.playGesture = (id, t0 = performance.now() / 1000) => { p.userData.gesture = { id, t0 }; };
  p.userData.stopGesture = () => { p.userData.gesture = null; };
  p.userData.gestureActive = () => !!p.userData.gesture && !gestureDone(p.userData.gesture, performance.now() / 1000);

  // 歩きの姿勢（phase・amp は動物と同じ意味）。rideHalfWidth に乗る動物の胴の半分の幅を渡すと、またがる姿勢になる
  p.userData.animate = (phase, amp, rideHalfWidth = 0) => {
    if (drone) {
      const t = performance.now() / 1000;
      drone.position.y = 2.1 + Math.sin(t * 1.7) * 0.06;
      drone.rotation.z = Math.sin(t * 1.3) * 0.05;
      for (const r of drone.userData.rotors) r.rotation.y = t * 40;
    }
    if (rideHalfWidth) {
      // 脚は胴の両側へ斜め下に開き、少し前へ。腕は前に出して手綱を持つ形
      const spread = Math.asin(Math.min(0.95, (rideHalfWidth + 0.1) / 0.86));
      // rotation.x は正で前（-Z）へ振る
      legs.forEach((l, i) => { l.rotation.set(0.3, 0, (i ? 1 : -1) * spread); });
      arms.forEach((a, i) => { a.rotation.set(0.85, 0, (i ? -1 : 1) * 0.18); });
    } else {
      legs.forEach((l, i) => { l.rotation.set(Math.sin(phase) * amp * (i ? -1 : 1), 0, 0); });
      arms.forEach((a, i) => { a.rotation.set(-Math.sin(phase) * amp * 0.8 * (i ? -1 : 1), 0, 0); });
    }
    // ジェスチャーは基本の姿勢の上に重ねる。終わったら消す
    const now = performance.now() / 1000;
    if (p.userData.gesture && gestureDone(p.userData.gesture, now)) p.userData.gesture = null;
    applyGesture(rig, p.userData.gesture, now, !!rideHalfWidth);
  };
  p.userData.seatOffset = 0.86; // 座ったとき、腰（脚の付け根）から足元までの高さ
  return p;
}

// ---------------------------------------------------------------
// ワシ（人が乗れるように実物の約3倍。翼を広げると約6m）
// ---------------------------------------------------------------
function makeEagle(c) {
  const e = new THREE.Group();
  const inner = new THREE.Group(); // 実物大で組み立て、最後に拡大する
  const S = 2.8;
  const bodyMat = lambert(c.body), headMat = lambert(c.head), white = lambert("#f4f3ee");
  const beakMat = lambert(c.beak), legMat = lambert("#e8c23a"), dark = lambert("#141414");

  // 胴体（体・頭・尾・翼）は腰を中心に回す。地上では体を起こし、飛ぶときは水平にする。脚は回さない
  const torso = new THREE.Group();
  torso.position.set(0, 0.32, 0.02);
  inner.add(torso);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bodyMat);
  body.scale.set(0.17, 0.16, 0.38); body.position.set(0, 0.13, -0.02);
  torso.add(body);
  if (c.thighs) { // オオワシ: 白いもも
    const t = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), white);
    t.scale.set(0.15, 0.09, 0.14); t.position.set(0, 0.02, 0.03);
    torso.add(t);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.23, -0.38);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), headMat);
  skull.scale.set(1, 1, 1.15);
  head.add(skull);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(c.beakR, 0.14, 8), beakMat);
  beak.rotation.x = -Math.PI / 2 - 0.35; beak.position.set(0, -0.02, -0.15);
  head.add(beak);
  for (const s of [-1, 1]) head.add(box(0.02, 0.02, 0.02, dark, s * 0.07, 0.03, -0.06));
  torso.add(head);
  // 尾（白い扇形）
  const tail = box(0.22, 0.025, 0.24, white, 0, 0.13, 0.46);
  torso.add(tail);
  // 脚（付け根で回す。飛んでいるときは後ろへたたむ）
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.07, 0.32, 0.02);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.3, 6), legMat);
    shin.position.y = -0.17;
    leg.add(shin, box(0.07, 0.02, 0.08, legMat, 0, -0.31, -0.03));
    inner.add(leg); legs.push(leg);
  }
  // 翼: 肩を中心に回す。たたむと体に沿って後ろへ、広げると左右へ
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.14, 0.2, -0.1);
    w.add(box(0.55, 0.03, 0.34, bodyMat, s * 0.28, 0, 0.04));             // 内側
    w.add(box(0.5, 0.025, 0.26, lambert(c.tip), s * 0.8, 0, 0.08));      // 風切り羽
    if (c.shoulder) w.add(box(0.3, 0.035, 0.1, white, s * 0.2, 0.005, -0.1)); // オオワシ: 肩の白
    torso.add(w); wings.push({ w, s });
  }
  inner.scale.setScalar(S);
  e.add(inner);

  e.userData.flying = false;
  e.userData.animate = (phase, amp, t) => {
    if (e.userData.flying) {
      // 羽ばたき（amp が大きいほど大きく）
      for (const { w, s } of wings) {
        w.position.x = s * 0.14;
        w.rotation.set(0, 0, s * (0.08 + Math.sin(phase) * (0.15 + amp)), "XYZ");
      }
      torso.rotation.x = 0;
      head.rotation.x = 0;
      for (const l of legs) l.rotation.x = -1.4;
    } else {
      // 地上: 翼は縦にして体の両脇に沿わせ、先を後ろへ向けてたたむ（回す順: 翼の軸で90度 → 後ろへ）
      for (const { w, s } of wings) {
        w.position.x = s * 0.17;
        w.rotation.set(Math.PI / 2, -s * 1.52, 0, "YZX");
      }
      torso.rotation.x = 0.75;  // 体を起こす（止まっているワシの姿勢）
      head.rotation.x = -0.65;  // 頭は水平に戻して前を見る
      for (const l of legs) l.rotation.x = 0;
    }
    head.rotation.y = Math.sin(t * 0.5) * 0.25;
  };
  e.userData.saddleY = 0.61 * S;
  e.userData.halfWidth = 0.17 * S;
  return e;
}

// オジロワシ: 茶色の体、淡い色の頭、白い尾、黄色いくちばし
export const makeWhiteTailedEagle = () =>
  makeEagle({ body: "#5c4733", head: "#cdbf9f", tip: "#3a2c20", beak: "#e8c23a", beakR: 0.035 });
// オオワシ: 黒褐色の体、肩ともも・尾が白、大きなオレンジ色のくちばし
export const makeStellersSeaEagle = () =>
  makeEagle({ body: "#2a2420", head: "#2e2824", tip: "#1c1816", beak: "#f09a1e", beakR: 0.05, shoulder: true, thighs: true });

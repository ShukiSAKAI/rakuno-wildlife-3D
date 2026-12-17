import { motionPreference } from "../ui/motion.js";
// 野生動物。鳥と蝶の一部は専用モデルが届くまで、簡単な形で描く。
// 季節で出る・出ないが変わるもの、めったに出ないもの（レア）、出すかどうかを選べるもの（外来種のアライグマ）がある。
// 足元が原点、正面が -Z 方向（models.js と同じ）。
import * as THREE from "three";
import { makeQuadruped, makeFox, makeTanuki, makeSquirrel } from "../characters/models.js";
import { settleBird, betweenBranches } from "./birch-perches.js";
import { fieldModel } from "./wildlife-models.js";
import { visitors, traceVisitor } from "./wildlife-sites.js";

const lambert = (color) => new THREE.MeshLambertMaterial({ color });
const sphere = (r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
};

// ---- 鳥（size: 頭から尾の先までの長さの目安 m） ----
// upright: フクロウのように体を立てる。disc: 顔の円盤（フクロウ）。tufts: 耳のような羽（シマフクロウ）
function makeBird(o) {
  const a = new THREE.Group();
  const inner = new THREE.Group();
  a.add(inner);
  const body = lambert(o.body), belly = lambert(o.belly || o.body), head = lambert(o.head || o.body), wingM = lambert(o.wing || o.body);
  const up = !!o.upright;
  // 胴
  const torso = sphere(0.5, body, 0, up ? 1.0 : 0.85, up ? 0.05 : 0, 0.82, up ? 1.25 : 0.8, up ? 0.85 : 1.2);
  inner.add(torso);
  inner.add(sphere(0.42, belly, 0, up ? 0.92 : 0.72, up ? -0.18 : -0.22, 0.75, up ? 1.1 : 0.7, 0.8));
  if (o.stripe) inner.add(sphere(0.12, lambert(o.stripe), 0, 0.8, -0.5, 0.6, 2.2, 0.4)); // シジュウカラの胸のネクタイ
  if (o.spots) for (let i = 0; i < 8; i++) inner.add(sphere(0.05, lambert(o.spots), (i % 3 - 1) * 0.18, 0.62 + Math.floor(i / 3) * 0.12, -0.55, 1, 1, 0.4));
  if (o.flank) for (const s of [-1, 1]) inner.add(sphere(0.18, lambert(o.flank), s * 0.33, 0.66, 0.15, 0.6, 0.7, 1.2));
  // 頭
  const hg = new THREE.Group();
  hg.position.set(0, up ? 1.95 : 1.3, up ? -0.05 : -0.5);
  inner.add(hg);
  const hr = o.headR || (up ? 0.48 : 0.36);
  hg.add(sphere(hr, head));
  if (o.cap) hg.add(sphere(hr * 1.02, lambert(o.cap), 0, hr * 0.25, 0.02, 1, 0.65, 1));
  if (o.cheek) for (const s of [-1, 1]) hg.add(sphere(hr * 0.45, lambert(o.cheek), s * hr * 0.72, -hr * 0.12, -hr * 0.15, 0.5, 0.9, 1));
  if (o.eyeStripe) for (const s of [-1, 1]) hg.add(sphere(hr * 0.5, lambert(o.eyeStripe), s * hr * 0.78, hr * 0.12, -hr * 0.2, 0.35, 0.3, 1.2));
  if (o.brow) for (const s of [-1, 1]) hg.add(sphere(hr * 0.45, lambert(o.brow), s * hr * 0.8, hr * 0.38, -hr * 0.2, 0.3, 0.25, 1.1));
  if (o.disc) hg.add(sphere(hr * 0.92, lambert(o.disc), 0, -hr * 0.05, -hr * 0.45, 1, 0.95, 0.45));
  if (o.tufts) for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.22, hr * 0.8, 5), head);
    t.position.set(s * hr * 0.6, hr * 0.85, 0); t.rotation.z = s * -0.5;
    hg.add(t);
  }
  const eyeR = o.eyeR || (up ? 0.13 : 0.07);
  for (const s of [-1, 1]) {
    hg.add(sphere(eyeR, lambert(o.eye || "#141414"), s * hr * (up ? 0.38 : 0.62), hr * 0.12, -hr * (up ? 0.85 : 0.55)));
    if (o.eye && o.eye !== "#141414") hg.add(sphere(eyeR * 0.5, lambert("#111"), s * hr * (up ? 0.38 : 0.62), hr * 0.12, -hr * (up ? 0.85 : 0.55) - eyeR * 0.6));
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(o.beakR || 0.07, o.beakLen || 0.22, 6), lambert(o.beak || "#2a2a2a"));
  beak.rotation.x = up ? -Math.PI / 2 - 0.6 : -Math.PI / 2;
  beak.position.set(0, up ? -hr * 0.25 : -hr * 0.05, -hr - (o.beakLen || 0.22) * 0.4);
  hg.add(beak);
  // 尾
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, o.tailLen || 0.5), lambert(o.tail || o.wing || o.body));
  tail.position.set(0, up ? 0.45 : 0.8, up ? 0.45 : 0.55 + (o.tailLen || 0.5) / 2);
  tail.rotation.x = up ? -1.1 : -0.25;
  inner.add(tail);
  // 翼（付け根で回して羽ばたく）
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.38, up ? 1.35 : 1.0, up ? 0.05 : 0.05);
    const blade = sphere(0.5, wingM, s * 0.35, 0, 0.15, 0.75, 0.12, up ? 0.7 : 1.0);
    w.add(blade);
    inner.add(w); wings.push({ w, s });
  }
  // 脚
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, up ? 0.4 : 0.45, 5), lambert(o.leg || "#4a3a2a"));
    l.position.set(s * 0.15, up ? 0.2 : 0.22, up ? -0.05 : 0);
    inner.add(l);
  }
  // 小鳥は見つけやすいよう少し大きめ、大きな鳥（タカ・カモメ・フクロウ）は実物に近い大きさ
  inner.scale.setScalar(o.size < 0.3 ? o.size : o.size * 0.5);
  const seed = Math.random() * 10;
  a.userData.animate = (phase, amp, t, flying, perched = false) => {
    hg.rotation.z = perched ? .33 * Math.max(0, Math.sin(t*1.7+seed)) ** 5 : 0;
    for (const { w, s } of wings) w.rotation.y = perched ? -s * 1.45 : 0;
    if (flying) {
      hg.rotation.y = 0;
      for (const { w, s } of wings) w.rotation.z = s * Math.sin(t * (o.size > 0.4 ? 5 : 18) + seed) * (o.glide ? 0.25 : 0.9);
      inner.position.y = 0;
    } else {
      for (const { w, s } of wings) w.rotation.z = perched ? -s * .36 : s * .05;
      // ぴょこぴょこ歩く: 体は小さく上下し、頭を前後に振る
      const walking = amp > 0.01;
      inner.position.y = walking ? Math.abs(Math.sin(phase)) * o.size * 0.07 : 0;
      hg.position.z = (up ? -0.05 : -0.5) + (walking ? Math.sin(phase * 2) * 0.08 : 0);
      hg.rotation.y = walking ? 0 : Math.sin(t * 1.3 + seed) * (up ? 0.9 : 0.5);
    }
  };
  return a;
}

// ---- 模様の絵（テクスチャ）: 縦じま（v）・横じま（h）・帯（band） ----
function patternTex(base, line, kind, n = 14, seed = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = line; g.lineCap = "round";
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  if (kind === "v") {
    // 羽の1枚1枚に入った細い縦じま（フクロウの胸）
    g.lineWidth = 1.6;
    for (let i = 0; i < n * 5; i++) {
      const x = r() * 128, y = r() * 128, L = 6 + r() * 10;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 1.5, y + L / 2, x, y + L); g.stroke();
    }
  } else if (kind === "h") {
    // 細かい横じま（ハイタカの胸・翼の裏）
    g.lineWidth = 2.2;
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5) * 128 / n;
      g.beginPath();
      for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x * 0.2 + i) * 1.6);
      g.stroke();
    }
  } else if (kind === "band") {
    // 太い帯（尾の帯）
    g.fillStyle = line;
    for (let i = 0; i < n; i++) g.fillRect(0, (i + 0.3) * 128 / n, 128, 128 / n * 0.35);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const texMat = (base, line, kind, n, repeat = [1, 1]) => {
  const map = patternTex(base, line, kind, n);
  map.repeat.set(...repeat);
  return new THREE.MeshLambertMaterial({ map });
};

// ---- フクロウ（高さ 約0.5m を基準に、size 倍する） ----
// 首がなく、丸い大きな頭がずんぐりした卵形の体にそのまま乗る。顔は平たい円盤で、目は前を向く。
// tufts: 羽角（シマフクロウは、ぼさぼさで横に張り出す）。throat: のどの白い帯。eyeLid: 目の上の影
function makeOwl(o) {
  const a = new THREE.Group();
  const inner = new THREE.Group();
  a.add(inner);
  const headM = lambert(o.head), wingM = texMat(o.wing, o.wingLine, "v", 10, [2, 2]);
  // 体（卵形）。胸は羽ごとの細い縦じま
  inner.add(sphere(0.15, wingM, 0, 0.24, 0.02, o.wide || 1, 1.35, 0.92));
  inner.add(sphere(0.135, texMat(o.belly, o.streak, "v", 16, [2, 1]), 0, 0.23, -0.04, (o.wide || 1) * 0.98, 1.32, 0.72));
  // 頭（首なし。体に少しめりこませる）
  const hg = new THREE.Group();
  hg.position.set(0, 0.47, -0.005);
  inner.add(hg);
  hg.add(sphere(0.125, headM, 0, 0, 0, 1.12, 0.95, 1));
  // 顔（平たい円盤）。ふちの輪は、エゾフクロウははっきり、シマフクロウは目立たない
  hg.add(sphere(0.105, lambert(o.disc), 0, -0.01, -0.075, 1.05, 0.95, 0.38));
  if (o.rim) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 6, 20), lambert(o.rim));
    rim.position.set(0, -0.01, -0.085); rim.scale.set(1.05, 0.95, 1);
    hg.add(rim);
  }
  if (o.throat) inner.add(sphere(0.1, lambert(o.throat), 0, 0.385, -0.055, 1.0, 0.2, 0.62)); // のどの白い帯
  for (const s of [-1, 1]) {
    hg.add(sphere(0.026, lambert(o.eye), s * 0.045, 0.012, -0.11, 1, 1, 0.5));
    if (o.pupil) hg.add(sphere(0.012, lambert("#0d0b09"), s * 0.045, 0.012, -0.124, 1, 1, 0.4));
    hg.add(sphere(0.032, lambert(o.lid || o.rim || o.head), s * 0.046, 0.034, -0.1, 1.15, 0.35, 0.5)); // 目の上の影（にらむような顔）
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.045, 6), lambert(o.beak));
  beak.rotation.x = Math.PI + 0.45; beak.position.set(0, -0.035, -0.12);
  hg.add(beak);
  // 羽角: 何枚かの羽を、横に扇のように広げる（ぼさぼさ）
  if (o.tufts) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.09 + k * 0.01, 0.014, 0.035), headM);
    t.position.set(s * (0.1 + k * 0.006), 0.07 + k * 0.012, 0.01 - k * 0.012);
    t.rotation.set(0, s * (0.15 + k * 0.12), s * (-0.15 - k * 0.18));
    hg.add(t);
  }
  // 翼（体の両脇にたたむ。飛ぶときは横に広げる）。まだら模様
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.125 * (o.wide || 1), 0.37, 0.03);
    w.add(sphere(0.15, texMat(o.wing, o.wingLine, "h", 9, [1, 2]), 0, -0.12, 0.02, 0.3, 1.2, 0.8));
    inner.add(w); wings.push({ w, s });
  }
  // 尾（白い帯）と、羽毛でおおわれた足
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.13), o.tailBand ? texMat(o.wing, o.tailBand, "band", 4) : wingM);
  tail.position.set(0, 0.05, 0.12); tail.rotation.x = -1.1;
  inner.add(tail);
  for (const s of [-1, 1]) inner.add(sphere(0.032, lambert(o.feet || o.belly), s * 0.05, 0.03, -0.04, 1, 0.8, 1.3));
  inner.scale.setScalar(o.size);
  const seed = Math.random() * 10;
  a.userData.animate = (phase, amp, t, flying) => {
    if (flying) {
      for (const { w, s } of wings) w.rotation.set(0, 0, s * (1.45 + Math.sin(t * 4 + seed) * 0.35));
      inner.rotation.x = -0.9;
      hg.rotation.set(0.9, 0, 0);
    } else {
      for (const { w, s } of wings) w.rotation.set(0, 0, s * 0.04);
      inner.rotation.x = 0;
      hg.rotation.set(0, Math.sin(t * 0.5 + seed) * 1.2 * (Math.sin(t * 0.13 + seed) > 0.3 ? 1 : 0.3), 0);
    }
  };
  return a;
}

// ---- ハイタカ（全長 約0.35m）: 灰色の背中、白い胸に細かい赤茶色の横じま、オレンジの目、帯の入った長い尾 ----
// ふだんは空で翼を広げて輪を描く（ときどき羽ばたく）。止まると翼をたたんで体を立てる
function makeHawk() {
  const a = new THREE.Group();
  const inner = new THREE.Group();
  a.add(inner);
  const back = lambert("#6d7884"), barred = texMat("#f3eee6", "#b0673e", "h", 16, [1, 2]);
  const body = new THREE.Group();
  inner.add(body);
  body.add(sphere(0.06, back, 0, 0, 0.01, 1, 0.85, 2.2));         // 背中
  body.add(sphere(0.058, barred, 0, -0.012, -0.01, 0.95, 0.8, 2)); // 胸・腹（横じま）
  // 頭
  const hg = new THREE.Group();
  hg.position.set(0, 0.02, -0.13);
  body.add(hg);
  hg.add(sphere(0.042, back, 0, 0, 0, 0.95, 0.9, 1.05));
  hg.add(sphere(0.036, lambert("#f1ece4"), 0, -0.012, -0.012, 0.9, 0.7, 1)); // ほお・のど
  for (const s of [-1, 1]) {
    hg.add(sphere(0.011, lambert("#f0a020"), s * 0.026, 0.008, -0.026));
    hg.add(sphere(0.006, lambert("#111"), s * 0.03, 0.008, -0.03));
    hg.add(sphere(0.013, lambert("#eae4da"), s * 0.026, 0.024, -0.02, 1.3, 0.3, 1)); // 白いまゆ
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.026, 6), lambert("#2a2a2a"));
  beak.rotation.x = -Math.PI / 2 - 0.5; beak.position.set(0, -0.004, -0.05);
  hg.add(beak);
  // 尾（長く、濃い帯が4本）
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.17), texMat("#77828e", "#2e3238", "band", 4));
  tail.geometry.translate(0, 0, 0.085);
  tail.position.set(0, 0, 0.11);
  body.add(tail);
  // 翼: 丸みのある幅広い翼。裏は白地に横じま、表は灰色
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.04, 0.01, -0.01);
    const top = sphere(0.1, back, s * 0.1, 0.004, 0.01, 1.05, 0.06, 0.45);
    const under = sphere(0.1, barred, s * 0.1, -0.002, 0.01, 1.03, 0.05, 0.44);
    const tip = sphere(0.05, back, s * 0.2, 0.002, 0.03, 0.9, 0.05, 0.6); // 指のような風切羽の先
    w.add(top, under, tip);
    body.add(w); wings.push({ w, s });
  }
  // 黄色い脚
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 5), lambert("#e8b23a"));
    l.position.set(s * 0.02, -0.05, 0.02);
    body.add(l); legs.push(l);
  }
  const S = 1.6; // 見つけやすいよう少し大きめ
  inner.scale.setScalar(S);
  const seed = Math.random() * 10;
  a.userData.animate = (phase, amp, t, flying) => {
    if (flying) {
      // 水平に翼を広げて滑空し、ときどき数回羽ばたく
      body.rotation.set(0, 0, Math.sin(t * 0.4 + seed) * 0.25);
      body.position.y = 0;
      const flap = Math.sin(t * 0.7 + seed) > 0.55 ? Math.sin(t * 14) * 0.5 : 0.05;
      for (const { w, s } of wings) { w.rotation.set(0, 0, s * flap); w.scale.set(1, 1, 1); }
      hg.rotation.set(0, 0, 0);
      for (const l of legs) l.rotation.x = -1.4;
    } else {
      // 止まる: 体を立て、翼を体に沿わせてたたむ
      body.rotation.set(1.0, 0, 0);
      body.position.y = 0.12;
      for (const { w, s } of wings) { w.rotation.set(0, 0, s * -1.45); w.scale.set(0.55, 1, 1); }
      hg.rotation.set(-1.0, Math.sin(t * 0.8 + seed) * 0.8, 0);
      for (const l of legs) l.rotation.x = -1.0;
    }
  };
  return a;
}

// ---- 四つ足 ----
const makeVole = () => makeQuadruped({
  color: "#6e5640", legColor: "#4a3a2c", footColor: "#3a2e24",
  r: 0.035, len: 0.05, bodyY: 0.045, legX: 0.022, legZ: 0.03, legR: 0.007,
  neckR: 0.025, headY: 0.06, headZ: -0.06, headTilt: 0.05,
  head: [0.04, 0.035, 0.045], snout: [0.018, 0.016, 0.016], snoutColor: "#5a4634",
  ears: "round", earSize: 0.01, earColor: "#4a3a2c",
  tailLen: 0.035, tailR: 0.006, tailAngle: 0.3,
});
function makeHare(color) {
  return makeQuadruped({
    color, legColor: color, footColor: color === "#f4f3ef" ? "#e6e3da" : "#6d553c",
    r: 0.11, len: 0.16, sy: 1.05, bodyY: 0.22, legX: 0.07, legZ: 0.1, legZ2: 0.13, legR: 0.022,
    neckR: 0.07, headY: 0.33, headZ: -0.2, headTilt: -0.15,
    head: [0.1, 0.1, 0.12], snout: [0.05, 0.05, 0.05],
    ears: "round", earSize: 0.001,
    tailLen: 0.05, tailR: 0.045, bushy: true, tailColor: "#f7f6f2", tailAngle: 2.2,
    extras: (a, { head, hh }) => {
      for (const s of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(s * 0.03, hh * 0.45, 0.01); ear.rotation.set(0.35, 0, s * -0.15);
        const e = sphere(0.1, lambert(color), 0, 0.09, 0, 0.22, 1, 0.1);
        const tip = sphere(0.03, lambert("#1a1a1a"), 0, 0.18, 0, 0.7, 0.8, 0.35); // 耳の先は一年中黒い
        ear.add(e, tip); head.add(ear);
      }
    },
  });
}
// 季節で毛の色が変わる: 春〜秋は茶色、冬は白
function makeSnowHare() {
  const g = new THREE.Group();
  const brown = makeHare("#8a6b4b"), white = makeHare("#f4f3ef");
  g.add(brown, white);
  g.userData.setSeason = (season) => { white.visible = season === "winter"; brown.visible = !white.visible; };
  g.userData.animate = (...p) => { brown.userData.animate(...p); white.userData.animate(...p); };
  g.userData.setSeason("summer");
  return g;
}
const makeRaccoon = () => makeQuadruped({
  color: "#8b867e", legColor: "#3a3632", footColor: "#2a2622",
  r: 0.15, len: 0.24, sx: 1.05, bodyY: 0.3, legX: 0.08, legZ: 0.13, legR: 0.026,
  neckR: 0.09, headY: 0.38, headZ: -0.3, headTilt: 0,
  head: [0.17, 0.13, 0.14], snout: [0.06, 0.05, 0.08], snoutColor: "#ece9e2",
  ears: "point", earSize: 0.045, earColor: "#f0eee8",
  tailLen: 0.32, tailR: 0.065, bushy: true, tailTip: "#26231f", tailAngle: 0.9,
  extras: (a, { head, hw, hh, hd }) => {
    head.add(new THREE.Mesh(new THREE.BoxGeometry(hw * 1.04, hh * 0.3, 0.02), lambert("#1b1916")).translateY(hh * 0.08).translateZ(-hd * 0.76)); // 目のまわりの黒い帯
    head.add(new THREE.Mesh(new THREE.BoxGeometry(hw * 0.9, hh * 0.1, 0.02), lambert("#f2f0ea")).translateY(hh * 0.3).translateZ(-hd * 0.77)); // 白いまゆ
  },
});

// ---- 止まり木（フクロウ用の古い杭） ----
function makePerch(h) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, h, 7), lambert("#5c4632"));
  pole.position.y = h / 2;
  g.add(pole);
  return g;
}

// 読み込み前・遠景用。蝶と水鳥は、翼を広げた鳥とは違う輪郭を残す。
function makeFlutter(dark) {
  const group = new THREE.Group();
  group.add(sphere(.014,lambert("#483124"),0,0,0,.55,.61,3.3));
  const paint=lambert(dark);
  const wings=[-1,1].map(s=>{
    const pivot=new THREE.Group();
    pivot.add(sphere(.047,paint,s*.046,0,-.018,1,.074,.8),sphere(.037,paint,s*.036,0,.025,1,.084,.7));
    group.add(pivot);
    return pivot;
  });
  group.userData.animate = phase=>{
    wings[1].rotation.z=.58+.65*Math.sin(phase);
    wings[0].rotation.z=-wings[1].rotation.z;
  };
  return group;
}

function makeSwimmer() {
  const group=new THREE.Group();
  group.add(sphere(.13,lambert("#934b30"),0,.042,.025,1,.88,1.88),
    sphere(.103,lambert("#346453"),0,.164,-.137),
    sphere(.041,lambert("#ca633e"),0,.146,-.24,1,.55,1.6));
  const wing=lambert("#df8734");
  for (const side of [-1,1]) group.add(sphere(.064,wing,.072*side,.139,.097,.3,1.58,1.24));
  group.userData.animate=phase=>{group.rotation.x=.035*Math.sin(phase);};
  return group;
}

const butterflyColor={cabbage:"#fff9dc",peacock:"#ab422a",swallowtail:"#d8b551",maackii:"#205952"};
function spawn(t) {
  if (!t.asset) return t.make();
  let basic;
  if(t.make) basic=t.make();
  else if(t.move==="flutter") basic=makeFlutter(butterflyColor[t.asset]);
  else if(t.move==="swim") basic=makeSwimmer();
  else if(t.move==="soar") basic=makeHawk();
  else {
    const crow=t.asset==="crow";
    basic=makeBird({size:crow ? .68:.155,body:crow?"#292537":"#895635",wing:crow?"#1f202b":"#514947"});
  }
  return fieldModel(t,basic);
}

// ---- 種の一覧 ----
// move: hop（飛び回り、ときどき降りて歩く小鳥）/ walk（歩く）/ perch（杭の上にとまる）/ soar（空で輪を描く）
// seasons: 出る季節（なければ一年中）。chance: このセッションで出る確率（なければ必ず出る）
// rarity: 表示用の出にくさ。flock: 群れでいる。flag: 設定で出す・出さないを選べる。group: 苦手な生き物の分類
export const WILD_TYPES = {
  ...visitors,
  fox: { name:"キタキツネ", sci:"Vulpes vulpes schrencki", move:"walk", count:7, speed:1.2, callSpeed:9,
    asset:"fox", make:makeFox, note:"遠くから、黒い足先とふさふさした尾を見てみよう。雪の上では足跡が一列に並ぶことがあるよ。" },
  tanuki: { name:"エゾタヌキ", sci:"Nyctereutes procyonoides albus", move:"walk", count:5, speed:1.2, callSpeed:6,
    asset:"tanuki", make:makeTanuki, note:"アライグマと見分けるなら尾に注目。エゾタヌキの尾には、しま模様がないよ。" },
  squirrel: { name:"エゾリス", sci:"Sciurus vulgaris orientis", move:"walk", count:6, speed:1.2, callSpeed:7,
    asset:"squirrel", scale:1.3, make:makeSquirrel, note:"大きな尾と白いおなかが目印だよ。冬の姿には耳の先に長い毛があるね。" },
  shimaenaga: { name: "シマエナガ", sci: "Aegithalos caudatus japonicus", move: "hop", count: 7, flock: true,
    asset:"snowtit",scale:2.35,
    note: "北海道にすむエナガの仲間。まっ白な顔で「雪の妖精」とも呼ばれます。群れで木から木へ移ります。",
    make: () => makeBird({ size: 0.15, body: "#f3f1ec", belly: "#fbfaf7", head: "#fbfaf7", wing: "#2a2422", tail: "#1e1a18", tailLen: 1.3, beakLen: 0.1, beakR: 0.04, flank: "#d9b8b0" }) },
  shijukara: { name: "シジュウカラ", sci: "Parus minor", move: "hop", count: 5,
    asset:"shijukara",scale:2.05,
    note: "黒い頭と白いほお、胸の黒いネクタイが目印。「ツツピー」とよく通る声で鳴きます。",
    make: () => makeBird({ size: 0.15, body: "#7d8a6a", belly: "#eef0e6", head: "#1c1c1c", cheek: "#f8f8f4", wing: "#5d6a74", tail: "#3f4650", stripe: "#1c1c1c", beakLen: 0.12, beakR: 0.04 }) },
  gojukara: { name: "ゴジュウカラ", sci: "Sitta europaea", move: "hop", count: 4,
    asset:"gojukara",scale:2.1,
    note: "青灰色の背中と、目を通る黒い線が目印。木の幹を頭を下にして下りられる、めずらしい鳥です。",
    make: () => makeBird({ size: 0.15, body: "#7d93a8", belly: "#f4f1ea", head: "#7d93a8", eyeStripe: "#151515", wing: "#6a8096", tail: "#5d7286", flank: "#c98a55", beakLen: 0.26, beakR: 0.04, tailLen: 0.35 }) },
  tsugumi: { name: "ツグミ", sci: "Turdus eunomus", move: "hop", count: 5, seasons: ["spring", "autumn", "winter"],
    asset:"tsugumi",scale:1.6,
    note: "秋に大陸から渡ってくる冬鳥。胸を張って地面を跳ね、ぴたっと止まるのがくせです。",
    make: () => makeBird({ size: 0.26, body: "#6e5a46", belly: "#efe8da", head: "#4d4136", brow: "#f2ead8", wing: "#8a5636", tail: "#3e342c", spots: "#2b231d", beakLen: 0.18 }) },
  haitaka: { name: "ハイタカ", sci: "Accipiter nisus", move: "soar", count: 1, chance: 0.35, rarity: "レア", alt: 28,
    asset:"sparrowhawk",scale:1.45,
    note: "小鳥をつかまえて食べる小さなタカ。林の上をすばやく飛びまわります。",
    make: makeHawk },
  ezofukuro: { name: "エゾフクロウ", sci: "Strix uralensis japonica", move: "perch", count: 1, chance: 0.12, rarity: "激レア",
    asset:"ezofukuro",scale:1,
    note: "白っぽい羽の、北海道のフクロウ。昼は木の上でじっとして、夜にネズミをとります。",
    // 白っぽい灰色の体に褐色の縦じま、黒い目、羽角はない
    make: () => makeOwl({ size: 1.05, head: "#d3cdc1", disc: "#efece5", rim: "#6e6456", belly: "#e9e5dc", streak: "#7a6e5e", wing: "#b9af9e", wingLine: "#7d7262", eye: "#1a1612", beak: "#e2c869", feet: "#ece8e0" }) },
  kamome: { name: "オオセグロカモメ", sci: "Larus schistisagus", move: "soar", count: 1, chance: 0.05, rarity: "超激レア", alt: 36,
    asset:"kamome",scale:1,
    note: "背中が黒っぽい、北海道の海辺に多い大きなカモメ。キャンパスの上を飛ぶ姿は、なかなか見られません。",
    make: () => makeBird({ size: 0.62, body: "#f6f6f2", belly: "#fbfbf9", head: "#fbfbf9", wing: "#4a4e55", tail: "#f6f6f2", beak: "#e9c43a", leg: "#e7a9a0", glide: true, beakLen: 0.24, tailLen: 0.45 }) },
  shimafukuro: { name: "シマフクロウ", sci: "Bubo blakistoni", move: "perch", count: 1, chance: 0.015, rarity: "幻", legend: true,
    asset:"shimafukuro",scale:1,
    note: "世界最大級のフクロウ。北海道の森と川に、わずかな数しかいない、とても貴重な鳥です。アイヌの人々は「コタンコロカムイ（村の守り神）」と呼びました。",
    // 茶色の大きな体、横に張り出した羽角、黄色い目。のどに白い部分
    // 参考: 淡い黄土色の胸に細い縦じま、灰褐色の頭と顔（ふちの輪は目立たない）、白いのど、
    // ぼさぼさで横に張り出した羽角、黄色い目、灰色のくちばし、まだらの翼、白い帯の入った尾
    make: () => makeOwl({ size: 1.45, wide: 1.12, head: "#7a6a5a", disc: "#8f8173", lid: "#4f4236", throat: "#f2ede4",
      belly: "#d9c4a6", streak: "#5a4636", wing: "#7a6550", wingLine: "#3e2f22", tailBand: "#efe8dc",
      eye: "#f2b51e", pupil: true, beak: "#9a9a96", feet: "#cdb79a", tufts: true }) },
  yachinezumi: { name: "エゾヤチネズミ", sci: "Craseomys rufocanus bedfordiae", move: "walk", count: 5, speed: 0.9, radius: 6,
    asset:"yachinezumi",scale:1.8,
    note: "北海道の森や草地にいちばん多いネズミ。キツネやフクロウの大事な食べ物です。",
    make: () => { const m = makeVole(); m.scale.setScalar(1.4); return m; } },
  yukiusagi: { name: "エゾユキウサギ", sci: "Lepus timidus ainu", move: "walk", count: 3, speed: 1.6, radius: 18, seasonal: true,
    asset:"yukiusagi",scale:1.05,
    note: "春から秋は茶色、冬はまっ白な毛に生えかわります（耳の先だけは一年中黒）。",
    make: makeSnowHare },
  araiguma: { name: "アライグマ", sci: "Procyon lotor", move: "walk", count: 2, speed: 1.2, radius: 16, flag: "raccoon", alien: true,
    asset:"araiguma",scale:1,
    note: "北アメリカから持ちこまれ、野生化した外来種。作物を食べたり、在来の生き物をおびやかしたりするため、駆除が進められています。",
    make: makeRaccoon },
};

// ctx: { scene, heightAt, spot() → [x, z]（建物のない場所）, forceAll（全部出す: 動作確認用） }
export function createWildlife({ scene, heightAt, insideBuilding=()=>false, spot, site, branchPairs = [], forceAll = false }) {
  const list = [], pendingSites = [];
  const still = motionPreference;
  function place(kind,t,x,z,forced=false) {
    const mesh=spawn(t), perch=t.move==="perch" ? makePerch(2.6) : null;
    mesh.position.set(x,heightAt(x,z),z);
    if (perch) {
      perch.position.copy(mesh.position);
      scene.add(perch);
    }
    scene.add(mesh);
    const c={kind,t,mesh,perch,x,z,hx:x,hz:z,tx:x,tz:z,yaw:Math.random()*6.28,
      phase:0,wait:forced?2:Math.random()*3,fly:0,flyFrom:null,ang:Math.random()*6.28,seen:false,forced};
    list.push(c);
    return c;
  }
  for (const [kind, t] of Object.entries(WILD_TYPES)) {
    if (!forceAll && t.chance !== undefined && Math.random() >= t.chance) continue;
    let base = null;
    for (let n = 0; n < t.count; n++) {
      const s = t.site ? site?.(t.site,n) : t.flock && base
        ? [base[0] + (Math.random() - 0.5) * 10, base[1] + (Math.random() - 0.5) * 10]
        : spot();
      if (!s) {
        if (t.site && t.seasons) pendingSites.push({kind,t,n});
        continue;
      }
      base ||= s;
      place(kind,t,s[0],s[1]);
    }
  }
  const tits = list.filter(c => c.kind === "shijukara");
  const perching = [tits[0],list.find(c => c.kind === "gojukara"),tits[1]];
  branchPairs.forEach((points,i) => { if (perching[i]) settleBird(perching[i], points); });
  let season = "summer", flags = { raccoon: true }, avoid = new Set();
  const shown = (c) => c.forced || (!c.t.seasons || c.t.seasons.includes(season)) && (!c.t.flag || flags[c.t.flag]) &&
    !avoid.has(c.t.group || (c.t.move === "walk" ? "Mammalia" : "Aves"));
  function applyVisibility() {
    for (const c of list) {
      const v = shown(c);
      c.mesh.visible = v;
      if (c.perch) c.perch.visible = v;
      c.mesh.userData.setSeason?.(season);
    }
  }
  applyVisibility();

  function update(dt, px, pz, t) {
    for (const c of list) {
      const near = Math.hypot(c.x-px,c.z-pz);
      if(c.t.asset){
        const limit = c.route ? 46 : c.t.move==="flutter" ? 36 : c.t.move==="hop" ? 65 :
          c.t.move==="soar" || c.t.legend ? 350 : 120;
        c.mesh.visible = shown(c) && (c.following || near < limit);
        if (c.perch) c.perch.visible=c.mesh.visible && !c.following;
        if (c.mesh.visible && (near<125 || c.t.move==="soar")) c.mesh.userData.detail(near);
      }
      if (c.route) {
        if (c.following) c.route = null;
        else {
          if (!c.mesh.visible && !c.route.seconds) continue;
          const flying = betweenBranches(c,dt,near,still.matches);
          c.mesh.position.set(c.x,c.cy,c.z);
          c.mesh.rotation.y = c.yaw;
          c.mesh.userData.animate(0,0,still.matches ? 0 : t,flying,!flying);
          continue;
        }
      }
      if (!c.mesh.visible) continue;
      if (near>350 && !c.following) continue;
      if (c.t.move==="flutter" || c.t.move==="swim") {
        traceVisitor(c,dt,t,heightAt,still.matches);
        continue;
      }
      const T = c.t, ground = heightAt(c.x, c.z);
      let m = 0, y = ground, flying = false;
      const bird = ["hop", "soar", "perch"].includes(T.move);
      // 呼ぶのをやめた: 鳥は今いる所のまわりに戻る（いきなり遠くへ飛ばないように）
      if (c.wasFollowing && !c.following) {
        c.wasFollowing = false;
        c.vx = c.vz = 0; c.fy = undefined;
        if (T.move === "soar") { c.hx = c.x - Math.cos(c.ang) * 40; c.hz = c.z - Math.sin(c.ang) * 40; }
        if (T.move === "hop") {
          c.st = "air"; c.cy = c.mesh.position.y;
          c.alt ??= 3; // 枝から直接呼ばれた個体は、まだ通常の飛行を始めていない
          c.hx = c.tx = c.x; c.hz = c.tz = c.z;
          c.wait = 5 + Math.random() * 8;
        }
        if (c.perch) c.perch.position.set(c.hx, heightAt(c.hx, c.hz), c.hz);
      }
      if (c.following) {
        // 「るーるるるる」で呼んだ: 鳥は後ろを少し高く飛んでついてくる。けものは歩いてついてくる
        c.wasFollowing = true;
        // 速さを少しずつ変えて追う（目標へ直接飛ぶと、走ったときにカクカクするため）。
        // 目標までの距離に応じた「ほしい速さ」へ、いまの速さをなめらかに近づける
        const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
        const vmax = T.callSpeed ? T.callSpeed*(d>6 ? 1.6 : 1) : bird ? 32 : T.speed*12;
        const follow=T.callSpeed?4:2.2;
        let wx=dx*follow, wz=dz*follow;
        const w = Math.hypot(wx, wz);
        if (w > vmax) { wx *= vmax / w; wz *= vmax / w; }
        c.vx = c.vx ?? 0; c.vz = c.vz ?? 0;
        const k = Math.min(1, dt * (bird ? 3 : 5));
        c.vx += (wx - c.vx) * k; c.vz += (wz - c.vz) * k;
        c.x += c.vx * dt; c.z += c.vz * dt;
        const v = Math.hypot(c.vx, c.vz);
        m = v * dt;
        if (v > 0.3) {
          let a = Math.atan2(-c.vx, -c.vz) - c.yaw;
          c.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4);
        }
        // 高さも、地面の起伏にそのまま合わせず、なめらかに追う
        const wantY = heightAt(c.x, c.z) + (bird ? 2.4 + Math.sin(t * 1.2 + c.ang) * 0.25 + (T.move === "soar" || T.move === "perch" ? 1 : 0) : 0);
        c.fy = bird ? (c.fy ?? c.mesh.position.y) + (wantY - (c.fy ?? c.mesh.position.y)) * Math.min(1, dt * 2.5) : wantY;
        y = c.fy;
        flying = bird;
        if (bird) m = Math.max(m, dt);
        c.phase += m * (bird ? 12 : 9);
        c.mesh.position.set(c.x, y, c.z);
        c.mesh.rotation.y = c.yaw;
        c.mesh.userData.animate(c.phase, Math.min(0.6, (m / Math.max(dt, 1e-4)) * 0.3), t, flying, false, v);
        continue;
      }
      if (T.move === "soar") {
        // 空で大きな輪を描く
        c.ang += dt * (14 / 40);
        c.x = c.hx + Math.cos(c.ang) * 40; c.z = c.hz + Math.sin(c.ang) * 40;
        c.yaw = Math.PI-c.ang;
        y = heightAt(c.hx, c.hz) + T.alt + Math.sin(t * 0.3 + c.ang) * 3;
        flying = true; m = 1;
      } else if (T.move === "perch") {
        y = heightAt(c.hx, c.hz) + 2.6;
        const want = Math.atan2(-(px - c.x), -(pz - c.z));
        if (Math.hypot(px - c.x, pz - c.z) < 30) { let d = want - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * Math.min(1, dt * 1.5); }
      } else if (T.move === "hop") {
        // 小鳥: ふだんは低く飛び回る（air）→ ときどき降りて（land）→ 地面をぴょこぴょこ歩く（ground）→ また飛ぶ
        if (c.st === undefined) { c.st = "air"; c.cy = ground + 2 + Math.random() * 3; c.alt = 3; c.wait = Math.random() * 10; }
        const pick = (r) => { c.tx = c.hx + (Math.random() - 0.5) * r * 2; c.tz = c.hz + (Math.random() - 0.5) * r * 2; };
        c.wait -= dt;
        if (c.st === "ground" && (near < 3.5 || c.wait < 0)) {
          // 飛び立つ（人が近いときは、人から離れる向きへ）
          c.st = "air"; c.wait = 8 + Math.random() * 12; c.alt = 2 + Math.random() * 3;
          if (near < 3.5) { const a = Math.atan2(c.x - px, c.z - pz); c.hx = c.x + Math.sin(a) * 10; c.hz = c.z + Math.cos(a) * 10; }
          pick(8);
        }
        if (c.st === "air" && c.wait < 0 && near > 6) { c.st = "land"; pick(6); }
        const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
        const sp = c.st === "ground" ? (c.kind==="tsugumi" ? .83 : .35) : c.st === "land" ? 2.5 : 4;
        if (d > 0.03) {
          m = Math.min(d, sp * dt);
          c.x += (dx / d) * m; c.z += (dz / d) * m;
          let a = Math.atan2(-dx, -dz) - c.yaw;
          c.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * (c.st === "ground" ? 8 : 4));
        }
        const g = heightAt(c.x, c.z);
        if (c.st === "air") {
          c.cy += (g + c.alt - c.cy) * Math.min(1, dt * 1.5);
          if (d < 0.6) { pick(14); c.alt = 1.5 + Math.random() * 3.5; }
        } else if (c.st === "land") {
          c.cy += (g - c.cy) * Math.min(1, dt * (d < 3 ? 3 : 0.8));
          if (d < 0.3 && c.cy - g < 0.08) { c.st = "ground"; c.wait = 4 + Math.random() * 6; c.step = 0; }
        } else {
          c.cy = g;
          // 小さな歩幅で、止まっては少し歩く
          c.step = (c.step || 0) - dt;
          if (c.step < 0 && d < 0.05) { c.step = 0.6 + Math.random() * 1.2; const a = Math.random() * 6.28, L = 0.3 + Math.random() * 0.9; c.tx = c.x + Math.sin(a) * L; c.tz = c.z + Math.cos(a) * L; }
        }
        y = c.cy;
        flying = c.st !== "ground";
        if (flying) m = Math.max(m, dt);
      } else {
        {
          c.wait -= dt;
          if (c.wait < 0) {
            const r = T.radius || 8;
            c.wait = 2 + Math.random() * 5;
            c.tx = c.hx + (Math.random() - 0.5) * r * 2; c.tz = c.hz + (Math.random() - 0.5) * r * 2;
            if (insideBuilding(c.tx,c.tz)) { c.tx=c.x; c.tz=c.z; }
          }
          const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
          if (d > 0.03) {
            const sp = T.speed || 1;
            m = Math.min(d, sp * dt);
            c.x += (dx / d) * m; c.z += (dz / d) * m;
            let a = Math.atan2(-dx, -dz) - c.yaw;
            c.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8);
          }
          y = heightAt(c.x, c.z);
        }
      }
      c.phase += m * (T.move === "hop" ? 40 : 9);
      c.mesh.position.set(c.x, y, c.z);
      c.mesh.rotation.y = c.yaw;
      const speed=m/Math.max(dt,1e-4);
      c.mesh.userData.animate(c.phase,Math.min(.6,speed*.3),t,flying,false,speed);
    }
  }

  return {
    list, update,
    setSeason(s) {
      season = s;
      // 雪の下で草地が見つからなかった個体だけ、出現する季節に再度探す。
      for (let i=pendingSites.length-1;i>=0;i--) {
        const {kind,t,n}=pendingSites[i];
        if (!t.seasons.includes(s)) continue;
        const point=site?.(t.site,n);
        if (!point) continue;
        place(kind,t,point[0],point[1]);
        pendingSites.splice(i,1);
      }
      applyVisibility();
    },
    setFlag(name, on) { flags[name] = on; applyVisibility(); },
    setAvoid(groups) { avoid = new Set(groups); applyVisibility(); },
    // 画面でタップした動物（ray は THREE.Raycaster）
    pick(ray) {
      const vis = list.filter((c) => c.mesh.visible);
      // 飛んでいる間に隠した足など、非表示の部品は選択から外す。
      const hit = ray.intersectObjects(vis.map((c) => c.mesh), true).find(({object})=>{
        for(let o=object;o;o=o.parent) if(!o.visible) return false;
        return true;
      });
      if (!hit) return null;
      return vis.find((c) => { for (let o = hit.object; o; o = o.parent) if (o === c.mesh) return true; return false; }) || null;
    },
    // 「るーるるるる」: r m 以内の鳥とけもの（虫はのぞく）
    callable(px, pz, r) {
      return list.filter(c => !["flutter","swim"].includes(c.t.move) && shown(c) && Math.hypot(c.x-px,c.z-pz)<r);
    },
    // 開発者用: 好きな種を、そばに呼び出す（季節や出る確率に関係なく）
    summon(kind, x, z) {
      const t = WILD_TYPES[kind];
      if (!t) return null;
      const c=place(kind,t,x,z,true);
      c.mesh.userData.setSeason?.(season);
      return c;
    },
    // 伝説の動物（シマフクロウ）が今このセッションにいるか
    legends() { return list.filter((c) => c.t.legend && shown(c)); },
  };
}

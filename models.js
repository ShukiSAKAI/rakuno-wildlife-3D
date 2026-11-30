// 牛（ホルスタイン種）と人のアバターの3Dモデル。外部の素材は使わず、単純な形を組み合わせて作る。
// どちらも足元が原点、正面が -Z 方向。rotation.y = θ のとき正面は (-sinθ, 0, -cosθ) を向く。
import * as THREE from "three";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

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
  tail.rotation.x = 0.15;
  cow.add(tail);

  // phase: 歩いた量で進む角度、amp: 脚の振り幅（0 で止まる）、t: 経過時間（尾と頭をゆらす）
  cow.userData.animate = (phase, amp, t) => {
    legs[0].rotation.x = legs[3].rotation.x = Math.sin(phase) * amp;
    legs[1].rotation.x = legs[2].rotation.x = -Math.sin(phase) * amp;
    tail.rotation.z = Math.sin(t * 1.7 + seed) * 0.25;
    head.rotation.x = amp > 0.05 ? Math.sin(phase * 2) * 0.05 : 0.08 + Math.sin(t * 0.6 + seed) * 0.08;
  };
  cow.userData.saddleY = 1.42; // 背中の高さ（人が座る位置）
  return cow;
}

// ---------------------------------------------------------------
// 人のアバター（身長 約1.7m。つなぎ・長靴・帽子の作業着姿）
// ---------------------------------------------------------------
export function makePerson() {
  const p = new THREE.Group();
  const suit = lambert("#2d4f86"), skin = lambert("#f0c6a2"), boot = lambert("#f3f3f3"), cap = lambert("#3c7a4d"), hair = lambert("#3a2a20");

  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.11, 0.86, 0);
    leg.add(box(0.17, 0.62, 0.19, suit, 0, -0.31, 0));
    leg.add(box(0.19, 0.3, 0.26, boot, 0, -0.71, -0.03));
    p.add(leg); legs.push(leg);
  }
  p.add(box(0.44, 0.62, 0.25, suit, 0, 1.17, 0));                 // 胴
  p.add(box(0.3, 0.12, 0.02, lambert("#24406e"), 0, 1.25, -0.13)); // 胸ポケット
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.29, 1.44, 0);
    arm.add(box(0.12, 0.56, 0.13, suit, 0, -0.28, 0));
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
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap);
  crown.position.y = 1.7;
  p.add(crown, box(0.2, 0.025, 0.14, cap, 0, 1.71, -0.17));       // 帽子とつば

  // walk: 歩きの姿勢（phase・amp は牛と同じ意味）、ride: 牛にまたがる姿勢
  p.userData.animate = (phase, amp, ride) => {
    if (ride) {
      legs.forEach((l, i) => { l.rotation.x = -1.1; l.rotation.z = (i ? 1 : -1) * 0.35; });
      arms.forEach((a) => { a.rotation.x = -0.6; a.rotation.z = 0; });
      return;
    }
    legs.forEach((l, i) => { l.rotation.x = Math.sin(phase) * amp * (i ? -1 : 1); l.rotation.z = 0; });
    arms.forEach((a, i) => { a.rotation.x = -Math.sin(phase) * amp * 0.8 * (i ? -1 : 1); a.rotation.z = 0; });
  };
  p.userData.seatOffset = 0.86; // 座ったとき、腰（脚の付け根）から足元までの高さ
  return p;
}

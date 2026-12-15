import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { lambert, box, rng } from "./parts.js";
import { sharedPart, disposeModel } from "./model-resources.js";
import { companion } from "./companion.js";
export { seatRider } from "./companion-motion.js";

export const makeCow = (seed = 1) => companion("cow", () => makeSimpleCow(seed), () => originalCow(seed));
export const makeHorse = () => companion("horse", simpleHorse);
export const makeBear = () => companion("bear", simpleBear);
export const makeDeer = () => companion("deer", simpleDeer);
export const makeWhiteTailedEagle = () => companion("ojiro", simpleWhiteTail);
export const makeStellersSeaEagle = () => companion("oowashi", simpleSteller);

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

// ---------------------------------------------------------------
// 牛: 利用者が作った骨と動き付きのモデル。cow.glb から scripts/bake-cow.mjs で陰影を整えたもの。
// 軽量版が届かなければ元のモデルを試す。読み込み中と両方とも使えないときは組み立ての牛を出す。
// ---------------------------------------------------------------
let cowModel = null;
async function readCow(name) {
  const g = await new GLTFLoader().loadAsync(`assets/models/${name}.glb?v=1`);
  if (!["Walking", "Running"].every(n => g.animations.some(c => c.name === n))) {
    throw new Error("牛の歩きか走りの動きがありません");
  }
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    // ほかの物と同じ Lambert にそろえ、縁どりの光がのるようにする
    sharedPart(o.geometry);
    o.material = sharedPart(new THREE.MeshLambertMaterial({ map: o.material.map }));
    o.castShadow = true;
  });
  // 書き出しは動きの途中の形で足元を合わせたので、立ち姿だと足が少し沈む。立ち姿の足元を地面にそろえる
  g.scene.updateMatrixWorld(true);
  g.scene.position.y -= new THREE.Box3().setFromObject(g.scene, true).min.y;
  cowModel = g;
}
let cowLoaded;
const loadOriginalCow = () => cowLoaded ??= readCow("cow-walk")
  .catch(() => readCow("cow"))
  .catch((e) => console.warn("牛のモデルを読み込めませんでした。組み立ての牛を使います", e));

function originalCow(seed) {
  const cow = new THREE.Group();
  const simple = cowModel ? null : makeSimpleCow(seed);
  if (simple) {
    cow.add(simple);
    cow.userData.animate = simple.userData.animate;
  }
  cow.userData.saddleY = 1.42; // 背中の高さ（人が座る位置）
  cow.userData.halfWidth = 0.4; // 胴の半分の幅（またがる脚の開き方を決める）
  const attach = () => {
    if (!cowModel) return; // 動きが足りないときは組み立ての牛のまま
    const model = SkeletonUtils.clone(cowModel.scene);
    // 骨で動く首や脚、尻尾も入る大きさを、取り付ける前の牛の座標で確保する。
    // 動くたびに頂点を調べず、画面にも影にも入らない牛を描画から外せる。
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (o.isSkinnedMesh) {
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 2.6)
          .applyMatrix4(o.matrixWorld.clone().invert());
      }
    });
    const mixer = new THREE.AnimationMixer(model);
    const clip = (n) => cowModel.animations.find((c) => c.name === n);
    // 牛らしく見せるため、歩き（Walking）も走り（Running）も、ゆっくり・小さく使う
    const walk = mixer.clipAction(clip("Walking")), run = mixer.clipAction(clip("Running"));
    for (const a of [walk, run]) { a.play(); a.paused = true; a.setEffectiveWeight(0); }
    // 立ち姿の骨の向きと位置を覚えておき、止まったらなめらかに戻す
    const rest = [];
    model.traverse((o) => o.isBone && rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    // 背中が上下に弾まないよう、腰まわりの骨の上下動を抑える
    const calm = rest.filter(([b]) => /^(root|hips)$/i.test(b.name));
    const headBones = rest.filter(([b]) => /head|neck/i.test(b.name));
    const tailBones = rest.filter(([b]) => /tail/i.test(b.name));
    const baseY = model.position.y;
    if (simple) {
      cow.remove(simple);
      disposeModel(simple);
    }
    cow.add(model);
    cow.userData.saddleY = 1.56; // このモデルの背中の高さ（1.64m）より少し下に座る
    // 乗る人が背中の上下についていくよう、胴の真ん中の背骨の骨の高さを測る
    const at = (b) => { model.updateMatrixWorld(true); return cow.worldToLocal(b.getWorldPosition(new THREE.Vector3())); };
    cow.updateMatrixWorld(true);
    const spines = rest.map(([b]) => b).filter((b) => /spine/i.test(b.name));
    const back = spines.length ? spines.reduce((m, b) => (Math.abs(at(b).z) < Math.abs(at(m).z) ? b : m)) : null;
    const backY0 = back ? at(back).y : 0;
    let smoothAmp = 0, lastT = performance.now() / 1000;
    const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
    // phase は歩いた量で進む角度。2周で歩きの動きを1回分すすめる（脚をゆっくり大きく運ぶ）
    // amp は歩きで約 0.3、走りで 0.5。その間で歩きから走りへなめらかに移る
    cow.userData.animate = (phase, amp, t = performance.now() / 1000) => {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0.001, now - lastT));
      lastT = now;
      smoothAmp = THREE.MathUtils.damp(smoothAmp, Math.max(0, amp || 0), 8, dt);
      const k = (((phase / (Math.PI * 4)) % 1) + 1) % 1;
      const moveW = THREE.MathUtils.clamp(smoothAmp / 0.10, 0, 1);
      const r = THREE.MathUtils.clamp((smoothAmp - 0.34) / 0.12, 0, 1) * moveW;
      walk.time = k * walk.getClip().duration;
      run.time = k * run.getClip().duration;
      walk.setEffectiveWeight(0.7 * moveW * (1 - r)); // 振り幅は元の 7 割（残りは立ち姿）
      run.setEffectiveWeight(0.8 * r); // 走りは 8 割。脚の回転はゆっくりで、どすどす走る
      model.position.y = baseY + 0.07 * r + (1 - moveW) * Math.sin(t * 1.4 + seed) * 0.008;
      mixer.update(0);
      if (moveW < 0.99) {
        for (const [b, p, q, s] of rest) {
          b.position.lerp(p, 1 - moveW);
          b.quaternion.slerp(q, 1 - moveW);
          b.scale.lerp(s, 1 - moveW);
        }
        // 立ち止まっている間は首・尾をゆったり揺らして生き物らしさを出す（mixer.updateの後に上書き）
        const idle = 1 - moveW;
        for (const [b] of headBones) {
          tmpE.set(Math.sin(t * 0.55 + seed) * 0.06 * idle, Math.sin(t * 0.35 + seed * 1.7) * 0.09 * idle, 0);
          b.quaternion.multiply(tmpQ.setFromEuler(tmpE));
        }
        for (const [b] of tailBones) {
          tmpE.set(0, 0, Math.sin(t * 1.8 + seed) * 0.18 * idle);
          b.quaternion.multiply(tmpQ.setFromEuler(tmpE));
        }
      } else {
        for (const [b, p] of calm) b.position.lerp(p, 0.7 - 0.3 * r); // 走るときは体の上下を少し残す
      }
      // 背骨の上下だけでは背中の表面の盛り上がりに足りないので、歩き・走りの分を少し足す
      if (back) cow.userData.saddleY = 1.56 + (at(back).y - backY0) + (moveW > 0.05 ? (0.015 + 0.036 * r) * moveW : 0);
    };
  };
  if (cowModel) attach();
  else {
    let released = false;
    cow.userData.cancelLoad = () => { released = true; };
    loadOriginalCow().then(() => {
      delete cow.userData.cancelLoad;
      if (!released) attach();
    });
  }
  return cow;
}

// 組み立ての牛（体高 約1.45m、体長 約2.4m）
function makeSimpleCow(seed = 1) {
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
  const cowEars = [];
  for (const s of [-1, 1]) {
    head.add(box(0.05, 0.06, 0.06, black, s * 0.17, 0.08, -0.42)); // 目
    const ear = box(0.18, 0.05, 0.12, hide, s * 0.26, 0.12, -0.18); // 耳
    ear.rotation.z = s * -0.3;
    head.add(ear);
    cowEars.push({ m: ear, s, baseZ: s * -0.3 });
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

  // phase: 歩いた量で進む角度、amp: 脚の振り幅（0 で止まる）、t: 経過時間（尾・耳・頭をゆらす）
  let sAmp = 0, sLastT = performance.now() / 1000;
  cow.userData.animate = (phase, amp, t = performance.now() / 1000) => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - sLastT));
    sLastT = now;
    sAmp = THREE.MathUtils.damp(sAmp, Math.max(0, amp || 0), 9, dt);
    const moveW = THREE.MathUtils.clamp(sAmp / 0.12, 0, 1);
    legs[0].rotation.x = Math.sin(phase) * sAmp;
    legs[3].rotation.x = Math.sin(phase - 0.35) * sAmp;
    legs[1].rotation.x = -Math.sin(phase) * sAmp;
    legs[2].rotation.x = -Math.sin(phase - 0.35) * sAmp;
    body.position.y = 1.08 + Math.abs(Math.sin(phase)) * sAmp * 0.05 + (1 - moveW) * Math.sin(t * 1.5 + seed) * 0.01;
    tail.rotation.z = Math.sin(t * (1.7 + moveW * 1.2) + seed) * (0.24 + moveW * 0.14);
    const graze = Math.max(0, Math.sin(t * 0.35 + seed * 1.9)) ** 3;
    head.rotation.x = moveW * Math.sin(phase * 2) * 0.06 + (1 - moveW) * (0.08 + graze * 0.32);
    head.rotation.y = (1 - moveW) * Math.sin(t * 0.45 + seed) * 0.14;
    const flick = Math.pow(Math.max(0, Math.sin(t * 0.85 + seed * 2.7)), 18);
    for (const e of cowEars) e.m.rotation.z = e.baseZ + e.s * flick * 0.35;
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
  const ears = [];
  for (const s of [-1, 1]) {
    head.add(box(hw * 0.12, hw * 0.12, hw * 0.12, dark, s * hw * 0.42, hh * 0.18, -hd * (o.eyeDepth ?? 0.55)));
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
    ears.push({ m: ear, s, baseZ: ear.rotation.z });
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
  const baseBodyY = body.position.y;
  let qAmp = 0, qLastT = performance.now() / 1000;
  a.userData.animate = (phase, amp, t = performance.now() / 1000) => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - qLastT));
    qLastT = now;
    qAmp = THREE.MathUtils.damp(qAmp, Math.max(0, amp || 0), 10, dt);
    const moveW = THREE.MathUtils.clamp(qAmp / 0.10, 0, 1);
    // 前脚と後脚をわずかにずらした自然な四足歩行（棒歩きの違和感をなくす）
    legs[0].rotation.x = Math.sin(phase) * qAmp;
    legs[3].rotation.x = Math.sin(phase - 0.38) * qAmp;
    legs[1].rotation.x = -Math.sin(phase) * qAmp;
    legs[2].rotation.x = -Math.sin(phase - 0.38) * qAmp;
    // 胴の上下バウンスと待機時のゆるやかな呼吸
    body.position.y = baseBodyY + Math.abs(Math.sin(phase)) * qAmp * (o.r * 0.18) + (1 - moveW) * Math.sin(t * 1.9 + seed) * (o.r * 0.025);
    body.rotation.z = Math.sin(phase) * qAmp * 0.05;
    // 尾の振り（動くほど元気に揺れ、立ち止まってもゆったり揺れる）
    tail.rotation.z = Math.sin(t * (2.2 + moveW * 3.0) + seed) * (0.20 + moveW * 0.22);
    tail.rotation.x = baseTail + moveW * Math.sin(phase * 2) * 0.12;
    // 頭のうなずき（歩き）＋ 立ち止まったときの見回し・草を嗅ぐような下げ動作
    const sniff = Math.pow(Math.max(0, Math.sin(t * 0.42 + seed * 1.7)), 4);
    head.rotation.x = -(o.headTilt || 0) + moveW * Math.sin(phase * 2) * 0.08 + (1 - moveW) * (Math.sin(t * 0.7 + seed) * 0.05 - sniff * 0.22);
    head.rotation.y = (1 - moveW) * Math.sin(t * 0.55 + seed * 1.3) * 0.22;
    // 耳がときどきピクッと動く生き物らしさ
    const earFlick = Math.pow(Math.max(0, Math.sin(t * 0.92 + seed * 2.5)), 18);
    for (const e of ears) e.m.rotation.z = e.baseZ + e.s * (earFlick * 0.28 + Math.sin(phase) * qAmp * 0.08);
  };
  a.userData.saddleY = o.bodyY + o.r * sy;
  a.userData.halfWidth = o.r * sx;
  return a;
}

// 馬（体高 約1.6m。鹿毛＝茶色の体に黒いたてがみと尾）
function simpleHorse() {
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
function simpleBear() {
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
function simpleDeer() {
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

// 犬（散歩中の犬・クエストをくれる犬）。breed: shiba（柴犬）/ golden（ゴールデン・レトリーバー）/ husky（シベリアン・ハスキー）/ corgi（コーギー）/ blacklab（黒いラブラドール）
export function makeDog(breed = "shiba") {
  const B = {
    shiba: { color: "#c9834a", light: "#f3e7d3", r: 0.12, len: 0.26, bodyY: 0.36, legR: 0.026, headY: 0.5, headZ: -0.31, head: [0.15, 0.13, 0.14], snout: [0.07, 0.06, 0.08], ears: "point", earSize: 0.055, tailLen: 0.16, tailR: 0.05, bushy: true, tailAngle: 2.7 },
    golden: { color: "#dcb26e", light: "#ecd3a4", r: 0.15, len: 0.36, bodyY: 0.46, legR: 0.034, headY: 0.62, headZ: -0.42, head: [0.18, 0.16, 0.19], snout: [0.09, 0.08, 0.12], ears: "round", earSize: 0.055, tailLen: 0.32, tailR: 0.05, bushy: true, tailAngle: 1.3 },
    husky: { color: "#6f747c", light: "#f1f1ee", r: 0.14, len: 0.32, bodyY: 0.44, legR: 0.03, headY: 0.6, headZ: -0.38, head: [0.17, 0.15, 0.16], snout: [0.08, 0.07, 0.1], ears: "point", earSize: 0.07, tailLen: 0.26, tailR: 0.06, bushy: true, tailAngle: 2.4 },
    corgi: { color: "#d08a3e", light: "#f6ecdc", r: 0.12, len: 0.3, bodyY: 0.22, legR: 0.03, headY: 0.36, headZ: -0.33, head: [0.15, 0.13, 0.15], snout: [0.07, 0.06, 0.08], ears: "point", earSize: 0.08, tailLen: 0.06, tailR: 0.04, bushy: true, tailAngle: 1.8 },
    blacklab: { color: "#222222", light: "#2e2e2e", r: 0.15, len: 0.36, bodyY: 0.46, legR: 0.034, headY: 0.62, headZ: -0.42, head: [0.18, 0.16, 0.19], snout: [0.09, 0.08, 0.12], ears: "round", earSize: 0.055, tailLen: 0.3, tailR: 0.04, tailAngle: 1.1 },
  }[breed] || {};
  return makeQuadruped({
    color: B.color, legColor: B.color, footColor: B.light,
    r: B.r, len: B.len, bodyY: B.bodyY, legX: B.r * 0.55, legZ: B.len * 0.5, legR: B.legR,
    neckR: B.r * 0.6, headY: B.headY, headZ: B.headZ, headTilt: 0.05,
    head: B.head, snout: B.snout, snoutColor: B.light, eyeDepth: 0.75, // 会話で正面から見たときも目を頭の表面に出す
    ears: B.ears, earSize: B.earSize, earColor: B.color,
    tailLen: B.tailLen, tailR: B.tailR, bushy: B.bushy, tailAngle: B.tailAngle,
    extras: (a, { front }) => {
      // 胸の明るい毛
      const chest = new THREE.Mesh(new THREE.SphereGeometry(B.r * 0.7, 8, 6), lambert(B.light));
      chest.position.set(0, B.bodyY - B.r * 0.1, front * 0.85); chest.scale.set(0.9, 1, 0.6);
      a.add(chest);
      // 首輪（赤）
      const collar = new THREE.Mesh(new THREE.TorusGeometry(B.r * 0.55, B.r * 0.08, 6, 14), lambert("#c43b2f"));
      collar.position.set(0, B.bodyY + B.r * 0.55, front * 1.05); collar.rotation.x = Math.PI / 2 + 0.6;
      a.add(collar);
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
  let flyBlend = 0, glideBlend = 0, eLastT = performance.now() / 1000;
  const eSeed = Math.random() * 10;
  e.userData.animate = (phase, amp, t = performance.now() / 1000) => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - eLastT));
    eLastT = now;
    const isFlying = !!e.userData.flying;
    flyBlend = THREE.MathUtils.damp(flyBlend, isFlying ? 1 : 0, 7, dt);
    const wantGlide = isFlying && (amp || 0) < 0.18 ? 1 : 0;
    glideBlend = THREE.MathUtils.damp(glideBlend, wantGlide, 4.5, dt);

    if (flyBlend > 0.05) {
      // 飛行中: 羽ばたきと滑空（グライド）をなめらかに切り替え、打ち下ろしで胴が少し弾む
      const flapAngle = 0.08 + Math.sin(phase) * (0.18 + (amp || 0));
      const glideAngle = 0.12 + Math.sin(t * 1.4 + eSeed) * 0.035;
      const wingZ = THREE.MathUtils.lerp(flapAngle, glideAngle, glideBlend);
      for (const { w, s } of wings) {
        w.position.x = THREE.MathUtils.lerp(s * 0.17, s * 0.14, flyBlend);
        w.rotation.set(
          THREE.MathUtils.lerp(Math.PI / 2, 0, flyBlend),
          THREE.MathUtils.lerp(-s * 1.52, 0, flyBlend),
          s * wingZ * flyBlend,
          flyBlend > 0.5 ? "XYZ" : "YZX",
        );
      }
      torso.position.y = 0.32 - Math.sin(phase) * 0.025 * (1 - glideBlend) * flyBlend;
      tail.rotation.x = Math.sin(phase) * 0.06 * (1 - glideBlend) * flyBlend;
    } else {
      // 地上: 翼は縦にして体の両脇に沿わせ、先を後ろへ向けてたたむ
      for (const { w, s } of wings) {
        w.position.x = s * 0.17;
        w.rotation.set(Math.PI / 2, -s * 1.52, 0, "YZX");
      }
      torso.position.y = 0.32 + Math.sin(t * 1.9 + eSeed) * 0.008;
      tail.rotation.x = Math.sin(t * 1.9 + eSeed) * 0.03;
    }
    torso.rotation.x = THREE.MathUtils.lerp(0.75, 0, flyBlend);
    head.rotation.x = THREE.MathUtils.lerp(-0.65, 0, flyBlend);
    for (const l of legs) l.rotation.x = THREE.MathUtils.lerp(0, -1.4, flyBlend);
    head.rotation.y = Math.sin(t * (isFlying ? 0.35 : 0.65) + eSeed) * (isFlying ? 0.14 : 0.32);
  };
  e.userData.saddleY = 0.61 * S;
  e.userData.halfWidth = 0.17 * S;
  return e;
}

// オジロワシ: 茶色の体、淡い色の頭、白い尾、黄色いくちばし
const simpleWhiteTail = () =>
  makeEagle({ body: "#5c4733", head: "#cdbf9f", tip: "#3a2c20", beak: "#e8c23a", beakR: 0.035 });
// オオワシ: 黒褐色の体、肩ともも・尾が白、大きなオレンジ色のくちばし
const simpleSteller = () =>
  makeEagle({ body: "#2a2420", head: "#2e2824", tip: "#1c1816", beak: "#f09a1e", beakR: 0.05, shoulder: true, thighs: true });

// 自転車（車輪の直径 約0.7m）。乗ると、進んだ分だけ車輪が回る。
// ペダルは回さない（足を動かさずにペダルだけ回ると不自然なので、こがずに進んでいる姿にする。ペダルは水平にそろえる）
export function makeBicycle() {
  const g = new THREE.Group();
  const frameM = lambert("#2f7fbf"), dark = lambert("#222222"), metal = lambert("#b8bcc2"), seatM = lambert("#3a2a20");
  const tube = (a, b, r, m) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m);
    t.position.copy(A).addScaledVector(d, 0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.add(t);
  };
  // 車輪（タイヤと、スポーク）
  const wheels = [];
  for (const z of [-0.55, 0.55]) {
    const w = new THREE.Group();
    w.position.set(0, 0.36, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 28), dark);
    tire.rotation.y = Math.PI / 2;
    w.add(tire);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.64, 4), metal); sp.rotation.x = (i * Math.PI) / 4; w.add(sp); }
    g.add(w); wheels.push(w);
  }
  // フレーム
  const rear = [0, 0.36, 0.55], front = [0, 0.36, -0.55], bb = [0, 0.32, 0.05], seat = [0, 0.82, 0.22], headTop = [0, 0.86, -0.4], headBot = [0, 0.6, -0.46];
  tube(bb, seat, 0.03, frameM); tube(bb, headBot, 0.032, frameM); tube(seat, headTop, 0.028, frameM);
  for (const s of [-1, 1]) { tube([s * 0.05, bb[1], bb[2]], [s * 0.06, rear[1], rear[2]], 0.016, frameM); tube([s * 0.04, seat[1], seat[2]], [s * 0.06, rear[1], rear[2]], 0.016, frameM); tube([s * 0.04, headBot[1], headBot[2]], [s * 0.05, front[1], front[2]], 0.018, metal); }
  tube(headBot, headTop, 0.035, frameM);
  tube(headTop, [0, 1.0, -0.36], 0.02, metal);
  tube([-0.26, 1.0, -0.36], [0.26, 1.0, -0.36], 0.018, metal);
  for (const s of [-1, 1]) { // ハンドルのグリップ
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8), dark);
    grip.position.set(s * 0.25, 1.0, -0.36); grip.rotation.z = Math.PI / 2;
    g.add(grip);
  }
  // サドル・かご（前）
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.26), seatM); saddle.position.set(0, 0.86, 0.22); g.add(saddle);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.24), lambert("#c9a86a")); basket.position.set(0, 0.82, -0.62); g.add(basket);
  // ペダル（クランク）
  const crank = new THREE.Group(); crank.position.set(0, bb[1], bb[2]); g.add(crank);
  const cycle = g.userData.cycle = { seatZ: seat[2], y: bb[1], z: bb[2], radius: .16, angle: 0 };
  const pedals = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.03), metal); arm.position.set(s * 0.09, s * 0.08, 0); crank.add(arm);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.08), dark);
    pedal.position.set(s * 0.13, s * cycle.radius, 0);
    crank.add(pedal); pedals.push(pedal);
  }
  g.userData.animate = (phase) => {
    const distance = phase / 1.6; // 相棒は1m進むごとに位相が1.6増える
    for (const w of wheels) w.rotation.x = -distance / .365;
    cycle.angle = crank.rotation.x = Math.PI / 2 - distance * .92;
    for (const pedal of pedals) pedal.rotation.x = -cycle.angle;
  };
  g.userData.animate(0);
  g.userData.saddleY = 0.88;
  g.userData.halfWidth = 0.1;
  return g;
}

// 人のアバターのジェスチャー（身ぶり）。
// どのアバターでも「種類の id と始めた時刻」だけで同じ動きになるようにしてある。
// いずれ複数人で同時につなぐときは、この 2 つを送れば相手の画面でも同じジェスチャーを再生できる。
import * as THREE from "three";

// dur: 長さ（秒）。Infinity は止めるまで続く。key: PC でパレットを開いたときの数字キー
export const GESTURES = {
  bow: { name: "お辞儀", icon: "bow", dur: 1.8 },
  wave: { name: "手を振る", icon: "gesture", dur: 2.6 },
  joy: { name: "喜ぶ", icon: "whistle", dur: 2.6 },
  angry: { name: "怒る", icon: "angry", dur: 2.6 },
  sad: { name: "悲しむ", icon: "cry", dur: 3.2 },
  point: { name: "指を指す", icon: "point", dur: 2.6 },
  lie: { name: "寝転がる", icon: "sleep", dur: Infinity },
  come: { name: "一緒に行こう", icon: "together", dur: 2.8 },
};
export const GESTURE_KEYS = Object.keys(GESTURES);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- 頭の上などに出す絵（音符・怒りマーク・涙・吹き出し）。テクスチャは全員で使い回す ----
const texCache = {};
function canvasTex(key, w, h, draw) {
  if (!texCache[key]) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"));
    texCache[key] = new THREE.CanvasTexture(c);
    texCache[key].colorSpace = THREE.SRGBColorSpace;
  }
  return texCache[key];
}
const noteTex = (color) => canvasTex("note" + color, 64, 64, (g) => {
  g.font = "bold 54px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 6; g.strokeStyle = "#fff"; g.strokeText("♪", 32, 34);
  g.fillStyle = color; g.fillText("♪", 32, 34);
});
const angerTex = () => canvasTex("anger", 64, 64, (g) => {
  // 怒りマーク: 中心に向かって曲がる 4 本の太い線
  g.strokeStyle = "#e0262b"; g.lineWidth = 9; g.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(32, 32); g.rotate(k * Math.PI / 2);
    g.beginPath(); g.moveTo(6, -22); g.quadraticCurveTo(8, -8, 22, -6); g.stroke();
    g.restore();
  }
});
const tearTex = () => canvasTex("tear", 32, 48, (g) => {
  g.fillStyle = "#5cb8ff"; g.strokeStyle = "#fff"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(16, 4); g.quadraticCurveTo(30, 30, 16, 44); g.quadraticCurveTo(2, 30, 16, 4); g.fill(); g.stroke();
});
const bubbleTex = (text) => canvasTex("bubble" + text, 256, 96, (g) => {
  g.fillStyle = "#fff"; g.strokeStyle = "#3c7a4d"; g.lineWidth = 5;
  g.beginPath(); g.roundRect(6, 6, 244, 64, 22); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(112, 68); g.lineTo(128, 92); g.lineTo(144, 68); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.fillRect(114, 62, 28, 9); // 吹き出しのしっぽの付け根の線を消す
  g.fillStyle = "#1d2a22"; g.font = "bold 30px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 128, 39);
});
function sprite(tex, w, h) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(w, h, 1); s.visible = false;
  return s;
}

// makePerson で作った部品を、全身 → 上半身（腰が支点）→ 頭（首が支点）の入れ子に組み直す。
// skip に渡した部品（浮かんでいるドローンなど）は、そのまま残す
const HIP = 0.86, NECK = 1.52;
export function rigPerson(p, legs, arms, skip = []) {
  const body = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
  upper.position.y = HIP; head.position.y = NECK - HIP;
  for (const c of [...p.children]) {
    if (skip.includes(c)) continue;
    if (legs.includes(c)) { body.add(c); continue; }
    if (c.position.y > 1.55) { c.position.y -= NECK; head.add(c); }
    else { c.position.y -= HIP; upper.add(c); }
  }
  upper.add(head); body.add(upper); p.add(body);
  // ジェスチャーの絵。頭か全身にくっつける
  const fx = {
    notes: ["#ff5f9e", "#ffa21a", "#3aa0ff"].map((c) => sprite(noteTex(c), 0.32, 0.32)),
    anger: sprite(angerTex(), 0.3, 0.3),
    tears: [0, 1, 2, 3].map(() => sprite(tearTex(), 0.06, 0.09)),
    bubble: sprite(bubbleTex("一緒に行こう！"), 1.3, 0.49),
  };
  fx.notes.forEach((s) => body.add(s));
  fx.tears.forEach((s) => head.add(s));
  head.add(fx.anger);
  body.add(fx.bubble);
  return { body, upper, head, legs, arms, fx };
}

// 毎フレーム、歩きや乗るときの基本の姿勢を付けたあとに呼ぶ。g: { id, t0 }、now: 秒、riding: 動物に乗っているか
export function applyGesture(rig, g, now, riding) {
  const { body, upper, head, legs, arms, fx } = rig;
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  upper.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
  for (const s of [...fx.notes, ...fx.tears, fx.anger, fx.bubble]) s.visible = false;
  if (!g) return;
  const def = GESTURES[g.id];
  if (!def) return;
  const t = now - g.t0;
  // k: 0 → 1 → 0（始めと終わりはなめらかに）
  const k = def.dur === Infinity ? smooth(0, 0.6, t) : smooth(0, 0.3, t) * (1 - smooth(def.dur - 0.35, def.dur, t));
  const [L, R] = arms; // L: 左腕（-x 側）、R: 右腕（+x 側）。rotation.x は正で前へ、rotation.z は右腕が正で横から上へ
  switch (g.id) {
    case "bow":
      upper.rotation.x = -0.8 * k; head.rotation.x = -0.25 * k;
      for (const a of arms) a.rotation.x = 0.2 * k;
      break;
    case "wave":
      R.rotation.set(0.25 * k, 0, k * (2.45 + 0.35 * Math.sin(t * 11)));
      head.rotation.z = 0.08 * k;
      break;
    case "joy":
      if (!riding) body.position.y = k * Math.abs(Math.sin(t * 7)) * 0.25;
      L.rotation.set(0, 0, -k * (2.6 + 0.15 * Math.sin(t * 7)));
      R.rotation.set(0, 0, k * (2.6 + 0.15 * Math.sin(t * 7)));
      fx.notes.forEach((s, i) => {
        const ph = (t * 0.7 + i / 3) % 1;
        s.visible = true;
        s.position.set(Math.sin(i * 2.1 + t) * 0.35, 2.0 + ph * 0.8, 0);
        s.material.opacity = k * (1 - ph) * Math.min(1, ph * 6);
      });
      break;
    case "angry":
      head.rotation.x = -0.12 * k;
      L.rotation.set(k * (0.45 + 0.15 * Math.sin(t * 18)), 0, -0.35 * k);
      R.rotation.set(k * (0.45 + 0.15 * Math.sin(t * 18 + 1)), 0, 0.35 * k);
      fx.anger.visible = true;
      fx.anger.position.set(0.17, 0.25, -0.05);
      fx.anger.scale.setScalar(0.3 * (1 + 0.15 * Math.sin(t * 12)));
      fx.anger.material.opacity = k;
      break;
    case "sad":
      head.rotation.x = -0.45 * k; upper.rotation.x = -0.15 * k;
      for (const a of arms) a.rotation.x = 0.12 * k;
      fx.tears.forEach((s, i) => {
        const ph = (t * 1.3 + i * 0.5) % 1;
        s.visible = true;
        s.position.set((i % 2 ? 0.05 : -0.05), 0.12 - ph * 0.35, -0.13);
        s.material.opacity = k * (1 - ph);
      });
      break;
    case "point":
      R.rotation.set(1.55 * k, 0, 0.05 * k);
      head.rotation.y = -0.1 * k;
      break;
    case "come":
      R.rotation.set(k * (1.65 + 0.45 * Math.sin(t * 7)), 0, 0.15 * k);
      fx.bubble.visible = true;
      fx.bubble.position.set(0, 2.35, 0);
      fx.bubble.material.opacity = k;
      break;
    case "lie":
      // あおむけに寝て、両手を頭の後ろに。足元を支点に後ろへ倒れる
      body.rotation.x = (Math.PI / 2) * k; body.position.y = 0.13 * k;
      L.rotation.set(2.9 * k, 0, -0.45 * k); R.rotation.set(2.9 * k, 0, 0.45 * k);
      legs.forEach((l, i) => { l.rotation.set(0, 0, (i ? 1 : -1) * 0.08 * k); });
      break;
  }
}

// 終わったか（止めるまで続くものは終わらない）
export const gestureDone = (g, now) => !g || now - g.t0 >= GESTURES[g.id].dur;

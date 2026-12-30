// 人のアバターのジェスチャー（身ぶり）。
// どのアバターでも「種類の id と始めた時刻」だけで同じ動きになるようにしてある。
// いずれ複数人で同時につなぐときは、この 2 つを送れば相手の画面でも同じジェスチャーを再生できる。
import * as THREE from "three";
import { sharedPart } from "./model-resources.js";
import { drawWalkFace } from "./portrait-eyes.js";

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
  wings: { name: "翼を広げる", icon:"bird", dur:3.25, photo:true },
  branch: { name: "枝を見上げる", icon:"tree", dur:3.25, photo:true },
  listen: { name:"耳をすます", icon:"sound", dur:3.6, gift:"project.campus" },
};
export const GESTURE_KEYS = Object.keys(GESTURES).filter(id=>!GESTURES[id].photo);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- 頭の上などに出す絵（音符・怒りマーク・涙・吹き出し）。テクスチャは全員で使い回す ----
const texCache = {};
function canvasTex(key, w, h, draw) {
  if (!texCache[key]) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"));
    texCache[key] = sharedPart(new THREE.CanvasTexture(c));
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

// ---- 案Bの顔テクスチャ（8表情: ふつう・まばたき・うれしい・怒る・悲しい・すやすや・お辞儀・発見） ----
// 頭（球）の前面にピッタリ沿う部分球面メッシュへ貼る。テクスチャは全員で使い回す
export function faceTexture(expr = "normal",style=0) {
  return canvasTex("face_" + expr+"_"+style, 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.lineCap = "round";
    g.lineJoin = "round";

    if (style === 0 && (expr === "normal" || expr === "blink" || expr === "happy")) {
      return drawWalkFace(g, expr);
    }

    // やわらかな桃色のチーク（両頬の外寄りにふんわり大きく）
    const blush = (alpha = 0.38, r = 42) => {
      for (const cx of [40, 216]) {
        const gr = g.createRadialGradient(cx, 158, 4, cx, 158, r);
        gr.addColorStop(0, `rgba(235, 112, 100, ${alpha})`);
        gr.addColorStop(0.6, `rgba(235, 112, 100, ${alpha * 0.45})`);
        gr.addColorStop(1, "rgba(235, 112, 100, 0)");
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, 158, r, 0, Math.PI * 2); g.fill();
      }
    };

    // 案Bのくっきり大きめ縦長つぶらな瞳（白い光点つき）
    const ovalEye = (cx, cy, rx = 19, ry = 30, extraTear = false) => {
      g.fillStyle = "#231712";
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.ellipse(cx - rx * 0.28, cy - ry * 0.30, rx * 0.34, ry * 0.27, -0.15, 0, Math.PI * 2); g.fill();
      if (extraTear) {
        g.fillStyle = "rgba(255,255,255,0.88)";
        g.beginPath(); g.arc(cx + rx * 0.24, cy + ry * 0.35, rx * 0.24, 0, Math.PI * 2); g.fill();
      }
    };

    // 目の開きと眉、そばかす。瞬きや身振りの後にも選んだ顔に戻す。
    if(style===4)for(const s of [-1,1]){
      g.fillStyle="#79402b9d";
      for(const [x,y] of [[65,149],[48,157],[62,164],[79,157]]){
        g.beginPath();g.arc(128+s*x,y,3.2,0,Math.PI*2);g.fill();
      }
    }
    if((style===5||style===2)&&(expr==="normal"||expr==="blink"))for(const s of [-1,1]){
      g.strokeStyle="#553527";g.lineWidth=style===5?8:5;
      g.beginPath();g.moveTo(128+s*39,style===5?96:83);
      g.quadraticCurveTo(128+s*58,style===5?83:74,128+s*78,84);g.stroke();
    }
    if (expr === "normal") {
      blush(0.36, 42);
      if(style===3){
        g.strokeStyle="#392416";g.lineWidth=9;
        for(const x of [68,188]){
          g.beginPath();g.moveTo(x-18,119);g.quadraticCurveTo(x,98,x+18,119);g.stroke();
        }
      }else{
        const [w,h]=[[19,30],[24,36],[13,19],[17,29],[18,26],[17,22]][style]??[19,30];
        for(const x of [68,188])ovalEye(x,style===5?120:113,w,h,style===1);
      }
      // 案Bのゆったりやさしい弧の笑顔
      g.strokeStyle = "#5c3626"; g.lineWidth = 8;
      g.beginPath(); g.arc(128, 156, 35, 0.24 * Math.PI, 0.76 * Math.PI); g.stroke();
    } else if (expr === "blink") {
      blush(0.36, 42);
      g.strokeStyle = "#2a1d17"; g.lineWidth = 8;
      for (const cx of [68, 188]) {
        g.beginPath(); g.moveTo(cx - 21, 116); g.quadraticCurveTo(cx, 126, cx + 21, 116); g.stroke();
      }
      g.strokeStyle = "#5c3626"; g.lineWidth = 8;
      g.beginPath(); g.arc(128, 156, 35, 0.24 * Math.PI, 0.76 * Math.PI); g.stroke();
    } else if (expr === "happy") {
      blush(0.48, 44);
      // にっこり笑い目（^ ^）
      g.strokeStyle = "#231712"; g.lineWidth = 9.5;
      for (const cx of [68, 188]) {
        g.beginPath(); g.arc(cx, 122, 23, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
      }
      // うれしそうな大きな笑顔
      g.fillStyle = "#c95b54";
      g.beginPath(); g.arc(128, 162, 31, 0.1 * Math.PI, 0.9 * Math.PI); g.closePath(); g.fill();
      g.strokeStyle = "#5c3626"; g.lineWidth = 6.5;
      g.beginPath(); g.arc(128, 162, 31, 0.1 * Math.PI, 0.9 * Math.PI); g.closePath(); g.stroke();
    } else if (expr === "angry") {
      blush(0.42, 38);
      ovalEye(68, 116, 18, 24);
      ovalEye(188, 116, 18, 24);
      // きりっと下がった眉
      g.strokeStyle = "#3a251b"; g.lineWidth = 9;
      g.beginPath(); g.moveTo(44, 74); g.lineTo(92, 92); g.stroke();
      g.beginPath(); g.moveTo(212, 74); g.lineTo(164, 92); g.stroke();
      // ぷんすか口
      g.strokeStyle = "#5c3626"; g.lineWidth = 8;
      g.beginPath(); g.arc(128, 202, 26, 1.22 * Math.PI, 1.78 * Math.PI); g.stroke();
    } else if (expr === "sad") {
      blush(0.24, 36);
      ovalEye(68, 116, 18.5, 27, true);
      ovalEye(188, 116, 18.5, 27, true);
      // ハの字の困り眉
      g.strokeStyle = "#3a251b"; g.lineWidth = 8;
      g.beginPath(); g.moveTo(46, 90); g.quadraticCurveTo(68, 80, 90, 72); g.stroke();
      g.beginPath(); g.moveTo(210, 90); g.quadraticCurveTo(188, 80, 166, 72); g.stroke();
      // しょんぼり口
      g.strokeStyle = "#5c3626"; g.lineWidth = 7.5;
      g.beginPath(); g.arc(128, 202, 24, 1.24 * Math.PI, 1.76 * Math.PI); g.stroke();
    } else if (expr === "sleep") {
      blush(0.38, 40);
      // すやすや閉じた目（u u）
      g.strokeStyle = "#2a1d17"; g.lineWidth = 8.5;
      for (const cx of [68, 188]) {
        g.beginPath(); g.arc(cx, 108, 22, 0.16 * Math.PI, 0.84 * Math.PI); g.stroke();
      }
      // すやすや小さな丸口
      g.fillStyle = "#c96f68";
      g.beginPath(); g.ellipse(128, 178, 11, 13.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#5c3626"; g.lineWidth = 5.5; g.stroke();
    } else if (expr === "bow") {
      blush(0.34, 38);
      // 穏やかに閉じた目
      g.strokeStyle = "#2a1d17"; g.lineWidth = 8;
      for (const cx of [68, 188]) {
        g.beginPath(); g.arc(cx, 118, 21, 1.18 * Math.PI, 1.82 * Math.PI); g.stroke();
      }
      g.strokeStyle = "#5c3626"; g.lineWidth = 7.5;
      g.beginPath(); g.arc(128, 162, 26, 0.24 * Math.PI, 0.76 * Math.PI); g.stroke();
    } else if (expr === "focus") {
      blush(0.36, 40);
      ovalEye(68, 110, 20.5, 31.5);
      ovalEye(188, 110, 20.5, 31.5);
      // 「あ！」と気づいた小さな丸口
      g.fillStyle = "#c95b54";
      g.beginPath(); g.ellipse(128, 178, 13, 15.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#5c3626"; g.lineWidth = 5.5; g.stroke();
    }
  });
}

// makePerson で作った部品を、全身 → 上半身（腰が支点）→ 頭（首が支点）の入れ子に組み直す。
// skip に渡した部品（浮かんでいるドローンなど）は、そのまま残す
const HIP = 0.86, NECK = 1.52;
export function rigPerson(p, legs, arms, skip = [], faceMesh = null,style=0) {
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
  let curExpr = "normal";
  const blinkSeed = Math.random() * 5;
  const setFace = (expr) => {
    if (!faceMesh || expr === curExpr) return;
    curExpr = expr;
    faceMesh.material.map = faceTexture(expr,style);
    faceMesh.material.needsUpdate = true;
  };
  return { body, upper, head, legs, arms, fx, setFace, blinkSeed };
}

const GESTURE_FACE = {
  bow: "bow",
  wave: "happy",
  joy: "happy",
  angry: "angry",
  sad: "sad",
  point: "focus",
  lie: "sleep",
  come: "happy",
  wings:"happy",branch:"normal",
};

// 毎フレーム、歩きや乗るときの基本の姿勢を付けたあとに呼ぶ。g: { id, t0 }、now: 秒、riding: 動物に乗っているか
export function applyGesture(rig, g, now, riding, still = false) {
  const { body, upper, head, legs, arms, fx, setFace, blinkSeed } = rig;
  for (const s of fx.notes) s.visible=false;
  for (const s of fx.tears) s.visible=false;
  fx.anger.visible=fx.bubble.visible=false;
  if (!g) {
    // 平常時: 約 4.5 秒おきに一瞬だけ自然なまばたきをする
    if (setFace) {
      const cycle = (now + (blinkSeed || 0)) % 4.6;
      setFace(!still && cycle < 0.14 ? "blink" : "normal");
    }
    return;
  }
  const def = GESTURES[g.id];
  if (!def) { if (setFace) setFace("normal"); return; }
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  upper.position.y = HIP; upper.rotation.set(0, 0, 0); upper.scale.set(1, 1, 1);
  head.rotation.set(0, 0, 0);
  for (const a of arms) a.userData.elbow?.rotation.set(0, 0, 0);
  if (setFace) setFace(GESTURE_FACE[g.id] || "normal");
  const t = now - g.t0;
  // k: 0 → 1 → 0（始めと終わりはなめらかに）
  const k = def.dur === Infinity ? smooth(0, 0.6, t) : smooth(0, 0.3, t) * (1 - smooth(def.dur - 0.35, def.dur, t));
  const [L, R] = arms; // L: 左腕（-x 側）、R: 右腕（+x 側）。rotation.x は正で前へ、rotation.z は右腕が正で横から上へ
  switch (g.id) {
    case "listen": {
      // 右手は持ち物用。左のひじを前に出してから、手のひらを耳の横に添える。
      const lift=smooth(0,.58,t)*(1-smooth(def.dur-.52,def.dur,t));
      L.rotation.set(1.73*lift,-.26*lift,-.72*lift);
      if(L.userData.elbow)L.userData.elbow.rotation.x=2.41*lift;
      R.rotation.set(.07*lift,0,.13*lift);
      head.rotation.set(.05*lift,(.11+.06*Math.sin(2.4*t))*lift,.12*lift);
      break;
    }
    case "wings":
      L.rotation.set(.09*k,0,-1.43*k);R.rotation.set(.07*k,0,1.51*k);
      for(const a of arms)if(a.userData.elbow)a.userData.elbow.rotation.x=.21*k;
      head.rotation.z=.11*k;
      break;
    case "branch":
      head.rotation.set(.37*k,-.32*k,-.08*k);
      L.rotation.set(.11*k,0,-.13*k);
      R.rotation.set(1.94*k,-.12*k,.4*k);
      if(R.userData.elbow)R.userData.elbow.rotation.x=.26*k;
      break;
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

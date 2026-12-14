// 生き物の目印: 観察記録の玉と棒、写真モード（近くの目印の上に写真を浮かべる）、分類の絞り込みボタン。
// main.js から分けたもの。main.js の中の名前は ctx で受け取る（player は、あとで作られるので関数で受け取る）
import * as THREE from "three";
import { icon, ICONS } from "../ui/icons.js";
import { PHOTO, LIFT, mountPhoto, photoAppearance, photoBlend, photoLift, photoLimit } from "./marker-photo.js";

export function createMarkers(ctx) {
  const { scene, camera, obsData, GROUPS, groupOf, toXZ, heightAt, insideBuilding, buildingsAt, env, SEASONS, showToast, player, onRebuild } = ctx;
  const [ex0, ez0, ex1, ez1] = ctx.bounds;
  // 建物の中にある記録は、目印をタップできないので、いちばん近い外壁の外（2m）へずらす。
  // そこもほかの建物の中なら、まわりを少しずつ広げて空いている所を探す（地図の点・クエストの距離もこの位置で測る）
  function outsideBuildings(x, z) {
    if (!insideBuilding(x, z)) return [x, z, false];
    const f = buildingsAt(x, z)[0];
    if (f) {
      let best = null, bd = Infinity;
      for (let i = 0, j = f.pts.length - 1; i < f.pts.length; j = i++) {
        const [ax, az] = f.pts[j], [bx, bz] = f.pts[i];
        const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(px - x, pz - z);
        if (d < bd) { bd = d; best = [px, pz]; }
      }
      if (best) {
        const ux = (best[0] - x) / (bd || 1), uz = (best[1] - z) / (bd || 1);
        const nx = best[0] + ux * 2, nz = best[1] + uz * 2;
        if (bd > 0 && !insideBuilding(nx, nz)) return [nx, nz, true];
      }
    }
    for (let r = 2; r <= 60; r += 2) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
        if (!insideBuilding(nx, nz)) return [nx, nz, true];
      }
    }
    return [x, z, false];
  }
  const allObs = obsData.observations
    .filter((o) => !o.obscured)
    .map((o) => {
      const [x, z, moved] = outsideBuildings(...toXZ(o.lng, o.lat));
      return { ...o, x, z, moved, group: groupOf(o.iconic) };
    })
    .filter((o) => o.x > ex0 && o.x < ex1 && o.z > ez0 && o.z < ez1);
  const hiddenCount = obsData.observations.length - allObs.length;
  // 同じ地点に重なる記録を少しずつ高さをずらして見やすく
  const stackKey = (o) => `${Math.round(o.x)},${Math.round(o.z)}`;
  const stacks = {};
  allObs.forEach((o) => { const k = stackKey(o); o.stack = stacks[k] = (stacks[k] ?? -1) + 1; o.y = heightAt(o.x, o.z); });

  const enabled = new Set(Object.keys(GROUPS));
  // 分類色の丸いピン。遠くでは白い縁を細くし、数ピクセルでも色を残す。
  const radius = 0.45;
  // 四角い面を画面に向けて縁を円に切り抜く。頂点数は観察記録の件数に比例する。
  const ballGeo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const ballMat = new THREE.MeshBasicMaterial();
  ballMat.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec2 vPin;\n" + shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvPin = uv * 2.0 - 1.0; transformed = transformed * mat3(viewMatrix);");
    shader.fragmentShader = "varying vec2 vPin;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float r = length(vPin);
      float aa = clamp(fwidth(r), 0.015, 0.3);
      if (r > 1.) discard;
      vec3 enamel = diffuseColor.rgb * (0.93 + 0.23 * vPin.y);
      float edge = smoothstep(0.72, 0.72 + aa, r);
      vec3 rim = mix(vec3(0.96,0.93,0.84), vec3(0.08,0.105,0.07), smoothstep(0.92, 0.98, r));
      diffuseColor.rgb = mix(enamel, rim, edge * (1.0 - smoothstep(0.13, 0.30, aa)));
    `);
  };
  const poleGeo = new THREE.PlaneGeometry(.064, 1);
  poleGeo.translate(0, 0.5, 0);
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, allObs.length);
  // 描画用の円には当たり判定を頼らず、元の球の半径と弾む動きを使う。
  const sphere = new THREE.Sphere(), hit = new THREE.Vector3();
  balls.raycast = (raycaster, hits) => {
    const data = balls.instanceMatrix.array;
    for (let i = 0; i < balls.count; i++) {
      sphere.center.fromArray(data, 16 * i + 12);
      sphere.radius = radius * data[16 * i];
      sphere.applyMatrix4(balls.matrixWorld);
      if (!raycaster.ray.intersectSphere(sphere, hit)) continue;
      const distance = raycaster.ray.origin.distanceTo(hit);
      if (distance >= raycaster.near && distance <= raycaster.far) {
        hits.push({ distance, point: hit.clone(), object: balls, instanceId: i });
      }
    }
  };
  const stem = new THREE.MeshBasicMaterial({ color: "#88785a" });
  stem.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float d = length(instanceMatrix[3].xyz - cameraPosition);
      // 横から見ても同じ細さになるよう、棒の幅だけをカメラの右方向へ向ける。
      vec2 lateral = vec2(viewMatrix[0].x,viewMatrix[2].x);
      transformed.xz = lateral * transformed.x * mix(1.,.6875,uv.y) * (1. - smoothstep(20.,36.,d));
    `);
  };
  const poles = new THREE.InstancedMesh(poleGeo, stem, allObs.length);
  scene.add(balls, poles);
  let visibleObs = [];
  // 写真モード: 近くの目印の上に写真を浮かべる。写真のある目印は玉を小さくし、重なる記録の間隔を広げる
  let photoMode = (() => { try { return localStorage.getItem("markerMode") !== "ball"; } catch { return true; } })();
  const markerTop = (o) => 2.2 + o.stack * (photoMode ? PHOTO.size + 0.35 : 1);
  const ballScale = () => photoMode ? 0.38 : 1;
  // 季節の絞り込み: 観察日の月で決める（日付のない記録は「すべて」のときだけ出す）
  // 出す記録の季節は ctx.recordSeason()（"all" ならすべて）。季節の設定とは別に選べる
  const inSeason = (o) => { const s = ctx.recordSeason ? ctx.recordSeason() : env.settings.season; return s === "all" || SEASONS[s].months.includes(Number(o.date?.slice(5, 7))); };
  function rebuildMarkers() {
    visibleObs = allObs.filter((o) => enabled.has(o.group) && inSeason(o));
    updateFilterCounts();
    const m = new THREE.Matrix4(), c = new THREE.Color();
    visibleObs.forEach((o, i) => {
      const top = markerTop(o), sc = ballScale();
      m.makeScale(sc, sc, sc).setPosition(o.x, o.y + top, o.z); balls.setMatrixAt(i, m);
      balls.setColorAt(i, c.set(GROUPS[o.group][1]));
      m.makeScale(1, top, 1).setPosition(o.x, o.y, o.z); poles.setMatrixAt(i, m);
    });
    balls.count = poles.count = visibleObs.length;
    balls.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    balls.computeBoundingSphere(); poles.computeBoundingSphere();
    onRebuild();
    previous.clear();
    photoX = photoZ = undefined;
    updatePhotos();
  }

  // 読み込めるまでは分類色の点だけを残す。通信中に別の写真へ再利用した札は触らない。
  const cache = new Map();
  const activePhotos = new Map();
  const photoPool = [];
  function photoFor(o) {
    if (cache.has(o.id)) {
      const entry = cache.get(o.id);
      cache.delete(o.id);
      cache.set(o.id, entry);
      return entry;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const entry = { texture: null };
    entry.ready = new Promise(resolve => {
      img.onload = () => {
        if (cache.get(o.id) === entry) {
          const tex = new THREE.CanvasTexture(mountPhoto(img, GROUPS[o.group][1]));
          tex.colorSpace = THREE.SRGBColorSpace;
          entry.texture = tex;
          // 画面に出ている印の写真は、詳細を開いた直後にもそのまま使う。
          if (activePhotos.has(o.id)) entry.preview = img;
        }
        resolve();
      };
      img.onerror = () => resolve();
    });
    cache.set(o.id, entry);
    img.src = o.photo;
    for (const [id, old] of cache) {
      if (cache.size <= PHOTO.cache) break;
      if (activePhotos.has(id)) continue;
      old.texture?.dispose();
      cache.delete(id);
    }
    return entry;
  }

  // 位置が同じなら、絞り込みや表示方法が変わるまで写真の選び直しは不要。
  let photoX, photoZ;
  function updatePhotos() {
    const { x, z } = player();
    if (x === photoX && z === photoZ) return;
    photoX = x; photoZ = z;
    const want = [];
    if (photoMode) {
      visibleObs.forEach((o, i) => {
        if (!o.photo || o.photoRestricted) return;
        const d2 = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d2 < PHOTO.range ** 2) want.push({ o, i, d2 });
      });
      want.sort((a, b) => a.d2 - b.d2);
      if (want.length > PHOTO.max) want.length = PHOTO.max;
    }
    const ids = new Set(want.map(({ o }) => o.id));
    for (const [id, sp] of activePhotos) {
      if (ids.has(id)) continue;
      sp.visible = false;
      sp.material.map = null;
      sp.userData.entry.preview = null;
      sp.userData = {};
      photoPool.push(sp);
      activePhotos.delete(id);
    }
    for (const { o, i } of want) {
      const existing = activePhotos.get(o.id);
      if (existing) { existing.userData.index = i; continue; }
      let sp = photoPool.pop();
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true }));
        sp.center.set(0.5, 0.04);
        scene.add(sp);
      }
      sp.userData = { obs: o, index: i, entry: photoFor(o), size: 0.28, armed: true };
      sp.center.set(0.5, 0.04);
      sp.material.rotation = 0;
      sp.position.set(o.x, o.y + markerTop(o), o.z);
      sp.scale.set(0.28, 0.28, 1);
      sp.material.opacity = 0;
      sp.visible = false;
      activePhotos.set(o.id, sp);
    }
  }
  function setPhotoMode(on) {
    photoMode = on;
    try { localStorage.setItem("markerMode", on ? "photo" : "ball"); } catch { /* 保存できなくても続ける */ }
    photoBtn.classList.toggle("on", on);
    rebuildMarkers();
    showToast(on ? "目印: 写真" : "目印: 玉");
  }

  // 絞り込みボタン
  const filtersEl = document.getElementById("filters");
  const counts = {};
  allObs.forEach((o) => (counts[o.group] = (counts[o.group] || 0) + 1));
  const filterBtns = {};
  // ボタンの数字は、選んでいる季節の記録の数
  function updateFilterCounts() {
    const n = {};
    for (const o of allObs) if (inSeason(o)) n[o.group] = (n[o.group] || 0) + 1;
    for (const [key, b] of Object.entries(filterBtns)) b.querySelector(".n").textContent = n[key] || 0;
  }
  Object.entries(GROUPS).forEach(([key, [label, color]]) => {
    if (!counts[key]) return;
    const b = document.createElement("button");
    filterBtns[key] = b;
    b.innerHTML = `<span class="dot" style="background:${color}"></span>${label} <span class="n">${counts[key]}</span>`;
    b.onclick = () => {
      enabled.has(key) ? enabled.delete(key) : enabled.add(key);
      b.classList.toggle("off", !enabled.has(key));
      rebuildMarkers();
    };
    filtersEl.append(b);
  });
  const photoBtn = document.createElement("button");
  photoBtn.className = "mode";
  photoBtn.title = "目印を写真で表示する（P キー）";
  photoBtn.innerHTML = `${icon("photo")} 写真で表示`;
  photoBtn.classList.toggle("on", photoMode);
  photoBtn.onclick = (e) => { e.stopPropagation(); setPhotoMode(!photoMode); photoBtn.blur(); };
  filtersEl.prepend(photoBtn);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const previous = new Set(), changed = new Set();
  let bounceObs = null, bounceAt = -9, lastPulseT = 0;
  const pm = new THREE.Matrix4(), forward = new THREE.Vector3(), relative = new THREE.Vector3();
  let lifting = null, liftAt = 0;
  // 正面で近づいている写真を一枚だけ選ぶ。密集地でも順番待ちの演出を残さない。
  function choosePhoto(px, pz, t, allowLift) {
    if (!allowLift || t - liftAt >= LIFT.duration || !activePhotos.has(lifting?.id)) lifting = null;
    let best = null, score = Infinity;
    for (const sp of activePhotos.values()) {
      const state = sp.userData, o = state.obs;
      const distance = Math.hypot(o.x - px, o.z - pz);
      const approaching = distance < state.distance - 0.0001;
      state.distance = distance;
      if (distance >= LIFT.reset) state.armed = true;
      if (!state.armed || distance > LIFT.near || !approaching || !state.entry.texture) continue;
      relative.copy(sp.position).project(camera);
      if (Math.abs(relative.x) > 0.86 || Math.abs(relative.y) > 0.82 || Math.abs(relative.z) >= 1) continue;
      state.armed = false;
      const rank = Math.abs(relative.x) + distance / LIFT.near * 0.4;
      if (rank < score) { score = rank; best = o; }
    }
    if (allowLift && !lifting && best) { lifting = best; liftAt = t; }
  }
  // 枠と右上だけを保存し、写真全体の複製や再読み込みを避ける。
  const badges = Object.fromEntries(["check","star"].map(k => [k, new Path2D(ICONS[k][2].match(/ d="([^"]+)"/)[1])]));
  function decorate(statusOf) {
    for (const {userData:{obs,entry}} of activePhotos.values()) {
      if (!entry.texture) continue;
      const status = statusOf(obs.name);
      if (entry.status === status) continue;
      const g = entry.texture.image.getContext("2d");
      if (!entry.original) {
        entry.original = [[0,0,320,20],[0,20,24,250],[296,20,24,250],[0,270,320,30],[246,20,50,56]]
          .map(([x,y,w,h]) => [g.getImageData(x,y,w,h),x,y]);
      } else for (const patch of entry.original) g.putImageData(...patch);
      entry.status = status;
      g.save();
      if (status === "active") {
        g.strokeStyle = "#dfaa37"; g.lineWidth = 9;
        g.beginPath(); g.roundRect(17,13,286,264,10); g.stroke();
        g.fillStyle = "#f3c554";
        g.fill(new Path2D("M250 7H292V71L271 56L250 71Z"));
      } else if (status !== "seen") {
        g.translate(270,42);
        g.fillStyle = status === "book" ? "#26513a" : "#fff8dd";
        g.beginPath(); g.arc(0,0,23,0,Math.PI*2); g.fill();
        g.translate(-14,-14); g.scale(2,2);
        g.strokeStyle = status === "book" ? "#fff" : "#a26a21";
        g.lineWidth = 2; g.lineJoin = g.lineCap = "round";
        g.stroke(status === "book" ? badges.check : badges.star);
      }
      g.restore();
      entry.texture.needsUpdate = true;
    }
  }
  function bounce(o) { bounceObs = o; bounceAt = performance.now() / 1000; }
  function pulse(px, pz, t, groundView = true) {
    const blend = photoBlend(t - lastPulseT, reduce.matches);
    lastPulseT = t;
    const elapsed = t - bounceAt;
    if (elapsed >= 0.6 || reduce.matches) bounceObs = null;
    const bump = bounceObs ? 0.18 * Math.sin(elapsed * 15) * Math.exp(-elapsed * 6) : 0;
    changed.clear();
    camera.getWorldDirection(forward);
    choosePhoto(px, pz, t, groundView && !reduce.matches);
    for (const sp of activePhotos.values()) {
      const state = sp.userData, o = state.obs;
      if (!state.entry.texture) continue;
      sp.material.map = state.entry.texture;
      const target = photoAppearance(state.distance);
      state.size += (target.size - state.size) * blend;
      sp.material.opacity += (target.opacity - sp.material.opacity) * blend;
      const depth = relative.subVectors(sp.position, camera.position).dot(forward);
      const pose = o === lifting ? photoLift(t - liftAt, o.id) : null;
      const angle = pose?.angle ?? 0;
      sp.material.rotation = angle;
      sp.center.y = 0.04 - (pose?.lift ?? 0);
      // 回転した四隅まで含めて画面内の占有率を抑える。タップ判定も同じ姿勢を使う。
      const span = pose ? Math.cos(angle) + Math.abs(Math.sin(angle)) : 1;
      const limit = photoLimit(depth, camera.projectionMatrix.elements) / span;
      const size = Math.min(limit, state.size * (pose?.scale ?? 1) * (o === bounceObs ? 1 + bump : 1));
      sp.scale.set(size, size, 1);
      sp.visible = size > 0.01 && sp.material.opacity > 0.02;
      if (sp.visible) changed.add(state.index);
    }
    if (bounceObs) {
      const i = visibleObs.indexOf(bounceObs);
      if (i !== -1) changed.add(i);
    }
    // 写真が開くとピンを引っ込める。範囲外になった印は元どおりにする。
    let dirty = false;
    for (const i of changed) previous.add(i);
    for (const i of previous) {
      const o = visibleObs[i], sp = activePhotos.get(o.id);
      const open = sp?.visible ? sp.material.opacity : 0;
      const scale = ballScale() * (1 - open) * (o === bounceObs ? 1 + bump : 1);
      if (Math.abs(balls.instanceMatrix.array[i * 16] - scale) < 0.0001) continue;
      balls.setMatrixAt(i, pm.makeScale(scale, scale, scale).setPosition(o.x, o.y + markerTop(o), o.z));
      dirty = true;
    }
    if (dirty) balls.instanceMatrix.needsUpdate = true;
    previous.clear();
    for (const i of changed) previous.add(i);
  }

  return {
    pulse, bounce,
    all: allObs, hiddenCount, balls, poles, activePhotos, markerTop, inSeason, decorate,
    get visible() { return visibleObs; },
    get photoMode() { return photoMode; },
    rebuild: rebuildMarkers, updatePhotos, setPhotoMode,
    preview: id => activePhotos.get(id)?.userData.entry.preview,
    initialPhotosReady: () => Promise.all([...activePhotos.values()].map(sp => sp.userData.entry.ready)),
  };
}

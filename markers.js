// 生き物の目印: 観察記録の玉と棒、写真モード（近くの目印の上に写真を浮かべる）、分類の絞り込みボタン。
// main.js から分けたもの。main.js の中の名前は ctx で受け取る（player は、あとで作られるので関数で受け取る）
import * as THREE from "three";
import { icon } from "./icons.js";

export function createMarkers(ctx) {
  const { scene, obsData, GROUPS, groupOf, toXZ, heightAt, insideBuilding, buildingsAt, env, SEASONS, showToast, player, onRebuild } = ctx;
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
  // 陰影のない目印は常にカメラを向く円で描く。各点の変換は等倍の拡縮と平行移動だけ。
  const radius = 0.45;
  const ballGeo = new THREE.CircleGeometry(radius, 20);
  const ballMat = new THREE.MeshBasicMaterial();
  ballMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed = transformed * mat3(viewMatrix);");
  };
  const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 4); poleGeo.translate(0, 0.5, 0);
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
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshBasicMaterial({ color: "#ffffff" }), allObs.length);
  scene.add(balls, poles);
  let visibleObs = [];
  // 写真モード: 近くの目印の上に写真を浮かべる。写真のある目印は玉を小さくし、重なる記録の間隔を広げる
  const PHOTO = { size: 1.7, range: 120, max: 48 }; // 写真の大きさ (m)、表示する距離 (m)、同時に出す枚数
  let photoMode = (() => { try { return localStorage.getItem("markerMode") !== "ball"; } catch { return true; } })();
  const markerTop = (o) => 2.2 + o.stack * (photoMode ? PHOTO.size + 0.5 : 1.0);
  // 季節の絞り込み: 観察日の月で決める（日付のない記録は「すべて」のときだけ出す）
  // 出す記録の季節は ctx.recordSeason()（"all" ならすべて）。季節の設定とは別に選べる
  const inSeason = (o) => { const s = ctx.recordSeason ? ctx.recordSeason() : env.settings.season; return s === "all" || SEASONS[s].months.includes(Number(o.date?.slice(5, 7))); };
  function rebuildMarkers() {
    visibleObs = allObs.filter((o) => enabled.has(o.group) && inSeason(o));
    updateFilterCounts();
    const m = new THREE.Matrix4(), c = new THREE.Color();
    visibleObs.forEach((o, i) => {
      const top = markerTop(o), sc = photoMode && o.photo ? 0.4 : 1;
      m.makeScale(sc, sc, sc).setPosition(o.x, o.y + top, o.z); balls.setMatrixAt(i, m);
      balls.setColorAt(i, c.set(GROUPS[o.group][1]));
      m.makeScale(1, top, 1).setPosition(o.x, o.y, o.z); poles.setMatrixAt(i, m);
    });
    balls.count = poles.count = visibleObs.length;
    balls.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    balls.computeBoundingSphere(); poles.computeBoundingSphere();
    onRebuild();
    for (const sp of activePhotos.values()) placePhoto(sp, sp.userData.obs);
    updatePhotos();
  }

  // 写真のテクスチャ。分類の色の枠をつけた正方形にする。読み込むまでは枠の色だけを出す
  const photoTex = new Map(); // 観察 id → テクスチャ（新しく使ったものほど後ろ）
  const placeholderTex = {};
  function frameCanvas(color) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const g = cv.getContext("2d");
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    return [cv, g];
  }
  function placeholderFor(group) {
    if (!placeholderTex[group]) {
      const [cv, g] = frameCanvas(GROUPS[group][1]);
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(14, 14, 228, 228);
      placeholderTex[group] = new THREE.CanvasTexture(cv);
      placeholderTex[group].colorSpace = THREE.SRGBColorSpace;
    }
    return placeholderTex[group];
  }
  function photoTextureFor(o) {
    const cached = photoTex.get(o.id);
    if (cached) { photoTex.delete(o.id); photoTex.set(o.id, cached); return cached; }
    const [cv, g] = frameCanvas(GROUPS[o.group][1]);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.loaded = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    tex.userData.ready = new Promise((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
    }).then((ok) => {
      if (!ok) return;
      const s = Math.min(img.width, img.height); // 中央を正方形に切り抜く
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 14, 14, 228, 228);
      tex.needsUpdate = true; tex.userData.loaded = true;
      for (const sp of activePhotos.values()) if (sp.userData.obs.id === o.id) sp.material.map = tex;
    });
    img.src = o.photo;
    photoTex.set(o.id, tex);
    // 古いものから捨てる（いま浮かべている写真は残す）
    for (const [id, t] of photoTex) {
      if (photoTex.size <= 200) break;
      if (activePhotos.has(id)) continue;
      t.dispose(); photoTex.delete(id);
    }
    return tex;
  }

  const activePhotos = new Map(); // 観察 id → スプライト
  const photoPool = [];
  function placePhoto(sp, o) {
    sp.position.set(o.x, o.y + markerTop(o) + 0.25 + PHOTO.size / 2, o.z);
  }
  function updatePhotos() {
    const want = new Map();
    if (photoMode) {
      visibleObs
        .filter((o) => o.photo)
        .map((o) => ({ o, d: Math.hypot(o.x - player().x, o.z - player().z) }))
        .filter((e) => e.d < PHOTO.range)
        .sort((a, b) => a.d - b.d)
        .slice(0, PHOTO.max)
        .forEach((e) => want.set(e.o.id, e.o));
    }
    for (const [id, sp] of activePhotos) {
      if (want.has(id)) continue;
      sp.visible = false; photoPool.push(sp); activePhotos.delete(id);
    }
    for (const [id, o] of want) {
      if (activePhotos.has(id)) continue;
      let sp = photoPool.pop();
      if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial()); sp.scale.set(PHOTO.size, PHOTO.size, 1); scene.add(sp); }
      const tex = photoTextureFor(o);
      sp.material.map = tex.userData.loaded ? tex : placeholderFor(o.group);
      sp.userData.obs = o; sp.visible = true;
      placePhoto(sp, o);
      activePhotos.set(id, sp);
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

  // 手ごたえ: 近くの印はゆっくり脈打ち、タップした印はぽよんと弾む
  const NEAR = 14; // 脈打たせる距離 (m)
  const pulsing = new Set(); // いま大きさを変えている visibleObs の番号
  let bounceObs = null, bounceAt = -9;
  const pm = new THREE.Matrix4();
  function ballScale(o) { return photoMode && o.photo ? 0.4 : 1; }
  function bounce(o) { bounceObs = o; bounceAt = performance.now() / 1000; }
  // 137: いちばん近い目印（9m 以内）の写真の札を、ふわっと少し大きくする
  const grow = new Map(); // 観察 id → 今の大きさの倍率
  let lastPulseT = 0;
  function pulse(px, pz, t) {
    const dt = Math.min(0.1, Math.max(0, t - lastPulseT)); lastPulseT = t;
    let closest = null, closestD = 9;
    for (const [id] of activePhotos) {
      const o = activePhotos.get(id).userData.obs;
      const d = Math.hypot(o.x - px, o.z - pz);
      if (d < closestD) { closestD = d; closest = id; }
    }
    if (closest !== null && !grow.has(closest)) grow.set(closest, 1);
    for (const [id, g] of grow) {
      const target = id === closest ? 1.18 : 1;
      const ng = g + (target - g) * Math.min(1, dt * 6);
      if (Math.abs(ng - 1) < 0.005 && target === 1) { grow.delete(id); const sp = activePhotos.get(id); if (sp) sp.scale.set(PHOTO.size, PHOTO.size, 1); continue; }
      grow.set(id, ng);
    }
    const now = new Set();
    visibleObs.forEach((o, i) => {
      const d = Math.abs(o.x - px) + Math.abs(o.z - pz);
      if (d < NEAR || o === bounceObs) now.add(i);
    });
    for (const i of new Set([...pulsing, ...now])) {
      const o = visibleObs[i];
      if (!o) continue;
      let f = 1;
      if (now.has(i)) {
        const near = 1 - Math.min(1, Math.hypot(o.x - px, o.z - pz) / NEAR);
        f += near * 0.18 * (0.5 + 0.5 * Math.sin(t * 3 + i));
        const b = t - bounceAt;
        if (o === bounceObs && b < 0.7) f += Math.sin(b * 14) * Math.exp(-b * 6) * 0.6;
      }
      const sc = ballScale(o) * f, top = markerTop(o);
      pm.makeScale(sc, sc, sc).setPosition(o.x, o.y + top + (f - 1) * 0.3, o.z);
      balls.setMatrixAt(i, pm);
      const sp = activePhotos.get(o.id);
      if (sp) { const g = grow.get(o.id) || 1; sp.scale.set(PHOTO.size * f * g, PHOTO.size * f * g, 1); }
    }
    for (const [id, g] of grow) { const sp = activePhotos.get(id); const o = sp?.userData.obs; if (sp && !now.has(visibleObs.indexOf(o))) sp.scale.set(PHOTO.size * g, PHOTO.size * g, 1); }
    if (pulsing.size || now.size) balls.instanceMatrix.needsUpdate = true;
    pulsing.clear(); now.forEach((i) => pulsing.add(i));
  }

  return {
    pulse, bounce,
    all: allObs, hiddenCount, balls, poles, activePhotos, markerTop, inSeason,
    get visible() { return visibleObs; },
    get photoMode() { return photoMode; },
    rebuild: rebuildMarkers, updatePhotos, setPhotoMode,
    initialPhotosReady: () => Promise.all([...activePhotos.keys()].map((id) => photoTex.get(id).userData.ready)),
  };
}

import {writeProgress} from "../progress/write.js";
import { motionPreference } from "../ui/motion.js";
// 生き物の目印: 観察記録の玉と棒、写真モード（近くの目印の上に写真を浮かべる）、分類の絞り込みボタン。
// main.js から分けたもの。main.js の中の名前は ctx で受け取る（player は、あとで作られるので関数で受け取る）
import * as THREE from "three";
import {exteriorMarker} from "../world/building-space.js";
import {markerCache} from "./marker-cache.js";
import {campusPoints,displayRecord} from "../exploration/records.js";
import { icon } from "../ui/icons.js";
import { PHOTO, LIFT, mountPhoto, photoAppearance, photoBlend, photoLift, photoLimit, decoratePhoto } from "./marker-photo.js";
import { groupPins, pinStyle, markerRank } from "./marker-plan.js";

export function createMarkers(ctx) {
  const { scene, camera, obsData, GROUPS, groupOf, toXZ, heightAt, insideBuilding, buildingsAt, env, SEASONS, showToast, player, onRebuild } = ctx;
  const [ex0, ez0, ex1, ez1] = ctx.bounds;
  const outsideBuildings=exteriorMarker(insideBuilding,buildingsAt);
  const allObs = campusPoints(obsData.observations)
    .map((o) => {
      const [x, z, moved] = outsideBuildings(...toXZ(o.lng, o.lat));
      return { ...displayRecord(o), x, z, moved, group: groupOf(o.iconic) };
    })
    .filter((o) => o.x > ex0 && o.x < ex1 && o.z > ez0 && o.z < ez1);
  const hiddenCount = obsData.observations.length - allObs.length;
  for (const o of allObs) o.y=heightAt(o.x,o.z);
  let pinInfo=new Map(),groups={pins:[],owner:new Map()},matches=()=>true,styles=[];
  const bundle=o=>groups.owner.get(o?.id);
  const state=o=>pinInfo.get(o?.id);
  const stackCount=o=>bundle(o)?.length || 1;
  // 初回のデータ構築や記録が増えたときにだけ整理し、描画フレームでは再集計しない。
  function applyPins(info,passes=matches) {
    pinInfo=info;
    matches=passes;
    rebuildMarkers();
  }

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
  const markerTop = () => 2.2;
  const ballScale = o => (photoMode ? 0.38 : 1)*(stackCount(o)>1 ? 1.3 : 1)*(state(o)?.owns&&!state(o)?.active ? .78 : 1);
  // 季節の絞り込み: 観察日の月で決める（日付のない記録は「すべて」のときだけ出す）
  // 出す記録の季節は ctx.recordSeason()（"all" ならすべて）。季節の設定とは別に選べる
  const inSeason = (o) => { const s = ctx.recordSeason ? ctx.recordSeason() : env.settings.season; return s === "all" || SEASONS[s].months.includes(Number(o.date?.slice(5, 7))); };
  function rebuildMarkers() {
    visibleObs = allObs.filter((o) => enabled.has(o.group) && inSeason(o) && matches(o,state(o)));
    groups=groupPins(visibleObs,pinInfo,o=>SEASONS[env.season]?.months.includes(Number(o.date?.slice(5,7))));
    styles=groups.pins.map(o=>pinStyle(o,pinInfo,stackCount(o)));
    updateFilterCounts();
    const m = new THREE.Matrix4(), c = new THREE.Color();
    groups.pins.forEach((o, i) => {
      const top = markerTop(o), sc = ballScale(o);
      m.makeScale(sc, sc, sc).setPosition(o.x, o.y + top, o.z); balls.setMatrixAt(i, m);
      const info=state(o);
      c.set(info?.active ? "#fbc248" : GROUPS[o.group][1]);
      if(info?.owns && !info.active)c.lerp(quiet,.52);
      balls.setColorAt(i,c);
      m.makeScale(1, top, 1).setPosition(o.x, o.y, o.z); poles.setMatrixAt(i, m);
    });
    balls.count = poles.count = groups.pins.length;
    balls.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    balls.computeBoundingSphere(); poles.computeBoundingSphere();
    onRebuild();
    previous.clear();
    photoX = photoZ = undefined;
    updatePhotos();
  }

  // 読み込めるまでは分類色の点だけを残す。通信中に別の写真へ再利用した札は触らない。
  const cache=markerCache((o,img)=>{
    const texture=new THREE.CanvasTexture(mountPhoto(img,GROUPS[o.group][1]));
    texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  },{touch:ctx.touch});
  const quiet=new THREE.Color("#a8ad98");
  const activePhotos = new Map();
  const photoPool = [];
  // 近い3束まで。背後の写真も表紙と同じキャッシュから用意し、束を離れたら回収する。
  const backs=[],right=new THREE.Vector3();
  function selectBacks(want){
    let count=0;
    for(const {o,d2} of want){
      if(count>=6||usingLens||d2>=26**2)break;
      const group=bundle(o);
      if(group.length<2)continue;
      for(let i=1;i<3&&i<group.length&&count<6;i++){
        const behind=group[i];
        if(!behind.photo||behind.photoRestricted)continue;
        let sp=backs[count++];
        if(!sp){
          sp=new THREE.Sprite(new THREE.SpriteMaterial({depthWrite:false,transparent:true}));
          sp.center.set(.5,.19);
          sp.renderOrder=-1;
          scene.add(sp);
          backs.push(sp);
        }
        sp.visible=false;
        sp.material.map=null;
        sp.userData={obs:o,behind,side:i===1?1:-1,entry:cache.pick(behind)};
      }
    }
    for(let i=count;i<backs.length;i++){
      const sp=backs[i];
      sp.visible=false;sp.material.map=null;sp.userData={};
    }
  }
  function fanOut(){
    if(!backs.length)return;
    right.setFromMatrixColumn(camera.matrixWorld,0);
    for(const sp of backs){
      const {obs,side,entry}=sp.userData;
      const top=obs&&activePhotos.get(obs.id);
      sp.visible=!!(top?.visible && entry.texture);
      if(!sp.visible)continue;
      const spread=THREE.MathUtils.smoothstep(26-top.userData.distance,0,20);
      const size=top.scale.x;
      sp.material.map=entry.texture;
      sp.material.opacity=top.material.opacity*spread*(entry.retry?.45:.94);
      sp.material.rotation=-side*(.035+spread*.19);
      sp.scale.set(size*.86,size*.86,1);
      sp.position.copy(top.position).addScaledVector(right,side*size*(.06+.25*spread));
      sp.position.y+=size*.13;
    }
  }
  // 位置が同じなら、絞り込みや表示方法が変わるまで写真の選び直しは不要。
  let photoX, photoZ, usingLens=false, previousAngleX=0, previousAngleZ=0, previousZoom=0,checkAt=0;
  function setLens(active) {
    usingLens=active;
    photoX=photoZ=undefined;
    lifting=null;
  }
  function updatePhotos() {
    const { x, z } = player();
    if ((x-photoX)**2+(z-photoZ)**2<.25 && Date.now()<checkAt && (!usingLens ||
      Math.abs(camera.quaternion.x-previousAngleX)+Math.abs(camera.quaternion.y-previousAngleZ)<.002 && previousZoom===camera.zoom)) return;
    checkAt=Date.now()+5000;
    previousAngleX=camera.quaternion.x;
    previousAngleZ=camera.quaternion.y;
    previousZoom=camera.zoom;
    photoX = x; photoZ = z;
    const want = [];
    if (photoMode||usingLens) {
      const range=usingLens ? Math.min(155,PHOTO.range*camera.zoom) : PHOTO.range;
      groups.pins.forEach((o, i) => {
        if (!o.photo || o.photoRestricted) return;
        const d2 = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d2 >= range*range)return;
        if(usingLens) {
          relative.set(o.x,o.y+markerTop(o),o.z).project(camera);
          if(Math.abs(relative.z)>=1 || Math.abs(relative.x)>1.15 || Math.abs(relative.y)>1.3)return;
        }
        want.push({o,i,d2,rank:markerRank(state(o))});
      });
      want.sort((a,b) => a.rank-b.rank || a.d2-b.d2);
      if (want.length > PHOTO.max) want.length = PHOTO.max;
    }
    const ids = new Set(want.map(({ o }) => o.id));
    for (const [id, sp] of activePhotos) {
      if (ids.has(id)) continue;
      sp.visible = false;
      sp.material.map = null;
      sp.userData = {};
      photoPool.push(sp);
      activePhotos.delete(id);
    }
    for (const { o, i } of want) {
      const existing = activePhotos.get(o.id);
      const style=styles[i];
      const entry=cache.pick(o);
      if (existing) {
        const data=existing.userData;
        data.index=i;data.style=style;
        if(data.entry!==entry){
          existing.material.map=null;existing.visible=false;
          data.entry=entry;
        }
        continue;
      }
      let sp = photoPool.pop();
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true }));
        sp.center.set(0.5, 0.04);
        scene.add(sp);
      }
      sp.userData = { obs: o, index: i, entry, size: 0.28, armed: true,style };
      sp.center.set(0.5, 0.04);
      sp.material.rotation = 0;
      sp.position.set(o.x, o.y + markerTop(o), o.z);
      sp.scale.set(0.28, 0.28, 1);
      sp.material.opacity = 0;
      sp.visible = false;
      activePhotos.set(o.id, sp);
    }
    selectBacks(want);
    cache.finish();
  }
  function setPhotoMode(on) {
    photoMode = on;
    writeProgress({markerMode:on ? "photo" : "ball"});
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

  const reduce = motionPreference;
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
  function decorate() {
    for (const {userData:{obs,entry,style}} of activePhotos.values()) {
      if (!entry.texture || entry.status===style.key) continue;
      decoratePhoto(entry.texture.image,style);
      entry.status=style.key;
      entry.texture.needsUpdate=true;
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
    choosePhoto(px, pz, t, groundView && !reduce.matches && !usingLens);
    for (const sp of activePhotos.values()) {
      const state = sp.userData, o = state.obs;
      if (!state.entry.texture) continue;
      sp.material.map = state.entry.texture;
      const target = photoAppearance(state.distance/(usingLens?camera.zoom:1));
      state.size += (target.size - state.size) * blend;
      const shade=state.entry.retry ? .84 : state.style.status==="done"&&!usingLens ? .64 : 1;
      sp.material.opacity += (target.opacity*shade - sp.material.opacity) * blend;
      const depth = relative.subVectors(sp.position, camera.position).dot(forward);
      const pose = o === lifting ? photoLift(t - liftAt, o.id) : null;
      const angle = pose?.angle ?? 0;
      sp.material.rotation = angle;
      sp.center.y = 0.04 - (pose?.lift ?? 0);
      // 回転した四隅まで含めて画面内の占有率を抑える。タップ判定も同じ姿勢を使う。
      const span = pose ? Math.cos(angle) + Math.abs(Math.sin(angle)) : 1;
      const limit = photoLimit(depth, camera.projectionMatrix.elements) / span;
      const unavailable=state.entry.retry&&!usingLens;
      const size = Math.min(limit, state.size * (unavailable ? .52 : 1) * (pose?.scale ?? 1) * (o === bounceObs ? 1 + bump : 1));
      sp.scale.set(size, size, 1);
      sp.visible = size > 0.01 && sp.material.opacity > 0.02;
      if (sp.visible) changed.add(state.index);
    }
    fanOut();
    if (bounceObs) {
      const i = groups.pins.indexOf(bounceObs);
      if (i !== -1) changed.add(i);
    }
    // 写真が開くとピンを引っ込める。範囲外になった印は元どおりにする。
    let dirty = false;
    for (const i of changed) previous.add(i);
    for (const i of previous) {
      const o = groups.pins[i], sp = activePhotos.get(o.id);
      const open = sp?.visible ? sp.material.opacity : 0;
      const scale = ballScale(o) * (1 - open) * (o === bounceObs ? 1 + bump : 1);
      if (Math.abs(balls.instanceMatrix.array[i * 16] - scale) < 0.0001) continue;
      balls.setMatrixAt(i, pm.makeScale(scale, scale, scale).setPosition(o.x, o.y + markerTop(o), o.z));
      dirty = true;
    }
    if (dirty) balls.instanceMatrix.needsUpdate = true;
    previous.clear();
    for (const i of changed) previous.add(i);
  }

  function inSight() {
    let best=.46**2, d=null;
    const rx=Math.max(1,camera.aspect),ry=Math.max(1,1/camera.aspect);
    for(const sp of activePhotos.values()) {
      if(!sp.visible || sp.material.opacity<.2)continue;
      relative.copy(sp.position);relative.y+=sp.scale.y*.42;
      relative.project(camera);
      const r=(relative.x*rx)**2+(relative.y*ry)**2;
      if(r>=best||Math.abs(relative.z)>=1)continue;
      best=r;d=sp.userData.distance;
    }
    return d;
  }
  return {
    pulse, bounce, setLens, inSight, applyPins, state, bundle,
    get pins(){return groups.pins;},
    all: allObs, hiddenCount, balls, poles, activePhotos, backs, markerTop, inSeason, decorate,
    get visible() { return visibleObs; },
    get photoMode() { return photoMode; },
    rebuild: rebuildMarkers, updatePhotos, setPhotoMode,
    resetGroups(){
      for(const [k,button] of Object.entries(filterBtns)){
        enabled.add(k);button.classList.remove("off");
      }
    },
    preview: cache.preview,
  };
}

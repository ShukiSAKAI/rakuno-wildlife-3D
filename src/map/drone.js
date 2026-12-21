// 中央館の頂上から飛ばすドローンカメラ（61）。
// 中央館の屋上にドローン発着台を置き、屋上で E キー（スマホは下の案内タップ）を押すと、
// ドローン視点で学内を自由に飛び回って見渡せる。
import * as THREE from "three";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";

const MAX_DIST = 650;
const MIN_ALT = 4;
const MAX_ALT = 180;
const DRONE_SPEED = 24;
const DRONE_VERT = 14;
const FOVS = [65, 42, 24];
const ZOOM_NAMES = ["広角", "中望遠", "望遠"];
const lensWidth = (fov) => Math.tan(THREE.MathUtils.degToRad(fov / 2));

function makePadAndDrone() {
  const pad = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.7, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0x23392a, roughness: 0.8 }),
  );
  base.position.y = 0.07;
  pad.add(base);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.32, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0b43a, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  pad.add(ring);

  // ラベル
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const text = "ドローン発着台（中央館 屋上）";
  g.font = "bold 26px sans-serif";
  const w = Math.ceil(g.measureText(text).width) + 24;
  c.width = w; c.height = 40;
  g.font = "bold 26px sans-serif";
  g.fillStyle = "rgba(35,57,42,.92)"; g.beginPath(); g.roundRect(0, 0, w, 40, 10); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 12, 21);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(w / 115, 40 / 115, 1);
  sp.position.y = 2.1;
  pad.add(sp);

  // 簡易クアッドコプター3Dモデル
  const drone = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f3, roughness: 0.4 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0x23392a, roughness: 0.6 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0xe0b43a, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  drone.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.45), bodyMat));
  const rotors = [];
  for (const [ax, az] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), armMat);
    arm.position.set(ax * 0.5, 0.02, az * 0.5);
    arm.rotation.y = Math.atan2(ax, az);
    drone.add(arm);
    const rot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), rotorMat);
    rot.rotation.x = -Math.PI / 2;
    rot.position.set(ax, 0.09, az);
    drone.add(rot);
    rotors.push(rot);
  }
  return { pad, drone, rotors };
}

// ctx: { scene, camera, head, central, groundAt, heightAt, showToast }
export function createDrone(ctx) {
  if (!ctx.central) {
    return { active: false, nearby: () => null, start: () => {}, stop: () => {}, update: () => {}, key: () => false, zoomBy: () => {}, roofPos: () => null };
  }
  const homeX = ctx.central.cx;
  const homeZ = ctx.central.cz;
  const roofY = ctx.groundAt(homeX, homeZ, 200);
  const { pad, drone, rotors } = makePadAndDrone();
  pad.position.set(homeX, roofY, homeZ);
  drone.position.set(homeX, roofY + 0.35, homeZ);
  ctx.scene.add(pad);
  ctx.scene.add(drone);

  let active = false;
  let targetFov = FOVS[0];
  let baseFov = ctx.camera.fov;
  let btnClimb = 0; // +1 上昇, -1 下降
  const pos = new THREE.Vector3(homeX, roofY + 4, homeZ);
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();

  const hud = document.createElement("div");
  hud.id = "drone-hud";
  hud.hidden = true;
  document.body.append(hud);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart"]) hud.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  hud.innerHTML = `<div class="dh-info">
      ${illustration("fly")}<b>ドローン</b><span id="dh-stat"></span>
      <span class="dh-keys pc-only"><kbd>WASD</kbd> 移動　マウスで見回す</span>
    </div>
    <div class="dh-remote">
      <button type="button" id="dh-toggle" aria-controls="dh-panel" aria-expanded="false">
        ${icon("tour")} 高度・ズーム</button>
      <div class="dh-panel" id="dh-panel">
        <button type="button" id="dh-up" aria-label="上昇">${icon("jump")} 上昇 <kbd>Space</kbd></button>
        <button type="button" id="dh-down" aria-label="下降">${icon("land")} 下降 <kbd>C / Shift</kbd></button>
        <small class="dh-pinch">指を広げて拡大、つまんで縮小</small>
        <button type="button" id="dh-zoom" aria-label="ズームを切り替える">${icon("search")} <span>広角</span><kbd>Z</kbd></button>
      </div>
      <button type="button" id="dh-exit">${icon("back")} 回収して戻る <kbd>E / X</kbd></button>
    </div>`;
  const toggleBtn=hud.querySelector("#dh-toggle");
  const expand=open=>{
    hud.classList.toggle("dh-open",open);
    toggleBtn.setAttribute("aria-expanded",String(open));
    if(!open)btnClimb=0;
  };
  toggleBtn.onclick=e=>{e.stopPropagation();expand(!hud.classList.contains("dh-open"));};
  const statEl = hud.querySelector("#dh-stat");
  const zoomBtn = hud.querySelector("#dh-zoom");
  const zoomLabel = zoomBtn.querySelector("span");
  const bindHold = (btn, dir) => {
    const on = (e) => { e.preventDefault(); e.stopPropagation(); btnClimb = dir; };
    const off = () => { if (btnClimb === dir) btnClimb = 0; };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointercancel", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("lostpointercapture",off);
    btn.addEventListener("blur",off);
    window.addEventListener("blur",off);
  };
  bindHold(hud.querySelector("#dh-up"), 1);
  bindHold(hud.querySelector("#dh-down"), -1);
  function setCameraFov(fov) {
    if (ctx.camera.fov === fov) return;
    ctx.camera.fov = fov;
    ctx.camera.updateProjectionMatrix();
  }
  function setZoom(fov) {
    targetFov = THREE.MathUtils.clamp(fov, FOVS.at(-1), FOVS[0]);
    const preset = FOVS.findIndex((value) => Math.abs(targetFov - value) < 0.1);
    const label = ZOOM_NAMES[preset] ?? `${(lensWidth(FOVS[0]) / lensWidth(targetFov)).toFixed(1)}倍`;
    if(zoomLabel.textContent!==label)zoomLabel.textContent=label;
    zoomBtn.setAttribute("aria-label",`ズームを切り替える（現在は${label}）`);
  }
  function zoomBy(magnification) {
    if (!active || !Number.isFinite(magnification) || magnification <= 0) return;
    setZoom(THREE.MathUtils.radToDeg(2 * Math.atan(lensWidth(targetFov) / magnification)));
  }
  function cycleZoom() {
    setZoom(FOVS.find((value) => value < targetFov - 0.1) ?? FOVS[0]);
  }
  zoomBtn.onclick = (e) => { e.stopPropagation(); cycleZoom(); };
  hud.querySelector("#dh-exit").onclick = (e) => { e.stopPropagation(); stop(); };

  function start() {
    if (active) return;
    active = true;
    baseFov = ctx.camera.fov;
    setZoom(FOVS[0]);
    setCameraFov(targetFov);
    pos.set(homeX, roofY + 5, homeZ);
    drone.visible = false; // カメラ視点なので自分の機体は隠す
    expand(false);
    document.body.classList.add("drone-view");
    hud.hidden = false;
    if(!document.body.classList.contains("touch"))ctx.showToast?.("ホイールでズーム。E または X で回収", 2300);
  }
  function stop() {
    if (!active) return;
    active = false;
    document.body.classList.remove("drone-view");
    btnClimb = 0;
    setCameraFov(baseFov);
    drone.position.set(homeX, roofY + 0.35, homeZ);
    drone.visible = true;
    hud.hidden = true;
    ctx.showToast?.("ドローンを中央館の屋上に回収しました", 2200);
  }

  return {
    get active() { return active; },
    roofPos: () => ({ x: homeX, y: roofY, z: homeZ }),
    nearby(px, py, pz) {
      if (active) return null;
      if (Math.hypot(px - homeX, pz - homeZ) <= 8 && Math.abs(py - roofY) <= 4.5) {
        return { x: homeX, y: roofY, z: homeZ, name: "ドローンを飛ばす（中央館 屋上）", start };
      }
      return null;
    },
    start,
    stop,
    zoomBy,
    key(e, keys) {
      if (!active) return false;
      if (e.code === "KeyE" || e.code === "KeyX") { stop(); e.preventDefault(); return true; }
      if (e.code === "KeyZ" && !e.repeat) { cycleZoom(); e.preventDefault(); return true; }
      // ドローン飛行中は Space がクイックコマンドやジャンプと被らないよう、ここで受け止める
      if (e.code === "Space" || e.code === "KeyC" || e.code === "ShiftLeft" || e.code === "ShiftRight"
        || e.code === "KeyW" || e.code === "KeyA" || e.code === "KeyS" || e.code === "KeyD"
        || e.code === "ArrowUp" || e.code === "ArrowDown" || e.code === "ArrowLeft" || e.code === "ArrowRight") {
        if (keys) keys[e.code] = true;
        if (e.code === "Space") e.preventDefault();
        return true;
      }
      return false;
    },
    update(dt, keys, stick, yawOf, t) {
      for (const r of rotors) r.rotation.z = t * (active ? 28 : 4);
      if (!active) {
        drone.position.y = roofY + 0.35 + Math.sin(t * 2.5) * 0.06;
        return;
      }
      const fov = ctx.camera.fov;
      setCameraFov(Math.abs(targetFov - fov) < 0.02 ? targetFov : THREE.MathUtils.damp(fov, targetFov, 17, dt));
      const yaw = yawOf();
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      if (Math.hypot(stick.x, stick.y) > 0.15) { mx = stick.x; mz = -stick.y; }
      const climb = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ShiftLeft || keys.ShiftRight ? 1 : 0) + btnClimb;
      if (mx || mz) {
        const len = Math.hypot(mx, mz) || 1;
        pos.x += (fwd.x * (mz / len) + right.x * (mx / len)) * DRONE_SPEED * dt;
        pos.z += (fwd.z * (mz / len) + right.z * (mx / len)) * DRONE_SPEED * dt;
      }
      // 中央館からの最大距離を制限
      const dx = pos.x - homeX, dz = pos.z - homeZ, dist = Math.hypot(dx, dz);
      if (dist > MAX_DIST) { pos.x = homeX + (dx / dist) * MAX_DIST; pos.z = homeZ + (dz / dist) * MAX_DIST; }
      const gnd = ctx.heightAt(pos.x, pos.z);
      pos.y = Math.max(gnd + MIN_ALT, Math.min(gnd + MAX_ALT, pos.y + climb * DRONE_VERT * dt));
      ctx.camera.position.copy(pos);
      ctx.camera.quaternion.copy(ctx.head.quaternion);
      const alt = Math.max(0, Math.round(pos.y - gnd));
      const stat = `高度 ${alt}m · 中央館から ${Math.round(Math.min(dist, MAX_DIST))}m`;
      if (statEl.textContent !== stat) statEl.textContent = stat;
    },
  };
}

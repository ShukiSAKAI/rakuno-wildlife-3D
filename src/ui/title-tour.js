import { motionPreference } from "./motion.js";
// 注視点の経度・緯度・地面からの高さと、そこから見たカメラの位置（東・上・南、m）。
// 白樺並木では道路の中央を通り、空撮では中央館を目印にする。
const scenes = [
  { at: [141.50937, 43.07326, 16], from: [-78, 25, -129], to: [-60, 22, -118] },
  { at: [141.5083, 43.07512, 2.7], from: [43.2, 1.6, 49.5], to: [42, 1.5, 48.1] },
  { at: [141.5126, 43.07493, 3], from: [42, 38, -74], to: [35, 35, -72] },
  { at: [141.510648, 43.076161, 6], from: [43, 12, 73], to: [35, 10, 68] },
];
const seconds = 9;

export function createTitleTour({ camera, scene, renderer, env, lamps, followSun, heightAt, toXZ, updateLook, hideLabels, button, icon, t }) {
  const shots = scenes.map(({ at: [lon, lat, h], ...path }) => {
    const [x, z] = toXZ(lon, lat);
    return { ...path, x, y: heightAt(x, z) + h, z };
  });
  const reduced = motionPreference;
  let paused = reduced.matches, shot = 0, time = 0, last = 0, restoreLabels;
  let dirty = true, slowFrames = 0, chosen = false;
  const refresh = () => { dirty = true; last = 0; slowFrames = 0; };
  window.addEventListener("resize", refresh);
  document.addEventListener("visibilitychange", refresh);
  // 一時停止中も、描画の復帰で消えた背景だけは一度描き直す。
  renderer.domElement.addEventListener("webglcontextrestored", refresh);
  const original = camera.clone();
  const still = document.createElement("canvas");
  still.className = "title-dissolve";
  const ctx = still.getContext("2d", { alpha: false });
  let fading;
  function clearStill() {
    fading?.cancel();
    fading = null;
    still.remove();
    still.width = still.height = 0;
  }
  function syncButton() {
    button.innerHTML = icon(paused ? "play" : "pause");
    button.title = t(paused ? "動きを再開" : "動きを止める");
    button.setAttribute("aria-label", button.title);
  }
  function setPaused(value) {
    paused = value;
    refresh();
    clearStill();
    syncButton();
  }
  const onMotionChange = () => setPaused(reduced.matches);
  button.onclick = () => { chosen = true; setPaused(!paused); };
  reduced.addEventListener("change", onMotionChange);
  document.addEventListener("languagechange", syncButton);
  syncButton();

  function render(dt, ready) {
    if (ready && (document.hidden || (paused && !dirty))) return;
    dirty = false;
    restoreLabels ??= hideLabels();
    const now = performance.now();
    if (ready && !paused && last) {
      const elapsed = now - last;
      // 表紙が毎秒4枚も描けない状態が続いたら、操作を優先する。
      // 読み込み中の遅れは除き、利用者が再開した後は止めない。
      slowFrames = elapsed > 250 ? slowFrames + 1 : 0;
      if (!chosen && slowFrames >= 3) return setPaused(true);
      time += Math.min(elapsed / 1000, .5);
    }
    last = ready && !document.hidden ? now : 0;
    const { x, y, z, from, to } = shots[shot];
    const progress = .5 - .5 * Math.cos(Math.PI * Math.min(1, time / seconds));
    const offset = i => from[i] + progress * (to[i] - from[i]);
    camera.position.set(x + offset(0), y + offset(1), z + offset(2));
    camera.lookAt(x, y, z);
    // 見どころを表紙の少し外側へ。表紙は画面中央から動かさない。
    const w = innerWidth, h = innerHeight;
    // 空撮時は手前の1m余りを使わず、遠い窓枠とガラスを描き分ける。
    camera.near = shot === 1 ? original.near : 1.6;
    camera.fov = w < h ? 64 : 48;
    // 最初のカットは中央館の正面を、横画面では表紙の右、縦画面では表紙の上に見せる。
    const shift = shot === 0 ? (w >= h ? .278 : .229) : (w >= h ? .19 : .205);
    camera.setViewOffset(w, h, w >= h ? -w * shift : 0, w < h ? h * shift : 0, w, h);
    env.update(paused ? 0 : dt);
    if (shot === 0) {
      scene.fog.near = Math.max(280, scene.fog.near);
      scene.fog.far = Math.max(900, scene.fog.far);
    }
    lamps.update(env.hour);
    followSun(x, y, z, shot === 0);
    updateLook(shot * seconds + time);
    renderer.render(scene, camera);
    if (still.isConnected && !fading) {
      fading = still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: "ease-in-out", fill: "forwards" });
      fading.onfinish = clearStill;
    }
    if (progress < 1) return;
    // 前の場面を最後の1枚だけ残す。切り替え中も3Dの描画は1回で済む。
    if (ctx && !reduced.matches) {
      const source = renderer.domElement;
      const scale = Math.min(1, (document.body.classList.contains("touch") ? 840 : 1600) / Math.max(source.width, source.height));
      still.width = Math.round(source.width * scale);
      still.height = Math.round(source.height * scale);
      ctx.drawImage(source, 0, 0, still.width, still.height);
      document.body.append(still);
    }
    time = 0;
    shot = (shot + 1) % shots.length;
  }

  function suspend() {
    refresh();
    clearStill();
    restoreLabels?.();
    restoreLabels = null;
    camera.clearViewOffset();
    camera.near = original.near;
    camera.fov = original.fov;
    camera.updateProjectionMatrix();
    camera.position.copy(original.position);
    camera.quaternion.copy(original.quaternion);
  }
  function stop() {
    suspend();
    button.hidden = true;
    button.onclick = null;
    window.removeEventListener("resize", refresh);
    document.removeEventListener("visibilitychange", refresh);
    renderer.domElement.removeEventListener("webglcontextrestored", refresh);
    reduced.removeEventListener("change", onMotionChange);
    document.removeEventListener("languagechange", syncButton);
  }
  return { render, suspend, stop };
}

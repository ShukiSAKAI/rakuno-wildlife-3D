// 並木で最初に声をかける場面。散歩中のカメラと人の位置は変えない。
import * as THREE from "three";
import { icon } from "./icons.js";
import { makeShiori } from "./models.js";

const lines = [
  ["あっ、こんにちは！", "わたし、シオリ。"],
  ["ねえ、あの白い幹。", "黒い模様、何に見える？"],
  ["わたし、木と目が合ったよ。", "きみも探してみない？"],
];
const smooth = THREE.MathUtils.smoothstep;
const down = new THREE.Vector3(0, -1, 0);
const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
const upper = new THREE.Vector3(), lower = new THREE.Vector3(), inverse = new THREE.Quaternion();

function gesture(person, line, t, reduced) {
  const { rig, animate } = person.userData;
  animate(0, 0);
  const spin = line === 0 ? 1 - smooth(t, .10, .89) : 0;
  const look = line === 0 ? 1 - smooth(t, 0, .59) - spin : 0;
  const glance = line === 1 ? Math.sin(Math.min(1, t / 2.05) * Math.PI) : 0;
  const nod = line === 2 ? Math.sin(Math.min(1, t / .91) * Math.PI) : 0;
  const wave = line === 0 ? smooth(t, .61, 1.05) * (1 - smooth(t, 2.42, 3.02)) : 0;
  rig.head.rotation.set(.05 * spin - .08 * glance - .13 * nod, .065 - 1.08 * look - .54 * glance,
    line === 2 ? -.105 * smooth(t, 0, .52) : .026 - .11 * wave);
  rig.upper.rotation.y += .14 * smooth(t, 0, .26) * spin;
  rig.upper.rotation.x -= .035 * wave;
  rig.body.position.y += .021 * Math.sin(Math.PI * smooth(t, .12, .82)) + .013 * nod;
  if (wave > .08 && t < 1.38) rig.setFace("happy");
  if (reduced) rig.setFace("normal");
  // 肩とひじを別々に曲げると、縦長の画面でも手が顔の横に収まる。
  if (wave || glance) {
    if (wave) {
      const phi = 2.88 * wave;
      upper.set(.75 * wave, -1 + 1.05 * wave, -.67 * wave);
      lower.set(wave * (-.23 + .25 * Math.cos(9.8 * (t - .61))), -Math.cos(phi), -Math.sin(phi));
    } else {
      upper.set(-.095 * glance, -1 + .36 * glance, -.79 * glance);
      lower.set(.21 * glance, -1 + 1.37 * glance, -.93 * glance);
    }
    const arm = rig.arms[1];
    arm.quaternion.setFromUnitVectors(down, upper.normalize());
    arm.userData.elbow.quaternion.setFromUnitVectors(down, lower.normalize().applyQuaternion(inverse.copy(arm.quaternion).invert()));
  }
  return Math.PI - .065 - 1.89 * spin - .30 * glance;
}

export function createShioriIntro({ scene, renderer, home, avenue, heightAt, light, prepare, clearInput, finish }) {
  const camera = new THREE.PerspectiveCamera(49, 1, .1, 5000);
  const dir = new THREE.Vector3(-avenue[0], 0, -avenue[1]);
  const right = new THREE.Vector3(-dir.z, 0, dir.x);
  camera.position.set(home.x, 0, home.z).addScaledVector(dir, 15.75).addScaledVector(right, -2.3);
  camera.position.y = heightAt(camera.position.x, camera.position.z) + 1.62;
  dir.y = .06;
  camera.lookAt(camera.position.clone().add(dir).addScaledVector(right, -.30));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const el = document.createElement("dialog");
  el.id = "shiori-intro";
  el.setAttribute("aria-label", "白樺並木のシオリさん");
  el.innerHTML = `<div class="si-talk">
    <div class="si-name">${icon("leaf")}シオリ</div>
    <p aria-live="polite"></p>
    <div class="si-foot"><span class="si-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <button class="si-next">次へ ${icon("play")}</button>
      <button class="si-later">あとで</button><button class="si-start">探してみる</button>
    </div></div><button class="si-skip">とばす</button>`;
  document.body.append(el);
  const talk = el.querySelector(".si-talk"), skip = el.querySelector(".si-skip");
  const next = el.querySelector(".si-next"), later = el.querySelector(".si-later"), start = el.querySelector(".si-start");
  let person, line, began, restore, replay, height, fraction, lift;
  function fit() {
    if (!el.open) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fraction = camera.aspect > 1 ? .615 : .635;
    const middle = THREE.MathUtils.clamp(w * fraction, talk.offsetWidth / 2 + 12, w - talk.offsetWidth / 2 - 12);
    talk.style.left = (middle - talk.offsetWidth / 2) + "px";
    talk.style.setProperty("--tail", (w * fraction - middle + talk.offsetWidth / 2) + "px");
    const top = parseFloat(getComputedStyle(el).paddingTop);
    const edge = Math.max(.36 * h, top + talk.offsetHeight + 34);
    lift = edge / h;
    talk.style.top = Math.max(top, edge - talk.offsetHeight - Math.max(34, .055*h)) + "px";
    height = Math.max(2.26, 1.17 / camera.aspect);
  }
  const resize = new ResizeObserver(fit);
  function show(i) {
    line = i;
    began = performance.now();
    talk.querySelector("p").textContent = lines[i].join("\n");
    talk.querySelectorAll("i").forEach((dot, j) => dot.classList.toggle("on", i === j));
    next.hidden = i === 2;
    later.hidden = start.hidden = i !== 2 || replay;
    skip.hidden = i === 2 && !replay;
    skip.textContent = replay ? "散歩に戻る" : "とばす";
    talk.classList.toggle("si-turning", !reduced.matches && i === 0);
    fit();
    (i === 2 ? replay ? skip : start : next).focus({ preventScroll: true });
  }
  function close(accept) {
    if (!el.open) return;
    resize.disconnect();
    scene.remove(person);
    restore();
    document.body.classList.remove("shiori-speaking");
    el.close();
    clearInput();
    finish(accept, replay);
  }
  function advance() {
    if (line < 2) show(line + 1);
  }
  talk.onclick = e => { if (!e.target.closest("button")) advance(); };
  next.onclick = advance;
  later.onclick = skip.onclick = () => close(false);
  start.onclick = () => close(true);
  el.oncancel = e => { e.preventDefault(); close(false); };
  for (const type of ["pointerdown","mousedown","touchstart","wheel","click"]) el.addEventListener(type, e => e.stopPropagation());
  // キーを押したまま閉じても、散歩の操作へ同じ入力を渡さない。
  const held = new Set();
  window.addEventListener("keydown", e => {
    if (!el.open && !held.has(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code === "Tab") return;
    e.preventDefault();
    if (!el.open || e.repeat) return;
    held.add(e.code);
    if (e.code === "Escape" || e.code === "KeyX") close(false);
    else if (["Enter","Space","KeyZ"].includes(e.code)) {
      if (e.target.closest?.("button")) e.target.click();
      else if (line < 2) advance();
    }
  }, true);
  window.addEventListener("keyup", e => held.delete(e.code), true);
  window.addEventListener("blur", () => held.clear());
  return {
    get open() { return el.open; },
    start(again = false) {
      if (el.open) return;
      person ??= makeShiori();
      clearInput();
      const uncover = prepare();
      const position = light.position.clone(), color = light.color.clone();
      const { intensity, distance } = light;
      light.distance = 5;
      light.intensity = 5.5;
      light.color.set("#fff1e0");
      restore = () => {
        light.position.copy(position); light.color.copy(color);
        light.distance = distance; light.intensity = intensity;
        uncover();
      };
      scene.add(person);
      replay = again;
      document.body.classList.add("shiori-speaking");
      el.showModal();
      show(0);
      resize.observe(el);
      resize.observe(talk);
    },
    render() {
      const t = reduced.matches ? 4 : (performance.now() - began) / 1000;
      if (t >= .69) talk.classList.remove("si-turning");
      const d = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      person.position.set((fraction - .5) * height * camera.aspect, (.5 - lift) * height - 1.86, -d)
        .applyQuaternion(camera.quaternion).add(camera.position);
      light.position.copy(camera.position).addScaledVector(right, -.34);
      light.position.y = person.position.y + 2.03;
      const yaw = gesture(person, line, t, reduced.matches);
      person.quaternion.copy(camera.quaternion).multiply(turn.setFromAxisAngle(up, yaw));
      renderer.render(scene, camera);
    },
  };
}

// 上空、牧草地、並木、話しかける直前。最後のカットは会話と同じカメラで撮る。
import * as THREE from "three";
import { makeCow } from "../characters/models.js";
import { disposeModel } from "../characters/model-resources.js";

const cuts = [
  { start: 0, line: "ここは、酪農学園大学。" },
  { start: 3.5, line: "牧草地の向こうに、白い並木道。" },
  { start: 6.7, line: "白樺並木を歩いていると……" },
  { start: 9.4, line: "あの人、何を見てるんだろう？" },
];
const duration = 12;

export function createArrival(api, el, finish) {
  const { renderer, scene, toXZ, heightAt, home, avenue } = api;
  const screen = document.createElement("div");
  screen.className = "si-arrival";
  screen.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="si-caption" aria-live="polite"><small>北海道　江別市</small><strong></strong></div>
    <button type="button" class="si-fast" aria-label="風景をとばして先輩に会う">とばす</button>`;
  screen.hidden = true;
  el.append(screen);
  const skip = screen.querySelector("button");
  const still = screen.querySelector("canvas");
  const ctx = still.getContext("2d", { alpha: false });
  const caption = screen.querySelector(".si-caption");
  const camera = new THREE.PerspectiveCamera(48, 1, .2, 5000);
  const [hallX, hallZ] = toXZ(141.50937, 43.07326);
  const [fieldX, fieldZ] = toXZ(141.506058, 43.074446);
  const [dx, dz] = avenue;
  const herd = [];
  function graze(time) {
    if (api.winter()) return;
    if (!herd.length) {
      for (const [east, south, yaw] of [[-9,14,.14], [-4,5,2.95], [4,9,.6]]) {
        const cow = makeCow(herd.length + 11);
        const x = fieldX + east, z = fieldZ + south;
        cow.position.set(x, heightAt(x,z), z);
        cow.rotation.y = yaw;
        herd.push(cow);
        scene.add(cow);
      }
    }
    herd.forEach((cow, i) => cow.userData.animate(0, 0, i*2 + time));
  }
  let seconds, previous, cut, transition;
  const active = () => !screen.hidden;
  const resetClock = () => { previous = performance.now(); };
  function end() {
    if (!active()) return;
    document.removeEventListener("visibilitychange", resetClock);
    transition?.cancel();
    for (const cow of herd) {
      scene.remove(cow);
      disposeModel(cow);
    }
    herd.length = 0;
    still.width = still.height = 0;
    screen.hidden = true;
    el.classList.remove("si-travelling");
    finish();
  }
  skip.onclick = end;

  function view(p) {
    const portrait = innerHeight > innerWidth;
    camera.aspect = innerWidth / innerHeight;
    camera.near = cut === 0 ? 2 : .2;
    camera.fov = portrait ? 58 : 45;
    if (cut === 0) {
      const y = heightAt(hallX, hallZ);
      camera.position.set(hallX - 155 + 23*p, y + 84 - 12*p, hallZ - 304 + 27*p);
      camera.lookAt(hallX, y + 9, hallZ);
    } else if (cut === 1) {
      const x = fieldX - 18 + p*4, z = fieldZ + 20;
      camera.position.set(x, heightAt(x,z) + 2.15, z);
      camera.lookAt(fieldX, heightAt(fieldX,fieldZ)+.5, fieldZ+7);
      if (api.winter()) {
        camera.fov = portrait ? 32 : 27;
        camera.position.set(home.x - dx*112 + dz*54, 0, home.z - dz*112 - dx*54);
        camera.position.y = heightAt(camera.position.x,camera.position.z) + 4.3;
        camera.lookAt(home.x - dx*(76+p*9), heightAt(home.x,home.z)+3, home.z - dz*(76+p*9));
      }
    } else {
      const walk = 15 + 4*p;
      const x = home.x - dx*walk, z = home.z - dz*walk;
      camera.position.set(x, heightAt(x,z) + 1.6, z);
      camera.lookAt(x - dx*15, camera.position.y + 1.6 + p*.9, z - dz*15);
    }
    camera.updateProjectionMatrix();
    return camera;
  }
  return {
    get active() { return active(); },
    start() {
      screen.hidden = false;
      el.classList.add("si-travelling");
      skip.focus({ preventScroll:true });
      seconds = 0;
      previous = 0;
      cut = -1;
      document.addEventListener("visibilitychange", resetClock);
    },
    end,
    render(reduced, meet, dt) {
      if (document.hidden) return;
      const now = performance.now();
      if (previous) seconds += Math.min(.6, (now-previous)/1000);
      previous = now;
      if (seconds >= duration) { end(); return; }
      let index = 0;
      while (index + 1 < cuts.length && seconds >= cuts[index + 1].start) index++;
      if (cut !== index) {
        const shot = cuts[index];
        caption.querySelector("small").hidden = index !== 0;
        caption.querySelector("strong").textContent = shot.line;
        if (index === 1 && api.winter()) caption.querySelector("strong").textContent = "雪の牧草地の向こうに、白い並木道。";
        if (index === 2) for (const cow of herd) cow.visible = false;
        screen.dataset.shot = index;
        if (!reduced) {
          caption.animate([{opacity:0, transform:"translateY(7px)"}, {opacity:1, transform:"none"}],
            {duration:510, easing:"ease-out"});
          if (index > 0 && still.width) {
            transition = still.animate([{opacity:1}, {opacity:0}], {duration:540, easing:"ease-in-out"});
          }
        }
        cut = index;
      }
      const length = (cuts[cut+1]?.start ?? duration) - cuts[cut].start;
      // 切り替え用の一枚を撮った後はカメラを止め、景色が巻き戻らないようにする。
      const elapsed = seconds - cuts[cut].start;
      const p = reduced ? .5 : THREE.MathUtils.smoothstep(elapsed, 0, cut === 3 ? length : length - .6);
      if (cut === 3) {
        meet(reduced ? 1 : p, dt);
        return;
      }
      const cam = view(p);
      if (cut === 1) graze(reduced ? 0 : Math.min(elapsed, length - .6));
      api.lightScene(cam.position, cut === 0, dt);
      renderer.render(scene, cam);
      // 切り替え用に一枚だけ写す。二つの景色を毎フレーム描かずに済む。
      if (!reduced && ctx && p === 1 && still.dataset.cut !== String(cut)) {
        const source = renderer.domElement;
        const scale = Math.min(1, (api.mode === "touch" ? 840 : 1440) / Math.max(source.width, source.height));
        still.width = Math.round(source.width * scale);
        still.height = Math.round(source.height * scale);
        ctx.drawImage(source, 0, 0, still.width, still.height);
        still.dataset.cut = cut;
      }
    },
  };
}

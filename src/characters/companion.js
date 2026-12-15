import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sharedPart, disposeModel } from "./model-resources.js";
import { bindCompanion, sizes } from "./companion-motion.js";
import { animalCoat } from "./animal-coat.js";
import { rigLegs } from "./companion-rig.js";

const models = new Map();
const pending = new Map();

// 同じ種類は一度だけ読み、頂点と材質を共有する。関節とアニメーションは個体ごと。
function request(kind) {
  if (!pending.has(kind)) {
    const fur = animalCoat();
    const url = new URL("../../assets/models/companions/"+kind+".glb?v=3",import.meta.url);
    const load = new GLTFLoader().loadAsync(url.href).then(({scene}) => {
      const body = scene.getObjectByName(kind+"_body");
      if (!body) throw new Error("胴体が見つかりません");
      body.traverse(o => {
        if (!o.isMesh) return;
        sharedPart(o.geometry);
        o.material = fur;
        o.castShadow = true;
      });
      models.set(kind,body);
      return body;
    }).catch(e => {
      console.warn("相棒を読み込めないため従来の姿を使います", kind, e);
      return null;
    }).finally(() => pending.delete(kind));
    pending.set(kind,load);
  }
  return pending.get(kind);
}

export function companion(kind, fallback, onError) {
  const root = new THREE.Group();
  const data = root.userData;
  const delay = Math.random()*9;
  let old, cancelled = false;
  let phase = 0, amp = 0, clock;
  function install(template) {
    if (cancelled) return;
    delete data.cancelLoad;
    if (!template && !onError) return;
    if (old) {
      root.remove(old);
      disposeModel(old);
    }
    if (!template) {
      useFallback(onError());
      return;
    }
    const model = template.clone();
    rigLegs(model);
    const nodes = {};
    model.traverse(o => {nodes[o.name.slice(kind.length+1)] = o;});
    root.add(model);
    bindCompanion(data,kind,nodes,delay);
    data.animate(phase,amp,clock,0);
  }
  function useFallback(model) {
    old = model;
    root.add(old);
    data.saddleY = sizes[kind].saddleY;
    data.seatBob = old.userData.saddleY - data.saddleY;
    data.halfWidth = old.userData.halfWidth;
    if (!sizes[kind].hz) {
      data.seatZ = sizes[kind].seatZ;
      data.rider = {bird:true,boarding:1,lean:.18};
    }
    data.animate = (p,a,t) => {
      phase = p; amp = a; clock = t;
      old.userData.flying = data.flying;
      old.userData.animate(p,a,t);
      data.seatBob = old.userData.saddleY - data.saddleY;
    };
  }
  if (models.has(kind)) install(models.get(kind));
  else {
    useFallback(fallback());
    data.cancelLoad = () => { cancelled=true; };
    request(kind).then(install);
  }
  return root;
}

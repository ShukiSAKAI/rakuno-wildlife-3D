import * as THREE from "three";
import { sharedPart } from "./model-resources.js";

const fur = sharedPart(new THREE.MeshLambertMaterial({vertexColors:true}));
let coat;
let retryAfter = 0;

// 全種で1枚の濃淡表を共有する。写真の色変換をかけず、値200で元の毛色になる。
export function animalCoat() {
  if (!coat && performance.now() >= retryAfter) {
    const url = new URL("../../assets/models/companions/fibres.png?v=3",import.meta.url);
    coat = new THREE.TextureLoader().loadAsync(url.href).then(map => {
      map.flipY = false;
      map.colorSpace = THREE.NoColorSpace;
      map.anisotropy = 2;
      fur.map = sharedPart(map);
      fur.color.setScalar(255/200);
      fur.needsUpdate = true;
    }).catch(() => {
      // 回線が切れても地の色と模様は残し、次の個体ですぐに再試行しない。
      retryAfter = performance.now()+30000;
      coat = null;
    });
  }
  return fur;
}

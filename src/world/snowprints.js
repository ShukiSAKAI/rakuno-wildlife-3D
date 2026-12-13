import * as THREE from "three";
import { createStride, snowMask, trailOpacity } from "./snow-trail.js";

// 圧雪の段差。縁は明るく、奥の壁は青くし、底に靴の溝を残す。
function bootTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 224;
  const g = c.getContext("2d");
  const sole = new Path2D("M54 22 C84 17 102 40 99 74 C98 105 85 113 88 145 L90 175 Q89 202 61 201 Q35 201 34 176 L36 147 C39 113 25 101 26 64 Q27 30 54 22Z");
  g.save();
  g.shadowBlur = 13; g.shadowColor = "#718aa68a";
  g.lineWidth = 14; g.strokeStyle = "#f6fbff8a"; g.stroke(sole);
  g.shadowColor = "transparent";
  g.clip(sole);
  const wall = g.createLinearGradient(28,60,97,76);
  wall.addColorStop(0,"#6b83a0"); wall.addColorStop(0.22,"#9db4ca");
  wall.addColorStop(0.75,"#b5cadb"); wall.addColorStop(1,"#d7e6ee");
  g.fillStyle = wall; g.fillRect(0,0,128,224);
  g.lineWidth = 13; g.strokeStyle = "#465d7e43"; g.stroke(sole);
  g.translate(5,8); g.strokeStyle = "#59769b4d"; g.lineWidth = 5; g.stroke(sole);
  for (const y of [34,51,68,85,102,144,161,178]) {
    const w = y > 125 ? 18 : 24;
    g.beginPath(); g.moveTo(58-w,y); g.lineTo(58,y+7); g.lineTo(58+w,y);
    g.strokeStyle = "#c7dbe8a0"; g.stroke();
    g.translate(0,4); g.strokeStyle = "#536f9188"; g.stroke(); g.translate(0,-4);
  }
  g.restore();
  // 圧雪の輪郭に粉雪を混ぜ、足跡の縁が白い線に見えないようにする。
  const pixels = g.getImageData(0,0,128,224);
  const src = pixels.data.slice();
  let seed = 7529;
  const rand = () => (seed = Math.imul(seed,16807) >>> 0) / 4294967296;
  for (let y=6;y<218;y++) for (let x=6;x<122;x++) {
    const i = (128*y+x)*4;
    const dx = Math.round(Math.sin(y*.42)*1.5+(rand()-.5)*6), dy = Math.round((rand()-.5)*6);
    const j = i+(dx+128*dy)*4;
    for (let k=0;k<4;k++) pixels.data[i+k]=(.36*src[i+k]+.64*src[j+k])*(.91+rand()*.14);
  }
  g.putImageData(pixels,0,0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// 全歩分を一つのメッシュにまとめ、斜面の折れ目でも地面の高さを細かく拾う。
export function createSnowprints(scene, heightAt, surfaces) {
  const accepts = snowMask(surfaces);
  const count = 192, per = 15;
  const geo = new THREE.BufferGeometry(), indices = [];
  const pos = new THREE.BufferAttribute(new Float32Array(count * per * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(count * per * 2), 2);
  const rgba = new THREE.BufferAttribute(new Float32Array(count * per * 4).fill(1), 4);
  for (let j = 0; j < count; j++) {
    for (let v = 0; v < 4; v++) for (let u = 0; u < 2; u++) {
      const i = j * per + v * 3 + u;
      indices.push(i,i+1,i+3,i+3,i+1,i+4);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute("position", pos); geo.setAttribute("uv", uv); geo.setAttribute("color", rgba);
  const mat = new THREE.MeshLambertMaterial({ map: bootTexture(), vertexColors: true, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  const normal = new Float32Array(count * per * 3);
  for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
  geo.setAttribute("normal", new THREE.BufferAttribute(normal,3));
  const mesh = new THREE.Mesh(geo,mat);
  mesh.name = "snowprints"; mesh.visible = false; mesh.frustumCulled = false;
  mesh.receiveShadow = true; mesh.userData.shadowSet = true;
  scene.add(mesh);
  let time = 0, total = 0, active = 0;
  const born = new Float64Array(count);
  const stride = createStride((x,z,dx,dz,side) => {
    if (!accepts(x,z)) return;
    const slot = total++ % count;
    active = Math.min(count, active + 1);
    born[slot] = time;
    const fx = dx - side*dz*0.075, fz = dz + side*dx*0.075;
    for (let v = 0; v <= 4; v++) for (let u = 0; u <= 2; u++) {
      const i = slot * per + v*3 + u;
      const a = (v - 2)*0.1, b = (u - 1)*0.115;
      const wx = x + a*fx - b*fz, wz = z + a*fz + b*fx;
      pos.setXYZ(i, wx, heightAt(wx,wz) + 0.009, wz);
      uv.setXY(i, side === 1 ? u/2 : 1-u/2, v/4);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    geo.setDrawRange(0, Math.min(count,total) * 48);
  });
  return {
    clear() { mesh.visible = false; total = active = time = 0; stride(0,0,0,0,false,false); },
    update(dt, snowing, x0,z0,x,z, running, grounded) {
      time += dt * (snowing ? 2.5 : 1);
      stride(x0,z0,x,z,running,grounded);
      if (!active) return;
      let dirty = false;
      for (let k = active - 1; k >= 0; k--) {
        const slot = (total - 1 - k) % count, alpha = trailOpacity(time - born[slot], k);
        if (alpha <= 0) active--;
        const start = slot * per;
        if (Math.abs(rgba.getW(start) - alpha) < 0.002 && alpha > 0) continue;
        for (let j = start; j < start + per; j++) rgba.setW(j,alpha);
        dirty = true;
      }
      if (dirty) rgba.needsUpdate = true;
      mesh.visible = active > 0;
    },
  };
}

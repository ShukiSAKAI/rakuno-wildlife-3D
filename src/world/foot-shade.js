import * as THREE from "three";

// 人と動物の真下には、曇りの日や遠出用の軽い画質でも小さな接地影を残す。
// 坂と路面に沿わせて近くの全員分を一度で描く。
export function addFootShade(scene, heightAt, groundAt) {
  const actors = new Set();
  function remember(model) {
    if (model.userData.rig || model.userData.saddleY) actors.add(model);
  }
  scene.children.forEach(remember);
  scene.addEventListener("childadded", e => remember(e.child));
  scene.addEventListener("childremoved", e => actors.delete(e.child));

  const capacity = 48, segments = 4, side = segments + 1;
  const vertices = side * side * capacity;
  const positions = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(vertices * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const uvs = new THREE.BufferAttribute(new Float32Array(vertices * 2), 2);
  const idx = [];
  for (let i = 0; i < vertices; i++) {
    const x = i % side, z = Math.floor(i / side) % side;
    uvs.setXY(i, x / segments, z / segments);
    if (x && z) idx.push(i - side - 1, i - 1, i, i - side - 1, i, i - side);
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  const shadow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  shadow.addColorStop(0, "#ffffff");
  shadow.addColorStop(.32, "#ffffffc8");
  shadow.addColorStop(.7, "#ffffff3b");
  shadow.addColorStop(1, "#ffffff00");
  g.fillStyle = shadow;
  g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", positions);
  geo.setAttribute("color", colors);
  geo.setAttribute("uv", uvs);
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), color: 0x152232, transparent: true, vertexColors: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const batch = new THREE.Mesh(geo,mat);
  batch.name = "人と相棒の足もとの陰";
  batch.userData.shadowSet = true;
  batch.frustumCulled = false;
  batch.renderOrder = -1;
  batch.raycast = () => {};
  scene.add(batch);

  let used;
  function draw(x, z, angle, w, length, opacity, roof) {
    const dx = Math.sin(angle), dz = Math.cos(angle);
    for (let j = 0; j <= segments; j++) {
      for (let i = 0; i <= segments; i++) {
        const u = (i * 2 / segments - 1) * w, v = (j * 2 / segments - 1) * length;
        const px = x + u * dz + v * dx, pz = z - u * dx + v * dz;
        let h = roof === null ? heightAt(px,pz) : groundAt(px,pz,roof), alpha = opacity;
        if (roof !== null) {
          // 切妻には斜面に沿わせ、縁の先は地上まで引き延ばさずに消す。
          if (Math.abs(h-roof) > .54) { h = roof; alpha = 0; }
        }
        positions.setXYZ(used, px, h + .018, pz);
        colors.setXYZW(used, 1, 1, 1, alpha);
        used++;
      }
    }
  }
  const dir = new THREE.Vector3();
  return function update(camera, sun) {
    used = 0;
    dir.subVectors(sun.position,sun.target.position).normalize();
    const angle = Math.atan2(dir.x,dir.z);
    const cast = Math.min(1.8, Math.hypot(dir.x,dir.z) / Math.max(.25,dir.y));
    for (const actor of actors) {
      if (!actor.visible || used >= vertices) continue;
      const {x,y,z} = actor.position, dist = actor.position.distanceToSquared(camera.position);
      if (dist >= 55 * 55) continue;
      const land = heightAt(x,z);
      const floor = y-land > .60 ? groundAt(x,z,y) : land;
      const height = Math.max(0, y - floor);
      if (height >= 2) continue;
      const strength = (1 - THREE.MathUtils.smoothstep(dist, 24 * 24, 55 * 55)) * (1 - height / 2);
      const animal = actor.userData.halfWidth;
      const w = animal ? Math.max(.54,animal * 2.3) : .6;
      const l = animal ? w * 1.83 : .48;
      const roof = floor > land+.60 ? floor : null;
      draw(x,z,actor.rotation.y,w,l,.56 * strength,roof);
      if (!sun.castShadow && sun.intensity > .4 && used < vertices && cast > .15) {
        const d = cast * .72;
        draw(x - Math.sin(angle)*d, z - Math.cos(angle)*d, angle, w, d + l, .12 * sun.intensity * strength,roof);
      }
    }
    geo.setDrawRange(0, used / (side * side) * segments * segments * 6);
    batch.visible = used > 0;
    if (used) positions.needsUpdate = colors.needsUpdate = true;
  };
}

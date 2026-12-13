import * as THREE from "three";

// 地形の該当する三角形だけ複製し、区画の外を透明にする。高低差があっても白線が埋まらない。
export function paintSurface(terrain, pts, fill, paint, name, maxSize = 1024) {
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 2, z0 = Math.min(...zs) - 2;
  const w = Math.max(...xs) + 2 - x0, h = Math.max(...zs) + 2 - z0;
  const canvas = document.createElement("canvas");
  const ppm = Math.min(16, maxSize / Math.max(w, h));
  canvas.width = Math.ceil(w * ppm); canvas.height = Math.ceil(h * ppm);
  const g = canvas.getContext("2d");
  g.scale(canvas.width / w, canvas.height / h);
  g.translate(-x0, -z0);
  g.beginPath();
  pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z));
  g.closePath(); g.clip();
  g.fillStyle = fill; g.fillRect(x0, z0, w, h);
  paint(g);
  g.resetTransform();
  let seed = 17;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = i % 2 ? "#57361e12" : "#ffffef15";
    g.fillRect(random() * canvas.width, random() * canvas.height, 1 + random() * 4, 1 + random() * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const { position, normal } = terrain.attributes;
  const row = terrain.parameters.widthSegments + 1;
  const col = (x) => Math.floor((x - position.getX(0)) / (position.getX(1) - position.getX(0)));
  const line = (z) => Math.floor((z - position.getZ(0)) / (position.getZ(row) - position.getZ(0)));
  const pos = [], normals = [], uv = [];
  for (let j = line(z0); j <= line(z0 + h); j++) {
    for (let i = col(x0); i <= col(x0 + w); i++) {
      const k = j * row + i;
      for (const n of [k, k + row, k + 1, k + row, k + row + 1, k + 1]) {
        pos.push(position.getX(n), position.getY(n), position.getZ(n));
        normals.push(normal.getX(n), normal.getY(n), normal.getZ(n));
        uv.push((position.getX(n) - x0) / w, 1 - (position.getZ(n) - z0) / h);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  mesh.receiveShadow = true;
  mesh.userData.shadowSet = true;
  mesh.name = name;
  return mesh;
}

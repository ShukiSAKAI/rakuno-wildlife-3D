import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { parkingLots } from "./parking-lots.js";
import { paintSurface } from "./terrain-paint.js";

const pitch = 2.55;
const paintColors = ["#e4e6e4", "#b8bfbe", "#41474b", "#d5d4cf", "#455d71", "#923e39", "#687475"];
const black = "#232932";

// 前方が +Z。車体を高さごとに絞り、車窓・屋根・ボンネットの境を作る。
function carModel(tall, paint) {
  const pieces = [];
  function piece(geo, color) {
    if (geo.index) geo = geo.toNonIndexed();
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute("uv");
    pieces.push(geo);
  }
  const box = (x, y, z, w, h, l, color) =>
    piece(new THREE.BoxGeometry(w, h, l).translate(x, y, z), color);
  function ring(y, w, rear, front, k = 0.14) {
    return [[-w + k, y, rear], [w - k, y, rear], [w, y, rear + k], [w, y, front - k],
      [w - k, y, front], [-w + k, y, front], [-w, y, front - k], [-w, y, rear + k]];
  }
  let last;
  function layer(row, color, lid = false) {
    if (last) {
      const points = [];
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        points.push(...last[i], ...row[i], ...row[j], ...last[i], ...row[j], ...last[j]);
        if (lid && i > 0 && j) points.push(...row[0], ...row[j], ...row[i]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geo.computeVertexNormals();
      piece(geo, color);
    }
    last = row;
  }
  const roof = tall ? 1.69 : 1.44, tail = tall ? -1.75 : -1.39;
  layer(ring(0.2, 0.75, -1.91, 1.89));
  layer(ring(0.36, 0.84, -2.06, 2.08), black);
  layer(ring(0.75, 0.86, -2.06, 2.08), paint);
  layer(ring(0.87, 0.835, -1.99, 1.95), paint);
  layer(ring(0.94, 0.805, -1.93, 1.21), paint);
  layer(ring(roof - 0.08, 0.70, tail, 0.57), "#344c60");
  layer(ring(roof, 0.65, tail + 0.07, 0.46), paint, true);
  for (const side of [-1, 1]) {
    const pillar = new THREE.BoxGeometry(0.032, roof - 0.99, 0.095);
    pillar.rotateZ(side * Math.atan2(0.105, roof - 1.02));
    piece(pillar.translate(0.755 * side, (roof + 0.86) / 2, -0.24), black);
    box(side * 0.89, 1, 0.88, 0.19, 0.105, 0.16, paint);
    box(side * 0.55, 0.676, 2.08, 0.36, 0.138, 0.034, "#fff6da");
    box(side * 0.56, 0.69, -2.06, 0.31, 0.154, 0.04, "#b42c27");
    for (const z of [-1.28, 1.29]) {
      const wheel = (r, w, x, color) => piece(new THREE.CylinderGeometry(r, r, w, 12)
        .rotateZ(Math.PI / 2).translate(side * x, 0.32, z), color);
      wheel(0.325, 0.186, 0.80, "#212427");
      wheel(0.192, 0.018, 0.896, "#a8afb2");
    }
  }
  box(0, 0.49, 2.08, 0.93, 0.19, 0.04, black);
  for (const z of [-2.08, 2.11]) box(0, 0.49, z, 0.34, 0.15, 0.025, "#e6e3d9");
  return mergeGeometries(pieces);
}

export function createParking({ scene, terrain, toXZ, surfaceAt, keepClear }) {
  const models = new Map(), markings = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.name = "parking";
  let state = 424;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const { pts, rows } of parkingLots) {
    if (!rows.length) continue;
    const corners = pts.map(p => toXZ(...p));
    const cars = [];
    const mesh = paintSurface(terrain, corners, "#777b7e", g => {
      for (const [lon, lat, angle, count] of rows) {
        const [x, z] = toXZ(lon, lat), yaw = THREE.MathUtils.degToRad(angle);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        g.save();
        g.translate(x, z); g.rotate(yaw);
        g.fillStyle = "#e0ded1";
        for (let i = 0; i <= count; i++) g.fillRect(i * pitch - 0.065, -2.35, 0.13, 4.7);
        for (let i = 0; i < count; i++) {
          if (rand() > 0.154) continue;
          const offset = (i + 0.5) * pitch;
          const cx = x + c * offset, cz = z + s * offset;
          if (keepClear.some(([mx, mz]) => (mx - cx) ** 2 + (mz - cz) ** 2 < 3 ** 2)) continue;
          const tall = rand() < 0.35;
          const tint = paintColors[Math.floor(rand() * paintColors.length)];
          const sign = rand() > 0.5 ? 1 : -1;
          // 左右・前後のタイヤ位置から路面の傾きを求める。
          const axis = new THREE.Vector3(c, 0, s).multiplyScalar(sign);
          const front = new THREE.Vector3(-s, 0, c).multiplyScalar(sign);
          const y = (dx, dz) => surfaceAt(cx + axis.x * dx + front.x * dz, cz + axis.z * dx + front.z * dz);
          const left = y(-0.8, -1.28), right = y(0.8, -1.28);
          const leftF = y(-0.8, 1.28), rightF = y(0.8, 1.28);
          // 四輪の高さと平均面との差が2cmを超える車室は空ける。
          const error = Math.abs(left + rightF - right - leftF) / 4;
          if (error > 0.02) continue;
          const key = tint + tall;
          if (!models.has(key)) models.set(key, carModel(tall, tint));
          const geo = models.get(key).clone();
          axis.y = (right + rightF - left - leftF) / 3.2;
          front.y = (leftF + rightF - left - right) / 5.12;
          const up = new THREE.Vector3().crossVectors(front, axis).normalize();
          const matrix = new THREE.Matrix4().makeBasis(axis.normalize(), up, front.normalize());
          geo.applyMatrix4(matrix.setPosition(cx, (left + leftF + right + rightF) / 4 - error, cz));
          cars.push(geo);
          g.fillStyle = "#161b2030"; g.fillRect(offset - 1.06, -2.22, 2.12, 4.44);
          g.fillStyle = "#14171aa0"; g.fillRect(offset - 0.91, -2.05, 1.82, 4.1);
        }
        g.restore();
      }
    }, "parking:lines", 768);
    markings.push(mesh);
    group.add(mesh);
    if (cars.length) {
      const fleet = new THREE.Mesh(mergeGeometries(cars), material);
      fleet.name = "parking:cars";
      fleet.userData.cars = cars.length;
      group.add(fleet);
    }
  }
  scene.add(group);
  return winter => { for (const mark of markings) mark.visible = !winter; };
}

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { parkingLots } from "./parking-lots.js";
import { paintSurface } from "./terrain-paint.js";

const pitch = 2.55;
const maxRows = Math.max(...parkingLots.map(lot => lot.rows.length));
const paintColors = ["#e4e6e4", "#b8bfbe", "#41474b", "#d5d4cf", "#455d71", "#923e39", "#687475"];
const black = "#232932";

// 上半分にドア、左下にガラス、右下にタイヤ。全車で同じ一枚を塗り分ける。
function carPaint() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  const rect = (x,y,w,h,fill) => { g.fillStyle=fill; g.fillRect(x,y,w,h); };
  const wash = (y,h,colors) => {
    const grad = g.createLinearGradient(0,y,0,y+h);
    colors.forEach(([t,col]) => grad.addColorStop(t,col));
    return grad;
  };
  rect(0,0,512,256,"#fff");
  rect(0,0,512,124,wash(8,112,[[0,"#fff"],[.16,"#ecf3f8"],[.19,"#fff"],[.58,"#cad4de"],[.84,"#adb9ca"],[1,"#515e70"]]));
  for (const x of [100,412]) {
    const arch = g.createRadialGradient(x,102,35,x,102,48);
    arch.addColorStop(0,"#141f2b"); arch.addColorStop(.21,"#27303b"); arch.addColorStop(.50,"#34435987");
    arch.addColorStop(.72,"#ffffff4d"); arch.addColorStop(1,"#ffffff00");
    rect(x-48,53,96,71,arch);
  }
  for (const x of [100,227,363]) {
    rect(x,9,1.8,x < 150 ? 49 : 74,"#18273585");
    rect(x+2,9,1,x < 150 ? 48 : 72,"#ffffffa5");
  }
  for (const x of [124,246]) {
    rect(x,31,23,6,"#324151c4");
    rect(x+1,31,21,3,"#fafaf7");
  }
  rect(147,81,217,2,"#29334094"); rect(147,79,217,2,"#fbfdffcb");
  rect(0,129,256,123,wash(133,112,[[0,"#4e626e"],[.15,"#7093aa"],[.6,"#42647c"],[.61,"#334f64"],[1,"#253143"]]));
  // 斜めに入る空の映り込み。色を足しすぎず、縁に細いゴムの枠を残す。
  g.save();
  g.translate(77,132); g.transform(1,0,-.50,1,0,0);
  for (const [x,w] of [[0,20],[25,7],[105,35],[144,9]]) rect(x,0,w,114,"#e5f7ff29");
  g.restore();
  rect(0,131,256,6,"#202c38"); rect(0,241,256,7,"#131a25");
  g.translate(444,188);
  const disk = (r,col) => {
    g.beginPath(); g.arc(0,0,r,0,Math.PI*2); g.fillStyle=col; g.fill();
  };
  rect(-68,-60,136,128,"#1b2026");
  disk(56,"#242930"); disk(45,"#1d232b"); disk(40,"#a9b6bf"); disk(36,"#38404a");
  for (let i=0; i<6; i++) { g.rotate(Math.PI/3); rect(-5,0,10,38,"#bfccd4"); }
  disk(14,"#95a4b4"); disk(8,"#ced7da");
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// 前方が +Z。車体を高さごとに絞り、車窓・屋根・ボンネットの境を作る。
function carModel(tall, paint) {
  const pieces = [];
  function piece(geo, color, panel) {
    if (geo.index) geo = geo.toNonIndexed();
    const rgb = new THREE.Color(color);
    const {position:p, normal:n} = geo.attributes;
    const colors = new Float32Array(p.count * 3);
    const uv = new THREE.BufferAttribute(new Float32Array(p.count*2),2);
    for (let i = 0; i < p.count; i++) {
      rgb.toArray(colors, i*3);
      const side = Math.abs(n.getX(i))>.9;
      let u=315, v=183; // 他の部品は無地
      if (panel === "door") {
        u = side ? 256 + 121*p.getZ(i) : 27;
        v = 8 + (.94-p.getY(i))*151;
      } else if (panel === "glass") {
        u = 128 + (side ? p.getZ(i)*58 : p.getX(i)*141);
        v = 245 - 112*(p.getY(i)-.94)/(roof-1.02);
      } else if (panel === "tire") {
        u = side ? 444 + p.getZ(i)*187 : 389;
        v = side ? 188 - p.getY(i)*187 : 134;
      }
      uv.setXY(i, u/512, 1-v/256);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("uv", uv);
    pieces.push(geo);
    return geo;
  }
  const box = (x, y, z, w, h, l, color) =>
    piece(new THREE.BoxGeometry(w, h, l).translate(x, y, z), color);
  function ring(y, w, rear, front, k = 0.14) {
    return [[-w + k, y, rear], [w - k, y, rear], [w, y, rear + k], [w, y, front - k],
      [w - k, y, front], [-w + k, y, front], [-w, y, front - k], [-w, y, rear + k]];
  }
  let last;
  function layer(row, color, panel) {
    if (last) {
      const points = [];
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        points.push(...last[i], ...row[i], ...row[j], ...last[i], ...row[j], ...last[j]);
        if (panel === "roof" && i > 0 && j) points.push(...row[0], ...row[j], ...row[i]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geo.computeVertexNormals();
      piece(geo, color, panel);
    }
    last = row;
  }
  const roof = tall ? 1.69 : 1.44, tail = tall ? -1.75 : -1.39;
  layer(ring(0.2, 0.75, -1.91, 1.89));
  layer(ring(0.36, 0.84, -2.06, 2.08), black);
  layer(ring(0.75, 0.86, -2.06, 2.08), paint, "door");
  layer(ring(0.87, 0.835, -1.99, 1.95), paint, "door");
  layer(ring(0.94, 0.805, -1.93, 1.21), paint, "door");
  layer(ring(roof - 0.08, 0.70, tail, 0.57), "#ffffff", "glass");
  layer(ring(roof, 0.65, tail + 0.07, 0.46), paint, "roof");
  for (const side of [-1, 1]) {
    const pillar = new THREE.BoxGeometry(0.032, roof - 0.99, 0.095);
    pillar.rotateZ(side * Math.atan2(0.105, roof - 1.02));
    piece(pillar.translate(0.755 * side, (roof + 0.86) / 2, -0.24), black);
    box(side * 0.89, 1, 0.88, 0.19, 0.105, 0.16, paint);
    box(side * 0.55, 0.676, 2.08, 0.36, 0.138, 0.034, "#fff6da");
    box(side * 0.56, 0.69, -2.06, 0.31, 0.154, 0.04, "#b42c27");
    for (const z of [-1.28, 1.29]) {
      piece(new THREE.CylinderGeometry(.325, .325, .19, 16).rotateZ(Math.PI/2), "#ffffff", "tire")
        .translate(side * .80, .32, z);
    }
  }
  box(0, 0.49, 2.08, 0.93, 0.19, 0.04, black);
  for (const z of [-2.08, 2.11]) box(0, 0.49, z, 0.34, 0.15, 0.025, "#e6e3d9");
  return mergeVertices(mergeGeometries(pieces));
}

export function createParking({ scene, terrain, toXZ, surfaceAt, keepClear, shadeParking }) {
  const models = new Map();
  const material = new THREE.MeshLambertMaterial({ map: carPaint(), vertexColors: true });
  const group = new THREE.Group();
  group.name = "parking";
  // A1号館前。列と枠ごとに追加分の車高、車体色、向きを指定する。
  const extraA1 = [
    {8:[false,1,1]}, {},
    {0:[true,0,1], 1:[false,2,-1], 3:[false,1,-1], 7:[true,3,1]},
    {0:[false,2,-1]}
  ];
  let state = 424;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const { pts, rows } of parkingLots) {
    // 車列のない小区画も、地図と同じ輪郭で斜面に沿わせて舗装する。
    const corners = pts.map(p => toXZ(...p));
    const cars = [], directions = new Float32Array(maxRows * 4), lengths = new Float32Array(maxRows);
    const mesh = paintSurface(terrain, corners, "#777b7e", g => {
      for (const [row, [lon, lat, angle, count]] of rows.entries()) {
        const [x, z] = toXZ(lon, lat), yaw = THREE.MathUtils.degToRad(angle);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        directions.set([x,z,c,s], 4*row);
        lengths[row] = count*pitch;
        g.save();
        g.translate(x, z); g.rotate(yaw);
        for (let i = 0; i < count; i++) {
          const parked = rand() <= 0.154;
          const extra = !parked && rows === parkingLots[2].rows && extraA1[row]?.[i];
          if (!parked && !extra) continue;
          const offset = (i + 0.5) * pitch;
          const cx = x + c * offset, cz = z + s * offset;
          if (keepClear.some(([mx, mz]) => (mx - cx) ** 2 + (mz - cz) ** 2 < 3 ** 2)) continue;
          const tall = extra ? extra[0] : rand() < 0.35;
          const tint = paintColors[extra ? extra[1] : Math.floor(rand() * paintColors.length)];
          const sign = extra ? extra[2] : rand() > 0.5 ? 1 : -1;
          // 区画全体が水平なので向きと中心の高さだけで接地する。
          const key = tint + tall;
          if (!models.has(key)) models.set(key, carModel(tall, tint));
          const geo = models.get(key).clone();
          geo.rotateY(-yaw + (sign < 0 ? Math.PI : 0));
          geo.translate(cx, surfaceAt(cx, cz), cz);
          cars.push(geo);
          g.fillStyle = "#161b2030"; g.fillRect(offset - 1.06, -2.22, 2.12, 4.44);
          g.fillStyle = "#14171aa0"; g.fillRect(offset - 0.91, -2.05, 1.82, 4.1);
        }
        g.restore();
      }
    }, "parking:lines", rows.length ? 384 : 1);
    shadeParking(mesh, { directions, lengths, pitch });
    group.add(mesh);
    if (cars.length) {
      const fleet = new THREE.Mesh(mergeGeometries(cars), material);
      fleet.name = "parking:cars";
      fleet.userData.cars = cars.length;
      group.add(fleet);
    }
  }
  scene.add(group);
}

import * as THREE from "three";
import { paintSurface } from "./terrain-paint.js";
import { grounds } from "./sports-grounds.js";

const chalk = "#fff9e8";
const soil = "#bf9d77";
const colors = { red: "#ae5652", clay: "#c79d70", gray: "#83958c", sage: "#9eb295" };
const mix = ([x, z], [u, v], t) => [x + (u - x) * t, z + (v - z) * t];
const distance = ([x, z], [u, v]) => Math.hypot(x - u, z - v);

export function groundColor(field) {
  if (field.kind === "tennis") return colors[field.color];
  if (field.kind === "soccer" && !field.earth) return "#397356";
  return field.kind === "paddock" ? "#cbb292" : soil;
}

// コートは中央、野球場は本塁を原点にする。線も立体物も同じ座標で描く。
function layout(f, toXZ) {
  const pts = f.pts.map(p => toXZ(...p));
  const [a, b, c, d] = pts;
  const origin = f.home ? toXZ(...f.home) : mix(mix(a, b, 0.5), mix(d, c, 0.5), 0.5);
  const theta = f.home ? f.angle * Math.PI / 180 : Math.atan2(b[1] - a[1], b[0] - a[0]);
  const u = Math.cos(theta), v = Math.sin(theta);
  const side = !f.home && (d[1] - a[1]) * u < (d[0] - a[0]) * v ? -1 : 1;
  const at = (x, y) => [origin[0] + u * x - v * y * side, origin[1] + v * x + u * y * side];
  const width = (distance(a, b) + distance(c, d)) / 2;
  const length = (distance(a, d) + distance(b, c)) / 2;
  const courts = Array.from({ length: f.count || 0 }, (_, i) => width * ((i + 0.5) / f.count - 0.5));
  const goal = Math.min(52.5, length / 2 - 4);
  return { pts, at, width, length, courts, goal };
}

function paint(g, f, { width, courts, goal }) {
  g.strokeStyle = chalk;
  g.lineWidth = 0.12;
  const line = (x, y, u, v) => {
    g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke();
  };
  const circle = (x, y, r, fill) => {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); } else g.stroke();
  };
  // 人がよく立つところの砂と踏み跡。白線の下にごく薄く重ねる。
  function worn(x, y, w, h, color) {
    g.save(); g.translate(x, y); g.scale(w, h);
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, color); fade.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = fade; g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  if (f.kind === "tennis") {
    for (const x of courts) {
      g.fillStyle = { red: "#538970", clay: "#bf8f62", gray: "#688279", sage: "#739373" }[f.color];
      g.fillRect(x - 5.485, -11.885, 10.97, 23.77);
      for (const side of [-1, 1]) {
        worn(x, side * 11.9, 4.7, 1.9, "#ebd6a426");
        worn(x + side * 6.4, 0, .52, .44, "#141f2c63");
      }
      worn(x, 0, 7.4, .48, "#1f272e49");
      g.strokeRect(x - 5.485, -11.885, 10.97, 23.77);
      for (const sign of [-1, 1]) {
        line(x + sign * 4.115, -11.885, x + sign * 4.115, 11.885);
        line(x - 4.115, sign * 6.4, x + 4.115, sign * 6.4);
        line(x, sign * 11.88, x, sign * 11.68);
      }
      line(x, -6.4, x, 6.4);
    }
  } else if (f.kind === "soccer") {
    const w = Math.min(34, width / 2 - 4);
    if (!f.earth) {
      g.fillStyle = "#426b8a"; g.fillRect(-100, -100, 200, 200);
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? "#467557" : "#407054";
        g.fillRect(-w - 1, (goal + 1) * (i / 6 - 1), 2 * w + 2, (goal + 1) / 6 + 0.15);
      }
    }
    g.lineWidth = 0.19;
    for (const s of [-1, 1]) {
      worn(0, s * (goal - 1.1), 6.2, 4.3, f.earth ? "#884c305d" : "#ccb26758");
      worn(0, s * (goal - 11), 2.4, 1.8, "#79573737");
    }
    worn(0, 0, 3.6, 2.7, "#ddba8145");
    g.strokeRect(-w, -goal, 2 * w, 2 * goal);
    line(-w, 0, w, 0); circle(0, 0, 9.15); circle(0, 0, 0.24, chalk);
    for (const s of [-1, 1]) {
      g.strokeRect(-20.16, s * goal, 40.32, -s * 16.5);
      g.strokeRect(-9.16, s * goal, 18.32, -s * 5.5);
      circle(0, s * (goal - 11), 0.24, chalk);
      g.beginPath();
      g.arc(0, s * (goal - 11), 9.15, -s * Math.PI / 2 - 0.925, -s * Math.PI / 2 + 0.925);
      g.stroke();
    }
  } else if (f.kind === "baseball") {
    const r = f.small ? 14 : 19.4;
    g.fillStyle = "#ab805b";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-r, r); g.lineTo(0, r * 2); g.lineTo(r, r); g.fill();
    circle(0, r, r * 0.8, "#b79168");
    circle(0, r * 0.95, 2.75, "#a47652");
    circle(0, 0, 3.8, "#ae835f");
    for (const s of [-1, 1]) {
      worn(s * r, r, 4.6, 4.6, "#dcb58e91");
      worn(s * .95, 0, .84, 1.9, "#70472378");
    }
    worn(0, 2 * r, 4, 4, "#dcba9291");
    worn(0, r * .95, 1.45, 2, "#79573766");
    g.lineWidth = 0.21;
    for (const s of [-1, 1]) {
      line(0, 0, s * 125, 125);
      g.strokeRect(s * 0.45, -1.05, s * 1.25, 2.1);
    }
    g.fillStyle = chalk;
    for (const [x, y] of [[0, 0], [-r, r], [r, r], [0, 2 * r]]) {
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-0.35, -0.35, 0.7, 0.7); g.restore();
    }
    g.fillRect(-0.45, r * 0.95, 0.9, 0.25);
  }
}

function netTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.strokeStyle = "#ffffff";
  g.lineWidth = 1.3;
  for (let i = 0; i < 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function equipment(f, { at, pts, courts, goal }, surfaceAt, netMap, group) {
  const beams = [], vertices = [], uv = [], colors = [];
  const green = "#245849", steel = "#506968", white = "#f5f3e6", wood = "#856242";
  const up = new THREE.Vector3(0, 1, 0);
  const point = ([x, z], h) => new THREE.Vector3(x, surfaceAt(x, z) + h, z);
  function bar(a, ha, b, hb, diameter, color) {
    const start = point(a, ha), end = point(b, hb);
    const delta = end.clone().sub(start);
    const size = new THREE.Vector3(diameter, delta.length(), diameter);
    const q = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize());
    beams.push([new THREE.Matrix4().compose(start.lerp(end, 0.5), q, size), new THREE.Color(color)]);
  }
  const post = (p, height, width, color) => bar(p, -0.06, p, height, width, color);
  function net(a, b, ha, hb, base, color, repeat = 1) {
    const tint = new THREE.Color(color);
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const p = i & 1 ? b : a;
      const y = i < 2 ? base : i === 2 ? ha : hb;
      vertices.push(...point(p, y).toArray());
      colors.push(...tint.toArray());
      uv.push(i & 1 ? distance(a, b) * repeat : 0, y * repeat);
    }
  }
  const horse = f.kind === "paddock", ball = f.kind === "baseball";
  // 囲いの長辺に出入口を残し、地形の傾きに沿って短い区間ごとに支柱を立てる。
  function fence(a, b, height, gate) {
    const n = Math.ceil(distance(a, b) / (horse ? 3 : height > 5 ? 5 : 3.8));
    let prev = a;
    for (let j = 0; j <= n; j++) {
      const p = mix(a, b, j / n);
      post(p, height + 0.06, horse ? 0.15 : height > 5 ? 0.17 : 0.096, horse ? wood : green);
      if (j && !(gate && j === Math.ceil(n / 2))) {
        if (horse) {
          for (const h of [0.52, 1.1]) bar(prev, h, p, h, 0.115, "#ccad81");
        } else {
          for (const h of [0.15, height]) bar(prev, h, p, h, 0.062, green);
          net(prev, p, height, height, 0.08, "#1d493f");
          if (height > 5 && (j === 1 || j === n)) bar(prev, 0.18, p, height, 0.065, steel);
        }
      }
      prev = p;
    }
  }
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    // 大きい馬場では進入路の突き当たりを開ける。
    if (horse && pts.length === 5 && distance(a, b) < 6) return;
    if (ball) {
      const [start, end] = f.arc;
      const outfield = start < end ? i >= start && i < end : i >= start || i < end;
      if (i === start || i === end) post(a, 7, 0.16, "#e9bb4c");
      const backstop = distance(mix(a, b, 0.5), at(0, 0)) < 22;
      fence(a, b, outfield ? 2.2 : backstop ? 9 : 5.8, !outfield && distance(a, b) > 32);
    } else if (f.kind === "soccer") {
      fence(a, b, i % 2 ? 1.3 : 5.5, i % 2 === 1);
    } else {
      fence(a, b, horse ? 1.28 : 3.6, horse ? i === 2 : i === 0 || i === 2);
    }
  });
  if (ball && f.small) {
    fence(at(-5, -5), at(5, -5), 6);
  }
  for (const x of courts) {
    const left = at(x - 6.4, 0), right = at(x + 6.4, 0);
    for (const p of [left, right]) post(p, 1.14, 0.105, green);
    const height = t => 0.914 + 0.156 * (2 * t - 1) ** 2;
    for (let i = 0; i < 8; i++) {
      const a = mix(left, right, i / 8), b = mix(left, right, (i + 1) / 8);
      const h = height(i / 8), k = height((i + 1) / 8);
      net(a, b, h, k, 0.035, "#152927", 2.7);
      bar(a, h, b, k, 0.064, white);
    }
    post(at(x, 0), 0.925, 0.04, white);
  }
  if (f.kind === "soccer") {
    for (const s of [-1, 1]) {
      const left = at(-3.66, goal * s), right = at(3.66, goal * s);
      const rearL = at(-3.66, (goal + 1.8) * s), rearR = at(3.66, (goal + 1.8) * s);
      for (const [a, b] of [[left, rearL], [right, rearR]]) {
        post(a, 2.44, 0.125, white);
        bar(a, 2.44, b, 1.75, 0.07, white);
        post(b, 1.75, 0.07, white);
        net(a, b, 2.44, 1.75, 0, white);
      }
      bar(left, 2.44, right, 2.44, 0.125, white);
      bar(rearL, 1.75, rearR, 1.75, 0.06, white);
      net(rearL, rearR, 1.75, 1.75, 0, white);
    }
  }
  // 柵の部材は施設ごとに一括描画。網には影を落とさず、遠くでは徐々に細線を消す。
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), beams.length);
  beams.forEach(([matrix, color], i) => { poles.setMatrixAt(i, matrix); poles.setColorAt(i, color); });
  poles.name = "sports:rails";
  group.add(poles);
  if (!vertices.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    map: netMap, transparent: true, vertexColors: true, side: THREE.DoubleSide, depthWrite: false,
  });
  mat.forceSinglePass = true;
  const nets = new THREE.Mesh(geo, mat);
  nets.name = "sports:net";
  group.add(nets);
}

export function createSports({ scene, terrain, toXZ, surfaceAt }) {
  const netMap = netTexture(), surfaces = [];
  const group = new THREE.Group();
  group.name = "sports";
  for (const f of grounds) {
    const plan = layout(f, toXZ);
    if (f.kind !== "paddock") {
      const ground = paintSurface(terrain, plan.pts, groundColor(f), g => {
        const { at } = plan;
        const [x, z] = at(0, 0), [a, b] = at(1, 0), [c, d] = at(0, 1);
        g.transform(a - x, b - z, c - x, d - z, x, z);
        paint(g, f, plan);
      }, "sports:" + f.kind);
      group.add(ground);
      surfaces.push(ground);
    }
    equipment(f, plan, surfaceAt, netMap, group);
  }
  scene.add(group);
  return { surfaces, setWinter(winter) { for (const mesh of surfaces) mesh.visible = !winter; } };
}

// 白樺並木専用。幹と小枝は冬も残し、葉だけを季節で切り替える。
import * as THREE from "three";
import { addLeafSway, softenTrees } from "./look.js";
import { treeBatch } from "./grove-batches.js";
import { softenBirchTwigs } from "./birch-coverage.js";

function texture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// 幹一周分。横長の皮目、古い枝の跡、根元から縦に割れる粗い樹皮を重ねる。
function birchBark(rand) {
  const map = texture(512, 2048, (g) => {
    const between = (a, b) => a + (b - a) * rand();
    g.fillStyle = "#ece8dd";
    g.fillRect(0, 0, 512, 2048);
    function fleck(x, y, width, height, color) {
      g.fillStyle = color;
      const mark = new Path2D();
      mark.moveTo(x - width, y);
      for (let i = -3; i <= 3; i++) mark.lineTo(x + i * width / 4, y - height * between(0.2, 1));
      mark.lineTo(x + width, y + height * 0.12);
      for (let i = 3; i >= -3; i--) mark.lineTo(x + i * width / 4, y + height * between(0.2, 1));
      g.fill(mark);
      // 幹を一周する横筋が画像の境界で切れないよう、はみ出した分を反対側にも描く。
      if (x - width < 0 || x + width > 512) {
        g.save();
        g.translate(x - width < 0 ? 512 : -512, 0);
        g.fill(mark);
        g.restore();
      }
    }
    for (let i = 0; i < 1800; i++) {
      fleck(rand() * 512, rand() * 2048, between(6, 82), between(1, 12), i % 2 ? "#a793801e" : "#fffef95e");
    }
    for (let i = 0; i < 1100; i++) {
      const x = rand() * 512, y = rand() * 2048;
      const w = 2 + rand() ** 3 * 32, h = 0.5 + rand() * 1.8;
      fleck(x, y + h, w * 1.3, h, "#fffdf2");
      fleck(x, y, w, h, i % 3 ? "#635448ab" : "#403633dc");
    }
    for (let i = 0; i < 32; i++) {
      const x = between(28, 484), y = between(22, 1930), r = between(7, 24);
      for (let k = 0; k < 20; k++) {
        const dx = between(-1, 1);
        fleck(x + dx * r * 1.4, y + Math.abs(dx) * r * 0.65 + between(-3, 4),
          r * between(0.23, 0.8), between(1, 4), k % 3 ? "#453d37ab" : "#776657ac");
      }
      fleck(x, y, r * 0.7, r * 0.26, "#3c342e");
    }
    for (let i = 0; i < 170; i++) {
      let x = rand() * 512;
      const top = 2048 - between(28, 155) * (0.9 + 0.26 * Math.sin(x * 0.058));
      for (let y = 2055; y > top; y -= 6) {
        x += between(-4, 4);
        const width = between(4, 15) * Math.min(1, (y - top) / 40);
        fleck(x, y, width, between(5, 21), ["#4b413bd4", "#776653af", "#302c29b5", "#ab9d8bc0"][i % 4]);
      }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

// 小枝の根元を画像の下中央に固定。葉を一枚ずつ左右交互に付け、外縁はまばらにする。
function birchLeaves(rand) {
  return texture(512, 512, (g) => {
    function stem(x, y, u, v, width) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(u, v);
      g.strokeStyle = "#897d69"; g.lineWidth = width; g.stroke();
    }
    function leaf(x, y, angle, r) {
      g.save(); g.translate(x, y); g.rotate(angle);
      const v = Math.floor(178 + rand() * 77);
      g.fillStyle = `rgb(${v},${v},${Math.round(v * 0.93)})`;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-r * 0.82, -r * 0.16, -r * 0.62, -r * 0.76);
      g.lineTo(0, -r * 1.98);
      g.lineTo(r * 0.61, -r * 0.76);
      g.quadraticCurveTo(r * 0.84, -r * 0.15, 0, 0);
      g.fill();
      g.strokeStyle = "#fffde263"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 1.48); g.stroke();
      g.restore();
    }
    let x = 256, y = 512;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1, f = i / 14;
      const u = 256 + Math.sin(i * 0.63) * 18, v = 450 - i * 28;
      stem(x, y, u, v, 5 - f * 3);
      const width = (94 + Math.sin(f * 4) * 72) * (0.82 + rand() * 0.38);
      const endX = u + width * side, endY = Math.max(52, v - 46 - rand() * 115);
      stem(u, v, endX, endY, 2.6);
      for (let k = 1; k <= 11; k++) {
        const t = k / 11, a = side * (0.69 + (k % 2 ? 0.94 : -0.97) + rand() * 0.44);
        leaf(u + (endX - u) * t, v + (endY - v) * t, a, 14 + rand() * 13);
      }
      x = u; y = v;
    }
    leaf(x, y, 0.13, 27);
  });
}

// 曲がりの各節を輪でつなぐ。枝の起点・終点を共有し、継ぎ目に隙間を作らない。
function woodPath(data, path, radii, sides, colors, offset = 0) {
  const { positions, uvs, normals, shades, indices } = data;
  const axis = new THREE.Vector3(1, 0, 0);
  path.forEach((p, i) => {
    const prev = path[Math.max(0, i - 1)], next = path[Math.min(i + 1, path.length - 1)];
    const tangent = next.clone().sub(prev).normalize();
    const across = new THREE.Vector3().crossVectors(tangent, axis).normalize();
    axis.crossVectors(across, tangent).normalize();
    const color = new THREE.Color(colors[i]);
    for (let j = 0; j <= sides; j++) {
      const a = 2 * Math.PI * j / sides;
      const n = axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
      const flare = i < 3 && sides >= 8 ? (3 - i) * 0.069 * Math.cos(a * 5) : 0;
      const v = p.clone().addScaledVector(n, radii[i] * (1 + flare));
      const k = positions.length / 3;
      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      data.radii?.push(radii[i]);
      shades.push(color.r, color.g, color.b);
      uvs.push(offset + j / sides, p.y / path.at(-1).y);
      if (i && j) indices.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
    }
  });
}

function buffers() {
  return { positions: [], uvs: [], normals: [], shades: [], indices: [] };
}

function geometry({ positions, uvs, normals, shades, indices }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function makeBirch(rand, variant, distant) {
  const trunk = buffers(), limbs = buffers(), leaves = buffers();
  const winterTwigs = [];
  limbs.radii = [];
  const between = (a, b) => a + rand() * (b - a);
  const height = 13.8 + variant * 0.55, lean = between(-0.65, 0.65);
  const sweep = between(-0.32, 0.32), phase = rand() * 6.28;
  const stem = [], radii = [], shades = [];
  const levels = [0, 0.26, 0.58, 1.2, 2.4, 3.3];
  const count = 17 + variant;
  for (let i = 0; i < count; i++) levels.push(3.78 + (variant % 3) * 0.23 + (height - 4.75) * (i + between(-0.26, 0.26)) / count);
  levels.push(height);
  for (const y of levels) {
    const t = y / height;
    stem.push(new THREE.Vector3(lean * t + Math.sin(t * 7) * sweep + between(-0.035, 0.035) * t, y,
      (Math.sin(phase + t * 8) - Math.sin(phase)) * 0.18 + t * between(-0.065, 0.065)));
    radii.push((0.248 - 0.231 * t ** 1.55) * (1 + 0.59 * Math.exp(-y * 3.7)));
    shades.push(y < 0.3 ? "#a69a85" : t > 0.87 ? "#978679" : "#ffffff");
  }
  // 遠くでも同じ幹の曲がりをたどる。連続する細い継ぎ目を間引く。
  if (distant) {
    const reduce = arr => arr.filter((_, i) => i === 0 || i === 2 || i % 3 === 1 || i === arr.length-1);
    woodPath(trunk,reduce(stem),reduce(radii),6,reduce(shades),variant*.28);
  } else woodPath(trunk,stem,radii,12,shades,variant*.28);

  // 枝先から葉を広げる。途中で向きを変え、斜め下から見たときにも厚みを残す。
  function spray(p, angle, size, rise) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const roll = between(-0.85, 0.85), curl = between(0.38, 0.86);
    const tone = between(0.87, 1.13);
    for (const t of distant ? [0, 1] : [0, 0.53, 1]) {
      for (const side of [-1, 1]) {
        const k = leaves.positions.length / 3;
        const w = size * side * 0.55;
        const x = p.x + dx * size * t - dz * w;
        const y = p.y + size * t * (rise - curl * t) + w * (roll + 0.39 * t);
        const z = p.z + dz * size * t + dx * w;
        const n = new THREE.Vector3(x * 0.55, 1.4 + (y - 8) * 0.36, z * 0.55).normalize();
        const light = tone * (0.6 + 0.33 * y / height + 0.13 * t);
        leaves.positions.push(x, y, z);
        leaves.normals.push(n.x, n.y, n.z);
        leaves.shades.push(light, light, light * 0.98);
        leaves.uvs.push((side + 1) / 2, t);
        if (t && side === 1) leaves.indices.push(k - 3, k - 2, k - 1, k - 2, k, k - 1);
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const p = stem[i + 6], f = i / count;
    const az = i * 2.4 + between(-0.36, 0.36);
    const reach = (2.2 + 0.69 * Math.sin(f * 5) - 1.18 * f) * between(0.82, 1.17);
    const lift = between(1.3, 2.15) * (1 - 0.55 * f ** 3);
    const limb = [p];
    for (const t of [0.32, 0.66, 1]) {
      const a = az + between(-0.12, 0.12);
      limb.push(new THREE.Vector3(p.x + Math.cos(a) * reach * t,
        p.y + lift * (t + Math.sin(t * Math.PI) * 0.24), p.z + Math.sin(a) * reach * t));
    }
    const r = 0.095 - 0.061 * f;
    if (distant) woodPath(limbs, [p,limb[1],limb[3]], [r,r*.68,.01], 3, ["#ede9df","#c0b5a7","#49392e"]);
    else woodPath(limbs, limb, [r, r * 0.7, r * 0.42, 0.009], 6, ["#ede9df", "#c0b5a7", "#776758", "#49392e"]);
    for (let j = 0; j < 6; j++) {
      const start = limb[1 + Math.floor(j / 2)];
      const a = az + (j % 2 ? 1 : -1) * between(0.34, 1.35);
      const len = between(0.62, 1.3) * (1 - 0.35 * f);
      const dy = between(-0.28, 0.85) + 0.38 * f;
      const joint = start.clone().add(new THREE.Vector3(Math.cos(a) * len * 0.56, dy * 0.54 + 0.085, Math.sin(a) * len * 0.56));
      const tip = start.clone().add(new THREE.Vector3(Math.cos(a + 0.21) * len, dy, Math.sin(a + 0.21) * len));
      if (distant) {
        winterTwigs.push([start,tip]);
      } else {
        woodPath(limbs, [start, joint, tip], [0.018, 0.011, 0.004], 3, ["#695544", "#47392e", "#392c26"]);
        // 落葉しても枝の輪郭が途切れないように、外側には細く下がる枝と短い脇枝を残す。
        for (const sign of [-1, 1]) {
          const base = sign < 0 ? joint : tip;
          const dir = a + sign * (0.38 + 0.27 * Math.sin(i + j));
          const reach = len * (sign < 0 ? 0.49 : 0.68);
          const fall = 0.42 + 0.25 * Math.sin(i * 2 + j) - 0.28 * f;
          const twig = [base];
          for (const t of [0.57, 1]) {
            twig.push(base.clone().add(new THREE.Vector3(Math.cos(dir) * reach * t,
              dy * 0.4 * t - fall * t * t, Math.sin(dir) * reach * t)));
          }
          winterTwigs.push(twig);
        }
      }
      const size = between(1.04, 1.62) * (1 - 0.24 * f);
      spray(joint, a - 0.94, size, between(0.41, 1.31));
      spray(tip, a + 0.52, size, between(-0.38, 0.56) + 0.56 * f);
      spray(tip, a - 0.46, size * 0.87, between(-0.53, 0.18) + 0.58 * f);
    }
  }
  for (let j = 0; j < 6; j++) spray(stem.at(-1), j * 2.4, 1.04, between(0.63, 1.67));
  // 葉の中に隠れる枝は末尾にまとめ、落葉時だけ描画範囲を広げる。
  const leafyCount = limbs.indices.length;
  for (const twig of winterTwigs) {
    if (distant) woodPath(limbs,twig,[.018,.003],3,["#695544","#392c26"]);
    else woodPath(limbs, twig, [0.007, 0.004, 0.0008], 3, ["#574637", "#44352c", "#392c26"]);
  }
  const branches = geometry(limbs);
  branches.setAttribute("birchRadius", new THREE.Float32BufferAttribute(limbs.radii,1));
  branches.userData.leafyCount = leafyCount;
  // 並木に足す細枝は、元の枝の同じ節から伸ばす。
  if(!distant)branches.userData.birchEnds=winterTwigs.filter((twig,i)=>i%11===3 && twig[0].y>4.9)
    .map(twig=>[twig[0],twig[1]]);
  // 低い枝は、鳥が飛び移る木にだけ後で伸ばす。
  branches.userData.spur = stem[4].clone().lerp(stem[5],.31);
  // 幹の曲がりに合わせ、上の方の枝の付け根を記録しておく。
  branches.userData.hook = stem[6 + Math.floor(count * .6)];
  return [geometry(trunk), branches, geometry(leaves)];
}

export function addPerchBranches(scene, pairs) {
  if (!pairs.length) return;
  const wood = buffers();
  for (const {base,x,y,z} of pairs.flat()) {
    const tip = new THREE.Vector3(x, y - .022, z);
    const axis = tip.clone().sub(base).setY(0).normalize();
    const side = new THREE.Vector3(-axis.z,0,axis.x);
    const elbow = base.clone().lerp(tip,.42).addScaledVector(side,.09);
    const seat = tip.clone().addScaledVector(axis,-.25);
    const end = tip.clone().addScaledVector(axis,.24);
    const bud = tip.clone().addScaledVector(axis,.56).addScaledVector(side,.13);
    bud.y += .064;
    woodPath(wood,[base,elbow,seat,end,bud],[.062,.043,.028,.021,.005],6,
      ["#e5e0d5","#b8a897","#827365","#695544","#392c26"]);
    const fork = elbow.clone().addScaledVector(axis,.25).addScaledVector(side,.32);
    fork.y += .08;
    woodPath(wood,[elbow,fork,fork.clone().addScaledVector(side,.24).addScaledVector(axis,.22)],
      [.023,.012,.002],4,["#806b5d","#695544","#392c26"]);
  }
  const mat = new THREE.MeshLambertMaterial({vertexColors:true});
  // 鳥の足元にある細い枝だけは、手前の幹や葉を透かすときも残す。
  const branches = new THREE.Mesh(geometry(wood),mat);
  branches.name = "avenue:perches";
  scene.add(branches);
}

export function createBirchPlanter(seeded) {
  const rand = seeded(804);
  const materials = [
    new THREE.MeshLambertMaterial({ map: birchBark(rand), vertexColors: true }),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: birchLeaves(rand), alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true }),
  ];
  addLeafSway(materials[1], 0.008);
  addLeafSway(materials[2], 0.024);
  materials.forEach(softenTrees);
  softenBirchTwigs(materials[1]);
  const shapes = Array.from({ length: 4 }, (_, i) => [false, true].map((distant) =>
    makeBirch(seeded(923 + i), i, distant)));
  // 並木と散策路で同じ形・樹皮・葉を使い、配置と色のばらつきだけを別々に持つ。
  return (scene, spots, heightAt, name, hooks, seats) =>
    plantBirches(scene, spots, heightAt, name, shapes, materials, name === "avenue" ? rand : seeded(910), hooks, seats);
}

function plantBirches(scene, spots, heightAt, name, shapes, materials, rand, hooks, seats) {
  const colors = { spring: "#bada79", summer: "#78a44e", autumn: "#efc339" };
  const parts = ["trunk", "branches", "leaves"];
  const trees = shapes.map(() => []);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  // 鳥の止まり木も糸の掛け先も、各区間の成木の高さに合わせる。
  for (let start = 0; start < spots.length; start += 24) {
    const section = spots.slice(start, start + 24);
    shapes.forEach((shape, v) => {
      for (let i=0; i<section.length; i++) {
        if ((i+Math.floor(i/4))%shapes.length !== v) continue;
        const [x,z,relative=1] = section[i];
        const k = relative*(0.85 + 0.26 * rand());
        position.set(x, heightAt(x, z) - 0.16, z);
        rotation.setFromAxisAngle(up, rand() * 2 * Math.PI);
        if(name === "avenue" && section[i].lean){
          const [lx,lz] = section[i].lean;
          rotation.premultiply(new THREE.Quaternion().setFromUnitVectors(up,new THREE.Vector3(lx,1,lz).normalize()));
        }
        scale.set(k, k * (0.94 + 0.12 * rand()), k * (0.91 + 0.18 * rand()));
        matrix.compose(position, rotation, scale);
        if(name==="avenue")section[i].sprays=shape[0][1].userData.birchEnds.map(pair=>
          pair.map(point=>point.clone().applyMatrix4(matrix)));
        hooks?.push(shape[0][1].userData.hook.clone().applyMatrix4(matrix));
        seats?.push(shape[0][1].userData.spur.clone().applyMatrix4(matrix));
        const sphere = new THREE.Sphere(new THREE.Vector3(0,8,0),10).applyMatrix4(matrix);
        trees[v].push({ sphere, matrix:matrix.clone(), tint:new THREE.Color(),
          light:.88+.24*rand(), hue:(rand()-.5)*.036, near:false });
      }
    });
  }
  const groups = [];
  shapes.forEach((shape,v) => {
    const points = trees[v];
    if (!points.length) return;
    const levels = shape.map(geometries => geometries.map((geo,j) =>
      treeBatch(scene,name+":"+parts[j],geo,materials[j],points.length,true,j === 2)));
    groups.push({points, levels});
  });

  let bare = false;
  function update(season, winter) {
    bare = winter;
    for (const shape of shapes) for (const [,branches] of shape) {
      branches.setDrawRange(0, bare ? Infinity : branches.userData.leafyCount);
    }
    if (bare) return;
    for (const {points,levels} of groups) {
      for (const tree of points) tree.tint.set(colors[season]).offsetHSL(tree.hue,0,0).multiplyScalar(tree.light);
      for (const level of levels) level[2].invalidate();
    }
  }
  return { update, cull(frustum,camera,lightView) { cullAvenues(groups,bare,frustum,camera,lightView); } };
}

// 長い並木を一列まとめて切り替えない。双眼鏡では同じ倍率で詳細範囲も広げる。
export function cullAvenues(groups, bare, frustum, camera, lightView) {
  const zoom = camera.zoom || 1;
  for (const {points,levels,winterTwigs} of groups) {
    let closeShadow = false, farShadow = false;
    for (const tree of points) {
      const casts = lightView?.intersectsSphere(tree.sphere);
      const seen = frustum.intersectsSphere(tree.sphere);
      if (!casts && !seen) continue;
      const cutoff = (tree.near ? 63 : 54)*(seen ? zoom : 1);
      tree.near = tree.sphere.center.distanceToSquared(camera.position) < cutoff*cutoff;
      if (casts && tree.near) closeShadow = true;
      if (casts && !tree.near) farShadow = true;
      const level = levels[tree.near ? 0 : 1];
      level[0].append(tree);
      if (!winterTwigs || bare) level[1].append(tree);
      if (!bare) level[2].append(tree);
    }
    for (const level of levels) for (const part of level) {
      part.mesh.castShadow = level === levels[0] ? closeShadow : farShadow;
      part.finish();
    }
  }
}

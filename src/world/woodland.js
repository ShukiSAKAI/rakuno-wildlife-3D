import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { fixTreeTransforms, leafClusterCrown, makeFoliageClusterTexture } from "./trees.js";
import { campusTrees } from "./campus-trees.js";
import { addLeafSway, softenTrees } from "./look.js";
import { groveBatches } from "./grove-batches.js";
import { winterTwigs } from "./winter-twigs.js";

// 散策路周辺の林。道や芝生は地図データに合わせて、木とササを置かない。
const CORNERS = [[141.51116, 43.07351], [141.51422, 43.07177]];
const PROFILES = [
  { id: "fir", model: "fir", height: [12, 20], width: 1.16, summer: "#416348", weight: 23, evergreen: true },
  { id: "yezoSpruce", model: "spruce", height: [11, 19], width: 1.02, summer: "#355547", weight: 11, evergreen: true },
  { id: "glehnSpruce", model: "spruce", height: [10, 17], width: 0.73, summer: "#486149", weight: 6, evergreen: true, bark: "#745447" },
  { id: "elm", model: "elm-tree", height: [12, 19], width: 0.87, summer: "#548343", autumn: "#b19c47", weight: 5 },
  { id: "oak", model: "oak", height: [9, 16], width: 0.78, summer: "#507247", autumn: "#ac733b", weight: 19 },
  { id: "maple", model: "maple", height: [7, 13], width: 0.78, summer: "#5d8448", autumn: "#be663b", weight: 13 },
  { id: "cherry", model: "cherryBloom", height: [6, 11], width: 1.28, summer: "#59744b", autumn: "#bb6c50", weight: 4 },
  { id: "linden", model: "linden", height: [11, 18], width: 0.88, summer: "#527749", autumn: "#bb9d49", weight: 9 },
  { id: "alder", model: "alder", height: [7, 13], width: 0.91, summer: "#5f804e", autumn: "#8f884b", weight: 4 },
  { id: "magnolia", model: "magnolia-tree", height: [8, 14], width: 0.63, summer: "#4d7942", autumn: "#a88a52", weight: 2 },
  { id: "youngSpruce", model: "spruceYoung", height: [2.6, 5.5], width: 0.85, summer: "#486b4d", weight: 4, evergreen: true },
  { id: "plumYew", model: "juniper", height: [0.7, 1.6], width: 0.63, summer: "#425f3e", weight: 4, evergreen: true },
];

function noise(x, z, seed = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 69069) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

// 同じ座標を共有する三角形をまとめ、元のモデルの枝先ごとの範囲を取り出す。
// 座標はモデル全体の座標に変換してから使う。幹と葉の原点・縮尺は別々。
function connectedParts(part) {
  const geo = part.geometry, pos = geo.getAttribute("position");
  const ids = new Map(), parent = [];
  const v = new THREE.Vector3();
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  const vertices = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = v.toArray().join(",");
    if (!ids.has(key)) ids.set(key, i);
    parent.push(ids.get(key));
    vertices.push(v.clone().applyMatrix4(part.matrixWorld));
  }
  for (let i = 0; i < (geo.index?.count ?? pos.count); i += 3) {
    const a = root(geo.index ? geo.index.getX(i) : i);
    for (let j = 1; j < 3; j++) parent[root(geo.index ? geo.index.getX(i + j) : i + j)] = a;
  }
  const groups = new Map();
  vertices.forEach((point, i) => {
    const id = root(i);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push({ point, i });
  });
  return [...groups.values()];
}

// ナラとカエデの小枝は付け根が親枝から離れている。
// 幹の側から2番目の節に付け根だけを寄せ、枝先は動かさない。
function connectedBark(part) {
  const groups = connectedParts(part);
  const main = groups.filter((g) => g.length === 135);
  const forks = groups.filter((g) => g.length === 168);
  const pos = part.geometry.getAttribute("position");
  const coords = new Float32Array(pos.count * 3);
  for (const group of groups) {
    for (const { point, i } of group) point.toArray(coords, i * 3);
  }
  const center = (group) => new THREE.Box3().setFromPoints(group.map((v) => v.point)).getCenter(new THREE.Vector3());
  const band = (group, low, high) => {
    const ys = group.map((v) => v.point.y);
    const min = Math.min(...ys), span = Math.max(...ys) - min;
    return group.filter(({ point }) => point.y >= min + low * span && point.y < min + high * span);
  };
  const joints = main.map((group) => center(band(group, 0.30, 0.55)));
  if (joints.length) {
    for (const fork of forks) {
      const base = band(fork, 0, 0.12), origin = center(base);
      const joint = joints.reduce((a, b) => a.distanceToSquared(origin) < b.distanceToSquared(origin) ? a : b);
      for (const { point, i } of base) point.sub(origin).add(joint).toArray(coords, i * 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(coords, 3));
  const joined = mergeVertices(geo);
  joined.computeVertexNormals();
  return joined;
}

// 模様のない樹皮だけに縦の濃淡を重ねる。色はモデルの材質から取る。
function barkTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#dfd8ce";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 720; i++) {
    const x = noise(i, 18) * 256, y = noise(i, 19) * 256;
    const len = 4 + noise(i, 20) * 62;
    g.strokeStyle = i % 3 ? "#6d594e59" : "#fff3dc77";
    g.lineWidth = 0.7 + 2.8 * noise(i, 21);
    for (const v of [y, y - 256]) {
      g.beginPath(); g.moveTo(x, v);
      g.quadraticCurveTo(x + 4, v + len * 0.44, x + 6 * noise(i, 22) - 3, v + len);
      g.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function mapBark(geo, transform) {
  const pos = geo.getAttribute("position"), v = new THREE.Vector3();
  const uv = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (transform) v.applyMatrix4(transform);
    uv.push((v.x + 0.73 * v.z) * 0.8, v.y * 0.34);
  }
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

function deciduousCrown(boxes) {
  const bounds = new THREE.Box3();
  const leaves = boxes.map((box) => {
    bounds.union(box);
    const { x, y, z } = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const width = Math.max(size.x, size.z);
    return [x, y, z, width * 1.48, Math.max(size.y, width * 0.76) * 1.36];
  });
  const span = bounds.max.y - bounds.min.y;
  let seed = 0;
  return leafClusterCrown(leaves, bounds.min.y + span / 2, bounds.min.y, span, () => noise(++seed, leaves.length));
}

// 枝の軸から左右へ小枝を伸ばし、枝先に隙間を残す。
function needleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.lineCap = "round";
  function line(x, y, u, v, width, color) {
    g.beginPath();
    g.moveTo(x, y); g.lineTo(u, v);
    g.lineWidth = width; g.strokeStyle = color; g.stroke();
  }
  line(128, 256, 128, 14, 6, "#acaf96");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const y = 246 - i * 14;
      const length = (25 + 79 * Math.sin(y * 0.0109)) * (0.6 + noise(i, side) * 0.54);
      const dx = side * length, dy = -Math.min(y - 5, length * (0.43 + 0.81 * noise(i, side, 3)));
      line(128, y, 128 + dx, y + dy, 6, "#bdbfb6");
      for (let j = 0; j < 13; j++) {
        const x = 128 + j / 13 * dx, h = y + j / 13 * dy;
        const r = (11 + noise(i, j, side) * 21) * Math.min(1, y / 60);
        line(x, h, x + side * r * (j % 2 ? 0.85 : 0.16), h - r * (j % 2 ? 0.04 : 0.93),
          3.3, ["#dde6d3", "#fafbf5", "#aab5a7"][j % 3]);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 元の各段の幅と高さに沿って枝を放射状に広げる。稜線を立てて横からも枝葉が見えるようにする。
function needleCrown(boxes, profile) {
  const pos = [], uv = [], snow = [], indices = [];
  boxes.forEach((box, tier) => {
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const radius = (size.x + size.z) * 0.25;
    const count = profile.id === "fir" ? 10 : 9;
    for (let j = 0; j < count; j++) {
      const angle = tier * 2.4 + (j + noise(tier, j) * 0.4) * 2 * Math.PI / count;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const len = radius * (0.87 + noise(j, tier, 1) * 0.57);
      const y = center.y + size.y * (noise(j, tier, 2) - 0.5) * 0.79;
      const drop = size.y * (0.08 + noise(j, tier, 3) * 0.30);
      const first = pos.length / 3;
      for (const t of [0, 0.54, 1]) {
        for (const side of [-1, 0, 1]) {
          const w = side * len * (0.13 + 0.35 * Math.sin(t * 2.1));
          const bend = Math.sin(t * Math.PI) * len * (0.06 + 0.11 * noise(j, tier, 5));
          const dip = Math.abs(w) * (0.36 + noise(j, tier, 6 + side) * 0.44);
          pos.push(center.x + dx * len * t - dz * w,
            y - drop * t - bend - dip, center.z + dz * len * t + dx * w);
          uv.push((side + 1) / 2, t);
          snow.push((side ? 0.3 : 0.82) * (0.65 + 0.35 * noise(j, tier, 4)));
        }
      }
      for (const k of [first, first + 1, first + 3, first + 4]) indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("branchSnow", new THREE.Float32BufferAttribute(snow, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 1枝は根元・中間・先端に各3頂点。遠景は中間の曲がりだけを省き、稜線と積雪は残す。
function distantNeedles(geometry) {
  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) result.setAttribute(name, attribute);
  const indices = [];
  for (let i = 0; i < geometry.attributes.position.count; i += 9) {
    for (const k of [i, i + 1]) indices.push(k, k + 1, k + 6, k + 1, k + 7, k + 6);
  }
  result.setIndex(indices);
  return result;
}

function addBranchSnow(material, snow) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.woodlandSnow = snow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float branchSnow; varying float vBranchSnow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBranchSnow = branchSnow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float woodlandSnow; varying float vBranchSnow;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        // 枝の稜線には白く積もり、下側と針葉の先には緑がのぞく。
        float cover = smoothstep(.38,.74,vBranchSnow + .14*(sampledDiffuseColor.g-.66));
        cover *= woodlandSnow * (gl_FrontFacing ? .91 : .43);
        diffuseColor.rgb *= mix(vec3(.96,.89,.94),vec3(1.68,1.35,1.08),vMapUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.815,.92),cover);`)
      .replace("#include <opaque_fragment>", `
        #if NUM_DIR_LIGHTS > 0
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * (.076-.046*cover);
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "woodland-branch-snow";
}

function simplifyGeometry(geometry, ratio, error) {
  const index = geometry.index;
  if (!MeshoptSimplifier.supported || !index || index.count < 1200) return geometry;
  const position = geometry.getAttribute("position");
  const points = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) points.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  const target = Math.floor(index.count / 3 * ratio) * 3;
  const [reduced] = MeshoptSimplifier.simplify(new Uint32Array(index.array), points, 3, target, error, ["Prune"]);
  if (reduced.length >= index.count || reduced.length < 60) return geometry;
  const result = new THREE.BufferGeometry();
  for (const name in geometry.attributes) result.setAttribute(name, geometry.getAttribute(name));
  result.setIndex(new THREE.BufferAttribute(reduced, 1));
  return result;
}

// 1株の中でも稈の根元は少し離す。節から上の枝に互い違いに葉を付ける。
// 遠景でも稈と葉先の位置を保ち、葉の曲面だけを簡略化する。
function makeSasa(seed, detailed) {
  const pos = [], rgb = [], uv = [], indices = [];
  const stemColor = new THREE.Color("#839049");
  const leafColor = new THREE.Color("#69924e");
  function vertex(x, y, z, color, tone, u = 0.28, v = 0.5) {
    pos.push(x, y, z);
    rgb.push(color.r * tone, color.g * tone, color.b * tone);
    uv.push(u, v);
  }
  for (let stem = 0; stem < 5; stem++) {
    const rand = (k) => noise(seed, stem, k);
    const angle = stem * 2.4 + rand(1) * 1.3;
    const cx = Math.cos(angle), cz = Math.sin(angle);
    const root = stem === 0 ? 0 : 0.12 + rand(2) * 0.18;
    const lean = 0.11 + rand(3) * 0.26;
    const h = 0.39 + rand(4) * 0.59;
    // 各節の間は直線でつなぎ、葉の付け根も同じ線にそろえる。
    const shoot = (t) => root + lean * (t < 0.6 ? 0.6 * t : 1.6 * t - 0.6);
    const sides = detailed ? 4 : 3;
    const rings = detailed ? [0, 0.33, 0.348, 0.60, 0.616, 0.81, 1] : [0, 0.60, 1];
    for (const t of rings) {
      const node = t === 0.33 || t === 0.60;
      const radius = (0.009 - t * 0.005) * (node ? 1.45 : 1);
      const start = pos.length / 3;
      for (let k = 0; k < sides; k++) {
        const a = k * Math.PI * 2 / sides;
        vertex(cx * shoot(t) + Math.cos(a) * radius, h * t, cz * shoot(t) + Math.sin(a) * radius,
          stemColor, node ? 1.28 : 0.55 + 0.45 * t);
        if (!t) continue;
        const i = start + k, j = start + (k + 1) % sides;
        indices.push(i - sides, i, j, i - sides, j, j - sides);
      }
    }
    const n = 5 + Math.floor(rand(5) * 2);
    for (let leaf = 0; leaf < n; leaf++) {
      const f = leaf / (n - 1), t = 0.49 + 0.51 * f;
      const yaw = angle + (leaf % 2 ? -1 : 1) * (1.8 - f * 1.46) + (rand(10 + leaf) - 0.5) * 0.96;
      const dx = Math.cos(yaw), dz = Math.sin(yaw);
      const length = 0.27 + rand(20 + leaf) * 0.16;
      const width = length * (0.095 + rand(30 + leaf) * 0.041);
      const rise = 0.36 + f * 0.6 + rand(40 + leaf) * 0.34;
      const curl = 0.54 + rand(50 + leaf) * 0.48;
      const roll = rand(60 + leaf) - 0.5;
      const tone = (0.77 + rand(70 + leaf) * 0.42) * (0.88 + f * 0.28);
      const steps = detailed ? [0, 0.16, 0.36, 0.58, 0.8, 1] : [0, 0.45, 1];
      const across = detailed ? [-1, 0, 1] : [-1, 1];
      for (const s of steps) {
        const w = width * (s === 0 ? 0.055 : Math.sin(Math.PI * s) ** 0.78 * (1.25 - s * 0.55));
        const y = h * t + length * s * (rise - curl * s);
        for (const side of across) {
          const i = pos.length / 3;
          const offset = side * w + roll * length * s * s * 0.28;
          vertex(cx * shoot(t) + dx * length * s - dz * offset,
            y + w * (side * (roll + 0.34 * s) - 0.18 * Math.abs(side)),
            cz * shoot(t) + dz * length * s + dx * offset,
            leafColor, tone * (0.76 + 0.34 * s), (side + 1) / 2, s);
          if (s === 0 || side === -1) continue;
          const prev = i - across.length;
          indices.push(prev - 1, prev, i - 1);
          if (s < 1) indices.push(prev, i, i - 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function sasaVeins() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 8;
  const g = c.getContext("2d");
  g.fillStyle = "#e6ede0"; g.fillRect(0, 0, 128, 8);
  g.fillStyle = "#f7faf2";
  for (let x = 4; x < 128; x += 8) g.fillRect(x, 0, 1, 8);
  g.fillStyle = "#ffffd8"; g.fillRect(62, 0, 4, 8);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// 冬も残る幹や枝の上で、樹高の約3分の2に最も近い一点を樹形ごとに探す。
function branchHook(geometry, transform, targetY) {
  const pos = geometry.getAttribute("position");
  const v = new THREE.Vector3(), best = new THREE.Vector3();
  let distance = Infinity;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (transform) v.applyMatrix4(transform);
    const d = v.x*v.x + (v.y-targetY)**2 + v.z*v.z;
    if (d < distance) { best.copy(v); distance = d; }
  }
  return best;
}

export async function loadWoodlandModels() {
  const requests = new THREE.LoadingManager();
  const loader = new GLTFLoader(requests);
  const files = [...new Set(PROFILES.map(p => p.model))];
  const models = files.map(async file => {
    const { scene: asset } = await loader.loadAsync(`./assets/models/woodland/${file}.glb`);
    asset.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(asset);
    return [file, { asset, base: box.min.y, height: box.max.y - box.min.y }];
  });
  // 個別の木の通信が途切れても起動を止めない。ほかのモデルの読み込みには触れない。
  let timer;
  const pending = Promise.all([Promise.all(models), MeshoptSimplifier.ready]);
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("森のモデルの読み込みが時間切れになりました")), 15000);
  });
  try {
    const [entries] = await Promise.race([pending, deadline]);
    return new Map(entries);
  } catch (e) {
    requests.abort?.();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function createWoodland({ forestAssets, scene, osm, toXZ, heightAt, pointInPoly, blocked, touch,
  inCampus, avenue, plantBirches, canopy, fields, isConifer }) {
  const [[west, north], [east, south]] = CORNERS.map(([lon, lat]) => toXZ(lon, lat));
  const inTrail = (x, z) => x >= west && x < east && z >= north && z < south;
  const woods = osm.woods.map(({ pts }) => {
    const poly = pts.map(([lon, lat]) => toXZ(lon, lat));
    const x = poly.map(([x]) => x), z = poly.map(([, z]) => z);
    return { poly, west: Math.min(...x), east: Math.max(...x), north: Math.min(...z), south: Math.max(...z) };
  }).filter((w) => w.east > west && w.west < east && w.south > north && w.north < south);
  const inWoods = (x, z) => inTrail(x, z) && woods.some((w) =>
    x >= w.west && x <= w.east && z >= w.north && z <= w.south && pointInPoly(x, z, w.poly));

  const assets = await forestAssets;
  if (assets.error) throw assets.error;
  forestAssets = null;

  const parent = new THREE.Group();
  parent.name = "woodland";
  const positions = Object.fromEntries(PROFILES.map(({ id }) => [id, []]));
  const crowns = [], floor = [], stands = [];
  const snowOnBranches = { value: 0 };
  const [entryX, entryZ] = toXZ(141.51124, 43.07234);
  const spots = [];
  for (let j = 0; north + j * 7.2 < south; j++) {
    for (let i = 0; west + i * 7.2 < east; i++) {
      const x = west + (i + 0.10 + 0.8 * noise(i, j, 1)) * 7.2;
      const z = north + (j + 0.10 + 0.8 * noise(i, j, 2)) * 7.2;
      if (!inWoods(x, z) || blocked(x, z)) continue;
      const inset = 1.1;
      if (blocked(x - inset, z) || blocked(x + inset, z) || blocked(x, z - inset) || blocked(x, z + inset)) continue;
      spots.push({ x, z, i, j });
    }
  }

  const extra = campusTrees({ canopy, toXZ, inCampus, blocked, avenue, fields, pointInPoly, trail: spots, noise });
  const replaces = (x, z) => inTrail(x, z) || (extra.length > 0 && inCampus(x, z));
  const count = spots.length + extra.length;
  const conifers = [], broadleaves = [];
  for (const p of [...spots, ...extra]) (isConifer(p.x, p.z) ? conifers : broadleaves).push(p);
  const birchSpots = [];
  for (const points of [conifers, broadleaves]) {
    const trailTypes = PROFILES.filter((p) => Boolean(p.evergreen) === (points === conifers));
    const campusTypes = trailTypes.filter((p) => ["oak", "maple", "fir", "yezoSpruce"].includes(p.id));
    for (const point of points) {
      const { x, z, i, j } = point;
      if (!point.campus && points === broadleaves && noise(i, j, 24) < 0.13) {
        birchSpots.push([x, z]);
        continue;
      }
      const types = point.campus ? campusTypes : trailTypes;
      const nearEntry = Math.hypot(x - entryX, z - entryZ) < 65;
      const weights = types.map((p) => p.weight * (p.id === "cherry" && nearEntry ? 2.5 : 1));
      let pick = noise(i, j, 3) * weights.reduce((sum, weight) => sum + weight, 0);
      const profile = types[weights.findIndex((weight) => (pick -= weight) < 0)];
      positions[profile.id].push(point);
    }
  }
  birchSpots.sort((a, b) => a[1] - b[1]);
  const hooks = [];
  const updateBirches = plantBirches(parent, birchSpots, heightAt, "woodland:birch", hooks);

  const broadMap = makeFoliageClusterTexture(), needles = needleTexture(), bark = barkTexture();
  const twigMaterial = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
  softenTrees(twigMaterial);
  const placement = new THREE.Matrix4();
  const scale = new THREE.Vector3(), center = new THREE.Vector3();
  const yaw = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  for (const profile of PROFILES) {
    const points = positions[profile.id];
    if (!points.length) continue;
    const tiles = new Map();
    for (const point of points) {
      const tileSize = point.campus ? 150 : 64;
      const i = Math.floor((point.x - west) / tileSize), j = Math.floor((point.z - north) / tileSize);
      const key = `${tileSize}:${i}:${j}`;
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push(point);
    }
    const { asset, base, height } = assets.get(profile.model);
    let hasHook = false, hasTwigs = false;
    asset.traverse((part) => {
      if (!part.isMesh) return;
      const source = part.material;
      const name = source.name.toLowerCase();
      const leaves = /leaf|leaves|needle/.test(name);
      const blossom = /bloom|blossom/.test(name);
      if (name === "fungusbrown") return; // 葉が落ちると宙に残る装飾を除く
      const material = new THREE.MeshLambertMaterial({
        color: source.color, map: source.map, alphaTest: source.alphaTest,
        side: source.side, vertexColors: Boolean(part.geometry.getAttribute("color")),
      });
      if (!leaves && !blossom && profile.bark) material.color.set(profile.bark);
      const rebuild = (leaves || blossom) && !source.map;
      const twigs = !profile.evergreen && leaves && rebuild && !hasTwigs ? winterTwigs(asset,base,height) : null;
      if (twigs) hasTwigs = true;
      const conifer = rebuild && profile.evergreen && profile.id !== "plumYew";
      const joinForks = name.includes("bark") && (profile.id === "oak" || profile.id === "maple");
      let geometry = joinForks ? connectedBark(part) : part.geometry;
      if (name.includes("bark") && !source.map) {
        mapBark(geometry, joinForks ? null : part.matrixWorld);
        material.map = bark;
      }
      const hook = !hasHook && name.includes("bark") &&
        branchHook(geometry, joinForks ? null : part.matrixWorld, base + height * .67);
      if (hook) hasHook = true;
      if (rebuild) {
        const boxes = connectedParts(part).map((group) => new THREE.Box3().setFromPoints(group.map((v) => v.point)));
        geometry = conifer ? needleCrown(boxes, profile) : deciduousCrown(boxes);
        material.map = conifer ? needles : broadMap;
        material.vertexColors = !conifer;
        material.alphaTest = conifer ? 0.42 : 0.35;
        material.side = THREE.DoubleSide;
        if (conifer) addBranchSnow(material, snowOnBranches);
        else addLeafSway(material, 0.025);
      }
      softenTrees(material);
      const distant = conifer ? distantNeedles(geometry) : rebuild ? geometry : simplifyGeometry(geometry, 0.32, 0.025);
      const draw = groveBatches({ parent, label:`woodland:${profile.id}:${name}`, geometry, distant, material,
        count:points.length, receiveShadow:!conifer, twigs, twigMaterial });
      stands.push({ draw, castsShadow:!blossom && profile.id !== "plumYew" });
      for (const tile of tiles.values()) {
        const plant = draw.region();
        for (const {x,z,i,j} of tile) {
          const h = THREE.MathUtils.lerp(...profile.height, noise(i, j, 4)) / height;
          const w = h * profile.width * (0.84 + 0.33 * noise(i, j, 5));
          center.set(x, heightAt(x, z) - base * h - 0.14, z);
          scale.set(w, h, w * (0.87 + 0.25 * noise(i, j, 6)));
          yaw.setFromAxisAngle(up, noise(i, j, 7) * Math.PI * 2);
          placement.compose(center, yaw, scale);
          // 背の低い幼木や低木は除き、同じ木の幹と葉を二重に数えない。
          if (hook && height * h >= 5) hooks.push(hook.clone().applyMatrix4(placement));
          if (!rebuild && !joinForks) placement.multiply(part.matrixWorld);
          plant(x,z,placement,.85 + .18*noise(i,j,8));
        }
      }
      if (leaves || blossom) crowns.push({ draw, material, profile, blossom });
    });
  }

  // 明るい隙間を残したササ群落。大きな面を一度に描かないよう、12m四方に分ける。
  const sasaPatch = (x, z) => Math.sin(x * 0.22 + Math.cos(z * 0.16)) + Math.sin(z * 0.19 - x * 0.05) > -0.85;
  const sasaAt = (x, z) => sasaPatch(x, z) && inWoods(x, z);
  const sasaMaterial = new THREE.MeshLambertMaterial({ map: sasaVeins(), side: THREE.DoubleSide, vertexColors: true });
  addLeafSway(sasaMaterial, 0.055);
  const sasa = [7, 13, 27, 46].map((seed) => ({ near: makeSasa(seed, true), far: makeSasa(seed, false) }));
  const size = 12;
  for (let z0 = north; z0 < south; z0 += size) {
    for (let x0 = west; x0 < east; x0 += size) {
      const plants = [];
      for (let j = 0; j < 10; j++) {
        for (let i = 0; i < 10; i++) {
          const u = Math.floor(x0) + i, v = Math.floor(z0) + j;
          const x = x0 + (i + noise(u, v, 11)) * size / 10;
          const z = z0 + (j + noise(u, v, 12)) * size / 10;
          if (sasaAt(x, z) && !blocked(x, z)) plants.push({ x, z, u, v });
        }
      }
      if (!plants.length) continue;
      const variant = Math.round((x0 - west + z0 - north) / size) % sasa.length;
      const { near, far } = sasa[variant];
      const mesh = new THREE.InstancedMesh(near, sasaMaterial, plants.length);
      mesh.name = "woodland:sasa";
      mesh.userData.shadowSet = true;
      mesh.receiveShadow = true;
      plants.forEach(({ x, z, u, v }, index) => {
        const h = 0.66 + 0.49 * noise(u, v, 13), w = 0.93 + 0.45 * noise(u, v, 14);
        center.set(x, heightAt(x, z) - 0.07, z);
        scale.set(w, h, w);
        yaw.setFromAxisAngle(up, noise(u, v, 15) * Math.PI * 2);
        mesh.setMatrixAt(index, placement.compose(center, yaw, scale));
        const tone = 0.75 + 0.39 * noise(u, v, 16);
        mesh.setColorAt(index, tint.setRGB(tone, tone, tone));
      });
      mesh.computeBoundingSphere();
      mesh.visible = false;
      floor.push({ mesh, near, far, x: x0 + size / 2, z: z0 + size / 2 });
      parent.add(mesh);
    }
  }
  scene.add(parent);
  fixTreeTransforms(parent);

  let winter = false, lastX = Infinity, lastZ = Infinity, lastGrass, lastShadows;
  function update(season, weather) {
    winter = season === "winter" || weather === "snow";
    updateBirches(season === "all" ? "summer" : season, winter);
    snowOnBranches.value = winter ? 1 : 0;
    for (const { draw, material, profile, blossom } of crowns) {
      const visible = blossom ? season === "spring" && !winter : profile.evergreen || !winter;
      draw.season(visible, winter);
      if (blossom) {
        material.color.set(profile.id === "cherry" ? "#edb4c7" : "#fff4f5");
      } else {
        material.color.set(season === "autumn" && profile.autumn ? profile.autumn : profile.summer);
        if (profile.evergreen && winter) material.color.lerp(tint.set("#799383"), 0.32);
        else if (season === "spring" && profile.id === "cherry") material.color.set("#c294a2");
        else if (season === "spring" && !profile.evergreen) material.color.lerp(tint.set("#90a958"), 0.25);
        if (material.map !== broadMap && material.map !== needles) material.color.lerp(tint.set("#e1dac5"), 0.63);
      }
    }
    lastX = Infinity;
  }
  function updateView(x, z, { grass, shadows }) {
    if (Math.hypot(x - lastX, z - lastZ) < 4 && grass === lastGrass && shadows === lastShadows) return;
    lastX = x; lastZ = z; lastGrass = grass; lastShadows = shadows;
    const radius = !grass ? 24 : touch ? 32 : 42;
    for (const tile of floor) {
      const distance = Math.hypot(x - tile.x, z - tile.z);
      tile.mesh.visible = !winter && distance < radius;
      tile.mesh.geometry = distance < (!grass ? 13 : touch ? 14 : 16) ? tile.near : tile.far;
    }
    // 影を落とす範囲は太い枝も残す。遠景では葉の位置を保ったまま細部だけ省く。
    const detail = shadows ? (touch ? 62 : 83) : !grass ? 48 : touch ? 54 : 67;
    for (const {draw,castsShadow} of stands) draw.detail(x,z,detail,castsShadow && shadows);
  }
  function cull(frustum, shadowCenter, shadowRadius) {
    for (const {draw} of stands) draw.cull(frustum,shadowCenter,shadowRadius);
  }
  assets.clear();
  return { replaces, sasaAt, update, updateView, cull, hooks, count, coniferCount: conifers.length,
    forEachTree(fn) {
      for (const p of broadleaves) fn(p.x, p.z, true);
      for (const p of conifers) fn(p.x, p.z, false);
    },
    birchCount: birchSpots.length, trailCount: spots.length, extraCount: extra.length };
}

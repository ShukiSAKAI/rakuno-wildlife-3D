import * as THREE from "three";
import { noise, needleTexture, needleCrown, distantNeedles, addBranchSnow } from "./fir-needles.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { fixTreeTransforms, leafClusterCrown, makeFoliageClusterTexture } from "./trees.js";
import { campusTrees, canopyDensity, canopyHeight, trunkSpacing } from "./campus-trees.js";
import { addLeafSway, softenTrees, fadePlants } from "./look.js";
import { groveBatches, treeBatch } from "./grove-batches.js";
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

function simplifyGeometry(geometry, ratio, error) {
  const position = geometry.getAttribute("position");
  const count = geometry.index?.count ?? position.count;
  if (!MeshoptSimplifier.supported || count < 900) return geometry;
  // モデルによっては同じ幹の頂点が面ごとに分かれている。遠景でだけ
  // 位置が等しい頂点を結び、近くの樹皮の色・法線・葉脈は変更しない。
  const index = geometry.index ? new Uint32Array(geometry.index.array) : new Uint32Array(count);
  const points = new Float32Array(position.count*3);
  const shared = new Map();
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    points[i*3] = x; points[i*3+1] = y; points[i*3+2] = z;
    if (!geometry.index) {
      const key = x+","+y+","+z;
      if (!shared.has(key)) shared.set(key,i);
      index[i] = shared.get(key);
    }
  }
  const target = Math.floor(count / 3 * ratio) * 3;
  const [reduced] = MeshoptSimplifier.simplify(index, points, 3, target, error,
    geometry.index ? ["Prune"] : ["Permissive"]);
  if (reduced.length >= count || reduced.length < 60) return geometry;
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
    const rings = detailed ? [0, 0.33, 0.348, 0.60, 0.616, 1] : [0, 0.60, 1];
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
      const steps = detailed ? [0, 0.25, 0.55, 0.8, 1] : [0, 0.45, 1];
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
          if (detailed || s === 1) indices.push(prev - 1, prev, i - 1);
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
  const woods = osm.woods.map(({ pts, name }) => {
    const poly = pts.map(([lon, lat]) => toXZ(lon, lat));
    const x = poly.map(([x]) => x), z = poly.map(([, z]) => z);
    return { name, poly, west: Math.min(...x), east: Math.max(...x), north: Math.min(...z), south: Math.max(...z) };
  });
  // 離れた林を一つの大きな長方形にしない。林と林の間の校舎や芝生は従来の密度。
  const regions = [{west,north,east,south}, ...woods.filter(w => w.name === "礼拝の森")];
  const covered = (r,x,z) => x >= r.west && x < r.east && z >= r.north && z < r.south;
  const near = woods.filter(w => regions.some(r =>
    w.east > r.west && w.west < r.east && w.south > r.north && w.north < r.south));
  const inWoods = (x,z) => regions.some(r => covered(r,x,z)) &&
    near.some(w => covered(w,x,z) && pointInPoly(x,z,w.poly));

  const assets = await forestAssets;
  if (assets.error) throw assets.error;
  forestAssets = null;

  const parent = new THREE.Group();
  parent.name = "woodland";
  const positions = Object.fromEntries(PROFILES.map(({ id }) => [id, []]));
  const crowns = [], floor = [], stands = [];
  const snowOnBranches = { value: 0 };
  const [entryX, entryZ] = toXZ(141.51124, 43.07234);
  const spots = [], spacing = trunkSpacing(3.8), density = canopyDensity(canopy, toXZ);
  const crown = canopyHeight(canopy, toXZ);
  const pitch = density ? 6.35 : 7.2;
  for (const {west,north,east,south,name} of regions) for (let j = 0; north + j * pitch < south; j++) {
    for (let i = 0; west + i * pitch < east; i++) {
      const x = west + (i + 0.10 + 0.8 * noise(i, j, 1)) * pitch;
      const z = north + (j + 0.10 + 0.8 * noise(i, j, 2)) * pitch;
      if (!inWoods(x, z) || blocked(x, z) || spacing.near(x,z)) continue;
      const cover = density ? density(x,z) : .65;
      const approx = crown?.(x,z);
      if (crown && !approx) continue;
      if (density && (!cover || noise(i,j,21) > .18 + .92*cover)) continue;
      const inset = 1.1;
      if (blocked(x - inset, z) || blocked(x + inset, z) || blocked(x, z - inset) || blocked(x, z + inset)) continue;
      spacing.remember(x,z);
      spots.push({ x, z, i, j, cover, approx, campus:name === "礼拝の森" });
    }
  }

  const extra = campusTrees({ canopy, toXZ, inCampus, blocked, avenue, fields, pointInPoly, trail: spots, noise, density, crown });
  for(const [a,b,x,z] of [[-485.13,90.9,-489.67,98.43],[-476.07,98.86,-485.43,104.03],[-469.48,106.33,-486,115.25],[-399.54,14.25,-397.8,17.46],[-355.3,22.27,-356.71,26.42],[-463.26,20.43,-459.7,18.88]]){
    const source=extra.filter(v=>Math.hypot(v.x-a,v.z-b)<.15);
    if(source.length===1){source[0].x=x;source[0].z=z;}
  }
  const replaces = (x, z) => regions.some(r => covered(r,x,z)) || (extra.length > 0 && inCampus(x, z));
  const count = spots.length + extra.length;
  const conifers = [], broadleaves = [];
  for (const p of [...spots, ...extra]) (isConifer(p.x, p.z) ? conifers : broadleaves).push(p);
  const birchSpots = [];
  for (const points of [conifers, broadleaves]) {
    const trailTypes = PROFILES.filter((p) => Boolean(p.evergreen) === (points === conifers));
    const campusTypes = trailTypes.filter((p) => ["oak", "maple", "fir", "yezoSpruce"].includes(p.id));
    for (const point of points) {
      const { x, z, i, j } = point;
      if (!point.campus && points === broadleaves && (!point.approx || point.approx>10) && noise(i, j, 24) < 0.13) {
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
  const birchTrees = plantBirches(parent, birchSpots, heightAt, "woodland:birch", hooks);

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
        geometry = conifer ? needleCrown(boxes, profile.id === "fir" ? 10 : 9) : deciduousCrown(boxes);
        material.map = conifer ? needles : broadMap;
        material.vertexColors = !conifer;
        material.alphaTest = conifer ? 0.42 : 0.35;
        material.side = THREE.DoubleSide;
        if (conifer) addBranchSnow(material, snowOnBranches);
        else addLeafSway(material, 0.025);
      }
      softenTrees(material);
      const distant = conifer ? distantNeedles(geometry) : rebuild ? geometry :
        simplifyGeometry(geometry, leaves || blossom ? .25 : joinForks ? .19 : .14, .029);
      const draw = groveBatches({ parent, label:`woodland:${profile.id}:${name}`, geometry, distant, material,
        count:points.length, receiveShadow:!conifer, twigs, twigMaterial });
      stands.push({ draw, castsShadow:!blossom && profile.id !== "plumYew" });
      for (const tile of tiles.values()) {
        const plant = draw.region();
        for (const point of tile) { const {x,z,i,j,cover,approx,campus}=point;
          const grown = THREE.MathUtils.lerp(...profile.height, noise(i, j, 4)) * (.87 + .2*cover);
          // 低木は低いままにし、高木だけを樹冠の高低に合わせる。
          const tall = approx && profile.height[1]>6 ? .31*grown + .69*Math.min(approx,23) : grown;
          const h = tall / height;
          // 葉が連なる樹林帯の幅は、細い幹を増やすより枝張りで表す。
          const spread = campus && approx ? Math.max(0,cover-.39) * (profile.evergreen ? .65 : .41) : 0;
          const w = (.78*tall+.22*grown) / height * profile.width * (.74 + .15*cover + spread + .33 * noise(i, j, 5));
          center.set(x, heightAt(x, z) - base * h - 0.14, z);
          scale.set(w, h, w * (0.87 + 0.25 * noise(i, j, 6)));
          yaw.setFromAxisAngle(up, noise(i, j, 7) * Math.PI * 2);
          placement.compose(center, yaw, scale);
          // 背の低い幼木や低木は除き、同じ木の幹と葉を二重に数えない。
          if(joinForks && hook && x>-380 && x<-317 && z>-5 && z<52) point.canopyFrame={matrix:placement.clone(),geometry};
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
  const sasaAt = (x, z) => sasaPatch(x, z) && inWoods(x, z) && (!density || density(x,z) > .24);
  const sasaMaterial = new THREE.MeshLambertMaterial({ map: sasaVeins(), side: THREE.DoubleSide, vertexColors: true });
  addLeafSway(sasaMaterial, 0.055);
  const reach = {value:24}, kernel = new THREE.Sphere(new THREE.Vector3(),1.28);
  let detailRadius = 10;
  fadePlants(sasaMaterial,reach);
  const sasa = [7, 13, 27, 46].map(seed => ({ seed, count:0 }));
  const size = 12;
  for (const {west,north,east,south} of regions) for (let z0 = north; z0 < south; z0 += size) {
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
      const group = sasa[variant];
      const data = new Float32Array(plants.length*17);
      let min = Infinity, max = -Infinity;
      plants.forEach(({ x, z, u, v }, index) => {
        const h = 0.66 + 0.49 * noise(u, v, 13), w = 0.93 + 0.45 * noise(u, v, 14);
        center.set(x, heightAt(x, z) - 0.07, z);
        scale.set(w, h, w);
        yaw.setFromAxisAngle(up, noise(u, v, 15) * Math.PI * 2);
        placement.compose(center,yaw,scale).toArray(data,17*index);
        data[17*index+16] = 0.75 + 0.39 * noise(u, v, 16);
        min = Math.min(min,center.y); max = Math.max(max,center.y);
      });
      const bounds = new THREE.Box3(new THREE.Vector3(x0-1.5,min,z0-1.5),
        new THREE.Vector3(x0+size+1.5,max+1.6,z0+size+1.5));
      floor.push({ bounds, data, group, first:group.count, near:new Uint8Array(plants.length) });
      group.count += plants.length;
    }
  }
  for (const group of sasa) {
    const batch = fine => treeBatch(parent,"woodland:sasa",makeSasa(group.seed,fine),sasaMaterial,
      Math.max(1,group.count),true);
    group.close = batch(true);
    group.far = batch(false);
  }
  function cullSasa(frustum,camera) {
    const eye = camera.position, range = reach.value, zoom = Math.min(2,camera.zoom || 1);
    if (!winter) for (const tile of floor) {
      if (!frustum.intersectsBox(tile.bounds)) continue;
      const {data,group,near} = tile;
      // 俯瞰中でも見える範囲はシェーダーと同じ水平距離で決める。
      if (eye.x+range < tile.bounds.min.x || eye.x-range > tile.bounds.max.x ||
          eye.z+range < tile.bounds.min.z || eye.z-range > tile.bounds.max.z) continue;
      for (let i=0; i<near.length; i++) {
        const j = i*17+12, x = data[j], z = data[j+2];
        const d2 = (x-eye.x)**2 + (z-eye.z)**2;
        if (d2 >= range*range) continue;
        kernel.center.set(x,data[j+1]+.55,z);
        if (!frustum.intersectsSphere(kernel)) continue;
        const threshold = detailRadius * zoom * (near[i] ? 1.14 : 1);
        near[i] = d2 < threshold*threshold ? 1 : 0;
        (near[i] ? group.close : group.far).appendGrass(tile,i);
      }
    }
    for (const group of sasa) { group.close.finish(); group.far.finish(); }
  }
  scene.add(parent);
  fixTreeTransforms(parent);

  let winter = false, lastX = Infinity, lastZ = Infinity, lastGrass, lastShadows;
  function update(season, weather) {
    winter = season === "winter" || weather === "snow";
    birchTrees.update(season === "all" ? "summer" : season, winter);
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
    reach.value = !grass ? 27 : touch ? 35 : 45;
    detailRadius = !grass ? 7 : touch ? 9 : 11;
    // 影を落とす範囲は太い枝も残す。遠景では葉の位置を保ったまま細部だけ省く。
    const detail = shadows ? (touch ? 62 : 83) : !grass ? 48 : touch ? 54 : 67;
    for (const {draw,castsShadow} of stands) draw.detail(detail,castsShadow && shadows);
  }
  function cull(frustum, camera, lightView) {
    cullSasa(frustum,camera);
    birchTrees.cull(frustum, camera, lightView);
    for (const {draw} of stands) draw.cull(frustum,camera,lightView);
  }
  assets.clear();
  return { replaces, sasaAt, update, updateView, cull, hooks, count, coniferCount: conifers.length,
    forEachTree(fn) {
      for (const p of broadleaves) fn(p.x,p.z,true,p.canopyFrame);
      for (const p of conifers) fn(p.x, p.z, false);
    },
    birchCount: birchSpots.length, trailCount: spots.length, extraCount: extra.length };
}

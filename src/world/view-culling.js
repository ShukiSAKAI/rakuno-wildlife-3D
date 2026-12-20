import * as THREE from "three";
import { queueRange } from "./buffer-range.js";

// 地面・道路・建物は頂点・法線・当たり判定をそのままに、描く三角形の番号だけを絞る。
// 区画ごとにメッシュを増やさず、各材質につき1回で描く。
function tileSurface(mesh, size) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  // 建物は頂点が三角形の順に並んでいるので、最初に番号だけを補う。
  if (!geometry.index) {
    const indices = new Uint32Array(position.count);
    for (let i = 0; i < indices.length; i++) indices[i] = i;
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  const index = geometry.index;
  // 三角形ごとに文字列と可変長配列を作らず、区画の必要量を先に数える。
  // 同じ区画の番号が続く地面や屋根では地図を引き直す必要もない。
  const tiles = new Map(), cells = [];
  const lookup = new Uint32Array(index.count / 3);
  const p = new THREE.Vector3();
  let key, tile;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.array[i];
    const coord = Math.floor(position.getX(a) / size) * 65536 + Math.floor(position.getZ(a) / size);
    if (key !== coord) {
      key = coord;
      tile = tiles.get(key);
      if (!tile) {
        tile = { bounds: new THREE.Box3(), id: cells.length, count: 0, offset: -1 };
        tiles.set(key, tile);
        cells.push(tile);
      }
    }
    tile.count += 3;
    lookup[i / 3] = tile.id;
    // 区画をまたぐ三角形も、3頂点すべてを含む箱で判定する。
    for (let j = i; j < i + 3; j++) {
      tile.bounds.expandByPoint(p.fromBufferAttribute(position, index.array[j]));
    }
  }
  for (const cell of cells) {
    cell.indices = new index.array.constructor(cell.count);
    cell.count = 0;
  }
  for (let i = 0; i < index.count; i += 3) {
    const cell = cells[lookup[i / 3]];
    cell.indices[cell.count++] = index.array[i];
    cell.indices[cell.count++] = index.array[i+1];
    cell.indices[cell.count++] = index.array[i+2];
  }
  index.setUsage(THREE.DynamicDrawUsage);
  geometry.setDrawRange(0, 0);

  return (frustum, shadowCenter, shadowRadius) => {
    let count = 0, start = Infinity, end = 0;
    const casts = mesh.castShadow && shadowRadius > 0;
    for (const cell of cells) {
      if (!frustum.intersectsBox(cell.bounds) &&
          !(casts && cell.bounds.distanceToPoint(shadowCenter) < shadowRadius)) {
        cell.offset = -1;
        continue;
      }
      if (cell.offset !== count) {
        index.array.set(cell.indices, count);
        cell.offset = count;
        start = Math.min(start, count);
        end = count + cell.count;
      }
      count += cell.count;
    }
    geometry.setDrawRange(0, count);
    queueRange(index,start,end);
  };
}

// 霧はカメラの奥行きで決まる。横長画面の両端まで見えるよう直線距離では切らない。
export function createViewFrustum() {
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  return (camera, fogFar) => {
    const view = camera.matrixWorldInverse;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, view));
    const e = view.elements;
    // 描画範囲の奥の面だけを手前に移す。空・星・虹を描くカメラ自体は変更しない。
    frustum.planes[4].setComponents(e[2], e[6], e[10], e[14] + Math.min(fogFar, camera.far));
    return frustum;
  };
}

export function createViewCulling(surfaces) {
  const updates = surfaces.map(mesh => tileSurface(mesh, 120));
  const viewFrustum = createViewFrustum();
  return (camera, fogFar, shadowCenter, shadowRadius) => {
    const frustum = viewFrustum(camera, fogFar);
    for (const update of updates) update(frustum, shadowCenter, shadowRadius);
    return frustum;
  };
}

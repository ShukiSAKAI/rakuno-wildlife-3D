import * as THREE from "three";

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
  const tiles = new Map();
  const p = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.array[i];
    const key = Math.floor(position.getX(a) / size) + "," + Math.floor(position.getZ(a) / size);
    let tile = tiles.get(key);
    if (!tile) {
      tile = { bounds: new THREE.Box3(), indices: [], visible: false };
      tiles.set(key, tile);
    }
    // 区画をまたぐ三角形も、3頂点すべてを含む箱で判定する。
    for (let j = i; j < i + 3; j++) {
      const v = index.array[j];
      tile.indices.push(v);
      tile.bounds.expandByPoint(p.fromBufferAttribute(position, v));
    }
  }
  const cells = [...tiles.values()];
  for (const tile of cells) tile.indices = new index.array.constructor(tile.indices);
  index.setUsage(THREE.DynamicDrawUsage);
  geometry.setDrawRange(0, 0);

  return (frustum, shadowCenter, shadowRadius) => {
    let changed = false;
    const casts = mesh.castShadow && shadowRadius > 0;
    for (const tile of cells) {
      const visible = frustum.intersectsBox(tile.bounds) ||
        (casts && tile.bounds.distanceToPoint(shadowCenter) < shadowRadius);
      if (visible !== tile.visible) changed = true;
      tile.visible = visible;
    }
    if (!changed) return;
    let count = 0;
    for (const tile of cells) {
      if (!tile.visible) continue;
      index.array.set(tile.indices, count);
      count += tile.indices.length;
    }
    geometry.setDrawRange(0, count);
    index.clearUpdateRanges();
    if (count) {
      index.addUpdateRange(0, count);
      index.needsUpdate = true;
    }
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

import * as THREE from "three";
import { queueRange } from "./buffer-range.js";

// 幹や葉の種類ごとに近景と遠景を各一回で描く。同じ並びが続く間は配置を送り直さない。
export function treeBatch(parent, label, geometry, material, capacity, receiveShadow, tint = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = label;
  mesh.frustumCulled = false;
  mesh.receiveShadow = receiveShadow;
  mesh.userData.shadowSet = true;
  mesh.visible = false;
  if (tint) mesh.setColorAt(0,new THREE.Color());
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  parent.add(mesh);
  const order = [];
  let length = 0, start = Infinity, end = 0;
  function append(tree) {
    if (order[length] !== tree) {
      order[length] = tree;
      mesh.setMatrixAt(length,tree.matrix);
      if (tint) mesh.setColorAt(length,tree.tint);
      start = Math.min(length,start);
      end = length+1;
    }
    length++;
  }
  // 下草は一株ずつ行列と色のオブジェクトを保たず、区画の数値列を使う。
  function appendGrass(tile,index) {
    const id = tile.first+index;
    if (order[length] !== id) {
      order[length] = id;
      const m = mesh.instanceMatrix.array;
      for (let i=0; i<16; i++) m[length*16+i] = tile.data[index*17+i];
      const tone = tile.data[index*17+16];
      mesh.instanceColor.setXYZ(length,tone,tone,tone);
      start = Math.min(length,start);
      end = length+1;
    }
    length++;
  }
  function finish() {
    mesh.count = length;
    mesh.visible = length > 0;
    queueRange(mesh.instanceMatrix,start,end);
    queueRange(mesh.instanceColor,start,end);
    length = 0;
    start = Infinity;
    end = 0;
  }
  return { mesh, append, appendGrass, finish, invalidate() { order.length = 0; } };
}

export function groveBatches({parent, label, geometry, distant, material, count, receiveShadow, twigs, twigMaterial}) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const local = geometry.boundingSphere.clone();
  if (twigs) {
    twigs.near.computeBoundingSphere();
    local.union(twigs.near.boundingSphere);
  }
  local.radius *= 1.05; // 風で揺れる葉の余白
  const close = treeBatch(parent,label,geometry,material,count,receiveShadow);
  const far = treeBatch(parent,label,distant,material,count,receiveShadow);
  const regions = [];
  function region() {
    const bounds = new THREE.Sphere(), trees = [];
    regions.push({bounds,trees});
    return function add(x,z,matrix,tone) {
      const sphere = local.clone().applyMatrix4(matrix);
      bounds.union(sphere);
      trees.push({x,z,sphere,matrix:matrix.clone(),tint:new THREE.Color(tone,tone,tone),near:false});
    };
  }
  let visible = true;
  function season(inSeason, bare) {
    const showTwigs = twigs && bare;
    visible = inSeason || showTwigs;
    close.mesh.material = far.mesh.material = showTwigs ? twigMaterial : material;
    close.mesh.geometry = showTwigs ? twigs.near : geometry;
    far.mesh.geometry = showTwigs ? twigs.far : distant;
  }
  let reach = 60, shadowAllowed = false;
  function detail(radius,shadow) {
    shadowAllowed = shadow;
    reach = radius;
  }
  function cull(frustum,camera,lightView) {
    const shadows = shadowAllowed && lightView;
    close.mesh.castShadow = false;
    const zoom = camera.zoom || 1;
    if (visible) for (const {bounds,trees} of regions) {
      if (!frustum.intersectsSphere(bounds) && !(shadows && shadows.intersectsSphere(bounds))) continue;
      for (const tree of trees) {
        const seen = frustum.intersectsSphere(tree.sphere);
        if (!seen && !shadows) continue;
        const threshold = (tree.near ? reach*1.12 : reach)*(seen ? zoom : 1);
        tree.near = tree.sphere.center.distanceToSquared(camera.position) < threshold*threshold;
        const casts = tree.near && shadows && shadows.intersectsSphere(tree.sphere);
        if (casts) close.mesh.castShadow = true;
        if (seen || casts) (tree.near ? close : far).append(tree);
      }
    }
    close.finish();
    far.finish();
  }
  return {region,season,detail,cull};
}

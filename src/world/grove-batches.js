import * as THREE from "three";

// 幹や葉の種類ごとに近景と遠景を各一回で描く。同じ並びが続く間は配置を送り直さない。
function batch(parent, label, geometry, material, capacity, receiveShadow) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = label;
  mesh.frustumCulled = false;
  mesh.receiveShadow = receiveShadow;
  mesh.userData.shadowSet = true;
  mesh.visible = false;
  mesh.setColorAt(0,new THREE.Color());
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  parent.add(mesh);
  const order = [];
  let length = 0, changed = false;
  function append(tree) {
    if (order[length] !== tree) {
      order[length] = tree;
      mesh.setMatrixAt(length,tree.matrix);
      mesh.setColorAt(length,tree.tint);
      changed = true;
    }
    length++;
  }
  function finish() {
    mesh.count = length;
    mesh.visible = length > 0;
    if (changed) {
      for (const a of [mesh.instanceMatrix,mesh.instanceColor]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,length*a.itemSize);
        a.needsUpdate = true;
      }
    }
    length = 0;
    changed = false;
  }
  return { mesh, append, finish };
}

export function groveBatches({parent, label, geometry, distant, material, count, receiveShadow, twigs, twigMaterial}) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const local = geometry.boundingSphere.clone();
  if (twigs) {
    twigs.near.computeBoundingSphere();
    local.union(twigs.near.boundingSphere);
  }
  local.radius *= 1.05; // 風で揺れる葉の余白
  const close = batch(parent,label,geometry,material,count,receiveShadow);
  const far = batch(parent,label,distant,material,count,receiveShadow);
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
  function detail(x,z,radius,shadow) {
    close.mesh.castShadow = shadow;
    for (const region of regions) {
      for (const tree of region.trees) tree.near = (x-tree.x)**2 + (z-tree.z)**2 < radius*radius;
    }
  }
  function cull(frustum,center,radius) {
    const shadows = close.mesh.castShadow && radius > 0;
    if (visible) for (const {bounds,trees} of regions) {
      if (!frustum.intersectsSphere(bounds) && !(shadows && bounds.distanceToPoint(center) < radius)) continue;
      for (const tree of trees) {
        if (frustum.intersectsSphere(tree.sphere) || (shadows && tree.near && tree.sphere.distanceToPoint(center) < radius)) {
          (tree.near ? close : far).append(tree);
        }
      }
    }
    close.finish();
    far.finish();
  }
  return {region,season,detail,cull};
}

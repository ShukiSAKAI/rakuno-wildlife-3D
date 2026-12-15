import * as THREE from "three";

// 立ち姿の脚を肩・肘・手根・球節で曲げる。関節付近では両側の骨をなめらかに混ぜる。
// 後肢では同じ順に、腰・膝・飛節・足首になる。
function weightLeg(geo, joints) {
  if (geo.hasAttribute("skinWeight")) return;
  const points = geo.getAttribute("position");
  const indices = new Uint16Array(points.count*4);
  const weights = new Float32Array(points.count*4);
  const heights = [0, joints[0], joints[2], joints[4]];
  const widths = [.19, .119, .082, .053];
  for (let i=0; i<points.count; i++) {
    const y = points.getY(i);
    let j=0;
    while (j<3 && y < heights[j+1]+widths[j+1]) j++;
    const t = THREE.MathUtils.smoothstep(heights[j]-y, -widths[j], widths[j]);
    indices[4*i] = j;
    indices[4*i+1] = j+1;
    weights[4*i] = 1-t;
    weights[4*i+1] = t;
  }
  geo.setAttribute("skinIndex",new THREE.BufferAttribute(indices,4));
  geo.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
}

export function rigLegs(model) {
  const legs = [];
  model.traverse(node => {
    if (node.userData.joints) legs.push(node);
  });
  for (const source of legs) {
    const {geometry,material,userData} = source;
    const {joints} = userData;
    weightLeg(geometry,joints);
    const leg = new THREE.SkinnedMesh(geometry,material);
    leg.name = source.name;
    leg.userData.joints = joints;
    leg.castShadow = true;
    const bones = Array.from({length:5},()=>new THREE.Bone());
    leg.add(bones[0]);
    for (let i=1; i<5; i++) {
      bones[i-1].add(bones[i]);
      if (i===1) continue;
      const k = 2*(i-2);
      bones[i].position.set(0,joints[k]-(joints[k-2]??0),joints[k+1]-(joints[k-1]??0));
    }
    // バインド時の基準は脚の付け根。馬や乗り手の位置は親から受け取る。
    leg.bind(new THREE.Skeleton(bones));
    leg.position.copy(source.position);
    leg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,-.55,0),1.65);
    source.parent.add(leg);
    source.removeFromParent();
  }
}

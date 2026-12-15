import * as THREE from "three";

// 立ち姿の脚を肩・肘・手根・球節で曲げる。関節付近では両側の骨をなめらかに混ぜる。
// 後肢では同じ順に、腰・膝・飛節・足首になる。
function weightLeg(geo, joints, small) {
  if (geo.hasAttribute("skinWeight")) return;
  const points = geo.getAttribute("position");
  const indices = new Uint16Array(points.count*4);
  const weights = new Float32Array(points.count*4);
  const heights = [0, joints[0], joints[2], joints[4]];
  // 小動物の関節は数mmしか離れない。隣り合う曲げ幅が重ならないようにする。
  const widths = small ? heights.map((h,i) => .43*Math.min(
    i ? heights[i-1]-h : Infinity, i<3 ? h-heights[i+1] : Infinity,
  )) : [.19, .119, .082, .053];
  for (let i=0; i<points.count; i++) {
    const y = points.getY(i);
    let j=0;
    while (j<3 && y < heights[j+1]+widths[j+1]) j++;
    let t = THREE.MathUtils.smoothstep(heights[j]-y, -widths[j], widths[j]);
    if (small && j===3) {
      // 足首よりも前に伸びる指先は、すねを曲げても足の裏と一緒に動かす。
      const forward=joints[5]-points.getZ(i);
      t=Math.max(t, THREE.MathUtils.smoothstep(forward,widths[j]*.5,widths[j]*1.4));
    }
    indices[4*i] = j;
    indices[4*i+1] = j+1;
    weights[4*i] = 1-t;
    weights[4*i+1] = t;
  }
  geo.setAttribute("skinIndex",new THREE.BufferAttribute(indices,4));
  geo.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
}

export function rigLegs(model, small=false) {
  const legs = [];
  model.traverse(node => {
    if (node.userData.joints) legs.push(node);
  });
  for (const source of legs) {
    const {geometry,material,userData} = source;
    const {joints} = userData;
    weightLeg(geometry,joints,small);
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
    const length = small ? Math.max(-joints[4],source.position.y) : 1;
    leg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,-.55*length,0),1.65*length);
    source.parent.add(leg);
    source.removeFromParent();
  }
}

import * as THREE from "three";

// 落葉後に残る太い枝の先を探す。元の樹形に合わせ、幹から離れた場所には生やさない。
function outerTips(tree, base, height) {
  const points = [], center = new THREE.Vector3(), bounds = new THREE.Box3();
  function collect(geometry, matrix) {
    const pos = geometry.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos,i);
      if (matrix) p.applyMatrix4(matrix);
      if (p.y < base + height*.44) continue;
      points.push(p);
      bounds.expandByPoint(p);
    }
  }
  if (tree.isBufferGeometry) collect(tree);
  else tree.traverse(part => {
    if (part.isMesh && /bark|trunk|wood/i.test(part.material.name)) collect(part.geometry,part.matrixWorld);
  });
  if (!points.length) return [];
  bounds.getCenter(center);
  const tips = [];
  for (let i=0; i<42 && tips.length<18; i++) {
    const angle = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(angle),i === 0 ? 8 : .38 + 1.02*Math.sin(i*1.6),Math.sin(angle));
    const point = points.reduce((a,b) => a.dot(dir) > b.dot(dir) ? a : b);
    if (tips.some(t => point.distanceToSquared(t.point) < (.055*height)**2)) continue;
    const outward = point.clone().sub(center);
    outward.y = Math.max(height*.045,outward.y*.44+height*.055);
    tips.push({ point, dir:outward.normalize() });
  }
  return tips;
}

// 近くでは二股の細枝、遠景では主枝だけ。どちらも夏の葉と同じ描画枠を使う。
export function winterTwigs(tree, base, height) {
  const tips = outerTips(tree,base,height);
  if (!tips.length) return;
  const positions = [], colors = [], long = [], fine = [];
  const ash = new THREE.Color("#604b3c"), snow = new THREE.Color("#dadcd7");
  const up = new THREE.Vector3(0,1,0);
  function twig(a,b,r,s,indices) {
    const dir = b.clone().sub(a).normalize();
    const u = dir.clone().cross(Math.abs(dir.y) > .98 ? new THREE.Vector3(1,0,0) : up).normalize();
    const v = u.clone().cross(dir);
    const first = positions.length/3;
    for (let k=0; k<3; k++) {
      const turn = k*2*Math.PI/3;
      const side = v.clone().multiplyScalar(Math.cos(turn)).addScaledVector(u,Math.sin(turn));
      const color = side.y > .62 && s ? snow : ash;
      for (const p of [a,b]) {
        const q = p.clone().addScaledVector(side,p === a ? r : s);
        positions.push(q.x,q.y,q.z);
        colors.push(color.r,color.g,color.b);
      }
      const i = first+2*k, j = first+(2*k+2)%6;
      indices.push(i,j,i+1);
      if (s) indices.push(j,j+1,i+1);
    }
  }
  tips.forEach(({point,dir},i) => {
    const d = height*(.096+.026*Math.sin(i*17));
    const w = height*.0038;
    const left = new THREE.Vector3(-dir.z,0,dir.x).normalize();
    const end = (a,x,y,z) => a.clone().addScaledVector(dir,x*d).addScaledVector(up,y*d).addScaledVector(left,z*d);
    const joint = end(point,.45,.11,.08*Math.sin(i));
    const top = end(joint,.32,.44,.26);
    const fork = end(joint,.10,.41,-.32);
    twig(point,joint,w,w*.63,long);
    twig(joint,top,w*.65,w*.29,long);
    twig(joint,fork,w*.57,w*.26,long);
    twig(top,end(top,.05,.42,-.1),w*.3,0,fine);
    twig(top,end(top,.26,.12,.23),w*.31,0,fine);
    twig(fork,end(fork,.19,.16,-.24),w*.3,0,fine);
    twig(fork,end(fork,-.07,.38,.09),w*.29,0,fine);
    twig(point.clone().lerp(joint,.6),end(point,.56,.53,-.49),w*.32,0,fine);
    if (point.y > base+height*.57) {
      const side = i%2 ? 1 : -1;
      const spur = end(point,.14,.24,.47*side);
      twig(point,spur,w*.54,w*.32,fine);
      twig(spur,end(spur,.12,.38,.25*side),w*.34,0,fine);
      twig(spur,end(spur,-.11,.35,-.12*side),w*.33,0,fine);
    }
  });
  const near = new THREE.BufferGeometry();
  near.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  near.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  near.setIndex([...long,...fine]);
  near.computeVertexNormals();
  const far = new THREE.BufferGeometry();
  for (const [key,attr] of Object.entries(near.attributes)) far.setAttribute(key,attr);
  far.setIndex(long);
  return {near,far};
}

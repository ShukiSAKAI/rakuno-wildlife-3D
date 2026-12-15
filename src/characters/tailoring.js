import * as THREE from "three";
import { lambert } from "./parts.js";

// 服の横断面を下から順につなぐ。各段は高さ、左右と前後の半径、陰の濃さ、前後のずれ。
// 肩、ひじ、ひざを少しずつ重ね、曲げても関節の隙間から空が見えないようにする。
export function cut(mat, rows, y, round = .72, sides = 16) {
  const positions = [], shades = [], faces = [];
  const curve = v => Math.sign(v) * Math.pow(Math.abs(v),round);
  for (let j = 0; j < rows.length; j++) {
    const [height, w, d, tone = 1, shift = 0] = rows[j];
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides;
      positions.push(w * curve(Math.sin(a)), height - y, shift + d * curve(Math.cos(a)));
      shades.push(tone,tone,tone);
      if (!j) continue;
      const lo = (j-1) * sides, b = lo + i, c = lo + (i+1) % sides;
      faces.push(b,c,b+sides, c,c+sides,b+sides);
    }
  }
  const last = (rows.length-1)*sides;
  for (let i=1; i<sides-1; i++) faces.push(0,i+1,i, last,last+i,last+i+1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(shades,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const cloth = mat.clone();
  cloth.vertexColors = true;
  const mesh = new THREE.Mesh(geo,cloth);
  mesh.position.y = y;
  return mesh;
}

export function trousers(leg, cloth, skin, short, tall) {
  // 腰から膝へ軽く絞る。すねは膝側の軸に移すため、中心を膝の下に置く。
  leg.add(cut(cloth,[
    [-.44,.049,.061,.8],[-.408,.079,.09,.92],[-.365,.087,.098,1.03],
    [-.32,.092,.101,.99],[-.304,.089,.098,.94],[-.16,.099,.106,1],
    [-.039,.104,.111,.9],[.032,.099,.099,.62],[.055,.072,.083,.58],
  ],-.18));
  if (tall) return;
  if (short) {
    leg.add(cut(skin,[
      [-.805,.061,.069],[-.62,.066,.073],[-.535,.077,.083],[-.407,.074,.078,.84],
      [-.37,.064,.07,.69],
    ],-.57,.96,12));
  } else {
    leg.add(cut(cloth,[
      [-.753,.068,.072,.7],[-.724,.077,.084,.87],[-.706,.088,.096,.96],
      [-.675,.089,.098,.94],[-.548,.095,.105,1.01],[-.42,.088,.099,.97],
      [-.38,.086,.097,.95],[-.34,.078,.085,.84],[-.314,.05,.052,.7],
    ],-.56));
  }
}

export function rainBoots(leg, boot, sole) {
  const dark = lambert(boot.color.clone().multiplyScalar(.66));
  leg.add(
    cut(boot,[
      [-.857,.091,.143,.65,-.047],[-.832,.102,.15,.79,-.047],[-.785,.101,.15,1,-.047],
      [-.753,.095,.134,1.04,-.038],[-.732,.089,.103,.89,-.017],[-.696,.085,.093,.9,-.008],
    ],-.777,.81),
    cut(boot,[
      [-.802,.064,.073,.86],[-.752,.085,.09,.89],[-.702,.087,.095,.9,-.008],
      [-.618,.092,.099,.98],[-.5,.102,.107,1],[-.422,.105,.11,1.03],[-.408,.102,.108,.87],
    ],-.61,.81),
    cut(dark,[
      [-.45,.105,.111],[-.444,.109,.115,1.06],[-.411,.11,.117,1.14],
      [-.406,.106,.112,1.09],[-.405,.086,.093,.35],
    ],-.43,.87),
    cut(sole,[
      [-.879,.096,.14,.84,-.047],[-.868,.104,.153,1,-.047],
      [-.841,.105,.153,1,-.047],[-.834,.101,.15,1.19,-.047],
    ],-.857,.72),
  );
}

export function sneakers(leg, shoe, sole) {
  leg.add(
    cut(shoe,[
      [-.857,.09,.14,.67,-.044],[-.83,.099,.145,.88,-.044],[-.79,.097,.14,1.05,-.044],
      [-.765,.093,.124,1,-.035],[-.72,.095,.106,.94,-.008],[-.707,.093,.102,.82],
      [-.704,.09,.098,.96],[-.704,.078,.08,.69],
    ],-.79,.78),
    cut(sole,[
      [-.879,.095,.14,.64,-.046],[-.871,.102,.152,.85,-.046],
      [-.844,.103,.153,1.04,-.046],[-.835,.099,.152,.95,-.046],
    ],-.855,.75),
  );
  for (let j = 0; j < 3; j++) {
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(.005,.005,.081,5),sole);
    lace.position.set(0,-.728 - .013*j,-.12 - .014*j);
    lace.rotation.z = Math.PI / 2;
    leg.add(lace);
  }
}

export function shirt(mat) {
  return cut(mat,[
    [.854,.178,.108,.78],[.87,.204,.125,.86],[.898,.212,.13,1],
    [.98,.199,.125,.94],[1.14,.204,.134,.99],[1.30,.217,.134,1],
    [1.39,.224,.13,1.04],[1.43,.212,.119,1.03],[1.465,.16,.094,.95],
    [1.48,.086,.076,.64],
  ],1.17,.56,20);
}

export function sleeve(arm, elbow, top, skin, short, side) {
  arm.add(cut(top,[
    [-.297,.061,.068,.8],[-.272,.071,.076,1],[-.243,.073,.078,1.02],
    [-.221,.069,.075,.93],[-.107,.078,.083,.99],[-.035,.081,.08,1],
    [.012,.071,.071,1.03],[.041,.043,.045,1.04],[.048,.017,.02,1],
  ],-.117,.88,12));
  const lower = short ? skin : top;
  const end = short ? -.30 : -.261;
  elbow.add(cut(lower,[
    [end,.05,.052,.81],[end+.012,.059,.06,1],[end+.04,.062,.062,1.02],
    [-.195,.057,.061,.94],[-.09,.066,.071,.98],[-.01,.066,.069,.94],
    [.028,.054,.059,.82],[.046,.026,.03,.7],
  ],-.132,.9,12));
  const hand = new THREE.Mesh(new THREE.SphereGeometry(.062,12,8),skin);
  hand.scale.set(.98,1.18,1);
  hand.position.y = -.296;
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(.026,8,6),skin);
  thumb.scale.y = 1.28;
  thumb.position.set(-side*.023,-.29,-.048);
  elbow.add(hand,thumb);
}

// ひじ、ひざ、頭など、いっしょに動く単位ごとに布と金具を1つにまとめる。
// 表情の絵、光る物、半透明の網、姿勢に応じて動く小物には手を触れない。
export function stitchParts(joint) {
  const parts = joint.children.filter(m => {
    const mat = m.material;
    return m.isMesh && !m.children.length && m.visible && !m.userData.keepColor &&
      mat?.isMeshLambertMaterial && !mat.map && !mat.transparent && !mat.emissive.getHex() &&
      mat.side === THREE.FrontSide && !mat.alphaTest && !mat.wireframe;
  });
  if (parts.length < 2) return;
  let n = 0, count = 0;
  for (const {geometry:g} of parts) {
    n += g.attributes.position.count;
    count += g.index?.count ?? g.attributes.position.count;
  }
  const position = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const normal = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const color = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const indices = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let start = 0, k = 0;
  for (const m of parts) {
    m.updateMatrix();
    nm.getNormalMatrix(m.matrix);
    const { geometry:g, material:mat } = m, base = mat.color;
    const a = g.attributes, tint = mat.vertexColors && a.color;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrix);
      position.setXYZ(start+i,v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      normal.setXYZ(start+i,v.x,v.y,v.z);
      if (tint) color.setXYZ(start+i,base.r*tint.getX(i),base.g*tint.getY(i),base.b*tint.getZ(i));
      else color.setXYZ(start+i,base.r,base.g,base.b);
    }
    if (g.index) for (const j of g.index.array) indices[k++] = start + j;
    else for (let j = 0; j < a.position.count; j++) indices[k++] = start + j;
    start += a.position.count;
    joint.remove(m);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",position);
  geo.setAttribute("normal",normal);
  geo.setAttribute("color",color);
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  joint.add(new THREE.Mesh(geo,lambert("#ffffff",{vertexColors:true})));
}
